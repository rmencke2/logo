'use strict';

const fs = require('fs');
const path = require('path');
const { SAMPLE, BUDGET } = require('./select-deep-pilot');
const { findListing } = require('../services/intelligence/catalog');
const { enrichTier1, enrichTier2 } = require('../services/intelligence/tiered');
const { currentRecord, readStore } = require('../services/intelligence/store');
const { createProvider } = require('../services/assessmentEngine/providers/openaiCompatible');
const { loadConfig } = require('../services/assessmentEngine/config');

async function main() {
  const config = loadConfig();
  if (!config.allow_model_spend) {
    console.error('ASSESSMENT_ALLOW_MODEL_SPEND=1 is required for the Phase 5B pilot.');
    process.exit(2);
  }
  const provider = createProvider();
  if (provider.name === 'deterministic') {
    console.error('A live model provider is required for the Phase 5B pilot.');
    process.exit(2);
  }

  const exportDir = path.join(__dirname, '..', 'data', 'intelligence', 'deep');
  const profileDir = path.join(exportDir, 'profiles');
  fs.mkdirSync(profileDir, { recursive: true });
  const started = Date.now();
  let spent = 0;
  const results = [];

  for (const item of SAMPLE) {
    if (spent >= BUDGET.max_cost_usd_total) {
      results.push({ slug: item.slug, ok: false, reason: 'pilot_budget_exhausted' });
      continue;
    }
    const listing = findListing(item.slug);
    if (!listing) {
      results.push({ slug: item.slug, ok: false, reason: 'listing_not_in_catalog' });
      continue;
    }
    const t0 = Date.now();
    try {
      const existing = currentRecord(readStore(), listing.subject_type, listing.slug);
      const tier1 = existing && (existing.tier || 1) === 1
        ? existing
        : await enrichTier1(listing, { persist: true });
      const record = await enrichTier2(listing, {
        persist: true,
        extraSeeds: item.extra_seeds,
        maxPages: BUDGET.max_pages_per_product,
        pageBudgetMs: BUDGET.page_budget_ms_per_product,
        provider,
        model: process.env.ASSESSMENT_MODEL_REASONING || BUDGET.model,
        maxTokens: 4000,
        timeoutMs: 60000,
        reasoningEffort: 'low',
        tier1Record: tier1,
      });
      const cost = Number(record.model_cost_usd || 0);
      spent += cost;
      if (cost > BUDGET.max_cost_usd_per_product) {
        console.error(`warning: ${item.slug} exceeded per-product ceiling at $${cost}`);
      }
      fs.writeFileSync(path.join(exportDir, `${item.slug}.json`), JSON.stringify(record, null, 2));
      fs.writeFileSync(path.join(profileDir, `${item.slug}.json`), JSON.stringify(record.profile, null, 2));
      const documented = (record.claims || []).filter((claim) => claim.verification_status === 'documentation_supported');
      results.push({
        slug: item.slug,
        ok: true,
        bucket: item.bucket,
        pages: (record.sources || []).length,
        claims: (record.claims || []).length,
        documented_claims: documented.length,
        pricing_claims: (record.claims || []).filter((claim) => claim.kind === 'pricing').length,
        rejected_claims: (record.rejected_claims || []).length,
        failures: record.fetch_failures || [],
        latency_ms: Date.now() - t0,
        model_cost_usd: cost,
        extraction_method: record.extraction_method,
      });
      console.error(`deep ${item.slug} pages=${record.sources.length} documented=${documented.length} cost=${cost}`);
    } catch (error) {
      results.push({ slug: item.slug, ok: false, bucket: item.bucket, reason: error.message, latency_ms: Date.now() - t0 });
      console.error(`failed ${item.slug}: ${error.message}`);
    }
  }

  const ok = results.filter((item) => item.ok);
  const metrics = {
    generated_at: new Date().toISOString(),
    budget: BUDGET,
    sample_size: SAMPLE.length,
    enriched: ok.length,
    retrieval_success: ok.filter((item) => item.pages > 0).length,
    documentation_supported_claims: ok.reduce((sum, item) => sum + item.documented_claims, 0),
    pricing_claims: ok.reduce((sum, item) => sum + item.pricing_claims, 0),
    rejected_claims: ok.reduce((sum, item) => sum + item.rejected_claims, 0),
    model_cost_usd: Math.round(spent * 10000) / 10000,
    latency_ms: Date.now() - started,
    results,
  };
  fs.writeFileSync(path.join(exportDir, 'pilot-metrics.json'), JSON.stringify(metrics, null, 2));
  console.log(JSON.stringify(metrics, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
