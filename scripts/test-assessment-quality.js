'use strict';

const assert = require('node:assert/strict');
const { checkReport, checkRenderedParity } = require('../services/assessmentEngine/quality');

function passingReport() {
  const markdown = [
    '# Example Books',
    '## Executive overview',
    'Example Books is a 10-person bookkeeping practice. One person retypes supplier bills. This is a structural fixture for the quality gate, not a customer report.',
    '## Readiness',
    'Business 2 of 3. No blocker is hidden.',
    '## Opportunities',
    '### Draft supplier bills',
    'Class: confirmed.',
    '## Recommendations',
    'Keep the ledger. A person posts.',
    '## Workflow',
    'The graph below is the workflow.',
    '## Financial model',
    'Weekly labor is $90. The price scenario is labeled as an assumption.',
    '## Roadmap',
    'Fourteen days.',
    '## Implementation playbook',
    'Six steps follow.',
    '## Security and privacy',
    'No automated posting.',
    '## Sources',
    'A fetched page, dated.',
  ].join('\n');
  return {
    methodology: { model_called: true, degraded_fallback: false },
    markdown,
    profile: {
      forbidden: ['auto_post_ledger'],
      workflows: [{ id: 'supplier-bills', people: 1, hours_per_week: 2, hourly_rate_usd: 45, hours_are_total: true }],
    },
    opportunities: [{ id: 'supplier-bills', title: 'Draft supplier bills' }],
    workflows: [{
      id: 'supplier-bills',
      nodes: [
        { id: 'n1', role: 'trigger', label: 'A supplier bill arrives by email' },
        { id: 'n2', role: 'action', label: 'Read the supplier bill. Do not create a sales invoice.' },
        { id: 'n3', role: 'decision', label: 'Is this a supplier bill, a sales invoice, or a paid expense?' },
        { id: 'n4', role: 'approval', label: 'The bookkeeper posts the supplier bill' },
        { id: 'n5', role: 'exception', label: 'A paid expense is filed and not posted as a bill' },
        { id: 'n6', role: 'outcome', label: 'The supplier bill is posted by a person' },
      ],
      edges: [
        { from: 'n1', to: 'n2' },
        { from: 'n2', to: 'n3' },
        { from: 'n3', to: 'n4' },
        { from: 'n3', to: 'n5' },
        { from: 'n5', to: 'n6' },
      ],
    }],
    plans: [{ opportunity_id: 'supplier-bills', steps: ['a', 'b', 'c', 'd', 'e', 'f'].map((id, index) => `Step ${index + 1} for the bookkeeper on item ${id}, with a check.`) }],
    research: [{
      vendors: [{ slug: 'example', name: 'Example', price: null, pricing_scenario: { status: 'assumption', low_usd: 20, high_usd: 80, note: 'Not a verified price.' }, claims: [] }],
      tool_policy: { allow: [{ slug: 'example', name: 'list_invoices' }] },
    }],
    finance: [{ opportunity_id: 'supplier-bills', pools: [{ id: 'supplier-bills', weekly_usd: 90 }] }],
  };
}

function main() {
  const good = checkReport(passingReport());
  assert.equal(good.acceptable, true, JSON.stringify(good.failures));

  const broken = passingReport();
  broken.finance[0].pools[0].weekly_usd = 10;
  const math = checkReport(broken);
  assert.ok(math.failures.some((item) => item.code === 'finance_mismatch'));

  const posted = passingReport();
  posted.research[0].tool_policy.allow.push({ slug: 'quickbooks', name: 'create_invoice' });
  const constraint = checkReport(posted);
  assert.ok(constraint.failures.some((item) => item.code === 'constraint_violation'));

  const invented = passingReport();
  invented.research[0].vendors[0].price = 49;
  const price = checkReport(invented);
  assert.ok(price.failures.some((item) => item.code === 'unsupported_price'));

  const noReject = passingReport();
  noReject.workflows[0].edges = noReject.workflows[0].edges.filter((edge) => edge.to !== 'n5');
  const rejected = checkReport(noReject);
  assert.ok(rejected.failures.some((item) => item.detail.includes('no reject path')));

  const rendered = passingReport();
  rendered.company_name = 'Example Books';
  const parity = checkRenderedParity(rendered, `${rendered.markdown}\nExample Books\nDraft supplier bills`);
  assert.equal(parity.ok, true, JSON.stringify(parity.failures));
  const placeholder = checkRenderedParity(rendered, 'Now: a person, existing system');
  assert.ok(placeholder.failures.some((item) => item.code === 'rendered_generic_workflow'));

  console.log('assessment-quality rules ok');
}

main();
