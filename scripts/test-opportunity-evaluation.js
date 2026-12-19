'use strict';

const assert = require('assert');
const { evaluateOpportunityPipeline } = require('../services/assessmentEngine/proposals');

const profile = {
  company_name: 'Sample Books',
  industry: 'accounting',
  business_model: 'Monthly books for small shops.',
  people: 8,
  region: 'US',
  technical: 'none',
  budget_monthly_usd: 200,
  goals: ['Reduce retyping of source documents'],
  forbidden: ['auto_post_ledger', 'auto_send'],
  stack: [{ name: 'QuickBooks Online', slug: 'quickbooks' }, { name: 'Gmail', slug: 'gmail' }],
  workflows: [{
    id: 'supplier-bills',
    statement: 'Staff email clients when a receipt is missing before the monthly close.',
    people: 1,
    hours_per_week: 6,
    hourly_rate_usd: 45,
    volume: 'about 80 bills a month',
    human_gate: 'A person posts every ledger row.',
  }],
};

const statement = profile.workflows[0].statement;

function hypothesis(extra) {
  return {
    objective: 'Reduce time spent before the monthly close.',
    proposal: 'Draft a follow-up and let a person send it.',
    approach: 'Draft the request in Gmail. A person sends it.',
    assumptions: ['Some source documents are missing at close.'],
    confidence: 'medium',
    validation_questions: ['How often is a source document missing?'],
    constraints: ['A person sends every email.'],
    relevance: {
      fields: ['industry', 'stack.0.name'],
      reason: 'An accounting firm using QuickBooks Online still depends on source documents arriving before the close.',
    },
    claims: [{ category: 'DISCOVERED_HYPOTHESIS' }],
    classification: 'discovered',
    ...extra,
  };
}

const confirmed = evaluateOpportunityPipeline([{
  title: 'Retype supplier bills into the ledger',
  classification: 'confirmed',
  objective: 'Reduce retyping of source documents',
  proposal: 'Suggest the bill fields and let a person post the row.',
  claims: [{ category: 'CUSTOMER_FACT', field: 'workflows.supplier-bills.statement', value: statement }],
}], profile, []);
assert.equal(confirmed.rejected.length, 0);
assert.equal(confirmed.accepted[0].classification, 'confirmed');
assert.equal(confirmed.accepted[0].fact_basis, 'CUSTOMER_FACT');
assert.equal(confirmed.accepted[0].claims[0].provenance.field, 'workflows.supplier-bills.statement');

const derived = evaluateOpportunityPipeline([{
  title: 'Weekly cost of the stated receipt chase',
  classification: 'confirmed',
  claims: [{
    category: 'DERIVED_FACT',
    workflow_id: 'supplier-bills',
    formula: 'people * hours_per_week * hourly_rate_usd',
    result: 270,
  }],
}], profile, []);
assert.equal(derived.accepted.length, 1);
assert.equal(derived.accepted[0].fact_basis, 'DERIVED_FACT');
assert.equal(derived.accepted[0].derived_result, 270);
assert.equal(derived.accepted[0].quantified, true);
assert.equal(derived.accepted[0].claims[0].provenance.formula, 'people * hours_per_week * hourly_rate_usd');

const badMath = evaluateOpportunityPipeline([{
  title: 'Weekly cost of the stated receipt chase inflated',
  claims: [{
    category: 'DERIVED_FACT',
    workflow_id: 'supplier-bills',
    formula: 'people * hours_per_week * hourly_rate_usd',
    result: 999,
  }],
}], profile, []);
assert.equal(badMath.accepted.length, 0);
assert.ok(badMath.rejected[0].reasons.some((reason) => /does not match/.test(reason)));

const discovered = evaluateOpportunityPipeline([hypothesis({
  title: 'Reduce missing-document follow-up before the close',
})], profile, []);
assert.equal(discovered.rejected.length, 0);
assert.equal(discovered.accepted[0].classification, 'discovered');
assert.equal(discovered.accepted[0].fact_basis, 'DISCOVERED_HYPOTHESIS');
assert.equal(discovered.accepted[0].quantified, false);
assert.equal(discovered.accepted[0].finance_status, 'insufficient_inputs');
assert.ok(discovered.accepted[0].id.startsWith('proposed-'));
assert.equal(discovered.accepted[0].claims.some((claim) => claim.category === 'CUSTOMER_FACT'), false);

const irrelevant = evaluateOpportunityPipeline([hypothesis({
  title: 'Open a restaurant delivery brand',
  objective: 'Sell prepared food',
  proposal: 'Launch a delivery app',
  approach: 'Build a storefront.',
  relevance: { fields: ['region'], reason: 'Every company should sell prepared food to nearby households.' },
})], profile, []);
assert.equal(irrelevant.accepted.length, 0);
assert.ok(irrelevant.rejected[0].reasons.some((reason) => /relevance|cited company/i.test(reason)));

const fabricated = evaluateOpportunityPipeline([{
  title: 'Stop refund leakage',
  classification: 'confirmed',
  proposal: 'The firm loses $18000 a month on refunds.',
  claims: [{ category: 'CUSTOMER_FACT', field: 'business_model', value: 'The firm loses $18000 a month on refunds.' }],
}], profile, []);
assert.equal(fabricated.accepted.length, 0);
assert.ok(fabricated.rejected[0].reasons.some((reason) => /does not match|amount/i.test(reason)));

const duplicate = evaluateOpportunityPipeline([{
  title: 'Draft supplier bills and let a person post them',
  classification: 'confirmed',
  claims: [{ category: 'CUSTOMER_FACT', field: 'workflows.supplier-bills.statement', value: statement }],
}], profile, []);
assert.equal(duplicate.accepted[0].status, 'merged');
assert.equal(duplicate.accepted[0].id, 'supplier-bills');
assert.equal(duplicate.stages.duplicates[0].duplicate_of, 'supplier-bills');

const blocked = evaluateOpportunityPipeline([hypothesis({
  title: 'Post supplier bills without a person',
  proposal: 'Read the bill and automatically post the ledger.',
  approach: 'Automatically post the ledger with no human review.',
})], profile, []);
assert.equal(blocked.accepted.length, 1);
assert.equal(blocked.accepted[0].classification, 'conditional');
assert.equal(blocked.accepted[0].implementation_status, 'blocked');
assert.ok(/human ledger approval/.test(blocked.accepted[0].implementation_block));
assert.equal(blocked.stages.feasibility[0].implementation_status, 'blocked');

const unpriced = evaluateOpportunityPipeline([hypothesis({
  title: 'Chase missing source documents before close',
  benefit: null,
})], profile, []);
assert.equal(unpriced.accepted[0].finance_status, 'insufficient_inputs');
assert.equal(unpriced.accepted[0].benefit, null);
assert.equal(unpriced.accepted[0].classification, 'discovered');

const external = evaluateOpportunityPipeline([hypothesis({
  title: 'Use a captured price only when a page was fetched',
  claims: [
    { category: 'DISCOVERED_HYPOTHESIS' },
    { category: 'EXTERNAL_FACT', evidence_id: 'missing' },
  ],
})], profile, [], { evidence: [] });
assert.equal(external.accepted.length, 0);
assert.ok(external.rejected[0].reasons.some((reason) => /evidence record/.test(reason)));

const externalOk = evaluateOpportunityPipeline([hypothesis({
  title: 'Cite a fetched capture product',
  claims: [
    { category: 'DISCOVERED_HYPOTHESIS' },
    { category: 'EXTERNAL_FACT', evidence_id: 'page-1' },
  ],
})], profile, [], {
  evidence: [{ id: 'page-1', url: 'https://vendor.example/pricing', evidence_status: 'fetched_page' }],
});
assert.equal(externalOk.accepted.length, 1);
assert.ok(externalOk.accepted[0].claims.some((claim) => claim.category === 'EXTERNAL_FACT'));

console.log('opportunity evaluation ok');
