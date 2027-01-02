'use strict';

const VERIFICATION_STATUSES = Object.freeze([
  'vendor_declared',
  'documentation_supported',
  'technically_observed',
  'functionally_tested',
  'unverified',
]);

const MATCH_STATES = Object.freeze([
  'supported',
  'conditional',
  'unknown',
  'unsupported',
  'incompatible',
]);

const CLAIM_KINDS = Object.freeze([
  'identity',
  'capability',
  'operation',
  'permission',
  'pricing',
  'integration',
  'security',
  'implementation',
  'limitation',
  'segment',
]);

function isIsoDate(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function verifiedLike(status) {
  return status === 'documentation_supported'
    || status === 'technically_observed'
    || status === 'functionally_tested';
}

function validateClaim(claim) {
  const errors = [];
  if (!claim || typeof claim !== 'object') return ['Claim must be an object.'];
  if (!claim.id) errors.push('Claim id is required.');
  if (!claim.subject_type || !claim.subject_id) errors.push('Claim subject is required.');
  if (!CLAIM_KINDS.includes(claim.kind)) errors.push(`Unknown claim kind: ${claim.kind}`);
  if (!claim.text) errors.push('Claim text is required.');
  if (!VERIFICATION_STATUSES.includes(claim.verification_status)) {
    errors.push(`Unknown verification status: ${claim.verification_status}`);
  }
  if (verifiedLike(claim.verification_status)) {
    if (!claim.source_url) errors.push('A verified claim needs a source URL.');
    if (!isIsoDate(claim.retrieved_at)) errors.push('A verified claim needs a retrieval time.');
    if (!claim.verification_method) errors.push('A verified claim needs a verification method.');
    if (!claim.excerpt) errors.push('A verified claim needs supporting evidence.');
  }
  if (claim.kind === 'pricing' && claim.amount != null) {
    if (!claim.currency) errors.push('A priced claim needs a currency.');
    if (!claim.source_url) errors.push('A priced claim needs a source URL.');
  }
  if (claim.verification_status === 'vendor_declared' && claim.independent_verification === true) {
    errors.push('A vendor submission is not independent verification.');
  }
  return errors;
}

function assertClaim(claim) {
  const errors = validateClaim(claim);
  if (errors.length) {
    const error = new Error(errors.join(' '));
    error.code = 'invalid_claim';
    error.errors = errors;
    throw error;
  }
  return claim;
}

module.exports = {
  VERIFICATION_STATUSES,
  MATCH_STATES,
  CLAIM_KINDS,
  verifiedLike,
  validateClaim,
  assertClaim,
};
