'use strict';

const assert = require('node:assert/strict');
const { fieldnote } = require('../services/assessmentEngine/fixtures');
const { combinedFinance } = require('../services/blueprint/finance');
const { portfolio, completenessFailures } = require('../services/blueprint/portfolio');
const { composeBlueprint } = require('../services/blueprint/compose');
const { renderMarkdown, renderHtml } = require('../services/blueprint/render');
const { toolkit } = require('../services/blueprint/toolkit');
const { analyzeProfile } = require('../services/assessmentEngine/profile');

const profile = analyzeProfile(fieldnote);
profile.budget_monthly_usd = fieldnote.budget_monthly_usd;

const finance = combinedFinance(profile);
assert.equal(finance.weekly_labor_usd, 4560);
assert.equal(finance.capacity_is_not_cash, true);
assert.equal(finance.realizable_cash_savings_usd, null);
assert.equal(finance.payback_months, null);
assert.equal(finance.scenarios.find((row) => row.id === 'base').incremental_software_monthly_usd, 0);
assert.ok(finance.excluded_from_total.some((item) => item.opportunity_id === 'billing-lookup'));
assert.equal(finance.pools.find((pool) => pool.opportunity_id === 'support-drafts').confirmed_current_labor.weekly_usd, 2400);
assert.equal(finance.pools.find((pool) => pool.opportunity_id === 'sales-notes').confirmed_current_labor.weekly_usd, 2160);
assert.equal(finance.pools.every((pool) => pool.implementation_effort.hours == null), true);
assert.match(finance.pools.find((pool) => pool.opportunity_id === 'sales-notes').target_workflow_link, /not attributed to the improved manual/);

const items = portfolio(profile);
assert.equal(items.length, 3);
assert.equal(items[0].id, 'support-drafts');
assert.equal(items[1].id, 'sales-notes');
assert.equal(items[1].depth, 'detailed_playbook');
assert.equal(items[1].material, true);
assert.equal(items[2].kind, 'hypothesis');
assert.match(items[2].hypothesis_label, /Hypothesis, not a confirmed customer fact/);

const record = composeBlueprint({ profile: fieldnote, salesEvidence: { pages: [], failures: [] } });
record.toolkit_files = Object.keys(toolkit(record).files);
const markdown = renderMarkdown(record);
const html = renderHtml(record);
for (const heading of [
  'Executive decision summary',
  'Business assessment and AI readiness',
  'Prioritized opportunity portfolio',
  'Researched technology recommendations',
  'Detailed implementation playbooks',
  'Combined financial business case',
  'Unified implementation roadmap',
  'Downloadable toolkit',
  'Relevant evidence and unresolved questions',
]) {
  assert.match(markdown, new RegExp(heading));
}
assert.match(markdown, /Hypothesis, not a confirmed customer fact/);
assert.equal((markdown.match(/Hypothesis, not a confirmed customer fact/g) || []).length >= 1, true);
assert.doesNotMatch(markdown, /Hypothesis, not a confirmed customer fact\. Hypothesis, not a confirmed customer fact/);
assert.match(markdown, /Current and proposed workflows/);
assert.match(markdown, /6 × 5 × \$80/);
assert.match(markdown, /\$4,560|\$4560/);
assert.doesNotMatch(markdown, /saved_playbook_and_official_pages/);
assert.match(markdown, /retrieved /);
assert.match(markdown, /Capacity is not cash/);
assert.match(markdown, /Leave Copilot off for the first dry run/);
assert.match(markdown, /P1|E1/);
assert.match(markdown, /\$0\.99 per outcome|Essential/);
assert.match(markdown, /HubSpot note|Save note/);
assert.doesNotMatch(markdown, /## Workflow/);
assert.match(markdown, /Sales-note volume is unknown/);
assert.match(markdown, /documentation_retrieved/);
assert.doesNotMatch(markdown, /person keeps the system/);
assert.match(markdown, /AI-assisted target/);
assert.match(markdown, /structured HubSpot note draft|structured CRM note draft/);
assert.match(markdown, /Fireflies/);
assert.match(markdown, /Professional: \$50/);
assert.match(markdown, /toolkit\/index\.html/);
assert.doesNotMatch(markdown, /trigger: Support message arrives/);
assert.doesNotMatch(markdown, /Support message arrives →/);
assert.doesNotMatch(markdown, /concise exploratory guidance/);
assert.doesNotMatch(markdown, /undefined/);
assert.match(markdown, /25%/);
assert.match(markdown, /40%/);
assert.match(markdown, /55%/);
assert.match(markdown, /Sales pilot lead: Assign a pilot seller/);
assert.match(markdown, /Exception branch/);
assert.match(markdown, /Success path/);
assert.match(html, /First action/);
assert.match(html, /Alternatives/);
assert.match(html, /Success criteria/);
assert.match(html, /Exception branch/);
assert.match(html, /stated workload, 100% eligible/);
assert.match(html, /toolkit\/index\.html/);
assert.match(html, /href="https:\/\/www.hubspot.com/);
assert.match(html, /toolkit\/index\.html/);
assert.match(html, /Fieldnote-blueprint-toolkit\.zip/);
assert.match(html, /AI-assisted target/);
assert.equal(record.playbooks.sales_notes.depth, 'detailed_playbook');
assert.ok((record.playbooks.support_drafts.comparison_rows || []).length);
assert.ok((record.playbooks.sales_notes.comparison_rows || []).length);
assert.ok((record.playbooks.support_drafts.commercial_rows || []).length);
assert.ok((record.playbooks.sales_notes.commercial_rows || []).length);
assert.deepEqual(completenessFailures(record), []);
assert.equal(record.purchase_authorized, false);
assert.equal(record.commercial_release_approved, false);
assert.ok(record.toolkit_files.some((name) => /sales-note-prompt/.test(name)));
assert.ok(record.toolkit_files.some((name) => /support-response-prompt/.test(name)));
assert.match(toolkit(record).files['combined-measurement.csv'], /SYN-NOTE-001/);
assert.ok(toolkit(record).files['portfolio-worksheet.html']);
assert.ok(toolkit(record).files['go-no-go.html']);
assert.match(markdown, /Preferred target technology/);
assert.match(markdown, /Production authorized: no/);
assert.match(markdown, /Purchase authorized: no/);
assert.match(markdown, /Decision branches/);
assert.match(markdown, /Excerpt:/);
assert.match(markdown, /Readiness dimensions/);
assert.match(markdown, /approved default research-prioritization rule/);
assert.match(html, /Decision branches|branches/);
assert.match(html, /Page " counter\(page\)/);
assert.match(html, /Preferred target technology/);
assert.doesNotMatch(html, /file:\/\//);
assert.doesNotMatch(markdown, /file:\/\//);
assert.match(html, /Sources and methodology/);
assert.match(html, /Add-ons, not a purchase recommendation|Copilot/);
assert.ok(record.solution_architectures['support-drafts'].preferred_target_technology);
assert.equal(record.solution_architectures['support-drafts'].production_authorized, false);
assert.equal(record.solution_architectures['sales-notes'].purchase_authorized, false);
assert.ok((record.clarification.questions || []).length >= 3);
assert.ok((record.clarification.questions || []).length <= 5);
assert.equal(record.clarification.invent_answers, false);
assert.equal(record.clarification.skip_allowed, true);

const { harbor, northline } = require('../services/assessmentEngine/fixtures');
const harborRecord = composeBlueprint({ profile: harbor });
assert.equal(harborRecord.company_name, 'Harbor Ledger');
assert.equal(harborRecord.combined_finance.weekly_labor_usd, 270);
assert.equal(harborRecord.playbooks.supplier_bills.depth, 'detailed_playbook');
assert.match(renderMarkdown(harborRecord), /QuickBooks Online/);
assert.match(renderMarkdown(harborRecord), /Preferred target technology/);
assert.doesNotMatch(renderMarkdown(harborRecord), /undefined/);

const northRecord = composeBlueprint({ profile: northline });
assert.equal(northRecord.company_name, 'Northline Goods');
assert.equal(northRecord.combined_finance.weekly_labor_usd, 336);
assert.equal(northRecord.playbooks.order_status.depth, 'detailed_playbook');
assert.match(renderMarkdown(northRecord), /Shopify/);
assert.match(renderHtml(northRecord), /Northline-Goods-blueprint-toolkit\.zip/);
assert.match(renderMarkdown(northRecord), /Four support people spend a stated total of 12 hours/);
assert.match(renderMarkdown(harborRecord), /bookkeeper retypes supplier bills/);
assert.match(renderMarkdown(harborRecord), /Native bill entry is documented|bill upload and autofill/);
assert.match(renderMarkdown(harborRecord), /Start baseline and inspection now|go_for_controlled_pilot|controlled pilot/);
assert.match(renderMarkdown(harborRecord), /restricted bill register/);
assert.doesNotMatch(renderMarkdown(harborRecord), /\| QuickBooks Online \| Promising, conditional \|  \|  \|/);
assert.doesNotMatch(renderMarkdown(harborRecord), /\{"id":/);
assert.match(renderMarkdown(northRecord), /Intended-role access|account plan, and EU handling/);
assert.match(renderMarkdown(northRecord), /Start the synthetic rehearsal/);
assert.match(renderMarkdown(record), /Excerpt: [A-Z0-9$]/);
assert.doesNotMatch(renderMarkdown(record), /Excerpt: [a-z]{1,3} /);
assert.ok((harborRecord.roadmap.days_1_30 || []).some((item) => /1–5|1-5|Bills route|manual log/.test(item.action)));
assert.match(renderMarkdown(harborRecord), /stated horizon is 30 days/);
assert.match(renderMarkdown(harborRecord), /base 60% eligible/);
assert.match(renderMarkdown(harborRecord), /about 80 bills a month/);
assert.match(renderMarkdown(record), /Copilot stays off until source isolation is shown/);
assert.doesNotMatch(renderMarkdown(record).split('## 2.')[0], /preferred later conditional drafting product/);
assert.match(record.playbooks.support_drafts.ai_assisted_target, /A person reviews, edits, and sends/);
assert.doesNotMatch(record.playbooks.support_drafts.ai_assisted_target, /preferred later conditional drafting product/);
assert.match(renderMarkdown(harborRecord), /Extract supplier-bill fields/);
assert.match(renderMarkdown(northRecord), /Draft an unsent order-status reply/);
assert.match(renderMarkdown(northRecord), /Required residency: EU/);
assert.match(renderMarkdown(northRecord), /about 400 tickets a month/);
assert.ok((northRecord.roadmap.days_31_60 || []).some((item) => /21-45|21–45/.test(item.action)));
assert.ok(!(northRecord.roadmap.days_1_30 || []).some((item) => /21-45|21–45/.test(item.action)));
assert.match(renderMarkdown(northRecord), /Not in the pilot/);
assert.match(renderMarkdown(harborRecord), /\$ ?25\.21 Per Month/);

const unseenProfile = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'docs/assessment/phase-7c/unseen-benchmark/PROFILE.json'), 'utf8'));
const unseenPlaybookPath = require('path').join(__dirname, '..', 'docs/assessment/phase-7c/redcedar-freight-shipment-status/Redcedar-Freight-shipment-status-playbook.json');
if (require('fs').existsSync(unseenPlaybookPath)) {
  const unseenRecord = composeBlueprint({ profile: unseenProfile });
  assert.equal(unseenRecord.company_name, 'Redcedar Freight');
  assert.equal(unseenRecord.combined_finance.weekly_labor_usd, 243);
  assert.equal(unseenRecord.playbooks.shipment_status.depth, 'detailed_playbook');
  assert.match(renderMarkdown(unseenRecord), /ShipStation/);
  assert.match(renderMarkdown(unseenRecord), /Preferred target technology/);
  assert.match(renderHtml(unseenRecord), /Redcedar-Freight-blueprint-toolkit\.zip/);
  assert.equal(unseenRecord.solution_architectures['shipment-status'].production_authorized, false);
  assert.equal(unseenRecord.solution_architectures['shipment-status'].purchase_authorized, false);
  assert.doesNotMatch(renderMarkdown(unseenRecord), /undefined/);
  assert.doesNotMatch(renderMarkdown(unseenRecord), /\| ShipStation \| Promising, conditional \|  \|  \|/);
  assert.match(renderMarkdown(unseenRecord), /Official page retrieval failed/);
  assert.match(renderMarkdown(unseenRecord), /Draft an unsent shipment-status reply/);
  assert.match(renderMarkdown(unseenRecord), /about 180 status emails a month/);
  assert.doesNotMatch(renderMarkdown(unseenRecord), /preferred evidence-backed target/);
  assert.match(renderMarkdown(unseenRecord), /no ShipStation click path is documented/);
}

const { clarificationForBlueprint, applyClarificationAnswers } = require('../services/blueprint/clarify');
const stage = clarificationForBlueprint(profile);
assert.ok(stage.questions.length >= 3 && stage.questions.length <= 5);
assert.equal(stage.questions.every((item) => item.answer == null), true);
const skipped = applyClarificationAnswers(stage, [{ id: stage.questions[0].id, skipped: true }]);
assert.equal(skipped.questions[0].status, 'skipped');
assert.equal(skipped.questions[0].answer, null);
assert.equal(skipped.recommendation_mode, 'conditional');
assert.equal(skipped.purchase_authorized, false);
const answered = applyClarificationAnswers(stage, [{ id: stage.questions[0].id, answer: 'unknown still' }]);
assert.equal(answered.questions[0].answer, 'unknown still');
assert.equal(applyClarificationAnswers(stage, [{ id: 'missing', answer: 'invented' }]).questions.every((item) => item.answer == null), true);

if (require('fs').existsSync(unseenPlaybookPath)) {
  const unseenClarify = clarificationForBlueprint(require('../services/assessmentEngine/profile').analyzeProfile(unseenProfile));
  assert.ok(unseenClarify.questions.length >= 3 && unseenClarify.questions.length <= 5);
  assert.equal(unseenClarify.questions.every((item) => item.answer == null), true);
  assert.match(unseenClarify.questions.map((item) => item.question).join(' '), /ShipStation|Gmail|Google Sheets/);
}

{
  const { chromeBinary } = require('../services/blueprint/pdf');
  assert.equal(chromeBinary(['no-such-chrome-command', '/no/such/chrome', process.execPath]), process.execPath);
  assert.equal(chromeBinary(['no-such-chrome-command', '/no/such/chrome']), null);
}

console.log('blueprint tests ok');
