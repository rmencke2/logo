'use strict';

const { currentRecord, readStore, persistRecord, latestRecords } = require('./store');
const { inferDepth, meetsDepth, depthDoesNotImplyVerification } = require('./depth');
const { evaluateRecordFreshness } = require('./freshness');
const { missingCapabilities, enrichLocalFirst } = require('./localfirst');
const { runJob, waitForSlugDrain } = require('./jobs');
const { recordCharge, readLedger, DEFAULT_LIMITS, remaining } = require('./budget');
const { discoverDocumentation } = require('./discover');
const { mcpListings } = require('./catalog');
const { onDemandEnrichmentEnabled, sponsoredEnrichmentEnabled } = require('./flags');

const BILLABLE_REASONS = new Set(['assessment', 'explicit_research', 'sponsored_research', 'refresh']);
const LOCAL_ONLY_REASONS = new Set(['listing_view', 'discovery_search', 'catalog_browse']);

function listingBySlug(slug, options = {}) {
  if (options.listing) return options.listing;
  return (options.listings || mcpListings()).find((item) => item.slug === slug) || null;
}

function storedPages(record, options = {}) {
  if (options.pages) return options.pages;
  if (record?.pages) return record.pages;
  return [];
}

function coverage(record, required) {
  return {
    missing_capabilities: missingCapabilities(record?.claims || [], required || []),
    depth_level: inferDepth(record),
    verification: depthDoesNotImplyVerification(record),
  };
}

function pendingResult(request, reason, extra = {}) {
  return {
    status: 'pending',
    recommendation: 'conditional',
    fabricated: false,
    slug: request.slug,
    reason,
    required_capabilities: request.required_capabilities || [],
    missing_capabilities: request.required_capabilities || [],
    note: 'Research did not finish within the time or budget limit. No recommendation was invented.',
    ...extra,
  };
}

function listingViewResult(record, request) {
  return {
    status: record ? 'cached' : 'basic',
    billed: false,
    hosted_model: false,
    slug: request.slug,
    reason: 'listing_view',
    depth_level: inferDepth(record),
    record: record || null,
    note: 'Listing page views do not trigger billable enrichment.',
  };
}

async function loadPages(listing, record, options) {
  if (options.isCancelled && options.isCancelled()) {
    const error = new Error('Enrichment job timed out');
    error.code = 'job_timeout';
    throw error;
  }
  if (options.pagesDelayMs) {
    await new Promise((resolve) => setTimeout(resolve, options.pagesDelayMs));
  }
  if (options.isCancelled && options.isCancelled()) {
    const error = new Error('Enrichment job timed out');
    error.code = 'job_timeout';
    throw error;
  }
  if (options.pages) return { pages: options.pages, failures: [], retrieval_requests: 0, latency_ms: 0 };
  if (options.skipFetch) return { pages: storedPages(record, options), failures: [{ reason: 'fetch_skipped' }], retrieval_requests: 0, latency_ms: 0 };
  const discovered = await discoverDocumentation(listing, {
    ...options,
    pageBudgetMs: options.pageBudgetMs || options.timeoutMs || 15000,
    isCancelled: options.isCancelled,
  });
  return {
    pages: discovered.pages,
    failures: discovered.failures,
    retrieval_requests: (discovered.discovered || []).length || discovered.pages.length,
    latency_ms: discovered.latency_ms,
  };
}

async function requestIntelligence(request, options = {}) {
  const started = Date.now();
  const reason = request.reason || 'catalog_browse';
  const slug = request.slug;
  if (!slug) {
    const error = new Error('A product slug is required.');
    error.code = 'missing_slug';
    throw error;
  }

  const store = readStore(options);
  const listing = listingBySlug(slug, options);
  const subjectType = listing?.subject_type || request.subject_type || 'mcp_server';
  const record = currentRecord(store, subjectType, slug)
    || latestRecords(options).find((item) => item.listing_slug === slug)
    || null;

  if (reason === 'sponsored_research' && !sponsoredEnrichmentEnabled()) {
    return pendingResult(request, 'sponsored_enrichment_disabled', {
      billed: false,
      hosted_model: false,
    });
  }

  if (LOCAL_ONLY_REASONS.has(reason) || request.listing_view === true) {
    return listingViewResult(record, request);
  }

  const requiredDepth = request.depth_level || 2;
  const freshness = record ? evaluateRecordFreshness(record, options.now) : { fresh: false, refresh_needed: true };
  const currentCoverage = coverage(record, request.required_capabilities);
  const sufficient = record
    && meetsDepth(record, requiredDepth)
    && freshness.fresh
    && currentCoverage.missing_capabilities.length === 0
    && options.force !== true;

  if (sufficient) {
    recordCharge({
      slug,
      hosted: false,
      cache_hit: true,
      model_cost_usd: 0,
      reason,
      depth_level: inferDepth(record),
      assessment_id: request.assessment_id,
    }, { ...options, enforce: false });
    return {
      status: 'ready',
      cache_hit: true,
      billed: false,
      slug,
      record,
      freshness,
      coverage: currentCoverage,
      latency_ms: Date.now() - started,
    };
  }

  if (!listing) {
    return pendingResult(request, 'listing_not_found');
  }

  await waitForSlugDrain(slug);
  const ledgerBefore = readLedger(options);
  const limitsBefore = { ...DEFAULT_LIMITS, ...(ledgerBefore.limits || {}), ...(options.limits || {}) };
  const budgetLeft = remaining(ledgerBefore, limitsBefore).aggregate_usd;
  const productSpent = ledgerBefore.by_product[slug]?.model_cost_usd || 0;
  const assessmentSpent = request.assessment_id
    ? (ledgerBefore.by_assessment[request.assessment_id]?.model_cost_usd || 0)
    : 0;
  const jobCeiling = Math.min(limitsBefore.per_job_usd, request.budget_usd || limitsBefore.per_job_usd);
  const allowHosted = BILLABLE_REASONS.has(reason)
    && request.allow_hosted === true
    && options.allow_hosted !== false
    && budgetLeft >= jobCeiling
    && (limitsBefore.per_product_usd - productSpent) >= jobCeiling
    && (!request.assessment_id || (limitsBefore.per_assessment_usd - assessmentSpent) >= jobCeiling);

  const timeoutMs = request.timeout_ms || options.timeoutMs || 15000;
  const jobRequest = {
    slug,
    reason,
    depth_level: requiredDepth,
    required_capabilities: request.required_capabilities || [],
    timeout_ms: timeoutMs,
  };

  const job = await runJob(jobRequest, async (running, controls) => {
    controls.checkpoint({ stage: 'lookup_complete', slug });
    const retrieved = await loadPages(listing, record, {
      ...options,
      timeoutMs,
      isCancelled: controls.isCancelled,
    });
    controls.checkpoint({ stage: 'retrieved', pages: retrieved.pages.length });
    if (controls.isCancelled && controls.isCancelled()) {
      const error = new Error('Enrichment job timed out');
      error.code = 'job_timeout';
      throw error;
    }
    const extracted = await enrichLocalFirst(listing, retrieved.pages, {
      required_capabilities: request.required_capabilities || [],
      allow_hosted: allowHosted,
      provider: options.provider,
      model: options.model,
      reason,
      timeoutMs,
    });
    if (controls.isCancelled && controls.isCancelled()) {
      if ((extracted.model_cost_usd || 0) > 0) {
        recordCharge({
          slug,
          hosted: Boolean(extracted.processing.hosted_model.used),
          model_cost_usd: extracted.model_cost_usd || 0,
          input_tokens: extracted.processing.hosted_model.input_tokens || 0,
          output_tokens: extracted.processing.hosted_model.output_tokens || 0,
          retrieval_requests: retrieved.retrieval_requests,
          reason,
          depth_level: extracted.depth_level,
          assessment_id: request.assessment_id,
        }, { ...options, enforce: false });
      }
      const error = new Error('Enrichment job timed out');
      error.code = 'job_timeout';
      throw error;
    }
    const ledger = readLedger(options);
    const limits = { ...DEFAULT_LIMITS, ...(ledger.limits || {}), ...(options.limits || {}) };
    if ((extracted.model_cost_usd || 0) > (request.budget_usd || limits.per_job_usd)) {
      recordCharge({
        slug,
        hosted: Boolean(extracted.processing.hosted_model.used),
        model_cost_usd: extracted.model_cost_usd || 0,
        input_tokens: extracted.processing.hosted_model.input_tokens || 0,
        output_tokens: extracted.processing.hosted_model.output_tokens || 0,
        retrieval_requests: retrieved.retrieval_requests,
        reason,
        depth_level: requiredDepth,
        assessment_id: request.assessment_id,
      }, { ...options, limits, enforce: false });
      const error = new Error('Enrichment exceeded the job budget.');
      error.code = 'budget_job_ceiling';
      throw error;
    }
    const next = {
      ...(record || {}),
      subject_type: listing.subject_type,
      subject_id: listing.slug,
      listing_slug: listing.slug,
      protocol: listing.protocol,
      identity: record?.identity || {
        listing_slug: listing.slug,
        product: { id: listing.slug, name: listing.name, protocol: listing.protocol },
      },
      claims: extracted.claims,
      sources: retrieved.pages.map((page) => ({
        url: page.url,
        retrieved_at: page.retrieved_at,
        bytes: page.bytes,
        role: page.role,
        excerpt: String(page.text || '').slice(0, 500),
      })),
      pages: retrieved.pages,
      fetch_failures: retrieved.failures,
      extraction_method: extracted.extraction_method,
      model_cost_usd: extracted.model_cost_usd,
      depth_level: extracted.depth_level,
      tier: extracted.tier,
      freshness_days: 30,
      fingerprints: extracted.fingerprints,
      missing_capabilities: extracted.missing_capabilities,
      processing: extracted.processing,
    };
    if (controls.isCancelled && controls.isCancelled()) {
      const error = new Error('Enrichment job timed out');
      error.code = 'job_timeout';
      throw error;
    }
    const charge = {
      slug,
      hosted: Boolean(extracted.processing.hosted_model.used),
      model_cost_usd: extracted.model_cost_usd || 0,
      input_tokens: extracted.processing.hosted_model.input_tokens || 0,
      output_tokens: extracted.processing.hosted_model.output_tokens || 0,
      retrieval_requests: retrieved.retrieval_requests,
      reason,
      depth_level: next.depth_level,
      assessment_id: request.assessment_id,
    };
    recordCharge(charge, { ...options, limits });
    if (controls.isCancelled && controls.isCancelled()) {
      const error = new Error('Enrichment job timed out');
      error.code = 'job_timeout';
      throw error;
    }
    let saved = next;
    if (options.persist !== false) {
      const toStore = { ...next };
      delete toStore.pages;
      try {
        saved = (options.persistRecord || persistRecord)(toStore, options);
      } catch (error) {
        if (charge.hosted && (charge.model_cost_usd || 0) > 0) error.noRetry = true;
        throw error;
      }
    }
    return {
      status: extracted.missing_capabilities.length || extracted.depth_level < requiredDepth ? 'conditional' : 'ready',
      cache_hit: false,
      billed: Boolean(extracted.model_cost_usd),
      slug,
      record: { ...saved, pages: retrieved.pages },
      missing_capabilities: extracted.missing_capabilities,
      retrieval_failures: retrieved.failures,
      processing: extracted.processing,
    };
  }, { ...options, timeoutMs });

  if (job.duplicate_avoided) {
    recordCharge({
      slug,
      hosted: false,
      duplicate_avoided: true,
      model_cost_usd: 0,
      reason,
    }, { ...options, enforce: false });
  }

  if (job.status === 'timed_out' || job.status === 'failed') {
    return pendingResult(request, job.status, {
      job_id: job.id,
      error: job.error,
      existing_record: record,
      coverage: currentCoverage,
      latency_ms: Date.now() - started,
    });
  }

  return {
    ...(job.result || {}),
    job_id: job.id,
    duplicate_avoided: Boolean(job.duplicate_avoided),
    on_demand_flag: onDemandEnrichmentEnabled(),
    latency_ms: Date.now() - started,
  };
}

module.exports = {
  BILLABLE_REASONS,
  LOCAL_ONLY_REASONS,
  requestIntelligence,
  pendingResult,
  coverage,
};
