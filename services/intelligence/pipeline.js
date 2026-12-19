'use strict';

const { fetchDocumentation } = require('./fetch');
const { githubRawCandidates, assertEnrichmentUrl } = require('./safety');
const { vendorDeclaredToolClaims, documentationClaims, detectConflicts } = require('./extract');
const { persistRecord } = require('./store');

const MAX_PAGES = 4;

function identityFromListing(listing) {
  let host = null;
  for (const url of [listing.docs_url, listing.canonical_url, listing.github_url]) {
    try {
      if (url) {
        host = new URL(url).hostname.replace(/^www\./, '');
        break;
      }
    } catch {
      // Keep looking.
    }
  }
  return {
    vendor: {
      id: listing.slug,
      name: listing.vendor_name || listing.name,
      host: host && host !== 'github.com' ? host : null,
    },
    product: {
      id: listing.slug,
      name: listing.product_name || listing.name,
      protocol: listing.protocol,
    },
    listing_slug: listing.slug,
    official: Boolean(listing.official),
  };
}

async function validateUrls(listing) {
  const checked = [];
  for (const field of ['docs_url', 'github_url', 'canonical_url']) {
    const value = listing[field];
    if (!value) continue;
    try {
      const safe = await assertEnrichmentUrl(value);
      checked.push({ field, url: safe.href, ok: true });
    } catch (error) {
      checked.push({ field, url: value, ok: false, reason: error.message, code: error.code || 'unsafe_url' });
    }
  }
  return checked;
}

async function retrievePages(listing, deps = {}) {
  const fetchPage = deps.fetchPage || fetchDocumentation;
  const pages = [];
  const failures = [];
  const candidates = [];
  for (const url of [listing.docs_url, listing.canonical_url, listing.github_url]) {
    if (url && !candidates.includes(url)) candidates.push(url);
    for (const raw of githubRawCandidates(url || '')) {
      if (!candidates.includes(raw)) candidates.push(raw);
    }
  }
  for (const url of candidates) {
    if (pages.length >= MAX_PAGES) break;
    try {
      const page = await fetchPage(url);
      if (page.script_shell) {
        failures.push({ url, reason: 'script_shell', detail: 'The response had no usable documentation text.' });
        continue;
      }
      if (/\/login|\/signin|sign[_-]?in/i.test(page.url || url) || /sign in to github/i.test(page.text || '')) {
        failures.push({ url: page.url || url, reason: 'signin_page' });
        continue;
      }
      if (!page.text || page.text.length < 40) {
        failures.push({ url: page.url || url, reason: 'empty_page' });
        continue;
      }
      if (pages.some((existing) => existing.text === page.text)) {
        failures.push({ url: page.url || url, reason: 'duplicate_content' });
        continue;
      }
      pages.push(page);
      for (const link of page.links || []) {
        if (pages.length + candidates.length > 12) break;
        if (!candidates.includes(link.url)) candidates.push(link.url);
      }
    } catch (error) {
      failures.push({ url, reason: error.code || 'fetch_failed', detail: error.message });
    }
  }
  return { pages, failures };
}

function queueReviews(listing, claims, conflicts, pages, failures) {
  const reviews = [];
  if (!pages.length) {
    reviews.push({
      subject_id: listing.slug,
      reason: 'documentation_unretrieved',
      detail: failures[0]?.detail || 'No documentation page was retrieved.',
    });
  }
  for (const conflict of conflicts) {
    reviews.push({
      subject_id: listing.slug,
      reason: 'listing_docs_gap',
      detail: conflict.reason,
      capability_id: conflict.capability_id,
    });
  }
  const prices = claims.filter((claim) => claim.kind === 'pricing');
  if (prices.some((claim) => claim.geography === 'unspecified' || claim.plan === 'unknown')) {
    reviews.push({
      subject_id: listing.slug,
      reason: 'pricing_applicability',
      detail: 'A published price was found without a confirmed plan, geography, or customer type.',
    });
  }
  return reviews;
}

async function enrichListing(listing, options = {}) {
  const started = Date.now();
  const retrievedAt = new Date().toISOString();
  const urls = await validateUrls(listing);
  const identity = identityFromListing(listing);
  const declared = vendorDeclaredToolClaims(listing, retrievedAt);
  const retrieved = options.skipFetch ? { pages: [], failures: [{ reason: 'fetch_skipped' }] } : await retrievePages(listing, options);
  const documented = retrieved.pages.flatMap((page) => documentationClaims(listing, page));
  const claims = [...declared, ...documented];
  const conflicts = detectConflicts(claims);
  const reviews = queueReviews(listing, claims, conflicts, retrieved.pages, retrieved.failures);
  const record = {
    subject_type: listing.subject_type,
    subject_id: listing.slug,
    listing_slug: listing.slug,
    protocol: listing.protocol,
    identity,
    urls,
    sources: retrieved.pages.map((page) => ({
      url: page.url,
      retrieved_at: page.retrieved_at,
      bytes: page.bytes,
      excerpt: String(page.text || '').slice(0, 500),
    })),
    claims,
    conflicts,
    reviews,
    pricing_status: claims.some((claim) => claim.kind === 'pricing') ? 'published_on_page' : 'unknown',
    fetch_failures: retrieved.failures,
    extraction_method: 'deterministic',
    model_cost_usd: 0,
    latency_ms: Date.now() - started,
    freshness_days: 30,
  };
  if (options.persist !== false) {
    return persistRecord(record, options);
  }
  return record;
}

async function enrichMany(listings, options = {}) {
  const results = [];
  for (const listing of listings) {
    try {
      results.push({ ok: true, slug: listing.slug, record: await enrichListing(listing, options) });
    } catch (error) {
      results.push({ ok: false, slug: listing.slug, error: error.message, code: error.code || 'enrichment_failed' });
    }
  }
  return results;
}

module.exports = {
  identityFromListing,
  validateUrls,
  retrievePages,
  enrichListing,
  enrichMany,
  MAX_PAGES,
};
