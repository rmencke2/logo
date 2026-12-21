'use strict';

const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { CASES, build, replayClock } = require('./phase-7g-cycle');
const { loadCohort, loadStatusSystems } = require('../services/intelligence/aiCohort');
const { compare } = require('./compare-reply-methods');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file));

// Frozen packets, benchmark profiles, rubrics, and the release check must match the hashes taken before Phase 7G.
const frozen = JSON.parse(read('docs/assessment/phase-7g/frozen-hashes.json'));
const localOnly = /phase-7f\/.*\.pdf$/; // The two printed Phase 7F PDFs are not committed.
for (const [file, hash] of Object.entries(frozen.files)) {
  if (localOnly.test(file) && !fs.existsSync(path.join(root, file))) continue;
  assert.equal(crypto.createHash('sha256').update(read(file)).digest('hex'), hash, `${file} changed`);
}

// Shared code names no benchmark customer and no figure that belongs to one.
const shared = ['services/intelligence/aiCohort.js', 'services/playbook/assistantQualification.js', 'services/playbook/approvedFieldsDraft.js', 'services/playbook/draftEvaluation.js', 'services/blueprint/assistantOverlay.js', 'data/intelligence/ai-cohort.json', 'data/intelligence/status-systems.json'];
for (const file of shared) assert.ok(!/northline|redcedar|fieldnote|harbor|582|421\.2/i.test(read(file).toString()), `${file} names a benchmark customer`);

const cohort = loadCohort();
const systems = loadStatusSystems();
const now = replayClock(cohort);
const foreign = { 'northline-goods': /ShipStation|booking change|ledger|coordinator|Redcedar/i, 'redcedar-freight': /Shopify|refund|ledger|order edit|Klaviyo|Northline/i };
const LABOR = { 'northline-goods': [336, 582.4], 'redcedar-freight': [243, 421.2] };

for (const item of CASES) {
  const id = item.profile.id;
  const dir = `docs/assessment/phase-7g/${id}-blueprint`;
  const stem = item.profile.company_name.replace(/\s+/g, '-');
  const result = build(item, { cohort, systems, now });
  const { record, qualification } = result;

  // The saved packet is what the code produces now.
  assert.equal(read(`${dir}/${stem}-blueprint.md`).toString(), result.markdown, `${id}: rebuild the packet`);
  assert.equal(read(`${dir}/${stem}-blueprint.html`).toString(), result.html);
  assert.equal(read(`${dir}/${stem}-blueprint.json`).toString(), JSON.stringify(record, null, 2));
  assert.equal(read(`${dir}/qualification.json`).toString(), JSON.stringify(qualification, null, 2));
  for (const [name, body] of Object.entries(result.toolkit.files)) assert.equal(read(`${dir}/toolkit/${name}`).toString(), body, name);
  assert.deepEqual(fs.readdirSync(path.join(root, dir, 'toolkit')).sort(), ['index.html', ...Object.keys(result.toolkit.files)].sort());

  const everything = [result.markdown, result.html, JSON.stringify(record), JSON.stringify(result.evidenceArchive), ...Object.values(result.toolkit.files)].join('\n');
  assert.ok(!foreign[id].test(everything), `${id}: ${everything.match(foreign[id])?.[0]} belongs to another customer`);

  // Seven answers, first, in both outputs.
  assert.equal(record.decision_brief.length, 7);
  for (const row of record.decision_brief) assert.ok(row.answer && result.markdown.includes(row.question) && result.html.includes(row.question));

  // Nothing calls an unresolved option compliant, preferred, or a fallback, in any output.
  const unmet = qualification.options.filter((option) => option.disposition !== 'candidate').map((option) => option.id);
  assert.ok(![qualification.preferred_id, qualification.strict_residency_id, ...qualification.alternative_ids].some((value) => unmet.includes(value)));
  if (item.profile.residency_required) {
    assert.equal(qualification.preferred_id, null);
    assert.ok(!/(?<!not shown to )meets? (the |every )?EU residency|EU[- ]compliant|satisf(y|ies) (the |every )?EU/i.test(result.markdown), 'no compliance claim');
    for (const text of [result.markdown, result.html, result.toolkit.files['ai-account-check.md'], JSON.stringify(qualification)]) assert.ok(/residency/i.test(text) && /logs and cached content/i.test(text));
    assert.ok(result.toolkit.files['ai-draft-safeguards.md'].includes('synthetic cases only until the data owner accepts the EU terms'));
  }

  // Money and release state.
  assert.equal(record.combined_finance.weekly_labor_usd, LABOR[id][0]);
  assert.equal(record.combined_finance.scenarios.find((row) => row.id === 'base').monthly_capacity_usd, LABOR[id][1]);
  assert.equal(record.technology_strategy.budget.recommended_new_spend_monthly_usd, 0);
  assert.equal(record.price_usd, 49);
  for (const flag of ['commercial_ready', 'purchase_authorized', 'production_authorized', 'commercial_release_approved', 'model_called']) assert.equal(result.manifest[flag], false, flag);
  assert.equal(result.manifest.score, null);
}

// A company outside the benchmark gets its own answer from the same code.
const invented = { ...CASES[1].profile, company_name: 'Test Parcel Desk', region: 'EU', residency_required: 'EU', stack: [{ name: 'ShipStation', slug: 'shipstation' }] };
const variation = build({ ...CASES[1], profile: invented }, { cohort, systems, now });
assert.equal(variation.qualification.preferred_id, null);
assert.ok(!/Google is already on the stack/.test(variation.markdown));
assert.ok(/EU residency/.test(variation.toolkit.files['ai-account-check.md']));

const methods = compare();
assert.equal(JSON.stringify(methods, null, 2), read('docs/assessment/phase-7g/method-comparison.json').toString());
for (const row of methods) {
  assert.equal(row.economics.measured_monthly_capacity_usd, null);
  assert.equal(row.methods.assistant_with_review.status, 'BLOCKED');
  assert.ok(row.matched_cases >= 10);
}
const experiment = JSON.parse(read('docs/assessment/phase-7g/model-experiment/plan.json'));
assert.equal(experiment.status, 'BLOCKED');
assert.ok(!JSON.stringify(experiment).includes('"output":'), 'no model output is claimed');
console.log(`phase 7g regression tests ok, ${Object.keys(frozen.files).length} frozen files checked`);
