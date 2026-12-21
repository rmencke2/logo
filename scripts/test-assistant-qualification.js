'use strict';

const assert = require('node:assert/strict');
const { loadCohort, loadStatusSystems, validateEvidence } = require('../services/intelligence/aiCohort');
const { qualifyAssistants } = require('../services/playbook/assistantQualification');
const { forbiddenNouns, scopeSentences } = require('../services/playbook/scopedActions');
const { draftingPrompt, testCases, caseEconomics } = require('../services/playbook/approvedFieldsDraft');
const { blocksMarkdown, blocksHtml } = require('../services/blueprint/blocks');
const { CASES, build } = require('./phase-7h-cycle');

const cohort = loadCohort();
const systems = loadStatusSystems();
const now = Date.parse(`${cohort.retrieval.date}T12:00:00Z`);
const clone = (value) => JSON.parse(JSON.stringify(value));
const words = (text) => text.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

// Evidence: a changed excerpt, a changed price, or an unknown claim must be rejected.
assert.deepEqual(validateEvidence(cohort), []);
const badExcerpt = clone(cohort);
badExcerpt.claims[0].excerpt = 'This sentence is not on the page.';
assert.ok(validateEvidence(badExcerpt).some((message) => /not in the stored passage/.test(message)));
const badPrice = clone(cohort);
badPrice.claims.find((claim) => claim.amount).amount = 7;
assert.ok(validateEvidence(badPrice).some((message) => /price is not in the excerpt/.test(message)));
const badReference = clone(cohort);
badReference.plans[0].capability = ['missing-claim'];
assert.ok(validateEvidence(badReference).some((message) => /unknown claim/.test(message)));

// Qualification on an invented company, so nothing depends on the two packets.
const profile = (extra = {}) => ({
  id: 'test-co', budget_monthly_usd: 500, stack: [{ name: 'Outlook', slug: 'outlook' }],
  workflows: [{ id: 'order-status', people: 5, hours_per_week: 10, hours_are_total: true, hourly_rate_usd: 30, volume: 'about 200 tickets a month' }],
  ...extra,
});
const qualify = (extra, at = now) => qualifyAssistants({ profile: profile(extra), opportunityId: 'order-status', cohort, now: at });
const option = (result, id) => result.options.find((item) => item.id === id);

const open = qualify();
assert.equal(open.preferred_id, 'anthropic-claude/team');
const onStack = clone(cohort);
onStack.plans.find((plan) => plan.id === 'openai-chatgpt/business').stack_slugs = ['chat'];
assert.equal(qualifyAssistants({ profile: profile({ stack: [{ name: 'Chat', slug: 'chat' }] }), opportunityId: 'order-status', cohort: onStack, now }).preferred_id, 'openai-chatgpt/business', 'among supported options, a vendor on the stack ranks first');
assert.equal(option(open, 'microsoft-copilot/copilot-business').disposition, 'insufficient_evidence', 'a vendor on the stack still needs evidence');
assert.equal(option(open, 'openai-chatgpt/business').cost.monthly, 125);
assert.equal(option(open, 'google-gemini/business-standard').cost.comparable_with_budget, false, 'euro prices are not compared with a dollar ceiling');
for (const item of open.options) {
  assert.equal(item.dimensions.account_eligibility.status, 'unknown', 'documentation never proves the account');
  assert.equal(item.dimensions.production_authorization.status, 'not_authorized');
}
assert.equal(open.purchase_authorized, false);

const eu = qualify({ residency_required: 'EU' });
assert.equal(option(eu, 'anthropic-claude/team').disposition, 'excluded');
assert.equal(option(eu, 'openai-chatgpt/business').disposition, 'excluded');
assert.equal(option(eu, 'google-gemini/business-starter').disposition, 'excluded');
const standard = option(eu, 'google-gemini/business-standard').dimensions.residency;
assert.equal(standard.requirements.find((row) => row.id === 'storage').status, 'documented');
assert.equal(standard.requirements.find((row) => row.id === 'processing').status, 'not_covered', 'storage is not reported as processing');
assert.equal(eu.preferred_id, null, 'no saved option documents every EU requirement');
assert.equal(option(qualify({ residency_required: 'JP' }), 'anthropic-claude/team').disposition, 'unresolved_constraint', 'an unresearched region stays unknown');
assert.equal(option(qualify({ budget_monthly_usd: 100 }), 'openai-chatgpt/business').disposition, 'excluded');
assert.equal(option(open, 'openai-chatgpt/enterprise').disposition, 'quote_required');
assert.equal(qualify({}, now + 40 * 86400000).preferred_id, null, 'stale evidence qualifies nothing');
const single = profile({ stack: [] });
single.workflows[0].people = 1;
assert.equal(option(qualifyAssistants({ profile: single, opportunityId: 'order-status', cohort, now }), 'anthropic-claude/team').cost.seats, 2, 'minimum seats are priced');

// Wording is limited to the actions this customer forbade.
assert.equal(forbiddenNouns(['auto_send', 'auto_booking_change']), 'automatic sending and booking changes');
assert.equal(scopeSentences('A person sends. No refunds or booking changes.', ['auto_send', 'auto_booking_change']), 'A person sends.');
for (const system of systems.systems) {
  const prompt = draftingPrompt(system, ['auto_send']);
  assert.ok(/NEEDS_CHECK/.test(prompt) && !/refund|booking|ledger/i.test(prompt));
  for (const row of system.wording.filter((item) => item.action === 'person')) assert.ok(prompt.includes(row.status.toLowerCase()), `${row.status} goes to a person`);
  assert.ok(testCases(system, ['auto_refund']).some((row) => row.other_request === 'yes' && /^NEEDS_CHECK/.test(row.expected)));
}
assert.deepEqual(caseEconomics(profile().workflows[0]), { monthly_hours: 43.3, cases_per_month: 200, minutes_per_case: 13, minutes_to_save_per_case: 5.2, minutes_to_save_at_half: 10.4 });
assert.equal(caseEconomics({ hours_per_week: 2, people: 1 }).minutes_per_case, null, 'no volume, no per-message figure');
const block = [{ table: { head: ['A'], rows: [['x | <b>']] } }];
assert.ok(blocksMarkdown(block).includes('x \\| <b>') && blocksHtml(block).includes('x | &lt;b&gt;'));

// Whole packets.
const foreign = {
  'northline-goods': /ShipStation|booking change|ledger|coordinator/i,
  'redcedar-freight': /Shopify|refund|ledger|order edit|Klaviyo/i,
};
for (const item of CASES) {
  const { record, markdown, html, toolkit, evidenceArchive } = build(item, { cohort, systems, now });
  const id = item.profile.id;
  const everything = [markdown, html, ...Object.values(toolkit.files)].join('\n');
  assert.ok(!foreign[id].test(everything), `${id}: ${everything.match(foreign[id])?.[0]} belongs to another company`);
  assert.ok(!/undefined|\[object Object\]|promising_conditional|"usable"/.test(everything + JSON.stringify(record.conditional_branch)), id);

  const sources = record.evidence_and_unresolved.sources;
  const ids = new Set(sources.map((source) => source.id));
  const sheets = [markdown, toolkit.files['ai-options.md']].join('\n');
  const cited = [...sheets.matchAll(/\[(A\d+(?:, A\d+)*)\]/g)].flatMap((match) => match[1].split(', '));
  assert.ok(cited.length > 20);
  for (const label of cited) assert.ok(ids.has(label), `${id}: ${label} has no source`);
  for (const source of sources.filter((row) => /^A\d+$/.test(row.id))) {
    assert.ok(evidenceArchive.sources.find((row) => row.url === source.url).passages.some((passage) => passage.includes(source.excerpt)), `${id}: ${source.id}`);
  }
  assert.ok(evidenceArchive.sources.every((source) => sources.some((row) => row.url === source.url)), 'the archive holds only cited sources');

  const htmlText = words(html.replace(/<[^>]+>/g, ' '));
  const blocks = record.report;
  for (const row of blocks) {
    if (row.text) assert.ok(markdown.includes(row.text) && htmlText.includes(words(row.text)), `${id}: ${row.text}`);
    for (const cell of (row.table?.rows || []).flat()) assert.ok(markdown.includes(String(cell).replace(/\|/g, '\\|')) && htmlText.includes(words(String(cell))), `${id}: ${cell}`);
  }
  for (const [, href] of toolkit.index.matchAll(/href="([^"]+)"/g)) {
    assert.ok(href.startsWith('../') || toolkit.files[href] != null, `${id}: broken toolkit link ${href}`);
  }
  assert.equal(record.combined_finance.incremental_software_monthly_usd, 0);
  assert.equal(record.purchase_authorized, false);
  assert.equal(record.commercial_release_approved, false);
}
console.log('assistant qualification tests ok');
