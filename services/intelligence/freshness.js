'use strict';

const COMMERCIAL_KINDS = new Set(['pricing', 'segment']);
const TECHNICAL_KINDS = new Set(['capability', 'operation', 'permission', 'integration', 'security', 'implementation', 'limitation']);

const DEFAULT_TTL_DAYS = Object.freeze({
  commercial: 14,
  technical: 30,
  identity: 90,
  documentation: 30,
});

function ageDays(iso, now = Date.now()) {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return null;
  return (now - then) / (24 * 60 * 60 * 1000);
}

function ttlForClaim(claim, policy = DEFAULT_TTL_DAYS) {
  if (claim.refresh_days) return Number(claim.refresh_days);
  if (COMMERCIAL_KINDS.has(claim.kind)) return policy.commercial;
  if (claim.kind === 'identity') return policy.identity;
  if (TECHNICAL_KINDS.has(claim.kind)) return policy.technical;
  return policy.documentation;
}

function evaluateClaimFreshness(claim, now = Date.now(), policy = DEFAULT_TTL_DAYS) {
  const age = ageDays(claim.retrieved_at, now);
  const ttl = ttlForClaim(claim, policy);
  if (age == null) {
    return { fresh: false, stale: true, age_days: null, ttl_days: ttl, reason: 'missing_retrieval_time' };
  }
  const stale = age > ttl;
  return {
    fresh: !stale,
    stale,
    age_days: Math.round(age * 100) / 100,
    ttl_days: ttl,
    reason: stale ? 'ttl_exceeded' : 'within_ttl',
  };
}

function evaluateRecordFreshness(record, now = Date.now(), policy = DEFAULT_TTL_DAYS) {
  const retrieved = (record?.sources || [])
    .map((source) => source.retrieved_at)
    .filter(Boolean)
    .sort()
    .pop() || record?.stored_at || null;
  const claims = (record?.claims || []).map((claim) => ({
    id: claim.id,
    kind: claim.kind,
    ...evaluateClaimFreshness(claim, now, policy),
  }));
  const staleClaims = claims.filter((item) => item.stale);
  const commercialStale = staleClaims.filter((item) => COMMERCIAL_KINDS.has(item.kind));
  const recordAge = ageDays(retrieved, now);
  return {
    retrieved_at: retrieved,
    age_days: recordAge == null ? null : Math.round(recordAge * 100) / 100,
    fresh: staleClaims.length === 0 && recordAge != null && recordAge <= policy.documentation,
    stale_claim_count: staleClaims.length,
    commercial_stale_count: commercialStale.length,
    claims,
    refresh_needed: staleClaims.length > 0 || recordAge == null || recordAge > policy.documentation,
    commercial_refresh_needed: commercialStale.length > 0,
  };
}

module.exports = {
  DEFAULT_TTL_DAYS,
  COMMERCIAL_KINDS,
  TECHNICAL_KINDS,
  ageDays,
  ttlForClaim,
  evaluateClaimFreshness,
  evaluateRecordFreshness,
};
