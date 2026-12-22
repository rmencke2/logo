'use strict';

const fs = require('fs');
const path = require('path');
const { latestRecords } = require('./store');
const { inferDepth } = require('./depth');
const { evaluateRecordFreshness } = require('./freshness');
const { scoreCandidate } = require('./prioritize');

const DEFAULT_POLICY = Object.freeze({
  strategic_target: 100,
  long_tail_max_depth: 2,
  strategic_depth: 3,
  weights: {
    listing_views: 0.1,
    discovery_searches: 0.05,
    assessment_usage: 0.25,
    explicit_requests: 0.15,
    capability_relevance: 0.15,
    documentation_freshness: 0.05,
    vendor_submissions: 0.05,
    intelligence_gaps: 0.15,
    sponsored_requests: 0.0,
    maintenance: 0.05,
  },
});

function signal(value, available, source) {
  return {
    value: available ? value : null,
    available: Boolean(available),
    source,
    invented: false,
  };
}

function loadTop100(root) {
  const file = path.join(root, 'data', 'mcp-business-top100.json');
  if (!fs.existsSync(file)) return [];
  return (JSON.parse(fs.readFileSync(file, 'utf8')).items || []).filter((item) => item.slug);
}

function assessmentSlugs(root) {
  const file = path.join(root, 'data', 'intelligence', 'business-library.json');
  const matchingDir = path.join(root, 'data', 'intelligence', 'matching-5b');
  const slugs = new Set();
  if (fs.existsSync(matchingDir)) {
    for (const name of fs.readdirSync(matchingDir)) {
      if (!name.endsWith('.json') || name === 'comparison.json') continue;
      const data = JSON.parse(fs.readFileSync(path.join(matchingDir, name), 'utf8'));
      for (const row of data.candidates || data.matches || []) {
        if (row.slug) slugs.add(row.slug);
      }
      for (const process of data.processes || data.rows || []) {
        for (const row of process.candidates || []) {
          if (row.slug && row.slug !== 'manual-process') slugs.add(row.slug);
        }
      }
    }
  }
  if (fs.existsSync(file)) {
    // Business library names processes, not live customer demand.
  }
  return slugs;
}

function collectSignals(listing, context = {}) {
  const slug = listing.slug;
  const viewsAvailable = context.listing_views_available === true;
  const views = viewsAvailable ? Number(context.listing_views?.[slug] || 0) : null;
  const submissionsAvailable = context.vendor_submissions_available === true;
  const submissions = submissionsAvailable ? Number(context.vendor_submissions?.[slug] || 0) : null;
  const assessmentUsed = context.assessment_slugs ? context.assessment_slugs.has(slug) : false;
  const top100 = context.top100_slugs ? context.top100_slugs.has(slug) : false;
  const record = context.records_by_slug ? context.records_by_slug.get(slug) : null;
  const freshness = record ? evaluateRecordFreshness(record) : { refresh_needed: true, commercial_stale_count: 0 };
  const documented = (record?.claims || []).filter((claim) => claim.verification_status === 'documentation_supported').length;
  const gaps = record ? Math.max(0, 1 - Math.min(1, documented / 8)) : 1;
  return {
    listing_views: signal(views, viewsAvailable, viewsAvailable ? 'page_views' : 'unavailable'),
    discovery_searches: signal(null, false, 'unavailable'),
    assessment_usage: signal(assessmentUsed ? 1 : 0, true, 'phase_5b_matching_and_sample_businesses'),
    explicit_requests: signal(Number(context.explicit_requests?.[slug] || 0), context.explicit_requests_available === true, context.explicit_requests_available ? 'request_log' : 'unavailable'),
    capability_relevance: signal(top100 || assessmentUsed ? 1 : 0.2, true, 'business_top100_or_assessment_stack'),
    documentation_freshness: signal(freshness.refresh_needed ? 1 : 0, Boolean(record), record ? 'intelligence_store' : 'no_record'),
    vendor_submissions: signal(submissions, submissionsAvailable, submissionsAvailable ? 'submission_files' : 'unavailable'),
    intelligence_gaps: signal(gaps, true, 'stored_documentation_supported_claims'),
    sponsored_requests: signal(0, true, 'no_sponsored_requests_recorded'),
    maintenance: signal(listing.official ? 0.2 : 0, true, 'catalog_official_flag'),
    current_depth: inferDepth(record),
    top100,
  };
}

function scoreSignals(signals, policy = DEFAULT_POLICY) {
  const weights = policy.weights || DEFAULT_POLICY.weights;
  let score = 0;
  const used = [];
  const skipped = [];
  for (const [key, weight] of Object.entries(weights)) {
    const item = signals[key];
    if (!item || item.available !== true || item.value == null) {
      skipped.push(key);
      continue;
    }
    const numeric = Number(item.value) || 0;
    const normalized = key === 'listing_views' ? Math.min(1, numeric / 100) : Math.min(1, numeric);
    score += normalized * weight;
    used.push(key);
  }
  const legacy = scoreCandidate({
    assessment_relevance: signals.assessment_usage?.value || 0,
    customer_demand: signals.explicit_requests?.available ? signals.explicit_requests.value : 0,
    popularity: signals.listing_views?.available ? Math.min(1, (signals.listing_views.value || 0) / 100) : null,
    documentation_completeness: 1 - (signals.intelligence_gaps?.value || 0),
    missing_capability_importance: signals.intelligence_gaps?.value || 0,
    freshness_days: signals.documentation_freshness?.value ? 31 : 0,
  });
  return {
    score: Math.round(score * 1000) / 1000,
    legacy_score: legacy,
    used_signals: used,
    skipped_unavailable_signals: skipped,
  };
}

function targetDepth(signals, policy = DEFAULT_POLICY) {
  if (signals.top100 || (signals.assessment_usage && signals.assessment_usage.value)) {
    return policy.strategic_depth;
  }
  return policy.long_tail_max_depth;
}

function rankCandidates(listings, context = {}, policy = DEFAULT_POLICY) {
  const ranked = listings.map((listing) => {
    const signals = collectSignals(listing, context);
    const scored = scoreSignals(signals, policy);
    return {
      slug: listing.slug,
      name: listing.name,
      score: scored.score,
      target_depth: targetDepth(signals, policy),
      current_depth: signals.current_depth,
      signals,
      used_signals: scored.used_signals,
      skipped_unavailable_signals: scored.skipped_unavailable_signals,
    };
  }).sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug));
  const strategic = ranked.filter((item) => item.target_depth >= policy.strategic_depth).slice(0, policy.strategic_target);
  return {
    policy,
    ranked,
    strategic_segment: strategic.map((item) => item.slug),
    long_tail_depth: policy.long_tail_max_depth,
    invented_usage: false,
  };
}

function buildPriorityContext(options = {}) {
  const root = options.root || path.join(__dirname, '..', '..');
  const records = options.records || latestRecords(options);
  const recordsBySlug = new Map(records.map((record) => [record.listing_slug || record.subject_id, record]));
  const top100 = loadTop100(root);
  return {
    records_by_slug: recordsBySlug,
    top100_slugs: new Set(top100.map((item) => item.slug)),
    assessment_slugs: options.assessment_slugs || assessmentSlugs(root),
    listing_views_available: options.listing_views_available === true,
    listing_views: options.listing_views || {},
    vendor_submissions_available: options.vendor_submissions_available === true,
    vendor_submissions: options.vendor_submissions || {},
    explicit_requests_available: options.explicit_requests_available === true,
    explicit_requests: options.explicit_requests || {},
  };
}

module.exports = {
  DEFAULT_POLICY,
  collectSignals,
  scoreSignals,
  targetDepth,
  rankCandidates,
  buildPriorityContext,
  loadTop100,
};
