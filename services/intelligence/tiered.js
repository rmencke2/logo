'use strict';

const { identityFromListing, validateUrls, enrichListing } = require('./pipeline');
const { discoverDocumentation } = require('./discover');
const { extractDeepClaims } = require('./deepExtract');
const { persistRecord, currentRecord, readStore } = require('./store');
const { vendorDeclaredToolClaims, documentationClaims, detectConflicts } = require('./extract');
const { buildProfile } = require('./profile');

function mergeClaims(base, extra) {
  const seen = new Set(base.map((claim) => `${claim.kind}|${claim.text}|${claim.source_url}|${claim.excerpt}`));
  const merged = [...base];
  for (const claim of extra) {
    const key = `${claim.kind}|${claim.text}|${claim.source_url}|${claim.excerpt}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(claim);
  }
  return merged;
}

async function enrichTier1(listing, options = {}) {
  const record = await enrichListing(listing, { ...options, persist: false });
  record.tier = 1;
  record.extraction_method = 'deterministic';
  if (options.persist !== false) return persistRecord(record, options);
  return record;
}

async function enrichTier2(listing, options = {}) {
  const started = Date.now();
  const store = options.dir || options.records ? readStore(options) : null;
  const previous = options.tier1Record
    || (store ? currentRecord(store, listing.subject_type, listing.slug) : null);
  const urls = previous?.urls || await validateUrls(listing);
  const identity = previous?.identity || identityFromListing(listing);
  const retrievedAt = new Date().toISOString();
  const declared = previous?.claims?.filter((claim) => claim.verification_status === 'vendor_declared')
    || vendorDeclaredToolClaims(listing, retrievedAt);

  const discovered = options.skipFetch
    ? { pages: options.pages || [], failures: [{ reason: 'fetch_skipped' }], discovered: [], latency_ms: 0 }
    : await discoverDocumentation(listing, options);

  const tier1Documented = discovered.pages.flatMap((page) => documentationClaims(listing, page));
  const extracted = await extractDeepClaims(listing, discovered.pages, {
    provider: options.provider,
    model: options.model,
    maxTokens: options.maxTokens,
    timeoutMs: options.timeoutMs,
    reasoningEffort: options.reasoningEffort,
    tier1Claims: [...declared, ...tier1Documented, ...(previous?.claims || [])],
  });

  const claims = mergeClaims([...declared, ...tier1Documented], extracted.claims).filter((claim) => {
    try {
      require('./schema').assertClaim(claim);
      return true;
    } catch {
      extracted.rejected.push({ claim, errors: ['invalid_claim'] });
      return false;
    }
  });
  const conflicts = detectConflicts(claims);
  const reviews = [];
  if (!discovered.pages.length) {
    reviews.push({
      subject_id: listing.slug,
      reason: 'documentation_unretrieved',
      detail: discovered.failures[0]?.detail || 'No documentation page was retrieved.',
    });
  }
  if (extracted.rejected.length) {
    reviews.push({
      subject_id: listing.slug,
      reason: 'rejected_unsupported_claims',
      detail: `${extracted.rejected.length} extracted claims failed evidence validation.`,
    });
  }
  const prices = claims.filter((claim) => claim.kind === 'pricing');
  if (!prices.length) {
    reviews.push({
      subject_id: listing.slug,
      reason: 'pricing_unverified',
      detail: 'No applicable commercial plan was verified from retrieved pages.',
    });
  } else if (prices.some((claim) => !claim.plan || claim.plan === 'unknown' || claim.geography === 'unspecified')) {
    reviews.push({
      subject_id: listing.slug,
      reason: 'pricing_applicability',
      detail: 'A published price was found without a confirmed plan, geography, or customer type.',
    });
  }

  const record = {
    subject_type: listing.subject_type,
    subject_id: listing.slug,
    listing_slug: listing.slug,
    protocol: listing.protocol,
    identity,
    urls,
    sources: discovered.pages.map((page) => ({
      url: page.url,
      retrieved_at: page.retrieved_at,
      bytes: page.bytes,
      role: page.role,
      excerpt: String(page.text || '').slice(0, 500),
    })),
    pages: discovered.pages.map((page) => ({
      url: page.url,
      role: page.role,
      retrieved_at: page.retrieved_at,
      text: String(page.text || '').slice(0, 40000),
    })),
    claims,
    conflicts,
    reviews,
    unknowns: extracted.unknowns,
    rejected_claims: extracted.rejected.map((item) => ({
      text: item.claim?.text || null,
      errors: item.errors,
      source_url: item.claim?.source_url || null,
    })),
    pricing_status: prices.length
      ? (prices.some((claim) => !claim.plan || claim.plan === 'unknown') ? 'published_applicability_unknown' : 'published_on_page')
      : 'unknown',
    fetch_failures: discovered.failures,
    discovered: discovered.discovered,
    extraction_method: extracted.model.used ? 'tier2_model' : 'tier2_deterministic_fallback',
    model_cost_usd: extracted.model.cost_usd || 0,
    model: extracted.model,
    latency_ms: Date.now() - started,
    retrieval_latency_ms: discovered.latency_ms,
    freshness_days: 30,
    tier: 2,
    reused_tier1: Boolean(previous),
  };
  record.profile = buildProfile(record);
  if (options.persist !== false) {
    const stored = { ...record };
    delete stored.pages;
    delete stored.profile;
    const saved = persistRecord(stored, options);
    return { ...saved, pages: record.pages, profile: record.profile };
  }
  return record;
}

module.exports = {
  enrichTier1,
  enrichTier2,
  mergeClaims,
};
