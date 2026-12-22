'use strict';

/**
 * Intelligence feature flags. Defaults are off.
 * A hosted model key on its own does not enable spend or sponsored enrichment.
 * LIVE_BILLING is a separate commercial flag and is not read here.
 */

function enabled(name) {
  const raw = process.env[name];
  if (raw == null || raw === '') return false;
  const value = String(raw).trim().toLowerCase();
  return value === '1' || value === 'true' || value === 'yes' || value === 'on';
}

function onDemandEnrichmentEnabled() {
  return enabled('INTELLIGENCE_ON_DEMAND');
}

function hostedEnrichmentSpendEnabled() {
  return enabled('ASSESSMENT_ALLOW_MODEL_SPEND') && Boolean(process.env.ASSESSMENT_MODEL_PROVIDER);
}

function sponsoredEnrichmentEnabled() {
  return enabled('SPONSORED_ENRICHMENT');
}

function localModelEnabled() {
  return enabled('INTELLIGENCE_LOCAL_MODEL');
}

module.exports = {
  enabled,
  onDemandEnrichmentEnabled,
  hostedEnrichmentSpendEnabled,
  sponsoredEnrichmentEnabled,
  localModelEnabled,
};
