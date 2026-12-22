'use strict';

const { verifiedLike } = require('./schema');

const DEPTH_LEVELS = Object.freeze({
  1: 'basic_discovery_metadata',
  2: 'standard_structured_intelligence',
  3: 'deep_commercial_technical_implementation',
  4: 'deep_with_independent_or_functional_verification',
});

function inferDepth(record) {
  if (!record) return 1;
  if (Number.isInteger(record.depth_level) && DEPTH_LEVELS[record.depth_level]) {
    return record.depth_level;
  }
  if (record.independent_verification === true || record.functional_verification === true) return 4;
  if ((record.tier || 1) >= 2) return 3;
  if ((record.claims || []).length || (record.sources || []).length) return 2;
  return 1;
}

function depthLabel(level) {
  return DEPTH_LEVELS[level] || 'unknown';
}

function claimVerificationSummary(record) {
  const counts = {
    vendor_declared: 0,
    documentation_supported: 0,
    technically_observed: 0,
    functionally_tested: 0,
    unverified: 0,
  };
  for (const claim of record?.claims || []) {
    if (counts[claim.verification_status] != null) counts[claim.verification_status] += 1;
  }
  return counts;
}

function independentlyVerified(record) {
  return (record?.claims || []).some((claim) => (
    claim.verification_status === 'technically_observed'
    || claim.verification_status === 'functionally_tested'
    || claim.independent_verification === true
  ));
}

function depthDoesNotImplyVerification(record) {
  const depth = inferDepth(record);
  const verifiedClaims = (record?.claims || []).filter((claim) => verifiedLike(claim.verification_status));
  return {
    depth_level: depth,
    depth_label: depthLabel(depth),
    verified_claim_count: verifiedClaims.length,
    independent_or_functional: independentlyVerified(record),
    note: 'Intelligence depth is not verification status. A deep record can still contain unknown or unverified claims.',
  };
}

function meetsDepth(record, requiredDepth) {
  return inferDepth(record) >= Number(requiredDepth || 1);
}

module.exports = {
  DEPTH_LEVELS,
  inferDepth,
  depthLabel,
  claimVerificationSummary,
  independentlyVerified,
  depthDoesNotImplyVerification,
  meetsDepth,
};
