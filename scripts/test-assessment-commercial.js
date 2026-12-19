'use strict';

const assert = require('assert');
const { validateProposals } = require('../services/assessmentEngine/proposals');
const { investigateOpportunity, publishedPrice } = require('../services/assessmentEngine/vendorResearch');
const { reconcileRecommendation, alignNarrative, narrativeConflicts } = require('../services/assessmentEngine/recommendation');
const { commercialTerms, assertNoDoubleCount } = require('../services/assessmentEngine/finance');
const { renderWorkflowSvg } = require('../services/assessmentEngine/workflowSvg');
const { premiumDocument } = require('../services/assessmentEngine/html');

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

const copied = 'Staff email clients when a receipt is missing before the monthly close.';

const discovered = validateProposals([{
  title: 'Reduce the chase for missing receipts',
  problem: 'The stated close still waits on receipts that are not in the file.',
  profile_facts: [copied],
  workflow: 'Draft the follow-up and let a person send it.',
  benefit: 'Less time on the chase, once the hours are measured.',
  capabilities: ['draft a follow-up'],
  constraints: ['A person sends every email'],
  confidence: 'hypothesis',
  classification: 'discovered',
  validation_questions: ['How many hours a week go to this chase?'],
}], profile, []);

assert.equal(discovered.rejected.length, 0);
assert.equal(discovered.accepted.length, 1);
assert.equal(discovered.accepted[0].status, 'accepted');
assert.ok(discovered.accepted[0].id.startsWith('proposed-'));
assert.equal(discovered.accepted[0].classification, 'discovered');
assert.equal(discovered.accepted[0].quantified, false);

const wrapped = validateProposals([{
  title: 'Chase missing receipts before the close',
  problem: 'The close waits on receipts the profile already describes.',
  classification: 'confirmed',
  claims: [{ category: 'CUSTOMER_FACT', field: 'workflows.supplier-bills.statement', value: `Bookkeepers said: ${copied}` }],
}], profile, []);
assert.equal(wrapped.accepted.length, 0);
assert.ok(wrapped.rejected[0].reasons.some((reason) => /does not match/.test(reason)));

const fabricated = validateProposals([{
  title: 'Stop refund leakage',
  problem: 'The firm loses $18000 a month on refunds.',
  profile_facts: ['The firm loses $18000 a month on refunds.'],
  workflow: 'Refund customers automatically.',
}], profile, []);
assert.equal(fabricated.accepted.length, 0);
assert.ok(fabricated.rejected[0].reasons.some((reason) => /does not match|amount/i.test(reason)));

const duplicate = validateProposals([{
  title: 'Draft supplier bills and let a person post them',
  problem: 'Retyping is already described.',
  profile_facts: [copied],
  workflow: 'Keep the human gate.',
}], profile, []);
assert.equal(duplicate.accepted[0].id, 'supplier-bills');
assert.equal(duplicate.accepted[0].status, 'merged');

const pageText = `${'Supplier bill capture for QuickBooks. '.repeat(40)} Plans start at $29 per month. A person reviews the draft before posting.`;
assert.equal(publishedPrice(pageText).amount, 29);
assert.equal(publishedPrice(pageText).unit, 'month');
assert.equal(publishedPrice(pageText).status, 'published_on_page');

async function main() {
  const research = await investigateOpportunity({
    id: 'supplier-bills',
    title: 'Draft supplier bills and let a person post them',
    problem: copied,
  }, profile, {
    search: async (question) => {
      if (/software/.test(question)) return [{ url: 'https://vendor.example/broken', title: 'Broken page' }];
      if (question.startsWith('QuickBooks')) {
        return [
          { url: 'https://www.northwindcapture.com/capture', title: 'Northwind Capture' },
          { url: 'https://www.northwindcapture.com/', title: 'Northwind home' },
        ];
      }
      return [];
    },
    fetchPage: async (url) => {
      if (url.endsWith('/broken')) throw new Error('timed out');
      if (url.endsWith('/')) return { url, text: 'Welcome', price: null, evidence_status: 'homepage_only' };
      return { url, text: pageText, price: publishedPrice(pageText), evidence_status: 'fetched_page' };
    },
  });
  const fetched = research.pages.find((page) => page.url.endsWith('/capture'));
  const home = research.pages.find((page) => page.evidence_status === 'homepage_only');
  assert.equal(fetched.suitable_for_recommendation, true);
  assert.equal(fetched.published_price.amount, 29);
  assert.equal(home.suitable_for_recommendation, false);
  assert.ok(research.rejected.some((item) => /timed out/.test(item.reason)));
  assert.equal(JSON.stringify(research).includes('Dext'), false);

  const design = {
    opportunity_id: 'supplier-bills',
    recommended: 'configure_existing',
    paths: [{ id: 'configure_existing', reason: 'Keep QuickBooks Online. No new system is required for a person to keep doing the work.' }],
    alternatives: [],
  };
  const accepted = reconcileRecommendation(design, {
    path: 'specialized_app',
    retain: ['QuickBooks Online'],
    consider: ['Northwind Capture'],
  }, { pages: [fetched, home] }, ['QuickBooks Online']);
  assert.equal(accepted.proposal_status, 'accepted');
  assert.equal(accepted.path, 'specialized_app');
  assert.ok(accepted.next_action.includes('Northwind Capture'));
  assert.equal(/no new system is required/i.test(accepted.next_action), false);

  const unnamedHost = reconcileRecommendation(design, {
    path: 'specialized_app',
    retain: ['QuickBooks Online'],
    consider: ['Northwind Capture'],
  }, {
    pages: [{
      ...fetched,
      url: 'https://vendor.example/capture',
    }],
  }, ['QuickBooks Online']);
  assert.equal(unnamedHost.proposal_status, 'rejected');
  assert.equal(unnamedHost.new_software.length, 0);

  const refused = reconcileRecommendation(design, {
    path: 'specialized_app',
    retain: ['QuickBooks Online'],
    consider: ['Northwind Capture'],
  }, { pages: [home] }, ['QuickBooks Online']);
  assert.equal(refused.proposal_status, 'rejected');
  assert.equal(refused.path, 'configure_existing');
  assert.ok(/No new product is selected/.test(refused.next_action));

  const native = reconcileRecommendation(design, {
    path: 'configure_existing',
    retain: ['QuickBooks Online'],
  }, {
    pages: [{
      name: 'Upload receipts to QuickBooks Online',
      url: 'https://quickbooks.intuit.com/receipts',
      evidence_status: 'fetched_page',
      suitable_for_recommendation: true,
      excerpt: 'Upload a receipt and review it before posting.',
    }],
  }, ['QuickBooks Online']);
  assert.ok(native.next_action.includes('Upload receipts to QuickBooks Online'));
  const shortTitle = reconcileRecommendation(design, {
    path: 'configure_existing',
    retain: ['QuickBooks Online'],
  }, {
    pages: [{
      name: 'Upload your receipts to QuickBooks',
      url: 'https://quickbooks.intuit.com/learn-support/receipts',
      evidence_status: 'fetched_page',
      suitable_for_recommendation: true,
      excerpt: 'Upload a supplier bill and review it before posting.',
    }],
  }, ['QuickBooks Online']);
  assert.ok(shortTitle.next_action.includes('Upload your receipts to QuickBooks'));
  assert.equal(/no new system is required/i.test(native.next_action), false);

  const terms = commercialTerms({ annualCapacity: 5616, monthlySoftware: 29, setupCost: null, priceStatus: 'published_on_page' });
  assert.equal(terms.incremental_monthly_software_usd, 29);
  assert.equal(terms.first_year_investment_usd, 348);
  assert.equal(terms.guaranteed_cash_savings, false);
  assert.equal(terms.payback_months, 0);
  assert.equal(terms.break_even_monthly_software_usd, 468);
  const unknown = commercialTerms({ annualCapacity: 5616, monthlySoftware: null, setupCost: null, priceStatus: 'unknown' });
  assert.equal(unknown.payback_months, null);
  assert.equal(unknown.break_even_monthly_software_usd, 468);
  assert.equal(terms.gross_monthly_productivity_usd, 468);
  assert.equal(terms.recurring_break_even_monthly_usd, 468);
  assert.equal(terms.first_year_break_even_monthly_usd, null);
  assert.equal(terms.realizable_cash_savings_usd, null);
  const withSetup = commercialTerms({ annualCapacity: 5616, monthlySoftware: null, setupCost: 1200, priceStatus: 'unknown' });
  assert.equal(withSetup.recurring_break_even_monthly_usd, 468);
  assert.equal(withSetup.first_year_break_even_monthly_usd, 368);
  assert.ok(withSetup.purchasing_threshold_note.includes('setup'));

  assert.throws(() => assertNoDoubleCount([
    { id: 'a', overlap_group: 'close' },
    { id: 'b', overlap_group: 'close' },
  ]));

  const prose = alignNarrative({
    executive: 'No new system is required. Pilot a tool anyway.',
    technology: 'Pilot something else.',
  }, [accepted]);
  assert.equal(/no new system is required/i.test(prose.executive), false);
  assert.ok(prose.technology.includes('Northwind Capture'));
  assert.equal(narrativeConflicts(prose.technology, [accepted]).length, 0);

  const graph = {
    id: 'supplier-bills',
    nodes: [
      { id: 'n1', role: 'trigger', label: 'A supplier bill arrives' },
      { id: 'n2', role: 'decision', label: 'Is this a supplier bill, a sales invoice, or a paid expense?' },
      { id: 'n3', role: 'exception', label: 'Ask for the missing receipt' },
      { id: 'n4', role: 'outcome', label: 'Stop' },
    ],
    edges: [
      { from: 'n1', to: 'n2', when: 'A source document is available' },
      { from: 'n2', to: 'n3', when: 'The receipt is missing' },
    ],
  };
  const svg = renderWorkflowSvg(graph);
  const long = renderWorkflowSvg({
    id: 'long-label',
    nodes: [{ id: 'n1', role: 'trigger', label: 'A'.repeat(90) }],
    edges: [],
  });
  assert.ok(!long.includes('A'.repeat(79)));
  assert.ok(svg.includes('A source document is available'));
  assert.ok(svg.includes('marker-end'));
  const report = {
    company_name: 'Sample Books',
    markdown: '## Workflow\n\n### supplier-bills\n\n## Recommendations\n\n### supplier-bills\n\n## Financial model\n\n### supplier-bills\n',
    workflows: [graph],
    finance: [{ opportunity_id: 'supplier-bills', pools: [{ weekly_usd: 270 }], commercial: terms }],
  };
  const html = premiumDocument(report);
  assert.equal((html.match(/aria-label="supplier-bills"/g) || []).length, 1);
  assert.ok(html.includes('Workflow diagram: supplier-bills'));
  assert.ok(html.includes('<table>'));
  assert.ok(html.includes('counter(page)'));

  console.log('commercial intelligence checks passed');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
