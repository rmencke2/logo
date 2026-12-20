'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { harbor, northline } = require('../services/assessmentEngine/fixtures');
const { analyzeProfile } = require('../services/assessmentEngine/profile');
const { playbookFinance } = require('../services/playbook/finance');
const { buildDecisionRecord } = require('../services/playbook/decisionRecord');
const { composePlaybook } = require('../services/playbook/compose');
const { renderMarkdown, renderHtml, assertParity } = require('../services/playbook/render');
const { generateToolkit } = require('../services/playbook/toolkit');
const { clarificationFor } = require('../services/playbook/clarify');
const { prepareContext } = require('../services/playbook/generate');
const { extractImplementationFacts } = require('../services/playbook/implementation');
const { parsePublishedMonthlyAmount, parseSeatOrDocumentPlans } = require('../services/playbook/commercialPlans');

const ROOT = path.join(__dirname, '..');
const PACKET = path.join(ROOT, 'docs/assessment/phase-6t1/harbor-ledger-supplier-bills');

function main() {
  const savedPlaybook = JSON.parse(fs.readFileSync(path.join(PACKET, 'Harbor-Ledger-supplier-bills-playbook.json'), 'utf8'));
  const archive = JSON.parse(fs.readFileSync(path.join(PACKET, 'evidence-ledger.json'), 'utf8'));
  const profile = analyzeProfile(harbor);
  profile.id = harbor.id;
  profile.region = harbor.region;
  const context = prepareContext(harbor, 'supplier-bills');
  const evidence = {
    pages: [
      ...archive.pages,
      {
        url: 'https://help.autoentry.com/en/articles/1312900-sign-up-for-autoentry-free-trial',
        text: 'Your trial includes 25 free credits and you don\'t need to register your card details. Visit the AutoEntry sign-up page. Click Try for Free. You don\'t need to enter any credit card details. The free trial includes 25 free credits and will expire after three months.',
      },
    ],
    unresolved: archive.unresolved || [],
  };
  const decision = buildDecisionRecord({ ...context, evidence, finance: playbookFinance(profile, 'supplier-bills') });

  assert.equal(decision.calculated_commercial_scenarios.credit_product.scenarios.all_line_items.tier.selected.name, 'Gold');
  assert.equal(decision.applicable_product_options[0].product, 'QuickBooks Online');
  assert.ok(decision.applicable_product_options.every((item) => item.rationale));
  assert.equal(decision.applicable_product_options.find((item) => item.product === 'AutoEntry').rank_class, 'published_specialist');
  assert.equal(decision.applicable_product_options.find((item) => item.product === 'Dext').rank_class, 'quote_specialist');
  assert.match(decision.applicable_product_options.find((item) => item.product === 'AutoEntry').rationale, /published credit rules/i);
  assert.equal(decision.applicable_product_options.find((item) => item.product === 'Hubdoc').unpublished_core_price, false);

  const qboPlans = parseSeatOrDocumentPlans(archive.pages.find((page) => page.url === 'https://quickbooks.intuit.com/pricing/').text, { name: 'QuickBooks Online' });
  assert.equal(qboPlans.find((plan) => plan.name === 'Simple Start').seats, 1);
  assert.equal(qboPlans.find((plan) => plan.name === 'Advanced').seats, 25);
  assert.equal(parsePublishedMonthlyAmount(archive.pages.find((page) => /hubdoc.com\/pricing/.test(page.url)).text), 12);

  const facts = extractImplementationFacts(archive.pages);
  assert.ok(facts.some((item) => item.product === 'QuickBooks Online' && /For review/.test(item.setup_instructions.join(' '))));
  assert.ok(facts.some((item) => item.product === 'AutoEntry' && /Purchases/.test(item.menu_or_configuration_path)));
  assert.ok(facts.some((item) => item.product === 'Dext' && /Publish to = Bill/.test(item.menu_or_configuration_path)));
  assert.equal(facts.some((item) => item.product === 'Hubdoc' && item.menu_or_configuration_path), false);

  const clarification = clarificationFor(profile, context.opportunity, evidence);
  const record = composePlaybook({
    authored: savedPlaybook,
    ...context,
    clarification,
    evidence,
    decision,
  });
  const toolkit = generateToolkit(record);
  record.toolkit = { files: toolkit.files, delivery: 'toolkit/index.html beside the playbook HTML and PDF' };
  const markdown = renderMarkdown(record);
  const html = renderHtml(record, markdown);
  const parity = assertParity(record, markdown, html, toolkit);
  assert.deepEqual(parity, []);

  assert.match(markdown, /\$12/);
  assert.match(markdown, /\$25\.21/);
  assert.match(markdown, /Simple Start: \$38/);
  assert.match(markdown, /25 free credits/);
  assert.match(markdown, /No credit card is required to start the trial/);
  assert.match(markdown, /expires after three months/);
  assert.match(markdown, /\$7\/client/);
  assert.match(markdown, /below the published 10-client minimum/);
  assert.match(markdown, /14-day trial/);
  assert.match(markdown, /30-day trial/);
  assert.match(markdown, /For review/);
  assert.match(markdown, /Publish to = Bill/);
  assert.match(markdown, /Decision diagram|Decision sequence|Start with the improved manual baseline/);
  assert.match(markdown, /\$14,040/);
  assert.match(markdown, /\$108/);
  assert.match(markdown, /\$3,369\.60/);
  assert.match(markdown, /60%/);
  assert.match(markdown, /labeled 60% eligible-workload assumption/);
  assert.match(markdown, /\$256\.80/);
  assert.match(markdown, /\$234\.80/);
  assert.match(markdown, /16 × \$12 = \$192/);
  assert.match(markdown, /17 × \$12 = \$204/);
  assert.match(markdown, /comparison order above/);
  assert.doesNotMatch(markdown, /decision record's order/);
  assert.equal(JSON.stringify(record.conditional_branches).includes("the record's"), false);
  assert.equal(JSON.stringify(record.conditional_branches).includes('null remaining budget'), false);
  assert.match(markdown, /no in-house engineer/);
  assert.doesNotMatch(markdown, /Technical capacity: none/);
  assert.doesNotMatch(markdown, /the record's/);
  assert.doesNotMatch(markdown, /null remaining budget/);
  assert.doesNotMatch(markdown, /ledger_post/);
  assert.doesNotMatch(markdown, /\{"owner"/);
  assert.doesNotMatch(markdown, /hypotheses:/);
  assert.doesNotMatch(markdown, /extract_document_data/);
  assert.doesNotMatch(markdown, /supplier-bills-current/);
  assert.doesNotMatch(markdown, /roles_to_assign/);
  assert.doesNotMatch(markdown, /comparison design:/);
  assert.doesNotMatch(markdown, /go for controlled pilot:/);
  assert.match(markdown, /Hours per bill/);
  assert.match(markdown, /Simple Start: \$38 per month, 1 user; Essentials/);
  assert.match(markdown, /\$12 USD per client/);
  assert.match(markdown, /Applicable published reference/);
  assert.doesNotMatch(markdown, /applicable_published_reference/);
  assert.match(markdown, /Plan and control/);
  assert.match(html, /decision-diagram/);
  assert.match(html, /decision-children/);
  assert.match(html, /decision-split/);
  assert.match(markdown, /  - Open the For review tab/);
  assert.equal((markdown.match(/Documented path: All apps/g) || []).length, 1);
  assert.match(html, /The next action can start/);
  assert.match(markdown, /promising conditional/);
  assert.doesNotMatch(markdown, /promising_conditional/);
  assert.match(html, /\$12/);
  assert.match(html, /For review/);
  assert.match(html, /overflow-wrap: break-word/);
  assert.match(html, /href="toolkit\/configuration-checklist.html"/);
  assert.match(html, /table-wrap/);
  assert.match(markdown, /\[Official page\]\(https:\/\/www\.autoentry\.com\/pricing\)/);
  assert.ok(toolkit.assets.some((asset) => asset.file === 'go-no-go-worksheet.html' && /<strong>Go<\/strong>/.test(asset.body) && !/\*\*Go\*\*/.test(asset.body)));
  assert.doesNotMatch(markdown, /trial\.;/);
  assert.doesNotMatch(markdown, /month\.\./);
  assert.equal(record.evidence_ledger.some((item) => /community|experts|desktop|inventory/i.test(item.url)), false);
  assert.ok(record.evidence_ledger.some((item) => /1635807/.test(item.url)));
  assert.ok(record.research_archive.urls.some((url) => /community/.test(url)));

  const checklist = toolkit.assets.find((asset) => asset.file === 'configuration-checklist.md').body;
  assert.doesNotMatch(checklist, /\{"owner"/);
  assert.match(checklist, /Bookkeeper:/);
  assert.match(checklist, /All apps/);
  const demo = toolkit.assets.find((asset) => asset.file === 'product-demo-questionnaire.md').body;
  assert.match(demo, /Gold/);
  assert.match(demo, /\$12/);
  assert.doesNotMatch(demo, /trial\.;/);
  assert.match(demo, /^- AutoEntry:/m);
  const quote = toolkit.assets.find((asset) => asset.file === 'vendor-quotation-request.md').body;
  assert.doesNotMatch(quote, /Unknown customer facts:/);
  assert.match(toolkit.index, /Purpose:|Labeled synthetic|Time the baseline/);
  assert.match(toolkit.index, /configuration-checklist\.html/);
  assert.ok(toolkit.assets.some((asset) => asset.file === 'configuration-checklist.html' && /For review/.test(asset.body)));
  assert.ok(toolkit.assets.some((asset) => asset.file === 'measurement-worksheet.html' && /Hours per bill/.test(asset.body)));
  assert.ok(toolkit.assets.some((asset) => asset.file === 'bill-register.csv' && /source_reference/.test(asset.body)));
  assert.match(toolkit.index, /bill-register\.html/);
  assert.match(toolkit.index, /configuration-checklist\.md/);
  const measurement = toolkit.assets.find((asset) => asset.file === 'measurement-worksheet.csv').body;
  assert.doesNotMatch(measurement, /\[object Object\]/);
  assert.match(measurement, /Hours per bill/);
  const go = toolkit.assets.find((asset) => asset.file === 'go-no-go-worksheet.md').body;
  assert.match(go, /Upload an unpaid supplier bill through native Bills/);
  assert.match(go, /Go to continue/);
  assert.equal(JSON.stringify(record.commercial_decision_record).includes('quickbooks.intuit.com/community/'), false);

  const northProfile = analyzeProfile(northline);
  northProfile.id = northline.id;
  const northDecision = buildDecisionRecord({
    profile: northProfile,
    opportunity: { id: 'order-status', mandatory_capabilities: ['draft_order_status_reply'] },
    evidence: { pages: [] },
    finance: {},
  });
  assert.equal((northDecision.calculated_commercial_scenarios.other_products || []).some((item) => /hubdoc|autoentry|dext/i.test(item.source_url || '')), false);
  const northRecord = composePlaybook({
    authored: { strategy: { decision: 'Draft a reply and keep a person on send.' }, alternatives: [], conditional_branches: [] },
    profile: northProfile,
    opportunity: { id: 'order-status', mandatory_capabilities: ['draft_order_status_reply'] },
    finance: {},
    clarification: { questions: [], conditional_branches: [] },
    evidence: { pages: [] },
    decision: northDecision,
  });
  assert.equal(Object.prototype.hasOwnProperty.call(northRecord.deliverable_completeness.later_comparison, 'hubdoc_ceiling'), false);
  assert.equal((northRecord.deliverable_completeness.later_comparison.net_capacity || []).some((item) => /AutoEntry|Dext|Hubdoc/.test(item.path)), false);

  const source = fs.readFileSync(path.join(ROOT, 'services/playbook/completeness.js'), 'utf8')
    + fs.readFileSync(path.join(ROOT, 'services/playbook/implementation.js'), 'utf8');
  assert.equal(source.includes('Harbor-Ledger-Supplier-Bill-Playbook'), false);
  assert.equal(source.includes('reference/harbor-supplier-bill-v1'), false);

  console.log('playbook completeness tests ok');
}

main();
