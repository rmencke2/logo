'use strict';

const { SCHEMA_VERSION, asArray } = require('./contract');

function customerFacts(profile) {
  return {
    company_name: profile.company_name,
    industry: profile.industry,
    people: profile.people,
    region: profile.region,
    stack: (profile.stack || []).map((item) => item.name),
    technical: profile.technical,
    budget_monthly_usd: profile.budget_monthly_usd,
    horizon_days: profile.horizon_days,
    workflows: profile.workflows,
    forbidden: profile.forbidden,
    goals: profile.goals,
    residency_required: profile.residency_required || null,
    synthetic: profile.synthetic === true,
  };
}

function composePlaybook({ authored, profile, opportunity, finance, clarification, evidence }) {
  const record = {
    ...(authored || {}),
    schema_version: SCHEMA_VERSION,
    company_name: profile.company_name,
    opportunity_id: opportunity.id,
    synthetic_profile: profile.synthetic === true,
    customer_facts: customerFacts(profile),
    finance,
    clarification_questions: clarification.questions,
    conditional_branches: asArray(authored?.conditional_branches).length
      ? authored.conditional_branches
      : clarification.conditional_branches,
    purchase_authorized: false,
    verified_ready: false,
    preferred_product: authored?.preferred_product || null,
    commercial_release_approved: false,
    customer_deliverable: false,
    generated_at: new Date().toISOString(),
    evidence_reused_pages: evidence.reused_pages || 0,
  };
  if (record.recommendation_status === 'verified_ready') {
    record.recommendation_status = 'promising_conditional';
  }
  if (record.preferred_product && record.recommendation_status !== 'verified_ready') {
    record.preferred_product = null;
  }
  if (!record.evidence_ledger || !record.evidence_ledger.length) {
    record.evidence_ledger = (evidence.pages || []).slice(0, 12).map((page, index) => ({
      id: `src-${index + 1}`,
      url: page.url,
      claim: page.name || page.question || 'Official page retrieved',
      retrieved_at: page.retrieved_at || null,
      verification_status: 'documentation_retrieved',
    }));
  }
  record.outstanding_decisions = asArray(record.outstanding_decisions);
  for (const item of evidence.unresolved || []) {
    if (!record.outstanding_decisions.some((decision) => decision.id === item.id)) {
      record.outstanding_decisions.push({
        id: item.id,
        decision: item.question,
        owner: 'customer_or_vendor',
        validation: item.validation || item.reason,
      });
    }
  }
  return record;
}

module.exports = { composePlaybook, customerFacts };
