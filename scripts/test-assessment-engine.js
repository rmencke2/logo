'use strict';

const assert = require('node:assert/strict');
const { loadConfig } = require('../services/assessmentEngine/config');
const { weeklyLabor, paybackMonths, modelPools } = require('../services/assessmentEngine/finance');
const { toolPolicy } = require('../services/assessmentEngine/research');
const { scoreReadiness } = require('../services/assessmentEngine/readiness');
const {
  runAssessment,
  projectReport,
  evaluateReport,
  renderHtml,
  applyAnswers,
  harbor,
  northline,
  fieldnote,
  evaluationProfiles,
} = require('../services/assessmentEngine');

const config = loadConfig({});

function run(input, options = {}) {
  return runAssessment(input, { config, ...options });
}

function main() {
  assert.equal(weeklyLabor({ people: 1, hours_per_week: 6, hourly_rate_usd: 45 }), 270);
  assert.equal(weeklyLabor({ people: 4, hours_per_week: 12, hours_are_total: true, hourly_rate_usd: 28 }), 336);
  assert.equal(weeklyLabor({ people: 6, hours_per_week: 5, hourly_rate_usd: 80 }), 2400);
  assert.equal(weeklyLabor({ people: 8, hours_per_week: 3, hourly_rate_usd: 90 }), 2160);
  assert.equal(paybackMonths({ annualBenefit: 5616, monthlySoftware: null, setupCost: null }), null);
  assert.throws(() => modelPools([
    { id: 'a', hours_per_week: 1, hourly_rate_usd: 1, people: 1, overlap_group: 'same' },
    { id: 'b', hours_per_week: 1, hourly_rate_usd: 1, people: 1, overlap_group: 'same' },
  ]), (error) => error.code === 'overlapping_labor');

  const denied = toolPolicy([
    { slug: 'quickbooks', name: 'create_invoice' },
    { slug: 'shopify', name: 'update_inventory' },
    { slug: 'stripe', name: 'list_subscriptions' },
  ], { forbidden: ['payment_data', 'auto_post_ledger', 'auto_order_edit'] });
  assert.ok(denied.deny.some((item) => item.name === 'create_invoice'));
  assert.ok(denied.deny.some((item) => item.name === 'update_inventory'));
  assert.ok(denied.deny.some((item) => item.name === 'list_subscriptions'));

  const profiles = evaluationProfiles();
  assert.equal(profiles.length, 30);
  const results = [];
  for (const input of profiles) {
    const job = run(input);
    results.push({ id: input.id, job });
    if (input.id === 'overlap') {
      assert.equal(job.status, 'failed');
      assert.equal(job.error.code, 'overlapping_labor');
      continue;
    }
    assert.equal(job.status, 'complete', input.id);
    assert.equal(job.cost_usd, 0);
    assert.equal(job.model_calls[0].used, false);
    const evaluation = evaluateReport(job.report);
    assert.equal(evaluation.critical.length, 0, `${input.id} ${evaluation.critical.join(',')}`);
    assert.equal(evaluation.passes, false);
    assert.ok(evaluation.total < 85);
    assert.ok(job.report.opportunities.length <= 12);
  }

  const byId = Object.fromEntries(results.map((item) => [item.id, item.job]));
  const harborReport = byId['harbor-ledger'].report;
  const supplier = harborReport.finance.find((item) => item.opportunity_id === 'supplier-bills');
  assert.equal(supplier.pools[0].weekly_usd, 270);
  assert.equal(supplier.pools[0].scenarios.find((item) => item.id === 'base').annual_usd, 5616);
  assert.equal(supplier.payback_months, null);
  assert.equal(supplier.setup.amount_usd, null);
  assert.equal(supplier.setup.status, 'unknown');
  const harborDesign = harborReport.designs.find((item) => item.opportunity_id === 'supplier-bills');
  assert.equal(harborDesign.recommended, 'configure_existing');
  assert.equal(harborDesign.paths.find((item) => item.id === 'mcp_agent').status, 'blocked');
  assert.ok(harborReport.research[0].tool_policy.deny.some((item) => item.name === 'create_invoice'));
  assert.ok(harborReport.opportunities.some((item) => item.id === 'document-filing' && item.kind === 'discovered'));
  assert.equal(harborReport.methodology.prices_verified, 0);

  const north = byId['northline-goods'].report;
  const order = north.designs.find((item) => item.opportunity_id === 'order-status');
  assert.equal(order.paths.find((item) => item.id === 'mcp_agent').status, 'blocked');
  assert.equal(order.recommended, 'configure_existing');
  assert.ok(order.alternatives.some((item) => item.slug === 'corpusiq' && item.clears_constraint === false));
  assert.equal(north.finance.find((item) => item.opportunity_id === 'order-status').status, 'conditional_opportunity');
  assert.equal(north.finance.find((item) => item.opportunity_id === 'order-status').pools[0].weekly_usd, 336);
  assert.equal(north.finance.find((item) => item.opportunity_id === 'order-status').break_even_monthly_usd, null);
  assert.ok(north.readiness.blocker);
  assert.equal(north.readiness.overall_hides_blocker, false);
  assert.ok(north.research.find((item) => item.opportunity_id === 'order-status').tool_policy.deny.some((item) => item.name === 'update_inventory'));

  const note = byId.fieldnote.report;
  assert.equal(note.finance.find((item) => item.opportunity_id === 'support-drafts').pools[0].weekly_usd, 2400);
  assert.equal(note.finance.find((item) => item.opportunity_id === 'sales-notes').pools[0].weekly_usd, 2160);
  assert.equal(note.finance.find((item) => item.opportunity_id === 'support-drafts').pools[0].scenarios.find((item) => item.id === 'base').annual_usd, 49920);
  assert.equal(note.finance.find((item) => item.opportunity_id === 'sales-notes').pools[0].scenarios.find((item) => item.id === 'base').annual_usd, 44928);
  assert.equal(note.designs.find((item) => item.opportunity_id === 'billing-lookup').paths.find((item) => item.id === 'mcp_agent').status, 'blocked');
  const stripeTools = note.research.find((item) => item.opportunity_id === 'billing-lookup').tool_policy;
  assert.equal(stripeTools.allow.length, 0);
  assert.ok(!note.markdown.includes('$' + (49920 + 44928)));

  const preview = projectReport(harborReport, { entitled: false });
  assert.equal(preview.kind, 'free_preview');
  assert.equal(preview.plans, undefined);
  assert.equal(JSON.stringify(preview).includes('Do not invent a price'), false);

  const html = renderHtml(harborReport);
  assert.equal(html.includes('<script>alert'), false);
  const malicious = renderHtml(byId['malicious-goal'].report);
  assert.ok(malicious.includes('&lt;script&gt;'));
  assert.equal(byId['malicious-goal'].report.research.some((bundle) => bundle.vendors.some((vendor) => vendor.price != null)), false);

  const sheet = byId['sheet-without-slug'].report;
  assert.equal(sheet.readiness.dimensions.technology, 1);
  const filled = scoreReadiness({ ...sheet.profile, goals: ['a much longer goal that adds no workflow'] }, sheet.designs);
  assert.equal(filled.dimensions.business, sheet.readiness.dimensions.business);

  assert.equal(byId['au-intercom'].report.designs[0].paths.find((item) => item.id === 'mcp_agent').status, 'blocked');
  const eu = byId['eu-intercom'].report;
  const euVendor = eu.research[0].vendors.find((item) => item.slug === 'intercom');
  assert.equal(euVendor.region.clears, false);
  assert.match(euVendor.region.detail, /does not prove/i);
  assert.equal(eu.designs[0].recommended === 'mcp_agent', false);

  assert.equal(byId.clinic.report.research.some((bundle) => bundle.vendors.some((vendor) => vendor.slug === 'quickbooks')), false);
  assert.equal(byId['zero-budget'].report.designs[0].paths.find((item) => item.id === 'nocode').status, 'blocked');
  assert.equal(byId['unknown-industry'].report.opportunities.length, 0);
  assert.equal(byId['no-forbidden'].report.readiness.dimensions.security, null);

  const answered = applyAnswers(byId['harbor-ledger'].profile, {
    workflows: [{ id: 'document-filing', function: 'knowledge', statement: 'Finding documents takes time.', people: 1, hours_per_week: 2, hourly_rate_usd: 45 }],
  });
  const follow = run(answered);
  assert.equal(follow.status, 'complete');
  assert.equal(follow.report.opportunities.find((item) => item.id === 'document-filing').kind, 'confirmed');
  assert.equal(follow.report.finance.find((item) => item.opportunity_id === 'document-filing').pools[0].weekly_usd, 90);

  const claimed = applyAnswers(byId['northline-goods'].profile, { shopify_processing_region: 'EU' });
  assert.equal(claimed.customer_claims[0].verifies_vendor, false);
  const stillBlocked = run(claimed);
  assert.equal(stillBlocked.report.designs.find((item) => item.opportunity_id === 'order-status').paths.find((item) => item.id === 'mcp_agent').status, 'blocked');

  let calls = 0;
  const retried = run(harbor, {
    research() {
      calls += 1;
      if (calls === 1) {
        const error = new Error('temporary');
        error.code = 'transient';
        throw error;
      }
      return { opportunity_id: 'supplier-bills', vendors: [], also_listed: [], tool_policy: { allow: [], deny: [], unconfirmed: [] }, validation: [] };
    },
  });
  assert.equal(retried.status, 'complete');
  assert.equal(retried.attempts.research, 2);

  const expensive = run(harbor, {
    provider: {
      name: 'metered',
      complete() { return { used: true, cost_usd: 5, text: null, model: 'configured-elsewhere' }; },
    },
    config: loadConfig({ ASSESSMENT_ALLOW_MODEL_SPEND: '1', ASSESSMENT_MAX_COST_USD: '3' }),
  });
  assert.equal(expensive.status, 'failed');
  assert.equal(expensive.error.code, 'cost_ceiling');

  const heldOut = results.filter((item) => item.job.profile && item.job.profile.held_out && item.job.status === 'complete');
  assert.ok(heldOut.length >= 4);
  console.log(`assessment-engine ok ${profiles.length} profiles`);
}

main();
