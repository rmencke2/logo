'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { harbor, northline } = require('../services/assessmentEngine/fixtures');
const { analyzeProfile } = require('../services/assessmentEngine/profile');
const { playbookFinance } = require('../services/playbook/finance');
const { storedPages } = require('../services/playbook/research');
const {
  parseCreditPlans,
  creditsRequired,
  selectLowestEligibleTier,
  creditScenarios,
} = require('../services/playbook/commercialPlans');
const { extractRestrictions, capabilityTrace, applyRestrictionsToMatch } = require('../services/playbook/compatibility');
const { requiredPages } = require('../services/playbook/researchCatalog');
const { buildDecisionRecord } = require('../services/playbook/decisionRecord');
const { composePlaybook } = require('../services/playbook/compose');
const { validatePlaybook } = require('../services/playbook/validate');
const { renderMarkdown, renderHtml } = require('../services/playbook/render');
const { generateToolkit } = require('../services/playbook/toolkit');
const { capabilityState, matchOpportunity } = require('../services/intelligence/match');
const { clarificationFor } = require('../services/playbook/clarify');
const { prepareContext } = require('../services/playbook/generate');

const ROOT = path.join(__dirname, '..');
const AUTOENTRY_PRICING = `
US Dollar Bronze 50 credits per month $ 13 per month / excl. VAT
US Dollar Silver 100 credits per month $ 24 per month / excl. VAT
US Dollar Gold 200 credits per month $ 46 per month / excl. VAT
US Dollar Platinum 500 credits per month $ 103 per month / excl. VAT
US Dollar Diamond 1500 credits per month $ 298 per month / excl. VAT
`;

const RESTRICTION_PAGES = [
  {
    name: 'AutoEntry QuickBooks versions',
    url: 'https://help.autoentry.com/en/articles/1635807-what-version-of-quickbooks-online-does-autoentry-work-with',
    excerpt: 'Simple Start invoices cannot be published unless marked paid and published as an expense. Essentials and Plus have full integration.',
  },
  {
    name: 'Dext Publish to QuickBooks',
    url: 'https://help.dext.com/en/articles/377056-how-to-publish-documents-from-dext-to-quickbooks-online',
    excerpt: 'Publish to = Bill creates a bill waiting to be paid. Simple Start hides Bill. Auto-publish can be enabled.',
  },
  {
    name: 'Hubdoc QuickBooks',
    url: 'https://www.hubdoc.com/quickbooks',
    excerpt: 'Publish receipts & bills, and their data, to QuickBooks Online, automatically.',
  },
  {
    name: 'QuickBooks enter bills',
    url: 'https://quickbooks.intuit.com/learn-support/en-us/help-article/pay-bills/enter-bills-record-bill-payments-quickbooks-online/L1e9Ce5J7_US_en_US',
    excerpt: 'Go to All apps, then Expenses and vendors, then Bills. Select Upload from computer. Review the bill. A person saves it.',
  },
  {
    name: 'AutoEntry pricing',
    url: 'https://www.autoentry.com/pricing',
    excerpt: AUTOENTRY_PRICING,
  },
];

function harborProfile() {
  const profile = analyzeProfile(harbor);
  profile.id = harbor.id;
  profile.region = harbor.region;
  return profile;
}

function main() {
  const plans = parseCreditPlans(AUTOENTRY_PRICING, { currency: 'USD', geography: 'US' });
  assert.equal(plans.length, 5);
  assert.equal(plans.find((plan) => plan.name === 'Gold').monthly_amount, 46);

  assert.equal(creditsRequired({ documents: 80, lineItemDocuments: 0 }).credits, 80);
  assert.equal(creditsRequired({ documents: 80, lineItemDocuments: 80 }).credits, 160);
  assert.equal(creditsRequired({ documents: 40, lineItemDocuments: 10 }).credits, 50);
  assert.equal(selectLowestEligibleTier(plans, 80).selected.name, 'Silver');
  assert.equal(selectLowestEligibleTier(plans, 160).selected.name, 'Gold');
  assert.equal(selectLowestEligibleTier(plans, 40).selected.name, 'Bronze');
  assert.equal(selectLowestEligibleTier(plans, 1600).status, 'insufficient_capacity');
  assert.equal(selectLowestEligibleTier(plans, null).status, 'unknown_usage');

  const mixed = creditScenarios(plans, 80, { mixedLineItemDocuments: 20 });
  assert.equal(mixed.mixed.consumption.credits, 100);
  assert.equal(mixed.mixed.tier.selected.name, 'Silver');
  assert.equal(mixed.unknown_usage.status, 'unknown_usage');

  const otherPlans = parseCreditPlans(`
US Dollar Starter 30 credits per month $ 9 per month
US Dollar Team 90 credits per month $ 21 per month
  `);
  assert.equal(selectLowestEligibleTier(otherPlans, 45).selected.name, 'Team');
  assert.notEqual(selectLowestEligibleTier(otherPlans, 45).selected.name, 'Gold');

  const savedLedger = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/assessment/phase-6t/harbor-ledger-supplier-bills/evidence-ledger.json'), 'utf8'));
  const savedPlaybook = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/assessment/phase-6t/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.json'), 'utf8'));
  const savedPricing = (savedLedger.pages || []).find((page) => /autoentry.com\/pricing/.test(page.url || ''));
  assert.ok(savedPricing, 'saved AutoEntry pricing page is required to reproduce the defect');
  const savedPlans = parseCreditPlans(savedPricing.excerpt, { currency: 'USD', geography: 'US' });
  assert.ok(savedPlans.some((plan) => plan.name === 'Gold' && plan.credits === 200), 'saved excerpt already contained Gold');
  const longPricing = `${'chrome '.repeat(200)}${AUTOENTRY_PRICING}${' tail'.repeat(200)}`;
  assert.ok(parseCreditPlans(longPricing).some((plan) => plan.name === 'Gold'));
  assert.match(JSON.stringify(savedPlaybook.commercial_information), /above both shown US tiers/);
  assert.equal((savedLedger.pages || []).some((page) => /1635807|377056/.test(page.url || '')), false);
  assert.equal(extractRestrictions(savedLedger.pages).some((item) => item.required_subscription_plan === 'Simple Start'), false);

  const restrictions = extractRestrictions(RESTRICTION_PAGES);
  assert.ok(restrictions.some((item) => item.product === 'AutoEntry' && item.required_subscription_plan === 'Simple Start'));
  assert.ok(restrictions.some((item) => item.product === 'Dext' && /hides Bill|Simple Start/i.test(item.documented_restriction + item.excerpt)));
  assert.ok(restrictions.some((item) => item.product === 'Hubdoc' && item.id === 'automatic-publish'));

  const unknownPlan = capabilityTrace({
    capability: 'create_unpaid_supplier_bill',
    product: 'AutoEntry',
    pages: RESTRICTION_PAGES,
    restrictions,
    customerPlan: null,
  });
  assert.equal(unknownPlan.verification_status, 'conditional_unknown_plan');
  assert.equal(unknownPlan.confirmed_incompatibility, false);

  const confirmed = capabilityTrace({
    capability: 'create_unpaid_supplier_bill',
    product: 'AutoEntry',
    pages: RESTRICTION_PAGES,
    restrictions,
    customerPlan: 'Simple Start',
  });
  assert.equal(confirmed.confirmed_incompatibility, true);
  assert.equal(confirmed.verification_status, 'confirmed_incompatible');

  const overridden = applyRestrictionsToMatch(
    { name: 'AutoEntry', recommendation: 'supported' },
    restrictions,
    'Simple Start',
  );
  assert.equal(overridden.recommendation, 'confirmed_incompatible');
  assert.equal(overridden.positive_evidence_overridden_by_restriction, true);

  const limited = capabilityState([{
    claims: [
      { kind: 'capability', capability_ids: ['create_unpaid_supplier_bill'], verification_status: 'documentation_supported', text: 'Publishes bills to QuickBooks Online.' },
      { kind: 'limitation', capability_ids: ['create_unpaid_supplier_bill'], verification_status: 'documentation_supported', text: 'Simple Start cannot publish unpaid invoices.' },
    ],
  }], 'create_unpaid_supplier_bill');
  assert.equal(limited.state, 'conditional');

  const positiveOnly = matchOpportunity({
    id: 'supplier-bills',
    mandatory_capabilities: ['create_unpaid_supplier_bill'],
    optional_capabilities: [],
    existing_software: [],
  }, {
    records: [{
      listing_slug: 'autoentry',
      identity: { product: { name: 'AutoEntry' } },
      claims: [
        { kind: 'capability', capability_ids: ['create_unpaid_supplier_bill'], verification_status: 'documentation_supported', text: 'Publishes bills to QuickBooks Online.' },
        { kind: 'limitation', capability_ids: ['create_unpaid_supplier_bill'], verification_status: 'documentation_supported', text: 'Simple Start cannot publish unpaid invoices.' },
      ],
    }],
  });
  assert.equal(positiveOnly.candidates.find((item) => item.slug === 'autoentry').recommendation, 'conditional');

  const profile = harborProfile();
  const stored = storedPages(profile, 'supplier-bills', { benchmarkFixture: true });
  const needed = requiredPages(profile, 'supplier-bills', stored.pages);
  assert.ok(needed.some((page) => /1635807/.test(page.url)));
  assert.ok(needed.some((page) => /377056/.test(page.url)));
  assert.ok(needed.some((page) => /hubdoc.com\/quickbooks/.test(page.url)));

  const northlinePages = requiredPages(analyzeProfile(northline), 'order-status', []);
  assert.equal(northlinePages.some((page) => /autoentry|hubdoc|dext/.test(page.url)), false);

  const context = prepareContext(harbor, 'supplier-bills');
  const evidence = { pages: [...savedLedger.pages, ...RESTRICTION_PAGES], unresolved: savedLedger.unresolved || [] };
  const decision = buildDecisionRecord({ ...context, evidence, finance: playbookFinance(profile, 'supplier-bills') });
  assert.equal(decision.calculated_commercial_scenarios.credit_product.scenarios.header_only.tier.selected.name, 'Silver');
  assert.equal(decision.calculated_commercial_scenarios.credit_product.scenarios.all_line_items.tier.selected.name, 'Gold');
  assert.ok(decision.mandatory_compatibility_constraints.some((item) => item.required_subscription_plan === 'Simple Start'));
  assert.ok(decision.documented_implementation_path);
  assert.equal(decision.advisor_must_not_recalculate_tiers, true);

  const clarification = clarificationFor(profile, context.opportunity, evidence);
  const repaired = composePlaybook({
    authored: savedPlaybook,
    ...context,
    clarification,
    evidence,
    decision,
  });
  const failures = validatePlaybook(repaired, { ...context, evidence, decision });
  assert.equal(failures.filter((item) => /contradicts the calculated|Simple Start restriction|omitted or denied/.test(item)).length, 0, failures.join('; '));
  assert.equal(repaired.commercial_decision_record.calculated_commercial_scenarios.credit_product.scenarios.all_line_items.tier.selected.name, 'Gold');
  assert.ok(JSON.stringify(repaired.conditional_branches).includes('Simple Start'));
  assert.equal(/do not establish a Simple Start exclusion/i.test(JSON.stringify(repaired.conditional_branches)), false);

  const markdown = renderMarkdown(repaired);
  const html = renderHtml(repaired, markdown);
  const toolkit = generateToolkit(repaired);
  assert.match(markdown, /Gold is the lowest published tier that covers 160 credits/);
  assert.doesNotMatch(markdown, /above both shown US tiers/);
  const practice = require('../services/playbook/commercialPlans').parseSeatOrDocumentPlans('From Per client / Per Month 10 clients minimum AI Assist $7/client', { segment: 'practice', name: 'Dext Practice' });
  assert.equal(practice[0].monthly_amount, null);
  assert.equal(practice[0].quote_required, true);
  const qboPlans = require('../services/playbook/commercialPlans').parseSeatOrDocumentPlans('Simple Start See profit $38 $19 /mo Essentials $85 Plus $140 $1 ACH', { name: 'QuickBooks Online' });
  assert.equal(qboPlans.find((plan) => plan.name === 'Simple Start').monthly_amount, 38);
  assert.equal(qboPlans.some((plan) => plan.monthly_amount === 1), false);
  assert.equal(decision.applicable_product_options.some((item) => /Plans & Pricing|pricing evidence/i.test(item.product)), false);
  assert.equal(decision.applicable_product_options.find((item) => item.product === 'Hubdoc')?.rank_class, 'held_later');
  assert.notEqual(decision.applicable_product_options.find((item) => item.product === 'AutoEntry')?.rank_class, 'held_later');
  assert.notEqual(decision.applicable_product_options.find((item) => item.product === 'Dext')?.rank_class, 'held_later');
  assert.equal(require('../services/playbook/compatibility').extractRestrictions([{
    url: 'https://help.dext.com/en/articles/377056-how-to-publish-documents-from-dext-to-quickbooks-online',
    text: 'When you publish an approved item, Dext automatically attaches a PDF of the approval history.',
  }]).some((item) => item.id === 'automatic-publish'), false);
  assert.match(markdown, /a person posts the ledger/);
  assert.doesNotMatch(markdown, /ledger_post/);
  assert.match(markdown, /Simple Start/);
  assert.match(markdown, /All apps/);
  assert.match(html, /Gold is the lowest published tier that covers 160 credits/);
  assert.ok(toolkit.assets.find((asset) => asset.file === 'configuration-checklist.md').body.includes('Simple Start'));
  assert.ok(toolkit.assets.find((asset) => asset.file === 'synthetic-pilot-documents.html').body.includes('SYNTHETIC'));
  assert.equal(repaired.finance.weekly_labor_usd, 270);
  assert.equal(repaired.finance.recoverable_capacity.find((item) => item.id === 'base').monthly_usd, 280.8);
  assert.equal(repaired.purchase_authorized, false);

  const generatorSource = fs.readFileSync(path.join(ROOT, 'services/playbook/decisionRecord.js'), 'utf8')
    + fs.readFileSync(path.join(ROOT, 'services/playbook/commercialPlans.js'), 'utf8')
    + fs.readFileSync(path.join(ROOT, 'services/playbook/researchCatalog.js'), 'utf8');
  assert.equal(generatorSource.includes('Harbor-Ledger-Supplier-Bill-Playbook'), false);
  assert.equal(generatorSource.includes('reference/harbor-supplier-bill-v1'), false);

  console.log('playbook commercial tests ok');
}

main();
