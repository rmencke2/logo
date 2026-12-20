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
console.log('blueprint tests ok');
