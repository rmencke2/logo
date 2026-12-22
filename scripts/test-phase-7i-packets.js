'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { CASES, build, replayClock, sheetFor, fixture, matchedPairs, splitObservations } = require('./packet-cycle');
const { REQUIRED_GROUPS, RESIDENCY_REQUIREMENTS, loadCohort, loadStatusSystems, claimIndex, currentSystem } = require('../services/intelligence/aiCohort');
const { qualifyAssistants } = require('../services/playbook/assistantQualification');
const { applyAssistantIntelligence, stopRules } = require('../services/blueprint/assistantOverlay');
const { composeBlueprint } = require('../services/blueprint/compose');
const { toolkit } = require('../services/blueprint/toolkit');
const { toolkitZip } = require('../services/blueprint/generate');
const { readStoredZip } = require('../services/mcpCodeModeExport');
const { discover } = require('../services/discovery/discover');
const { synthetic, profile: syntheticProfile } = require('./fixtures/synthetic-cohort');
const { compare } = require('./compare-reply-methods');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file));
const clone = (value) => JSON.parse(JSON.stringify(value));

const shared = ['services/intelligence/aiCohort.js', 'services/intelligence/offers.js', 'services/playbook/assistantQualification.js', 'services/playbook/approvedFieldsDraft.js', 'services/playbook/eventPolicy.js', 'services/playbook/draftEvaluation.js', 'services/blueprint/assistantOverlay.js', 'data/intelligence/ai-cohort.json', 'data/intelligence/status-systems.json'];
for (const file of shared) assert.ok(!/northline|redcedar|fieldnote|harbor|582|421\.2/i.test(read(file).toString()), `${file} names a benchmark customer`);

const cohort = loadCohort();
const systems = loadStatusSystems();
const now = replayClock(cohort);
const context = { cohort, systems, now };
const everything = (result) => [result.markdown, result.html, JSON.stringify(result.record), JSON.stringify(result.packet.architectures.map((row) => row.id)), JSON.stringify(result.evidenceArchive), ...Object.values(result.toolkit.files), result.toolkit.index].join('\n');
const foreign = { 'northline-goods': /ShipStation|booking change|ledger|coordinator|Redcedar|carrier page/i, 'redcedar-freight': /Shopify|refund|ledger|order edit|Klaviyo|Northline/i };
const LABOR = { 'northline-goods': [336, 582.4, 7.8, 3.12, 6.24], 'redcedar-freight': [243, 421.2, 13, 5.2, 10.4] };

for (const item of CASES) {
  const id = item.profile.id;
  const dir = `docs/assessment/phase-7i/packets/${id}-blueprint`;
  const stem = item.profile.company_name.replace(/\s+/g, '-');
  const result = build(item, context);
  const { record, qualification, decision, packet } = result;

  // The saved packet is what the code produces now.
  assert.equal(read(`${dir}/${stem}-blueprint.md`).toString(), result.markdown, `${id}: rebuild the packet`);
  assert.equal(read(`${dir}/${stem}-blueprint.html`).toString(), result.html);
  assert.equal(read(`${dir}/${stem}-blueprint.json`).toString(), JSON.stringify(record, null, 2));
  assert.equal(read(`${dir}/architectures.json`).toString(), JSON.stringify(packet, null, 2));
  for (const [name, body] of Object.entries(result.toolkit.files)) assert.equal(read(`${dir}/toolkit/${name}`).toString(), body, name);
  assert.deepEqual(fs.readdirSync(path.join(root, dir, 'toolkit')).sort(), ['index.html', ...Object.keys(result.toolkit.files)].sort());
  assert.ok(!foreign[id].test(everything(result)), `${id}: ${everything(result).match(foreign[id])?.[0]} belongs to another customer`);
  for (const [, href] of result.toolkit.index.matchAll(/href="([^"]+)"/g)) assert.ok(href.startsWith('../') || result.toolkit.files[href] != null, href);

  // Two independent builds of the archive are the same bytes, and hold exactly the files in the folder.
  const zip = toolkitZip(result.toolkit);
  assert.ok(zip.equals(toolkitZip(build(item, context).toolkit)), `${id}: two builds differ`);
  assert.ok(read(`${dir}/${stem}-blueprint-toolkit.zip`).equals(zip), `${id}: saved archive`);
  for (const entry of readStoredZip(zip)) assert.equal(read(`${dir}/${entry.path}`).toString(), entry.contents.toString(), entry.path);
  // Owner, stop rule, and steps are the same words in the report, the data, the web page, and the toolkit.
  const web = result.html.replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  for (const [where, text] of Object.entries({ report: result.markdown, web, toolkit: result.toolkit.files['first-step.md'], sheet: sheetFor(item, context).markdown })) {
    for (const words of [decision.experiment.owner, decision.experiment.stop, ...decision.experiment.steps]) assert.ok(text.includes(words), `${id}: ${where} lacks "${words.slice(0, 50)}"`);
    if (/under "What the result leads to"/.test(text)) assert.ok(/(#+|<h\d>)\s?(\d\. )?What the result leads to/.test(text), `${id}: ${where} points to a list it does not have`);
  }
  // The two samples have their own sheet, label, row count, and limit.
  for (const cohort of decision.experiment.cohorts) {
    const rows = result.toolkit.files[`first-sample-${cohort.id}.csv`].split('\n').filter((line) => line.startsWith(`${cohort.id},`));
    assert.equal(rows.length, cohort.size);
    assert.ok(result.toolkit.files[`first-sample-${cohort.id}.csv`].includes(cohort.stop));
  }

  // One operative decision. The same words appear in every place that could give an instruction.
  for (const text of [result.markdown, result.html.replace(/&quot;/g, '"').replace(/&#39;/g, "'"), JSON.stringify(record.decision), result.toolkit.index]) assert.ok(text.includes(decision.summary), id);
  assert.equal(record.executive_decision_summary, decision.summary);
  assert.ok(result.toolkit.files['first-step.md'].includes(decision.experiment.title));
  assert.equal(result.manifest.first_step, decision.experiment.title);
  assert.equal(packet.status, 'superseded');
  assert.equal(packet.preferred_id, undefined, 'no earlier design is still preferred');
  assert.ok(packet.former_preferred_id && packet.architectures.every((row) => row.execution_status === 'superseded' && row.preferred_for_first_pilot === undefined));
  // Everything about replies and assistants carries its condition.
  const { condition } = record.conditional_branch;
  for (const name of Object.keys(result.toolkit.files).filter((file) => /^(ai-|saved-replies).*\.md$/.test(file))) assert.ok(result.toolkit.files[name].includes(condition), `${id}: ${name} does not say when to use it`);
  assert.ok(!/(?<!not )[Ss]tart with saved replies|preferred_target_technology|first pilot/.test(result.markdown + JSON.stringify(record)), `${id}: an older instruction survived`);

  // The stop rules are the same list everywhere, and they include a missing date where a date is used.
  const stops = stopRules(currentSystem(systems.systems.find((row) => row.id === item.system), claimIndex(systems, now)));
  for (const rule of stops) for (const text of [result.markdown, ...['saved-replies.md', 'lookup-walkthrough.md', 'go-no-go.md'].map((name) => result.toolkit.files[name])]) assert.ok(text.includes(rule), `${id}: ${rule}`);
  if (item.system === 'shipstation') assert.ok(stops.some((rule) => /date is missing/.test(rule)) && stops.some((rule) => /record state/.test(rule)));

  // Money and release state.
  const [weekly, capacity, minutes, need, half] = LABOR[id];
  assert.equal(record.combined_finance.weekly_labor_usd, weekly);
  const base = record.combined_finance.planning_scenarios.find((row) => row.id === 'base');
  assert.deepEqual([base.monthly_capacity_usd, base.monthly_capacity_at_half_usd], [capacity, capacity / 2]);
  assert.deepEqual([decision.economics.minutes_per_case, decision.economics.minutes_to_save_per_case, decision.economics.minutes_to_save_at_half], [minutes, need, half]);
  assert.equal(record.combined_finance.cash_savings_usd, null);
  assert.equal(record.price_usd, 49);
  for (const flag of ['commercial_ready', 'purchase_authorized', 'production_authorized', 'commercial_release_approved', 'model_called']) assert.equal(result.manifest[flag], false, flag);
  assert.equal(result.manifest.score, null);

  // Residency claims stay narrow.
  const unmet = qualification.options.filter((option) => option.disposition !== 'candidate').map((option) => option.id);
  assert.ok(![qualification.preferred_id, qualification.strict_residency_id, ...qualification.alternative_ids].some((value) => unmet.includes(value)));
  if (item.profile.residency_required) {
    assert.equal(qualification.preferred_id, null);
    assert.ok(!/(?<!not shown to )meets? (the |every )?EU residency|(?<!not described as )EU[- ]compliant|satisf(y|ies) (the |every )?EU/i.test(everything(result)));
    for (const { label } of RESIDENCY_REQUIREMENTS) assert.ok(result.toolkit.files['ai-options.md'].includes(label) && result.toolkit.files['ai-account-check.md'].includes(label), label);
    assert.ok(result.toolkit.files['ai-draft-safeguards.md'].includes('synthetic cases only until the data owner accepts the EU terms'));
  }
}
const red = build(CASES[1], context);
assert.ok(Math.abs(red.decision.economics.ai_break_even[0].minutes_per_month - 166.6666667) < 1e-6);
assert.ok(red.markdown.includes('166.67 minutes a month') && red.markdown.includes('0.93 minutes per status email, or 1.86'));

// Isolation. Two similar customers: each swapped record is refused, and a rebuild gives each its own answer.
const twin = ({ id, ...change }) => ({ ...CASES[1], architect: null, profile: { ...clone(CASES[1].profile), id, assessment: { id: `as-${id}`, version: 1 }, ...change } });
const first = twin({ id: 'first', company_name: 'First Desk', stack: [{ name: 'ShipStation', slug: 'shipstation' }, { name: 'Gmail', slug: 'gmail' }] });
const second = twin({ id: 'second', company_name: 'Second Desk', region: 'EU', residency_required: 'EU', stack: [{ name: 'ShipStation', slug: 'shipstation' }], forbidden: ['auto_send'], budget_monthly_usd: 60 });
const system = systems.systems.find((row) => row.id === 'shipstation');
const parts = (item) => {
  const qualification = qualifyAssistants({ profile: item.profile, opportunityId: item.opportunityId, cohort, now });
  const decision = discover({ profile: item.profile, workflowId: item.opportunityId, system: currentSystem(system, claimIndex(systems, now)), qualification });
  return { qualification, decision, packet: { subject: decision.subject, architectures: [] } };
};
const [own, other] = [parts(first), parts(second)];
const assemble = (records) => applyAssistantIntelligence(composeBlueprint({ profile: first.profile }), { ...records, system, cohort, systems, now });
assert.ok(assemble(own), 'matching records are accepted');
for (const name of ['qualification', 'decision', 'packet']) assert.throws(() => assemble({ ...own, [name]: other[name] }), /not made for this customer and workflow/, `swapped ${name}`);
assert.throws(() => assemble({ ...own, packet: { architectures: [] } }), /not made for this customer/, 'a record without an owner is refused');
assert.throws(() => discover({ profile: first.profile, workflowId: first.opportunityId, qualification: other.qualification }), /not made for this customer/);
assert.throws(() => discover({ profile: CASES[0].profile, workflowId: 'order-status', system }), /not in this customer's software/, 'another customer\'s system');
assert.throws(() => discover({ profile: first.profile, workflowId: first.opportunityId, observations: splitObservations({ ...first.profile }, 'order-status', { find: 0.7, make: 0.2 }) }), /belongs to order-status/);
const mine = assemble(own);
const theirs = applyAssistantIntelligence(composeBlueprint({ profile: second.profile }), { ...other, system, cohort, systems, now });
assert.throws(() => toolkit({ ...mine, toolkit_records: theirs.toolkit_records }), /not made for this customer/, 'swapped toolkit');
const [builtFirst, builtSecond] = [build(first, context), build(second, context)];
assert.ok(!/Second Desk|EU residency/.test(everything(builtFirst)));
assert.ok(!/First Desk|booking change|is already on the stack, so/i.test(everything(builtSecond)), 'no foreign name, permission, or account');
assert.ok(!/Gmail/.test(JSON.stringify([builtSecond.decision, builtSecond.record.customer_facts, builtSecond.record.roadmap])), 'no foreign software in the decision');
assert.equal(builtSecond.qualification.preferred_id, null, 'the EU customer gets its own result');
assert.equal(builtFirst.packet.status, 'none', 'a saved design made for another customer is not used');
assert.equal(build({ ...CASES[1], architect: CASES[0].architect }, context).packet.status, 'none', 'swapped design files');

// Four mandatory evidence groups and seven residency checks: remove each alone, then all together.
const good = synthetic();
const customer = syntheticProfile();
const judge = (data, who = customer) => qualifyAssistants({ profile: who, opportunityId: 'replies', cohort: data, now });
const target = 'acme/basic';
assert.equal(judge(good).preferred_id, target, 'positive control: a fully documented plan is supported');
let removed = 0;
function strip(label, change) {
  const data = clone(good);
  change(data.plans[0]);
  removed += 1;
  const result = judge(data);
  assert.ok(![result.preferred_id, result.strict_residency_id, ...result.alternative_ids].includes(target), `still supported without ${label}`);
}
const groups = Object.values(REQUIRED_GROUPS);
assert.deepEqual([groups.length, RESIDENCY_REQUIREMENTS.length], [4, 7]);
for (const { field } of groups) strip(field, (plan) => { plan[field] = []; });
strip('any group', (plan) => { for (const { field } of groups) plan[field] = []; });
for (const { id } of RESIDENCY_REQUIREMENTS) strip(id, (plan) => { delete plan.residency.EU.requirements[id]; });
strip('any residency evidence', (plan) => { plan.residency.EU.requirements = {}; });
strip('any evidence', (plan) => { for (const { field } of groups) plan[field] = []; plan.residency = {}; });
// Evidence swapped between two similar plans belongs to the other plan and supports nothing.
const swapped = clone(good);
swapped.plans.push({ ...clone(swapped.plans[0]), id: 'other/basic', product: 'Other', vendor: 'Other', stack_slugs: ['other'] });
assert.ok(!['preferred_id', 'investigate_id'].some((key) => judge(swapped, { ...customer, stack: [{ name: 'Other', slug: 'other' }] })[key] === 'other/basic') , 'borrowed evidence');

// Saved experiment files.
const sample = fixture();
for (const item of [...CASES, sample]) {
  const saved = `docs/assessment/phase-7i/packets/decision-sheets/${item.profile.id}`;
  const fresh = sheetFor(item, { ...context, notice: item.label ? `${item.label}. ${item.note}` : null });
  assert.equal(read(`${saved}/decision-sheet.md`).toString(), fresh.markdown);
  assert.equal(read(`${saved}/decision-sheet.html`).toString(), fresh.html);
}
assert.ok(/Development fixture.*not an unseen case/.test(read('docs/assessment/phase-7i/packets/decision-sheets/alder-lift-service/decision-sheet.md').toString()));
assert.equal(read('docs/assessment/phase-7i/packets/matched-pairs.json').toString(), JSON.stringify(matchedPairs(context), null, 2));
const methods = compare();
assert.equal(read('docs/assessment/phase-7i/packets/method-comparison.json').toString(), JSON.stringify(methods, null, 2));
for (const row of methods) {
  assert.equal(row.economics.measured_monthly_capacity_usd, null);
  assert.equal(row.methods.assistant_with_review.status, 'BLOCKED');
  assert.equal(row.methods.current_handling.status, 'NOT RUN');
}
const experiment = JSON.parse(read('docs/assessment/phase-7i/packets/model-experiment/plan.json'));
assert.equal(experiment.status, 'BLOCKED');
assert.ok(!JSON.stringify(experiment).includes('"output":'), 'no model output is claimed');
console.log(`phase 7i packet tests ok, ${removed} evidence removals`);
