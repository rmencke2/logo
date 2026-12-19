'use strict';

const { sponsoredEnrichmentEnabled } = require('./flags');
const { liveBillingEnabled } = require('../commercialFlags');

const REQUEST_TYPES = Object.freeze({
  vendor_submission_standard: {
    id: 'vendor_submission_standard',
    paid: false,
    deliverable: 'Level 2 deterministic enrichment of a valid submission.',
    ranking_effect: 'none',
    verification_effect: 'none',
  },
  vendor_funded_deep: {
    id: 'vendor_funded_deep',
    paid: true,
    deliverable: 'Level 3 documentation research for the named product, with evidence and unknowns.',
    ranking_effect: 'none',
    verification_effect: 'none',
  },
  customer_requested_research: {
    id: 'customer_requested_research',
    paid: true,
    deliverable: 'On-demand research for capabilities named in the request.',
    ranking_effect: 'none',
    verification_effect: 'none',
  },
  vendor_refresh_recurring: {
    id: 'vendor_refresh_recurring',
    paid: true,
    deliverable: 'Scheduled refresh of commercial and technical documentation for one product.',
    ranking_effect: 'none',
    verification_effect: 'none',
  },
  vendor_intelligence_dashboard: {
    id: 'vendor_intelligence_dashboard',
    paid: true,
    deliverable: 'Read-only view of stored intelligence, gaps, and refresh status.',
    ranking_effect: 'none',
    verification_effect: 'none',
  },
});

const ENTITLEMENTS = Object.freeze({
  standard_submission_enrichment: { request_type: 'vendor_submission_standard', paid: false },
  vendor_deep_research: { request_type: 'vendor_funded_deep', paid: true },
  customer_product_research: { request_type: 'customer_requested_research', paid: true },
  vendor_intelligence_refresh: { request_type: 'vendor_refresh_recurring', paid: true },
  vendor_intelligence_dashboard: { request_type: 'vendor_intelligence_dashboard', paid: true },
});

function sponsorshipDisclosure(requestType) {
  const spec = REQUEST_TYPES[requestType];
  if (!spec) return null;
  if (!spec.paid) {
    return 'Standard submission enrichment is unpaid. It does not change ranking or verification.';
  }
  return 'This research was requested under a paid intelligence product. Payment does not buy a recommendation, ranking, verified status, or assessment inclusion.';
}

function evaluateSponsoredRequest(input = {}) {
  const flags = {
    sponsored_enrichment: sponsoredEnrichmentEnabled(),
    live_billing: liveBillingEnabled(),
  };
  const spec = REQUEST_TYPES[input.request_type];
  if (!spec) {
    return { accepted: false, reason: 'unknown_request_type', flags, ranking_boost: 0, verified_status_granted: false };
  }
  if (spec.paid && !flags.sponsored_enrichment) {
    return {
      accepted: false,
      reason: 'sponsored_enrichment_disabled',
      flags,
      ranking_boost: 0,
      verified_status_granted: false,
      recommendation_guaranteed: false,
      assessment_inclusion_guaranteed: false,
    };
  }
  if (spec.paid && flags.live_billing) {
    return {
      accepted: false,
      reason: 'live_billing_not_authorized_for_this_phase',
      flags,
      ranking_boost: 0,
      verified_status_granted: false,
    };
  }
  return {
    accepted: true,
    request_type: spec.id,
    paid: spec.paid,
    deliverable: spec.deliverable,
    incomplete_research: 'If documentation cannot be retrieved or a claim cannot be evidenced, the deliverable reports unknowns. It does not invent capabilities or prices.',
    refund_or_remediation: spec.paid
      ? 'If paid research cannot produce the purchased evidence pack, remediate with a retry or refund according to a later owner-approved billing policy. Live billing is off.'
      : 'Unpaid submissions are retried asynchronously and do not create a charge.',
    disclosure: sponsorshipDisclosure(spec.id),
    ranking_boost: 0,
    organic_eligibility_unchanged: true,
    verified_status_granted: false,
    recommendation_guaranteed: false,
    assessment_inclusion_guaranteed: false,
    fabricated_capabilities: false,
    flags,
    live_charge: false,
  };
}

function applySponsorshipToScore(score) {
  return {
    score,
    sponsorship_boost: 0,
    note: 'Organic ranking never depends on payment.',
  };
}

module.exports = {
  REQUEST_TYPES,
  ENTITLEMENTS,
  sponsorshipDisclosure,
  evaluateSponsoredRequest,
  applySponsorshipToScore,
};
