'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { harbor, northline, fieldnote } = require('../services/assessmentEngine/fixtures');
const { analyzeProfile } = require('../services/assessmentEngine/profile');
const { playbookFinance } = require('../services/playbook/finance');
const { requiredPages } = require('../services/playbook/researchCatalog');
const { storedPages } = require('../services/playbook/research');
const { buildDecisionRecord } = require('../services/playbook/decisionRecord');
const { composePlaybook } = require('../services/playbook/compose');
const { generateToolkit } = require('../services/playbook/toolkit');
const { prepareContext } = require('../services/playbook/generate');
const { extractImplementationFacts } = require('../services/playbook/implementation');
const { parseShipStationPlans } = require('../services/playbook/commercialPlans');
const { validateWorkflows } = require('../services/assessmentEngine/schemas');

const ROOT = path.join(__dirname, '..');

function profileOf(raw) {
  const profile = analyzeProfile(raw);
  profile.id = raw.id;
  profile.region = raw.region;
  return profile;
}

function main() {
  const frozen = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/assessment/reference/harbor-supplier-bill-auto-v1/MANIFEST.json'), 'utf8'));
  assert.equal(frozen.id, 'harbor-supplier-bill-auto-v1');
  assert.equal(frozen.playbook_score, 84);
  assert.equal(frozen.commercial_release_approved, false);
  const harborPacket = JSON.parse(fs.readFileSync(path.join(ROOT, frozen.playbook_json), 'utf8'));
  assert.equal(harborPacket.company_name, 'Harbor Ledger');
  assert.equal(harborPacket.opportunity_id, 'supplier-bills');
  assert.equal(harborPacket.finance.weekly_labor_usd, 270);
  assert.equal(harborPacket.purchase_authorized, false);

  const north = profileOf(northline);
  const field = profileOf(fieldnote);
  assert.equal(playbookFinance(north, 'order-status').weekly_labor_usd, 336);
  assert.equal(playbookFinance(field, 'support-drafts').weekly_labor_usd, 2400);
  assert.equal(north.workflows[0].statement.includes('order-status'), true);
  assert.equal(field.workflows[0].id, 'support-drafts');

  const northPages = requiredPages(north, 'order-status', []);
  assert.ok(northPages.some((page) => /shopify\.com\/pricing/.test(page.url)));
  assert.ok(northPages.some((page) => /help\.shopify\.com\/.*managing-orders/.test(page.url)));
  assert.ok(northPages.some((page) => /onward-transfers/.test(page.url)));
  assert.ok(northPages.some((page) => /answer\/7630496/.test(page.url)));
  assert.ok(northPages.some((page) => /shopify\.dev\/docs\/api/.test(page.url)));
  assert.equal(northPages.some((page) => /autoentry|hubdoc|dext|quickbooks/i.test(page.url)), false);
  assert.equal(northPages.some((page) => /intercom|notion/i.test(page.url)), false);

  const unseen = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/assessment/phase-7c/unseen-benchmark/PROFILE.json'), 'utf8'));
  const unseenProfile = profileOf(unseen);
  const unseenPages = requiredPages(unseenProfile, 'shipment-status', []);
  assert.ok(unseenPages.some((page) => /shipstation\.com\/pricing/.test(page.url)));
  assert.ok(unseenPages.some((page) => /Track-Shipments/.test(page.url)));
  assert.ok(unseenPages.some((page) => /support\.google\.com\/mail/.test(page.url)));
  assert.equal(unseenPages.some((page) => /shopify|quickbooks|intercom|hubspot/i.test(page.url)), false);
  assert.equal(unseen.synthetic, true);
  assert.equal(unseen.frozen_before_generation, true);
  const shipPlans = parseShipStationPlans('Starter Perfect for small businesses. 50 Shipments 50 per month $14.99 /month Standard MOST POPULAR Designed for businesses. 50 Shipments 50 per month $29.99 /month Premium Built for larger businesses. 50 Shipments 50 per month $349.99 /month Starter starts at $14.99 /month Standard starts at $29.99 /month Premium starts at $349.99 /month');
  assert.deepEqual(shipPlans.map((plan) => [plan.name, plan.monthly_amount]), [['Starter', 14.99], ['Standard', 29.99], ['Premium', 349.99]]);
  const roleCheck = validateWorkflows({
    workflows: [{
      id: 'shipment-status',
      nodes: [
        { id: 'T1', role: 'trigger', label: 'Shipment email arrives' },
        { id: 'P1', role: 'human_approval', label: 'Coordinator reviews and approves the draft' },
        { id: 'A3', role: 'action', label: 'Coordinator manually sends the approved reply' },
        { id: 'X1', role: 'exception', label: 'Hold the reply and route the case to a person' },
        { id: 'O1', role: 'outcome', label: 'Log the human-sent reply' },
      ],
      edges: [
        { from: 'T1', to: 'P1' },
        { from: 'P1', to: 'A3', when: 'approved' },
        { from: 'P1', to: 'X1', when: 'rejected' },
        { from: 'A3', to: 'O1' },
        { from: 'X1', to: 'O1' },
      ],
    }],
  }, { opportunityIds: ['shipment-status'] });
  assert.equal(roleCheck.failures.some((item) => /human_approval/.test(item)), false);

  const fieldPages = requiredPages(field, 'support-drafts', []);
  assert.ok(fieldPages.some((page) => /intercom\.com\/pricing/.test(page.url)));
  assert.ok(fieldPages.some((page) => /notion\.com\/help\/search/.test(page.url)));
  assert.equal(fieldPages.some((page) => /autoentry|hubdoc|dext|quickbooks|shopify/i.test(page.url)), false);

  assert.equal(storedPages(profileOf(harbor), 'supplier-bills').pages.length, 0);
  const harborFixturePages = storedPages(profileOf(harbor), 'supplier-bills', { benchmarkFixture: true }).pages;
  const harborPages = requiredPages(profileOf(harbor), 'supplier-bills', harborFixturePages);
  assert.ok(harborPages.some((page) => /1635807/.test(page.url)) || harborFixturePages.some((page) => /autoentry/.test(page.url)));
  assert.equal(requiredPages(profileOf(harbor), 'supplier-bills', []).some((page) => /shopify|intercom|notion/i.test(page.url)), false);

  const northContext = prepareContext(northline, 'order-status');
  assert.deepEqual(northContext.opportunity.mandatory_capabilities, ['retrieve_orders', 'human_approval']);
  const fieldContext = prepareContext(fieldnote, 'support-drafts');
  assert.deepEqual(fieldContext.opportunity.mandatory_capabilities, ['search_help_articles', 'human_approval']);

  const northEvidence = {
    pages: [
      { url: 'https://www.shopify.com/pricing', name: 'Shopify pricing', text: 'Try 3 days free, then $1/month for 3 months. Up to 5 staff accounts. Basic $29 /mo $39 /mo Grow $79 /mo $105 /mo Advanced $299 /mo $399 /mo', excerpt: 'Try 3 days free, then $1/month for 3 months. Basic $29 /mo Grow $79 /mo Advanced $299 /mo' },
      { url: 'https://help.shopify.com/en/manual/fulfillment/managing-orders', name: 'Shopify orders help', text: 'You can manage your orders from the Orders page in your Shopify admin. Filter orders by fulfillment status. View order details.', excerpt: 'Shopify admin fulfillment status order details' },
      { url: 'https://shopify.dev/docs/api/admin-rest/latest/resources/order', name: 'Shopify order', text: 'fulfillment_status financial_status order', excerpt: 'fulfillment_status financial_status' },
      { url: 'https://support.google.com/mail/answer/9259768?hl=en', name: 'Gmail drafts', text: 'Gmail automatically saves messages you are working on in a label named Drafts.', excerpt: 'Drafts' },
    ],
  };
  const northDecision = buildDecisionRecord({
    ...northContext,
    evidence: northEvidence,
    finance: playbookFinance(north, 'order-status'),
  });
  assert.equal(northDecision.applicable_product_options[0].product, 'Shopify');
  assert.equal(northDecision.applicable_product_options.some((item) => /AutoEntry|Dext|Hubdoc|QuickBooks/.test(item.product)), false);
  assert.ok(northDecision.capability_traces.some((item) => item.capability === 'retrieve_orders'));
  assert.equal(northDecision.capability_traces.some((item) => item.capability === 'create_unpaid_supplier_bill'), false);
  assert.equal(northDecision.capability_traces.some((item) => item.applicable_product === 'Gmail' && item.capability === 'retrieve_orders'), false);
  assert.ok(northDecision.capability_traces.some((item) => item.applicable_product === 'Shopify' && item.capability === 'retrieve_orders'));

  const fieldEvidence = {
    pages: [
      { url: 'https://www.intercom.com/pricing', name: 'Intercom pricing', text: '14-day cardless free trial. Pay annually. ## Essential $29$19per seat/mo Fin AI Agent $0.99per outcome ### Copilot $29per teammate/mo $35 per agent/month billed monthly ## Advanced $85 per seat/mo ## Expert $132 per seat/mo', excerpt: '14-day cardless free trial Essential $29 per seat' },
      { url: 'https://www.intercom.com/help/en/articles/6258745-the-inbox-explained', name: 'Inbox', text: 'writing a long reply or note Copilot draft Inbox composer', excerpt: 'reply Copilot draft' },
      { url: 'https://www.intercom.com/help/en/articles/6955446-ai-features-available-in-the-inbox', name: 'Copilot', text: 'Copilot draft Inbox', excerpt: 'Copilot draft' },
      { url: 'https://www.intercom.com/help/en/articles/7120684-fin-ai-agent-explained', name: 'Fin', text: 'Fin AI Agent generates a response and can escalate to humans. 24/7 answers.', excerpt: 'Fin AI Agent generates a response' },
      { url: 'https://www.notion.com/help/search', name: 'Notion search', text: 'Search for pages and content in Notion', excerpt: 'Search for pages' },
      { url: 'https://www.notion.com/pricing', name: 'Notion pricing', text: 'Plus $10 per seat / month Business $20 per seat / month', excerpt: 'Plus $10 per seat' },
    ],
  };
  const fieldDecision = buildDecisionRecord({
    ...fieldContext,
    evidence: fieldEvidence,
    finance: playbookFinance(field, 'support-drafts'),
  });
  assert.equal(fieldDecision.applicable_product_options.some((item) => item.product === 'Intercom' && item.rank_class === 'incumbent'), true);
  assert.equal(fieldDecision.applicable_product_options.some((item) => item.product === 'Fin automatic customer replies' && item.rank_class === 'held_later'), true);
  assert.equal(fieldDecision.applicable_product_options.some((item) => /AutoEntry|Dext|Hubdoc|Shopify/.test(item.product)), false);
  assert.equal((fieldDecision.mandatory_compatibility_constraints || []).every((item) => /fin-ai-agent/.test(item.source_url)), true);
  assert.doesNotMatch(JSON.stringify(fieldDecision), /Simple Start|unpaid-bill/);

  const northRecord = composePlaybook({
    authored: {
      strategy: { decision: 'Look up the order in Shopify and draft a status reply. A person sends it.' },
      alternatives: [],
      conditional_branches: [],
      product_comparisons: [{ name: 'Shopify' }, { name: 'CorpusIQ' }],
      alternatives: [{ name: 'Connector', tradeoff: 'Catalog discovery surfaced a connector. CorpusIQ is named as an alternative in the opportunity.' }],
      measurement_toolkit: { metrics: { handling_time: 'Minutes from ticket open to a reviewed draft.' } },
    },
    ...northContext,
    clarification: { questions: [], conditional_branches: [] },
    evidence: northEvidence,
    decision: northDecision,
  });
  const northToolkit = generateToolkit(northRecord);
  const northBlob = northToolkit.assets.map((asset) => asset.body).join('\n');
  assert.match(northBlob, /SYN-ORD-001/);
  assert.doesNotMatch(northBlob, /supplier bill|bookkeeper|QuickBooks Online plan|Simple Start|CorpusIQ|AIWerk/i);
  assert.equal(northToolkit.files.includes('vendor-quotation-request.md'), false);
  assert.equal(northToolkit.files.includes('bill-register.csv'), false);
  assert.ok(northRecord.implementation_facts.some((item) => item.product === 'Shopify' && /Shopify admin/.test(item.menu_or_configuration_path || '')));
  assert.equal(northRecord.product_comparisons.some((item) => /CorpusIQ/.test(item.name || item.product || '')), false);
  assert.equal(JSON.stringify(northRecord.alternatives).includes('CorpusIQ'), false);
  assert.match(northRecord.deliverable_completeness.commercial_rows.find((item) => item.product === 'Shopify').trial, /3 days free/);
  assert.match(northBlob, /3 days free/);
  assert.doesNotMatch(northBlob, /order edit, a missing record/);
  assert.equal(northRecord.deliverable_completeness.decision_diagram.steps.some((item) => /unpaid bill|Simple Start|ledger write/i.test(item.label)), false);
  assert.equal((northRecord.outstanding_decisions || []).some((item) => item.id === 'usage-detail'), false);

  const fieldRecord = composePlaybook({
    authored: {
      strategy: { decision: 'Search approved articles and draft a reply. A person sends it.' },
      alternatives: [],
      conditional_branches: [],
      product_comparisons: [{ name: 'Intercom' }, { name: 'Notion' }],
    },
    ...fieldContext,
    clarification: { questions: [], conditional_branches: [] },
    evidence: fieldEvidence,
    decision: fieldDecision,
  });
  const fieldToolkit = generateToolkit(fieldRecord);
  const fieldBlob = fieldToolkit.assets.map((asset) => asset.body).join('\n');
  assert.match(fieldBlob, /SYN-SUP-004/);
  assert.match(fieldBlob, /payment data/i);
  assert.doesNotMatch(fieldBlob, /supplier bill|bookkeeper|QuickBooks Online plan/i);
  assert.ok(extractImplementationFacts(fieldEvidence.pages).some((item) => item.product === 'Intercom'));
  assert.ok(extractImplementationFacts(fieldEvidence.pages).some((item) => item.product === 'Notion'));
  assert.match(fieldRecord.deliverable_completeness.commercial_rows.find((item) => item.product === 'Intercom').trial, /14-day trial/);
  assert.ok((fieldRecord.deliverable_completeness.commercial_rows.find((item) => item.product === 'Intercom').add_ons || []).some((item) => /\$0\.99/.test(item)));
  assert.match(fieldBlob, /payment data/);
  assert.doesNotMatch(fieldBlob, /order edit/);
  assert.equal(fieldDecision.applicable_product_options.find((item) => item.product === 'Notion').rationale.includes('Preferred starting path'), false);

  const generatorSource = fs.readFileSync(path.join(ROOT, 'services/playbook/advisor.js'), 'utf8')
    + fs.readFileSync(path.join(ROOT, 'scripts/generate-playbook.js'), 'utf8');
  assert.equal(generatorSource.includes('Harbor-Ledger-Supplier-Bill-Playbook'), false);
  assert.equal(generatorSource.includes('reference/harbor-supplier-bill-v1'), false);
  assert.equal(generatorSource.includes('harbor-supplier-bill-auto-v1'), false);

  console.log('playbook generalization tests ok');
}

main();
