'use strict';

const { latestRecords } = require('./store');
const { verifiedLike } = require('./schema');

function pagesFromRecord(record) {
  return (record.sources || []).map((source) => ({
    url: source.url,
    retrieved_at: source.retrieved_at,
    excerpt: source.excerpt,
    evidence_status: 'fetched_page',
    from_intelligence_store: true,
    listing_slug: record.listing_slug,
  }));
}

function lookupStoredIntelligence(profile, opportunities, options = {}) {
  const records = latestRecords(options);
  const stack = new Set((profile.stack || []).map((item) => item.slug).filter(Boolean));
  const relevant = records.filter((record) => stack.has(record.listing_slug) || stack.has(record.subject_id));
  return (opportunities || []).map((opportunity) => {
    const pages = relevant.flatMap(pagesFromRecord);
    const claims = relevant.flatMap((record) => (record.claims || []).filter((claim) => verifiedLike(claim.verification_status)));
    return {
      opportunity_id: opportunity.id,
      source: 'intelligence_store',
      pages,
      claims: claims.map((claim) => ({
        id: claim.id,
        text: claim.text,
        capability_ids: claim.capability_ids,
        source_url: claim.source_url,
        retrieved_at: claim.retrieved_at,
        verification_status: claim.verification_status,
        excerpt: claim.excerpt,
      })),
      gaps: claims.length ? [] : ['No verified stored intelligence for the current stack.'],
    };
  });
}

function mergeResearch(storedBundles, liveBundles) {
  const liveById = new Map((liveBundles || []).map((bundle) => [bundle.opportunity_id, bundle]));
  return (storedBundles || []).map((stored) => {
    const live = liveById.get(stored.opportunity_id) || { pages: [], rejected: [], outcomes: [] };
    const seen = new Set((stored.pages || []).map((page) => page.url));
    const extra = (live.pages || []).filter((page) => page.url && !seen.has(page.url));
    return {
      ...live,
      opportunity_id: stored.opportunity_id,
      pages: [...(stored.pages || []), ...extra],
      stored_intelligence: {
        page_count: (stored.pages || []).length,
        claim_count: (stored.claims || []).length,
        gaps: stored.gaps || [],
      },
    };
  });
}

function needsLiveResearch(storedBundles) {
  return (storedBundles || []).some((bundle) => (bundle.gaps || []).length || !(bundle.pages || []).length);
}

module.exports = {
  lookupStoredIntelligence,
  mergeResearch,
  needsLiveResearch,
};
