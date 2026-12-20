'use strict';

const assert = require('node:assert/strict');
const { fieldnote } = require('../services/assessmentEngine/fixtures');
const { combinedFinance } = require('../services/blueprint/finance');
const { portfolio } = require('../services/blueprint/portfolio');
const { composeBlueprint } = require('../services/blueprint/compose');
const { renderMarkdown } = require('../services/blueprint/render');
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

const items = portfolio(profile);
assert.equal(items.length, 3);
assert.equal(items[0].id, 'support-drafts');
assert.equal(items[1].id, 'sales-notes');
assert.equal(items[2].kind, 'hypothesis');
assert.match(items[2].hypothesis_label, /Hypothesis, not a confirmed customer fact/);

const record = composeBlueprint({ profile: fieldnote, salesEvidence: { pages: [], failures: [] } });
const markdown = renderMarkdown(record);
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
assert.match(markdown, /P1/);
assert.match(markdown, /\$0\.99 per outcome/);
assert.match(markdown, /HubSpot note/);
assert.match(markdown, /Current and proposed workflows/);
assert.doesNotMatch(markdown, /## Workflow/);
assert.match(markdown, /Sales-note volume is unknown/);
assert.match(markdown, /documentation_retrieved/);
assert.doesNotMatch(markdown, /person keeps the system/);
assert.equal(record.purchase_authorized, false);
assert.equal(record.commercial_release_approved, false);
console.log('blueprint tests ok');
