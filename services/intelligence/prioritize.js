'use strict';

function scoreCandidate(input) {
  const relevance = Number(input.assessment_relevance || 0);
  const demand = Number(input.customer_demand || 0);
  const popularity = input.popularity == null ? 0 : Number(input.popularity);
  const docs = Number(input.documentation_completeness || 0);
  const missing = Number(input.missing_capability_importance || 0);
  const verified = input.verification_status === 'documentation_supported' ? 0.2
    : input.verification_status === 'vendor_declared' ? 0.6
      : 1;
  const freshness = Number(input.freshness_days || 0) > 30 ? 0.4 : 0;
  const score = (relevance * 0.3)
    + (demand * 0.15)
    + (popularity * 0.1)
    + ((1 - docs) * 0.15)
    + (missing * 0.2)
    + (verified * 0.05)
    + freshness;
  return Math.round(score * 1000) / 1000;
}

function estimateCatalogCost(measuredPerProductUsd, counts = [100, 1000, 10000]) {
  return counts.map((count) => ({
    products: count,
    estimated_model_usd: Math.round(measuredPerProductUsd * count * 100) / 100,
    note: 'Estimate uses the measured Phase 5B pilot average. It is not a catalog run.',
  }));
}

module.exports = {
  scoreCandidate,
  estimateCatalogCost,
};
