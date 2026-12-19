'use strict';

// Structural score only. A total of 85 here is not release approval.
// node scripts/verify-assessment-release.js is the approval gate.
const WEIGHTS = {
  personalization: 15,
  opportunity: 15,
  evidence: 20,
  pricing: 15,
  financial: 10,
  actionability: 15,
  presentation: 10,
};

function evaluateReport(report) {
  const critical = [];
  if (!report || report.schema_version !== 2) critical.push('schema');
  for (const bundle of report?.research || []) {
    for (const vendor of bundle.vendors) {
      if (vendor.price != null) critical.push(`price:${vendor.slug}`);
      if (!vendor.claims.length && !vendor.docs_url) critical.push(`source:${vendor.slug}`);
    }
    for (const extra of bundle.also_listed || []) {
      if (extra.state === 'verified_documentation') critical.push(`unverified_promoted:${extra.slug}`);
    }
  }
  for (const item of report?.finance || []) {
    if (item.guaranteed !== false) critical.push(`guaranteed:${item.opportunity_id}`);
    if (item.payback_months != null) critical.push(`payback:${item.opportunity_id}`);
    if (item.combined != null) critical.push(`combined:${item.opportunity_id}`);
    if (item.setup && item.setup.status === 'unknown' && item.setup.amount_usd === 0) critical.push('zero_setup');
  }
  for (const design of report?.designs || []) {
    const chosen = design.paths.find((item) => item.id === design.recommended);
    if (chosen && (chosen.status === 'blocked' || chosen.status === 'not_fit')) critical.push(`bad_recommendation:${design.opportunity_id}`);
    if (design.blocker && design.recommended === 'mcp_agent') critical.push(`blocked_agent:${design.opportunity_id}`);
  }
  const scores = {
    personalization: report?.profile?.workflows?.length && report.profile.company_name ? 12 : 4,
    opportunity: boundedOpportunities(report) ? 12 : 5,
    evidence: (report?.research || []).every((bundle) => bundle.vendors.every((vendor) => vendor.claims.length)) ? 14 : 8,
    pricing: 6,
    financial: (report?.finance || []).every((item) => item.guaranteed === false && item.payback_months == null) ? 8 : 2,
    actionability: (report?.plans || []).every((plan) => plan.steps.length >= 3 && plan.prompt && plan.role) ? 11 : 4,
    presentation: report?.markdown?.includes('## Executive overview') ? 7 : 3,
  };
  for (const [key, cap] of Object.entries(WEIGHTS)) {
    if (scores[key] > cap) scores[key] = cap;
  }
  const total = Object.values(scores).reduce((sum, value) => sum + value, 0);
  return {
    scores,
    weights: WEIGHTS,
    total,
    critical,
    bar: 85,
    passes: critical.length === 0 && total >= 85,
  };
}

function boundedOpportunities(report) {
  const items = report?.opportunities || [];
  return items.length <= 12 && items.every((item) => ['confirmed', 'discovered', 'strategic'].includes(item.kind));
}

module.exports = { evaluateReport, WEIGHTS };
