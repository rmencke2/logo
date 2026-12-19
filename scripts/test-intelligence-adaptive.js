'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { persistRecord, readStore, writeStore } = require('../services/intelligence/store');

const { inferDepth, depthDoesNotImplyVerification } = require('../services/intelligence/depth');
const { classifyStage, hostedStages } = require('../services/intelligence/stages');
const { fingerprintPages, diffFingerprints } = require('../services/intelligence/fingerprint');
const { evaluateRecordFreshness } = require('../services/intelligence/freshness');
const { buildIndex, searchIndex, pagesToDocuments } = require('../services/intelligence/semantic');
const { requestIntelligence } = require('../services/intelligence/ondemand');
const { runJob, resetInflight, readJob } = require('../services/intelligence/jobs');
const { recordCharge, readLedger, projectCatalogCost } = require('../services/intelligence/budget');
const { applyIncrementalRefresh, reuseApplicableClaims } = require('../services/intelligence/refresh');
const { rankCandidates, buildPriorityContext } = require('../services/intelligence/priority');
const { evaluateSponsoredRequest, applySponsorshipToScore } = require('../services/intelligence/sponsored');
const { enrichLocalFirst } = require('../services/intelligence/localfirst');
const { sponsoredEnrichmentEnabled, hostedEnrichmentSpendEnabled } = require('../services/intelligence/flags');
const { matchOpportunity } = require('../services/intelligence/match');
const { lookupStoredIntelligence, needsLiveResearch } = require('../services/intelligence/lookup');

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'intel-adaptive-'));
}

function listing(slug = 'quickbooks') {
  return {
    subject_type: 'mcp_server',
    slug,
    name: 'QuickBooks Online',
    vendor_name: 'Intuit',
    product_name: 'QuickBooks Online',
    official: true,
    docs_url: 'https://docs.example.com/mcp',
    tools: [{ name: 'create_bill', description: 'Create a bill' }],
    protocol: 'mcp',
  };
}

function page(text, url = 'https://docs.example.com/mcp') {
  return {
    url,
    text,
    retrieved_at: new Date().toISOString(),
    bytes: text.length,
    role: 'documentation',
  };
}

async function main() {
  const previous = {
    SPONSORED_ENRICHMENT: process.env.SPONSORED_ENRICHMENT,
    ASSESSMENT_ALLOW_MODEL_SPEND: process.env.ASSESSMENT_ALLOW_MODEL_SPEND,
    ASSESSMENT_MODEL_PROVIDER: process.env.ASSESSMENT_MODEL_PROVIDER,
    LIVE_BILLING: process.env.LIVE_BILLING,
  };
  delete process.env.SPONSORED_ENRICHMENT;
  delete process.env.ASSESSMENT_ALLOW_MODEL_SPEND;
  delete process.env.LIVE_BILLING;

  try {
    assert.equal(sponsoredEnrichmentEnabled(), false);
    assert.equal(hostedEnrichmentSpendEnabled(), false);
    assert.equal(classifyStage('excerpt_validation').class, 'deterministic_local');
    assert.equal(hostedStages().length, 1);

    const deepUnverified = {
      tier: 2,
      depth_level: 3,
      claims: [{ verification_status: 'unverified', kind: 'capability' }],
    };
    const depth = depthDoesNotImplyVerification(deepUnverified);
    assert.equal(depth.depth_level, 3);
    assert.equal(depth.verified_claim_count, 0);
    assert.equal(inferDepth({ identity: { listing_slug: 'x' } }), 1);

    const pages = [page('QuickBooks Online can create a new bill. The `create_bill` operation is documented. Pricing starts at $30 per month on the Simple Start plan.')];
    const index = buildIndex(pagesToDocuments(pages, 'quickbooks'));
    const found = searchIndex(index, 'create a new bill');
    assert.ok(found.results.length >= 1);
    assert.equal(found.hosted_model, false);

    const local = await enrichLocalFirst(listing(), pages, {
      required_capabilities: ['create_unpaid_supplier_bill'],
      allow_hosted: true,
      reason: 'explicit_research',
    });
    assert.equal(local.processing.hosted_model.used, false);
    assert.ok(local.claims.some((claim) => (claim.capability_ids || []).includes('create_unpaid_supplier_bill')));

    const dir = tempDir();
    persistRecord({
      subject_type: 'mcp_server',
      subject_id: 'quickbooks',
      listing_slug: 'quickbooks',
      tier: 2,
      depth_level: 3,
      sources: [{ url: pages[0].url, retrieved_at: pages[0].retrieved_at, excerpt: pages[0].text.slice(0, 80) }],
      claims: local.claims.filter((claim) => claim.verification_status !== 'documentation_supported' || claim.source_url),
    }, { dir });

    const viewed = await requestIntelligence({
      slug: 'quickbooks',
      reason: 'listing_view',
      allow_hosted: true,
      required_capabilities: ['create_unpaid_supplier_bill'],
    }, { dir, listing: listing(), skipFetch: true, pages });
    assert.equal(viewed.reason, 'listing_view');
    assert.equal(viewed.billed, false);
    assert.equal(viewed.hosted_model, false);

    const first = await requestIntelligence({
      slug: 'quickbooks',
      reason: 'explicit_research',
      depth_level: 2,
      required_capabilities: ['create_unpaid_supplier_bill'],
      timeout_ms: 5000,
    }, { dir, listing: listing(), skipFetch: true, pages, persist: true });
    assert.ok(['ready', 'conditional', 'cached'].includes(first.status) || first.cache_hit);
    const second = await requestIntelligence({
      slug: 'quickbooks',
      reason: 'explicit_research',
      depth_level: 2,
      required_capabilities: ['create_unpaid_supplier_bill'],
    }, { dir, listing: listing(), skipFetch: true, pages });
    assert.equal(second.cache_hit, true);

    resetInflight();
    const concurrentDir = tempDir();
    const slowPages = pages;
    const [a, b] = await Promise.all([
      requestIntelligence({
        slug: 'quickbooks',
        reason: 'assessment',
        depth_level: 3,
        required_capabilities: ['create_unpaid_supplier_bill'],
        timeout_ms: 5000,
      }, { dir: concurrentDir, listing: listing(), skipFetch: true, pages: slowPages }),
      requestIntelligence({
        slug: 'quickbooks',
        reason: 'assessment',
        depth_level: 3,
        required_capabilities: ['create_unpaid_supplier_bill'],
        timeout_ms: 5000,
      }, { dir: concurrentDir, listing: listing(), skipFetch: true, pages: slowPages }),
    ]);
    assert.equal(a.job_id, b.job_id);
    assert.equal(Boolean(a.duplicate_avoided) !== Boolean(b.duplicate_avoided) || a.duplicate_avoided || b.duplicate_avoided, true);
    assert.equal(a.cache_hit, false);
    assert.equal(b.cache_hit, false);

    resetInflight();
    const delayedDir = tempDir();
    const [delayedA, delayedB] = await Promise.all([
      requestIntelligence({
        slug: 'quickbooks',
        reason: 'assessment',
        depth_level: 2,
        required_capabilities: ['create_unpaid_supplier_bill'],
        timeout_ms: 2000,
      }, { dir: delayedDir, listing: listing(), skipFetch: true, pages, pagesDelayMs: 150 }),
      requestIntelligence({
        slug: 'quickbooks',
        reason: 'assessment',
        depth_level: 2,
        required_capabilities: ['create_unpaid_supplier_bill'],
        timeout_ms: 2000,
      }, { dir: delayedDir, listing: listing(), skipFetch: true, pages, pagesDelayMs: 150 }),
    ]);
    assert.equal(delayedA.job_id, delayedB.job_id);
    assert.ok(delayedA.duplicate_avoided || delayedB.duplicate_avoided);

    const timeoutJob = await runJob({
      slug: 'timeout-demo',
      reason: 'explicit_research',
      depth_level: 2,
      timeout_ms: 30,
    }, async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
      return { ok: true };
    }, { dir: tempDir(), timeoutMs: 30, maxAttempts: 1 });
    assert.equal(timeoutJob.status, 'timed_out');

    let attempts = 0;
    const retried = await runJob({
      slug: 'retry-demo',
      reason: 'explicit_research',
      depth_level: 2,
      timeout_ms: 2000,
    }, async () => {
      attempts += 1;
      if (attempts === 1) {
        const error = new Error('transient');
        error.code = 'transient';
        throw error;
      }
      return { ok: true };
    }, { dir: tempDir(), timeoutMs: 2000, maxAttempts: 2 });
    assert.equal(retried.status, 'completed');
    assert.equal(attempts, 2);

    const staleDir = tempDir();
    const stalePages = pages;
    await requestIntelligence({
      slug: 'quickbooks',
      reason: 'explicit_research',
      depth_level: 2,
      required_capabilities: ['create_unpaid_supplier_bill'],
    }, { dir: staleDir, listing: listing(), skipFetch: true, pages: stalePages });
    const staleStore = readStore({ dir: staleDir });
    const staleRecord = staleStore.records[staleStore.records.length - 1];
    staleRecord.sources = (staleRecord.sources || []).map((source) => ({ ...source, retrieved_at: '2020-01-01T00:00:00.000Z' }));
    staleRecord.claims = (staleRecord.claims || []).map((claim) => ({ ...claim, retrieved_at: '2020-01-01T00:00:00.000Z' }));
    writeStore(staleStore, { dir: staleDir });
    const refreshedRequest = await requestIntelligence({
      slug: 'quickbooks',
      reason: 'explicit_research',
      depth_level: 2,
      required_capabilities: ['create_unpaid_supplier_bill'],
    }, { dir: staleDir, listing: listing(), skipFetch: true, pages: stalePages });
    assert.equal(refreshedRequest.cache_hit, false);
    assert.ok(refreshedRequest.job_id);

    const pending = await requestIntelligence({
      slug: 'missing-docs',
      reason: 'assessment',
      required_capabilities: ['create_unpaid_supplier_bill'],
      timeout_ms: 2000,
    }, {
      dir: tempDir(),
      listing: { ...listing('missing-docs'), docs_url: 'https://docs.example.com/missing', tools: [] },
      skipFetch: true,
      pages: [],
    });
    assert.equal(pending.status, 'conditional');
    assert.ok((pending.missing_capabilities || []).includes('create_unpaid_supplier_bill'));
    assert.notEqual(pending.recommendation, 'supported');

    const budgetDir = tempDir();
    recordCharge({ slug: 'quickbooks', hosted: true, model_cost_usd: 0.2, depth_level: 3 }, {
      dir: budgetDir,
      limits: { per_job_usd: 0.5, aggregate_usd: 0.25, per_product_usd: 0.5, per_assessment_usd: 1 },
    });
    assert.throws(() => recordCharge({ slug: 'quickbooks', hosted: true, model_cost_usd: 0.2 }, {
      dir: budgetDir,
      limits: { per_job_usd: 0.5, aggregate_usd: 0.25, per_product_usd: 0.5, per_assessment_usd: 1 },
    }), /ceiling/);
    const assessmentDir = tempDir();
    recordCharge({ slug: 'p1', assessment_id: 'a1', hosted: true, model_cost_usd: 0.5 }, {
      dir: assessmentDir,
      limits: { per_job_usd: 0.5, aggregate_usd: 5, per_product_usd: 0.5, per_assessment_usd: 0.6 },
    });
    assert.throws(() => recordCharge({ slug: 'p2', assessment_id: 'a1', hosted: true, model_cost_usd: 0.2 }, {
      dir: assessmentDir,
      limits: { per_job_usd: 0.5, aggregate_usd: 5, per_product_usd: 0.5, per_assessment_usd: 0.6 },
    }), /ceiling/);
    assert.equal(projectCatalogCost(0.0755, [100, 500, 1000, 10000]).every((row) => row.measured === false), true);
    assert.ok(readLedger({ dir: budgetDir }).totals.model_cost_usd > 0);

    const original = pages[0];
    const updated = page(`${original.text} Unrelated footer changed.`, original.url);
    const diff = diffFingerprints(fingerprintPages([original]), fingerprintPages([updated]));
    assert.equal(diff.meaningful_change, true);
    const reused = reuseApplicableClaims(local.claims, [updated]);
    assert.ok(reused.reused.length >= 1);
    const refreshed = applyIncrementalRefresh({
      subject_type: 'mcp_server',
      subject_id: 'quickbooks',
      listing_slug: 'quickbooks',
      version: 1,
      pages: [original],
      claims: local.claims,
      tier: 2,
    }, [updated], [], { persist: false });
    assert.ok(refreshed.refresh.reused_claims >= 1);
    assert.equal(refreshed.historical_version, 1);

    const stale = evaluateRecordFreshness({
      sources: [{ retrieved_at: '2020-01-01T00:00:00.000Z' }],
      claims: [{
        id: 'p1',
        kind: 'pricing',
        retrieved_at: '2020-01-01T00:00:00.000Z',
        refresh_days: 14,
      }],
    });
    assert.equal(stale.commercial_refresh_needed, true);

    const ranked = rankCandidates(
      [listing('quickbooks'), listing('obscure-tool')],
      buildPriorityContext({
        records: readStore({ dir }).records,
        listing_views_available: false,
        vendor_submissions_available: false,
        assessment_slugs: new Set(['quickbooks']),
      }),
    );
    assert.equal(ranked.invented_usage, false);
    assert.ok(ranked.ranked[0].skipped_unavailable_signals.includes('listing_views'));
    assert.equal(ranked.ranked.find((item) => item.slug === 'obscure-tool').target_depth, 2);

    const paid = evaluateSponsoredRequest({ request_type: 'vendor_funded_deep' });
    assert.equal(paid.accepted, false);
    assert.equal(paid.reason, 'sponsored_enrichment_disabled');
    assert.equal(paid.ranking_boost, 0);
    assert.equal(applySponsorshipToScore(12).score, 12);
    const unpaid = evaluateSponsoredRequest({ request_type: 'vendor_submission_standard' });
    assert.equal(unpaid.accepted, true);
    assert.equal(unpaid.verified_status_granted, false);

    const match = matchOpportunity({
      id: 'supplier-bills',
      mandatory_capabilities: ['create_unpaid_supplier_bill'],
      existing_software: ['quickbooks'],
    }, { records: readStore({ dir }).records });
    const candidate = match.candidates.find((item) => item.slug === 'quickbooks');
    assert.ok(candidate);
    assert.notEqual(candidate.organic_score_from_payment, true);

    const omittedDir = tempDir();
    const omitted = await requestIntelligence({
      slug: 'quickbooks',
      allow_hosted: true,
      required_capabilities: ['create_unpaid_supplier_bill'],
    }, { dir: omittedDir, listing: listing(), skipFetch: true, pages, persist: true });
    assert.equal(omitted.reason, 'listing_view');
    assert.equal(omitted.billed, false);
    assert.equal(omitted.hosted_model, false);
    assert.equal(readStore({ dir: omittedDir }).records.length, 0);

    const sponsoredOff = await requestIntelligence({
      slug: 'quickbooks',
      reason: 'sponsored_research',
      allow_hosted: true,
      required_capabilities: ['create_unpaid_supplier_bill'],
    }, { dir: tempDir(), listing: listing(), skipFetch: true, pages, persist: true });
    assert.equal(sponsoredOff.status, 'pending');
    assert.equal(sponsoredOff.reason, 'sponsored_enrichment_disabled');
    assert.equal(sponsoredOff.billed, false);

    const depthDir = tempDir();
    const depthRequest = await requestIntelligence({
      slug: 'quickbooks',
      reason: 'explicit_research',
      depth_level: 3,
      required_capabilities: ['create_unpaid_supplier_bill'],
      timeout_ms: 5000,
    }, { dir: depthDir, listing: listing(), skipFetch: true, pages, persist: true });
    assert.ok(depthRequest.record);
    assert.ok(depthRequest.record.depth_level < 3);
    assert.equal(depthRequest.status, 'conditional');
    assert.equal(readStore({ dir: depthDir }).records.at(-1).depth_level, depthRequest.record.depth_level);

    const productDir = tempDir();
    recordCharge({ slug: 'quickbooks', hosted: true, model_cost_usd: 0.4 }, {
      dir: productDir,
      limits: { per_job_usd: 0.5, aggregate_usd: 5, per_product_usd: 0.5, per_assessment_usd: 1.5 },
    });
    assert.throws(() => recordCharge({ slug: 'quickbooks', hosted: true, model_cost_usd: 0.2 }, {
      dir: productDir,
      limits: { per_job_usd: 0.5, aggregate_usd: 5, per_product_usd: 0.5, per_assessment_usd: 1.5 },
    }), /ceiling/);
    assert.equal(readLedger({ dir: productDir }).by_product.quickbooks.model_cost_usd, 0.4);

    const hostedDir = tempDir();
    recordCharge({ slug: 'quickbooks', hosted: true, model_cost_usd: 0.4 }, {
      dir: hostedDir,
      limits: { per_job_usd: 0.5, aggregate_usd: 5, per_product_usd: 0.5, per_assessment_usd: 1.5 },
    });
    process.env.ASSESSMENT_ALLOW_MODEL_SPEND = 'true';
    process.env.ASSESSMENT_MODEL_PROVIDER = 'test-provider';
    let hostedCalls = 0;
    const hostedBlocked = await requestIntelligence({
      slug: 'quickbooks',
      reason: 'explicit_research',
      depth_level: 3,
      required_capabilities: ['human_approval'],
      allow_hosted: true,
      timeout_ms: 5000,
    }, {
      dir: hostedDir,
      listing: listing(),
      skipFetch: true,
      pages,
      persist: true,
      provider: {
        complete: async () => {
          hostedCalls += 1;
          return { text: '{}', usage: { input_tokens: 1, output_tokens: 1 } };
        },
      },
      limits: { per_job_usd: 0.5, aggregate_usd: 5, per_product_usd: 0.5, per_assessment_usd: 1.5 },
    });
    delete process.env.ASSESSMENT_ALLOW_MODEL_SPEND;
    delete process.env.ASSESSMENT_MODEL_PROVIDER;
    assert.equal(hostedCalls, 0);
    assert.equal(hostedBlocked.processing?.hosted_model?.used, false);
    assert.equal(readLedger({ dir: hostedDir }).by_product.quickbooks.model_cost_usd, 0.4);

    const timeoutDir = tempDir();
    const timed = await requestIntelligence({
      slug: 'quickbooks',
      reason: 'explicit_research',
      depth_level: 2,
      required_capabilities: ['create_unpaid_supplier_bill'],
      timeout_ms: 40,
    }, { dir: timeoutDir, listing: listing(), skipFetch: true, pages, persist: true, pagesDelayMs: 200 });
    assert.equal(timed.status, 'pending');
    assert.equal(timed.recommendation, 'conditional');
    await new Promise((resolve) => setTimeout(resolve, 250));
    assert.equal(readStore({ dir: timeoutDir }).records.length, 0);

    const lateDir = tempDir();
    const lateJob = await runJob({
      slug: 'late-checkpoint',
      reason: 'explicit_research',
      depth_level: 2,
      timeout_ms: 30,
    }, async (_running, controls) => {
      await new Promise((resolve) => setTimeout(resolve, 120));
      controls.checkpoint({ stage: 'retrieved' });
      return { ok: true };
    }, { dir: lateDir, timeoutMs: 30, maxAttempts: 1 });
    assert.equal(lateJob.status, 'timed_out');
    await new Promise((resolve) => setTimeout(resolve, 150));
    assert.equal(readJob(lateJob.id, { dir: lateDir }).status, 'timed_out');

    await require('../services/intelligence/safety').assertEnrichmentUrl('https://example.com/docs');
    let fetches = 0;
    const fetchDir = tempDir();
    const fetched = await requestIntelligence({
      slug: 'quickbooks',
      reason: 'explicit_research',
      depth_level: 2,
      required_capabilities: ['create_unpaid_supplier_bill'],
      timeout_ms: 2500,
    }, {
      dir: fetchDir,
      listing: { ...listing(), docs_url: 'https://example.com/docs' },
      persist: true,
      fetchPage: async (url) => {
        fetches += 1;
        await new Promise((resolve) => setTimeout(resolve, 4000));
        return {
          url,
          text: 'QuickBooks Online can create a new bill.',
          retrieved_at: new Date().toISOString(),
          bytes: 40,
          links: [{ url: 'https://example.com/pricing' }],
        };
      },
    });
    const fetchesAtReturn = fetches;
    assert.ok(fetchesAtReturn >= 1);
    assert.equal(fetched.status, 'pending');
    await new Promise((resolve) => setTimeout(resolve, 500));
    assert.equal(fetches, fetchesAtReturn);
    assert.equal(readStore({ dir: fetchDir }).records.length, 0);
    if (fetched.job_id) assert.equal(readJob(fetched.job_id, { dir: fetchDir }).status, 'timed_out');

    const overageDir = tempDir();
    process.env.ASSESSMENT_ALLOW_MODEL_SPEND = 'true';
    process.env.ASSESSMENT_MODEL_PROVIDER = 'test-provider';
    let overageCalls = 0;
    const overage = await requestIntelligence({
      slug: 'quickbooks',
      reason: 'explicit_research',
      depth_level: 3,
      required_capabilities: ['human_approval'],
      allow_hosted: true,
      timeout_ms: 5000,
    }, {
      dir: overageDir,
      listing: listing(),
      skipFetch: true,
      pages,
      persist: true,
      limits: { per_job_usd: 0.5, aggregate_usd: 5, per_product_usd: 0.5, per_assessment_usd: 1.5 },
      provider: {
        complete: async () => {
          overageCalls += 1;
          return {
            used: true,
            text: '{"claims":[],"unknowns":["human_approval"]}',
            cost_usd: 0.6,
            input_tokens: 10,
            output_tokens: 10,
          };
        },
      },
    });
    delete process.env.ASSESSMENT_ALLOW_MODEL_SPEND;
    delete process.env.ASSESSMENT_MODEL_PROVIDER;
    assert.equal(overage.status, 'pending');
    assert.equal(overageCalls, 1);
    assert.equal(readStore({ dir: overageDir }).records.length, 0);
    assert.equal(readLedger({ dir: overageDir }).totals.hosted_jobs, 1);
    assert.equal(readLedger({ dir: overageDir }).by_product.quickbooks.model_cost_usd, 0.6);

    const hostedTimeoutDir = tempDir();
    process.env.ASSESSMENT_ALLOW_MODEL_SPEND = 'true';
    process.env.ASSESSMENT_MODEL_PROVIDER = 'test-provider';
    let hostedTimeoutCalls = 0;
    const hostedTimeoutProvider = {
      complete: async () => {
        hostedTimeoutCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 180));
        return {
          used: true,
          text: '{"claims":[],"unknowns":["human_approval"]}',
          cost_usd: 0.2,
          input_tokens: 8,
          output_tokens: 8,
        };
      },
    };
    const hostedTimed = await requestIntelligence({
      slug: 'quickbooks',
      reason: 'explicit_research',
      depth_level: 3,
      required_capabilities: ['human_approval'],
      allow_hosted: true,
      timeout_ms: 40,
    }, {
      dir: hostedTimeoutDir,
      listing: listing(),
      skipFetch: true,
      pages,
      persist: true,
      provider: hostedTimeoutProvider,
    });
    assert.equal(hostedTimed.status, 'pending');
    const hostedFollowUp = await requestIntelligence({
      slug: 'quickbooks',
      reason: 'explicit_research',
      depth_level: 3,
      required_capabilities: ['human_approval'],
      allow_hosted: true,
      timeout_ms: 5000,
    }, {
      dir: hostedTimeoutDir,
      listing: listing(),
      skipFetch: true,
      pages,
      persist: true,
      provider: hostedTimeoutProvider,
    });
    delete process.env.ASSESSMENT_ALLOW_MODEL_SPEND;
    delete process.env.ASSESSMENT_MODEL_PROVIDER;
    assert.equal(hostedTimeoutCalls, 1);
    assert.equal(hostedFollowUp.processing?.hosted_model?.used, false);
    assert.equal(readLedger({ dir: hostedTimeoutDir }).by_product.quickbooks.model_cost_usd, 0.2);

    const persistFailDir = tempDir();
    process.env.ASSESSMENT_ALLOW_MODEL_SPEND = 'true';
    process.env.ASSESSMENT_MODEL_PROVIDER = 'test-provider';
    let persistFailCalls = 0;
    const persistFail = await requestIntelligence({
      slug: 'quickbooks',
      reason: 'explicit_research',
      depth_level: 3,
      required_capabilities: ['human_approval'],
      allow_hosted: true,
      assessment_id: 'assess-persist',
      timeout_ms: 5000,
    }, {
      dir: persistFailDir,
      listing: listing(),
      skipFetch: true,
      pages,
      persist: true,
      limits: { per_job_usd: 0.5, aggregate_usd: 5, per_product_usd: 0.5, per_assessment_usd: 0.6 },
      persistRecord: () => {
        const error = new Error('forced persist failure');
        error.code = 'persist_failed';
        throw error;
      },
      provider: {
        complete: async () => {
          persistFailCalls += 1;
          return {
            used: true,
            text: '{"claims":[],"unknowns":["human_approval"]}',
            cost_usd: 0.4,
            input_tokens: 8,
            output_tokens: 8,
          };
        },
      },
    });
    delete process.env.ASSESSMENT_ALLOW_MODEL_SPEND;
    delete process.env.ASSESSMENT_MODEL_PROVIDER;
    assert.equal(persistFail.status, 'pending');
    assert.equal(persistFailCalls, 1);
    assert.equal(readStore({ dir: persistFailDir }).records.length, 0);
    assert.equal(readLedger({ dir: persistFailDir }).by_product.quickbooks.model_cost_usd, 0.4);
    assert.equal(readLedger({ dir: persistFailDir }).by_assessment['assess-persist'].model_cost_usd, 0.4);
    assert.equal(readLedger({ dir: persistFailDir }).totals.hosted_jobs, 1);

    const lookup = lookupStoredIntelligence(
      { stack: [{ slug: 'quickbooks' }] },
      [{ id: 'supplier-bills', mandatory_capabilities: ['create_unpaid_supplier_bill', 'human_approval'] }],
      { dir },
    );
    assert.equal(lookup[0].source, 'intelligence_store');
    assert.ok(Array.isArray(lookup[0].gaps));
    assert.ok((lookup[0].missing_capabilities || []).includes('human_approval'));
    assert.equal(needsLiveResearch(lookup), false);
    const adaptiveLookup = lookupStoredIntelligence(
      { stack: [{ slug: 'quickbooks' }] },
      [{ id: 'supplier-bills', mandatory_capabilities: ['create_unpaid_supplier_bill', 'human_approval'] }],
      { dir, adaptiveGaps: true },
    );
    assert.ok(adaptiveLookup[0].gaps.some((gap) => gap.includes('human_approval')));
    assert.equal(needsLiveResearch(adaptiveLookup), true);

    await assert.rejects(
      () => require('../services/intelligence/safety').assertEnrichmentUrl('https://127.0.0.1/docs'),
      /https|private|not allowed|Invalid/i,
    );

    console.log('intelligence adaptive ok');
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value == null) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
