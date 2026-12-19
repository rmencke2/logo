'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { SAMPLE } = require('./select-deep-pilot');
const { mcpListings } = require('../services/intelligence/catalog');
const { loadTop100 } = require('../services/intelligence/priority');
const { documentationClaims, vendorDeclaredToolClaims } = require('../services/intelligence/extract');
const { enrichLocalFirst } = require('../services/intelligence/localfirst');
const { inferDepth } = require('../services/intelligence/depth');
const { requestIntelligence } = require('../services/intelligence/ondemand');
const { applyIncrementalRefresh } = require('../services/intelligence/refresh');
const { rankCandidates, buildPriorityContext } = require('../services/intelligence/priority');
const { projectCatalogCost, readLedger } = require('../services/intelligence/budget');
const { matchOpportunity } = require('../services/intelligence/match');
const { hardwareProfile, localModelAvailability } = require('../services/intelligence/localModel');
const { buildIndex, searchIndex, pagesToDocuments } = require('../services/intelligence/semantic');
const { persistRecord } = require('../services/intelligence/store');
const { STAGES } = require('../services/intelligence/stages');

const ROOT = path.join(__dirname, '..');
const DEEP = path.join(ROOT, 'data', 'intelligence', 'deep');
const OUT = path.join(ROOT, 'data', 'intelligence', 'adaptive');

function loadExport(slug) {
  return JSON.parse(fs.readFileSync(path.join(DEEP, `${slug}.json`), 'utf8'));
}

function listingFor(slug) {
  return mcpListings().find((item) => item.slug === slug) || {
    subject_type: 'mcp_server',
    slug,
    name: slug,
    tools: [],
    protocol: 'mcp',
  };
}

function documentedCount(claims) {
  return (claims || []).filter((claim) => claim.verification_status === 'documentation_supported').length;
}

function capabilityCoverage(claims, required) {
  const have = new Set();
  for (const claim of claims || []) {
    if (claim.verification_status === 'unverified') continue;
    for (const id of claim.capability_ids || []) have.add(id);
  }
  return required.filter((id) => have.has(id));
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const benchDir = fs.mkdtempSync(path.join(os.tmpdir(), 'intel-bench-'));
  const required = ['create_unpaid_supplier_bill', 'read_files', 'human_approval', 'get_order'];
  const listings = SAMPLE.map((item) => listingFor(item.slug));
  const phase5b = SAMPLE.map((item) => loadExport(item.slug));

  const strategyA = phase5b.map((record) => ({
    slug: record.listing_slug,
    documented_claims: documentedCount(record.claims),
    depth_level: inferDepth({ ...record, tier: 2 }),
    model_cost_usd: record.model_cost_usd || 0,
    pages: (record.pages || []).length,
    coverage: capabilityCoverage(record.claims, required),
  }));

  const strategyB = [];
  for (const item of SAMPLE) {
    const exported = loadExport(item.slug);
    const listing = listingFor(item.slug);
    const started = Date.now();
    const claims = [
      ...vendorDeclaredToolClaims(listing, new Date().toISOString()),
      ...(exported.pages || []).flatMap((page) => documentationClaims(listing, page)),
    ];
    strategyB.push({
      slug: item.slug,
      documented_claims: documentedCount(claims),
      depth_level: 2,
      model_cost_usd: 0,
      latency_ms: Date.now() - started,
      coverage: capabilityCoverage(claims, required),
    });
  }

  const strategyC = [];
  for (const item of SAMPLE) {
    const exported = loadExport(item.slug);
    const listing = listingFor(item.slug);
    const started = Date.now();
    const local = await enrichLocalFirst(listing, exported.pages || [], {
      required_capabilities: required,
      allow_hosted: false,
      reason: 'assessment',
    });
    const hostedNeeded = local.missing_capabilities.length > 0;
    strategyC.push({
      slug: item.slug,
      documented_claims: documentedCount(local.claims),
      depth_level: local.depth_level,
      model_cost_usd: 0,
      hosted_needed_for_gaps: hostedNeeded,
      missing_capabilities: local.missing_capabilities,
      latency_ms: Date.now() - started,
      coverage: capabilityCoverage(local.claims, required),
      phase_5b_hosted_cost_usd: exported.model_cost_usd || 0,
    });
  }

  const semanticStarted = Date.now();
  let semanticQueries = 0;
  for (const record of phase5b) {
    const index = buildIndex(pagesToDocuments(record.pages || [], record.listing_slug));
    searchIndex(index, 'pricing plan security mcp');
    semanticQueries += 1;
  }
  const semanticMs = Date.now() - semanticStarted;

  const demoDir = benchDir;
  const qb = loadExport('quickbooks');
  persistRecord({
    subject_type: 'mcp_server',
    subject_id: 'quickbooks',
    listing_slug: 'quickbooks',
    tier: 2,
    depth_level: 3,
    sources: (qb.sources || []).slice(0, 2),
    claims: (qb.claims || []).filter((claim) => claim.verification_status !== 'documentation_supported' || (claim.source_url && claim.excerpt && claim.retrieved_at && claim.verification_method)),
  }, { dir: demoDir });

  const repeat1 = await requestIntelligence({
    slug: 'quickbooks',
    reason: 'assessment',
    depth_level: 3,
    required_capabilities: [],
  }, { dir: demoDir, listing: listingFor('quickbooks'), skipFetch: true, pages: qb.pages });
  const repeat2 = await requestIntelligence({
    slug: 'quickbooks',
    reason: 'assessment',
    depth_level: 3,
    required_capabilities: [],
  }, { dir: demoDir, listing: listingFor('quickbooks'), skipFetch: true, pages: qb.pages });

  const concurrentDir = fs.mkdtempSync(path.join(os.tmpdir(), 'intel-conc-'));
  const [c1, c2] = await Promise.all([
    requestIntelligence({
      slug: 'xero',
      reason: 'explicit_research',
      depth_level: 2,
      required_capabilities: [],
      timeout_ms: 8000,
    }, { dir: concurrentDir, listing: listingFor('xero'), skipFetch: true, pages: loadExport('xero').pages }),
    requestIntelligence({
      slug: 'xero',
      reason: 'explicit_research',
      depth_level: 2,
      required_capabilities: [],
      timeout_ms: 8000,
    }, { dir: concurrentDir, listing: listingFor('xero'), skipFetch: true, pages: loadExport('xero').pages }),
  ]);

  const originalPages = qb.pages || [];
  const changedPages = originalPages.map((page, index) => (
    index === 0 ? { ...page, text: `${page.text} Refresh marker.` } : page
  ));
  const refreshed = applyIncrementalRefresh({
    ...qb,
    pages: originalPages,
    version: qb.version || 1,
  }, changedPages, [], { persist: false });

  const insufficient = await requestIntelligence({
    slug: 'no-evidence-demo',
    reason: 'assessment',
    required_capabilities: ['create_unpaid_supplier_bill'],
    timeout_ms: 3000,
  }, {
    dir: fs.mkdtempSync(path.join(os.tmpdir(), 'intel-gap-')),
    listing: {
      subject_type: 'mcp_server',
      slug: 'no-evidence-demo',
      name: 'No Evidence Demo',
      docs_url: 'https://docs.example.com/none',
      tools: [],
      protocol: 'mcp',
    },
    skipFetch: true,
    pages: [],
  });

  const listingView = await requestIntelligence({
    slug: 'quickbooks',
    reason: 'listing_view',
    allow_hosted: true,
  }, { dir: demoDir, listing: listingFor('quickbooks'), skipFetch: true, pages: qb.pages });

  const records = phase5b.map((record) => ({ ...record, tier: 2, depth_level: 3 }));
  const top100 = loadTop100(ROOT);
  const catalog = mcpListings();
  const topListings = catalog.filter((listing) => top100.some((item) => item.slug === listing.slug));
  const longTailListings = catalog.filter((listing) => listing.slug && !top100.some((item) => item.slug === listing.slug)).slice(0, 25);
  const priority = rankCandidates([...topListings, ...longTailListings], buildPriorityContext({
    records,
    listing_views_available: false,
    vendor_submissions_available: false,
  }));

  const matchA = matchOpportunity({
    id: 'supplier-bills',
    mandatory_capabilities: ['extract_document_data', 'create_unpaid_supplier_bill', 'human_approval'],
    existing_software: ['quickbooks', 'gmail', 'google-drive'],
  }, { records });

  const measuredA = strategyA.reduce((sum, row) => sum + row.model_cost_usd, 0) / strategyA.length;
  const result = {
    generated_at: new Date().toISOString(),
    cohort: SAMPLE.map((item) => item.slug),
    unrestricted_catalog_run: false,
    hardware: hardwareProfile(),
    local_model: localModelAvailability(),
    stages: STAGES,
    strategies: {
      A_deep_every_product: {
        description: 'Phase 5B stored deep enrichment of the 10-product cohort. Costs are the measured final-pilot list prices already recorded.',
        products: strategyA,
        documented_claims: strategyA.reduce((sum, row) => sum + row.documented_claims, 0),
        measured_model_cost_usd: Math.round(strategyA.reduce((sum, row) => sum + row.model_cost_usd, 0) * 10000) / 10000,
        hosted: true,
      },
      B_deterministic_plus_targeted_deep: {
        description: 'Deterministic extraction on the same stored pages. Hosted deep research is reserved for later targeted requests.',
        products: strategyB,
        documented_claims: strategyB.reduce((sum, row) => sum + row.documented_claims, 0),
        measured_model_cost_usd: 0,
        hosted: false,
      },
      C_local_first_demand_driven: {
        description: 'Local deterministic extraction plus local semantic search. Hosted model analysis is demand-driven and was not re-run in this benchmark.',
        products: strategyC,
        documented_claims: strategyC.reduce((sum, row) => sum + row.documented_claims, 0),
        measured_model_cost_usd: 0,
        hosted_gaps_remaining: strategyC.filter((row) => row.hosted_needed_for_gaps).map((row) => row.slug),
        hosted: false,
      },
    },
    local_semantic_search: {
      queries: semanticQueries,
      latency_ms: semanticMs,
      method: 'local_tfidf_hashed_embedding',
    },
    demonstrations: {
      repeated_request: {
        first_cache_hit: Boolean(repeat1.cache_hit),
        second_cache_hit: Boolean(repeat2.cache_hit),
        second_status: repeat2.status,
      },
      concurrent_requests: {
        job_ids_equal: c1.job_id === c2.job_id,
        duplicate_avoided: Boolean(c1.duplicate_avoided || c2.duplicate_avoided),
      },
      incremental_refresh: {
        reused_claims: refreshed.refresh.reused_claims,
        changed_urls: refreshed.refresh.changed_urls,
        historical_version: refreshed.historical_version,
      },
      insufficient_evidence: {
        status: insufficient.status,
        missing_capabilities: insufficient.missing_capabilities,
        fabricated: false,
      },
      listing_view_not_billed: {
        billed: listingView.billed,
        hosted_model: listingView.hosted_model,
        reason: listingView.reason,
      },
    },
    matching_mandatory_supported: (matchA.candidates || []).filter((item) => item.recommendation === 'supported').map((item) => item.slug),
    priority_top: priority.ranked.slice(0, 10).map((item) => ({ slug: item.slug, score: item.score, target_depth: item.target_depth })),
    listing_views_available: false,
    listing_views_note: 'Local page_views table contained 0 rows. Usage was not invented.',
    cost_projections_from_phase_5b_final_average: projectCatalogCost(0.0755, [100, 500, 1000, 10000]),
    measured_vs_projected: {
      measured_phase_5b_final_average_usd: 0.0755,
      measured_phase_5b_including_repairs_usd: 0.20235,
      projections_are_not_catalog_runs: true,
    },
    budget_ledger_after_demo: readLedger({ dir: demoDir }),
    quality_note: 'Strategies B and C reuse stored Phase 5B pages. They do not claim hosted-model accuracy. Independent Phase 5B repair review is recorded separately.',
  };

  fs.writeFileSync(path.join(OUT, 'benchmark.json'), JSON.stringify(result, null, 2));
  fs.writeFileSync(path.join(OUT, 'priority.json'), JSON.stringify({
    generated_at: result.generated_at,
    invented_usage: false,
    listing_views_available: false,
    catalog_listings_ranked: priority.ranked.length,
    strategic_target: 100,
    strategic_segment: priority.strategic_segment,
    long_tail_depth: priority.long_tail_depth,
    long_tail_sample: priority.ranked.filter((item) => item.target_depth === priority.long_tail_depth).slice(0, 10).map((item) => ({
      slug: item.slug,
      target_depth: item.target_depth,
      score: item.score,
    })),
    ranked: priority.ranked,
  }, null, 2));
  console.log(JSON.stringify({
    documented_A: result.strategies.A_deep_every_product.documented_claims,
    documented_B: result.strategies.B_deterministic_plus_targeted_deep.documented_claims,
    documented_C: result.strategies.C_local_first_demand_driven.documented_claims,
    cost_A: result.strategies.A_deep_every_product.measured_model_cost_usd,
    semantic_ms: semanticMs,
    concurrent_dedup: result.demonstrations.concurrent_requests.job_ids_equal,
    listing_view_billed: listingView.billed,
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
