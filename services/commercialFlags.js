'use strict';

/**
 * Feature flags for the commercial assessment product.
 * Defaults are off. Sponsored-placement Stripe checkout is a separate flow
 * and does not read these flags.
 * LIVE_BILLING must be explicitly enabled. A Stripe secret on its own does not.
 */

function enabled(name) {
  const raw = process.env[name];
  if (raw == null || raw === '') return false;
  const value = String(raw).trim().toLowerCase();
  return value === '1' || value === 'true' || value === 'yes' || value === 'on';
}

function commercialAssessmentsEnabled() {
  return enabled('COMMERCIAL_ASSESSMENTS');
}

function liveBillingEnabled() {
  return enabled('LIVE_BILLING');
}

module.exports = {
  commercialAssessmentsEnabled,
  liveBillingEnabled,
};
