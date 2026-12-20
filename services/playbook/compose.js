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

function asList(value) {
  if (Array.isArray(value)) return value;
  if (value == null || value === '') return [];
  if (typeof value === 'object') return [value];
  return [value];
}

const STATUS_ALIASES = Object.freeze({
  conditional: 'promising_conditional',
  conditional_plan: 'promising_conditional',
  promising: 'promising_conditional',
});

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
  if (STATUS_ALIASES[record.recommendation_status]) {
    record.recommendation_status = STATUS_ALIASES[record.recommendation_status];
  }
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
  record.hypotheses_and_assumptions = asList(record.hypotheses_and_assumptions);
  record.alternatives = asList(record.alternatives);
  record.capability_requirements = asList(record.capability_requirements);
  record.product_comparisons = asList(record.product_comparisons);
  record.implementation_checklist = asList(record.implementation_checklist);
  record.pilot_test_suite = asList(record.pilot_test_suite);
  record.roadmap = asList(record.roadmap);
  record.evidence_ledger = asList(record.evidence_ledger);
  record.outstanding_decisions = asList(record.outstanding_decisions);
  const publishedExtracts = [];
  for (const page of evidence.pages || []) {
    if (!/pricing/i.test(page.url || '')) continue;
    const text = String(page.excerpt || '');
    const plans = [...text.matchAll(/([A-Za-z][A-Za-z ]{1,30})\s+(\d+)\s+credits per month[\s\S]{0,80}?\$\s*([0-9]+(?:\.[0-9]+)?)\s*per month/gi)];
    for (const match of plans) {
      publishedExtracts.push({
        source_url: page.url,
        plan: match[1].trim(),
        credits: Number(match[2]),
        monthly_usd: Number(match[3]),
        status: 'published_page_reference_not_a_contract',
      });
    }
  }
  if (publishedExtracts.length) {
    record.commercial_information = {
      ...(record.commercial_information && typeof record.commercial_information === 'object' ? record.commercial_information : { note: record.commercial_information }),
      published_plan_extracts: publishedExtracts,
    };
  }
  record.conditional_branches = asList(record.conditional_branches);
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
