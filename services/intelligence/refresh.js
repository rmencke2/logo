'use strict';

const { excerptSupported } = require('./evidence');
const { fingerprintPages, diffFingerprints, changedSections } = require('./fingerprint');
const { evaluateRecordFreshness, COMMERCIAL_KINDS } = require('./freshness');
const { persistRecord } = require('./store');
const { inferDepth } = require('./depth');

function pagesByUrl(pages) {
  return new Map((pages || []).map((page) => [page.url, page]));
}

function claimStillApplicable(claim, pages) {
  if (!claim.excerpt || !claim.source_url) {
    return claim.verification_status === 'vendor_declared';
  }
  const page = pagesByUrl(pages).get(claim.source_url)
    || (pages || []).find((item) => claim.source_url.startsWith(item.url));
  if (!page) return false;
  return excerptSupported(claim.excerpt, page.text);
}

function reuseApplicableClaims(previousClaims, pages) {
  const reused = [];
  const dropped = [];
  for (const claim of previousClaims || []) {
    if (claimStillApplicable(claim, pages)) reused.push({ ...claim, reused_from_previous_version: true });
    else dropped.push({ id: claim.id, reason: 'excerpt_no_longer_in_source', text: claim.text });
  }
  return { reused, dropped };
}

function pagesNeedingReprocess(previousPages, nextPages) {
  const diff = diffFingerprints(fingerprintPages(previousPages), fingerprintPages(nextPages));
  const changedUrls = new Set([
    ...diff.changed.map((item) => item.url),
    ...diff.added.map((item) => item.url),
  ]);
  const sections = [];
  for (const change of diff.changed) {
    const before = (previousPages || []).find((page) => page.url === change.url);
    const after = (nextPages || []).find((page) => page.url === change.url);
    sections.push({
      url: change.url,
      changed_sections: changedSections(before?.text, after?.text).length,
    });
  }
  return {
    diff,
    changed_urls: [...changedUrls],
    unchanged_urls: diff.unchanged.map((item) => item.url),
    sections,
  };
}

function refreshScope(record, options = {}) {
  const freshness = evaluateRecordFreshness(record, options.now);
  if (options.force) return { commercial: true, technical: true, reason: 'forced' };
  if (freshness.commercial_refresh_needed && freshness.stale_claim_count === freshness.commercial_stale_count) {
    return { commercial: true, technical: false, reason: 'commercial_ttl' };
  }
  if (freshness.refresh_needed) return { commercial: true, technical: true, reason: 'technical_or_record_ttl' };
  return { commercial: false, technical: false, reason: 'fresh' };
}

function applyIncrementalRefresh(previous, nextPages, extractedClaims, options = {}) {
  const previousPages = previous.pages || [];
  const plan = pagesNeedingReprocess(previousPages, nextPages);
  const unchanged = new Set(plan.unchanged_urls);
  const kept = [];
  const dropped = [];
  for (const claim of previous.claims || []) {
    if (claimStillApplicable(claim, nextPages)) {
      kept.push({
        ...claim,
        reused_from_previous_version: true,
        reused_from_unchanged_page: Boolean(claim.source_url && unchanged.has(claim.source_url)),
      });
    } else if (!claim.source_url && claim.verification_status === 'vendor_declared') {
      kept.push({ ...claim, reused_from_previous_version: true });
    } else {
      dropped.push({ id: claim.id, reason: 'source_changed_or_excerpt_missing' });
    }
  }
  const merged = [...kept];
  const seen = new Set(kept.map((claim) => `${claim.kind}|${claim.text}|${claim.source_url}|${claim.excerpt}`));
  for (const claim of extractedClaims || []) {
    const key = `${claim.kind}|${claim.text}|${claim.source_url}|${claim.excerpt}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(claim);
  }
  const record = {
    ...previous,
    pages: nextPages,
    sources: (nextPages || []).map((page) => ({
      url: page.url,
      retrieved_at: page.retrieved_at,
      bytes: page.bytes,
      role: page.role,
      excerpt: String(page.text || '').slice(0, 500),
      content_hash: fingerprintPages([page])[0].content_hash,
    })),
    claims: merged,
    fingerprints: fingerprintPages(nextPages),
    refresh: {
      at: new Date().toISOString(),
      changed_urls: plan.changed_urls,
      unchanged_urls: plan.unchanged_urls,
      reused_claims: kept.length,
      dropped_claims: dropped.length,
      commercial_only: Boolean(options.commercialOnly),
    },
    depth_level: inferDepth(previous),
    historical_version: previous.version || null,
  };
  if (options.persist !== false) {
    const stored = { ...record };
    delete stored.pages;
    return { ...persistRecord(stored, options), pages: nextPages, refresh: record.refresh, dropped };
  }
  return { ...record, dropped };
}

function commercialClaims(record) {
  return (record.claims || []).filter((claim) => COMMERCIAL_KINDS.has(claim.kind));
}

module.exports = {
  claimStillApplicable,
  reuseApplicableClaims,
  pagesNeedingReprocess,
  refreshScope,
  applyIncrementalRefresh,
  commercialClaims,
};
