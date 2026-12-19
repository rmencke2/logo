'use strict';

const fs = require('fs');
const path = require('path');
const { SAMPLE } = require('./select-intelligence-pilot');
const { findListing } = require('../services/intelligence/catalog');
const { enrichListing } = require('../services/intelligence/pipeline');
const { latestRecords } = require('../services/intelligence/store');

async function main() {
  const exportDir = path.join(__dirname, '..', 'data', 'intelligence', 'pilot');
  fs.mkdirSync(exportDir, { recursive: true });
  const started = Date.now();
  const results = [];
  for (const item of SAMPLE) {
    const listing = findListing(item.slug);
    if (!listing) {
      results.push({ slug: item.slug, ok: false, reason: 'listing_not_in_catalog', bucket: item.bucket });
      continue;
    }
    const t0 = Date.now();
    try {
      const record = await enrichListing(listing, { persist: true, exportDir });
      results.push({
        slug: item.slug,
        ok: true,
        bucket: item.bucket,
        pages: (record.sources || []).length,
        claims: (record.claims || []).length,
        documented_claims: (record.claims || []).filter((claim) => claim.verification_status === 'documentation_supported').length,
        declared_claims: (record.claims || []).filter((claim) => claim.verification_status === 'vendor_declared').length,
        pricing_claims: (record.claims || []).filter((claim) => claim.kind === 'pricing').length,
        reviews: (record.reviews || []).length,
        failures: record.fetch_failures || [],
        latency_ms: Date.now() - t0,
        model_cost_usd: 0,
      });
      console.error(`enriched ${item.slug} pages=${record.sources.length} claims=${record.claims.length}`);
    } catch (error) {
      results.push({ slug: item.slug, ok: false, bucket: item.bucket, reason: error.message, latency_ms: Date.now() - t0 });
      console.error(`failed ${item.slug}: ${error.message}`);
    }
  }

  const ok = results.filter((item) => item.ok);
  const metrics = {
    generated_at: new Date().toISOString(),
    sample_size: SAMPLE.length,
    enriched: ok.length,
    retrieval_success: ok.filter((item) => item.pages > 0).length,
    retrieval_success_rate: ok.length ? ok.filter((item) => item.pages > 0).length / SAMPLE.length : 0,
    documentation_supported_claims: ok.reduce((sum, item) => sum + item.documented_claims, 0),
    vendor_declared_claims: ok.reduce((sum, item) => sum + item.declared_claims, 0),
    pricing_claims: ok.reduce((sum, item) => sum + item.pricing_claims, 0),
    model_cost_usd: 0,
    extraction_method: 'deterministic',
    latency_ms: Date.now() - started,
    records: latestRecords().length,
    results,
  };
  fs.writeFileSync(path.join(exportDir, 'metrics.json'), JSON.stringify(metrics, null, 2));
  console.log(JSON.stringify(metrics, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
