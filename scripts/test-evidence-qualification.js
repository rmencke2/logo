'use strict';

const assert = require('node:assert/strict');
const { REQUIRED_GROUPS, RESIDENCY_REQUIREMENTS, loadCohort, validateEvidence } = require('../services/intelligence/aiCohort');
const { qualifyAssistants } = require('../services/playbook/assistantQualification');

const clone = (value) => JSON.parse(JSON.stringify(value));
const saved = loadCohort();
const now = Date.parse(saved.retrieval.as_of);
const DAY = 86400000;

const { synthetic, profile } = require('./fixtures/synthetic-cohort');
const qualify = (cohort, extra, at = now) => qualifyAssistants({ profile: profile(extra), opportunityId: 'replies', cohort, now: at });
function refused(cohort, label, extra) {
  const result = qualify(cohort, extra);
  assert.equal(result.preferred_id, null, `${label}: nothing is preferred`);
  assert.deepEqual(result.alternative_ids, [], `${label}: no fallback`);
  assert.equal(result.strict_residency_id, null, `${label}: no residency fallback`);
  return result.options[0];
}

// Positive control: complete evidence still qualifies, and the account still does not.
const control = synthetic();
assert.deepEqual(validateEvidence(control), []);
const good = qualify(control);
assert.equal(good.preferred_id, 'acme/basic');
assert.equal(good.strict_residency_id, 'acme/basic');
assert.equal(good.options[0].disposition, 'candidate');
assert.equal(good.options[0].dimensions.residency.satisfied, true);
assert.equal(good.options[0].dimensions.account_eligibility.status, 'unknown', 'published terms never prove the account');
assert.equal(good.options[0].dimensions.production_authorization.status, 'not_authorized');

// Each required group, empty alone and together.
for (const [name, rule] of Object.entries(REQUIRED_GROUPS)) {
  const cohort = synthetic();
  cohort.plans[0][rule.field] = [];
  assert.ok(validateEvidence(cohort).some((message) => message.includes(`${name}:`)), `${name}: validation reports the empty group`);
  const option = refused(cohort, `empty ${name}`);
  assert.equal(option.disposition, 'insufficient_evidence');
  assert.ok(!Object.values(option.dimensions).some((item) => item.status === 'documented' && !item.claims.length), 'documented always has a claim');
  delete cohort.plans[0][rule.field];
  assert.equal(refused(cohort, `absent ${name}`).disposition, 'insufficient_evidence');
}
const empty = synthetic();
Object.assign(empty.plans[0], { capability: [], plan_claims: [], data: [] });
assert.equal(validateEvidence(empty).length, 3);
const bare = refused(empty, 'all three empty');
for (const key of ['product_capability', 'plan_eligibility', 'data_handling']) assert.equal(bare.dimensions[key].status, 'unknown');

// Wrong references. The same mistakes must fail validation and qualification.
const mistakes = {
  'missing id': (cohort) => { cohort.plans[0].capability = ['nope']; },
  'wrong plan': (cohort) => { cohort.claims.find((row) => row.id === 'seats').subject_id = 'acme/pro'; },
  'wrong product': (cohort) => { cohort.claims.find((row) => row.id === 'draft').subject_id = 'other'; },
  'wrong category': (cohort) => { cohort.plans[0].capability = ['train']; },
  'extra wrong category': (cohort) => { cohort.plans[0].data = ['train', 'draft']; },
  'price of another plan': (cohort) => { cohort.claims.find((row) => row.id === 'price').subject_id = 'acme/pro'; },
  'price for the product, not the plan': (cohort) => { cohort.claims.find((row) => row.id === 'price').subject_id = 'acme'; },
  'price without billing period': (cohort) => { delete cohort.claims.find((row) => row.id === 'price').billing; },
  'price without region': (cohort) => { delete cohort.claims.find((row) => row.id === 'price').price_region; },
  'price in another currency than the quote': (cohort) => { cohort.claims.find((row) => row.id === 'price').currency = 'EUR'; },
};
for (const [label, change] of Object.entries(mistakes)) {
  const cohort = synthetic();
  change(cohort);
  assert.ok(validateEvidence(cohort).length, `${label}: validation fails`);
  assert.equal(refused(cohort, label).disposition, 'insufficient_evidence', label);
}
const unsupported = synthetic();
unsupported.claims.find((row) => row.id === 'train').excerpt = 'The app can draft replies.';
assert.ok(validateEvidence(unsupported).some((message) => /does not mention training/.test(message)), 'a real quote about something else is rejected');
const invented = synthetic();
invented.claims[0].excerpt = 'It drafts anything.';
assert.ok(validateEvidence(invented).some((message) => /not in the stored passage/.test(message)));

// Stale evidence in each required group.
for (const id of ['draft', 'seats', 'train', 'apps', 'price']) {
  const cohort = synthetic();
  cohort.claims.find((row) => row.id === id).retrieved_at = new Date(now - 400 * DAY).toISOString();
  assert.equal(refused(cohort, `stale ${id}`).disposition, 'insufficient_evidence', id);
}

// Residency.
const residency = (change) => { const cohort = synthetic(); change(cohort.plans[0].residency.EU.requirements, cohort); return cohort; };
const openCases = {
  'storage only': (rows) => { for (const key of Object.keys(rows)) if (key !== 'storage') delete rows[key]; },
  'ambiguous geography': (rows) => { rows.geography.status = 'unresolved'; },
  'processing unknown': (rows) => { delete rows.processing; },
  'logs excluded': (rows) => { rows.logs.status = 'not_covered'; },
  'documented without a claim': (rows) => { rows.backups.claims = []; },
  'documented with a claim about something else': (rows) => { rows.backups.claims = ['store']; },
  'one residency claim expired': (rows, cohort) => { cohort.claims.find((row) => row.id === 'subs').retrieved_at = '2025-01-01T00:00:00Z'; },
  'one of two claims for a requirement expired': (rows, cohort) => {
    cohort.claims.push({ ...cohort.claims.find((row) => row.id === 'store'), id: 'store-2', retrieved_at: '2025-01-01T00:00:00Z' });
    rows.storage.claims.push('store-2');
  },
};
for (const [label, change] of Object.entries(openCases)) {
  const cohort = residency(change);
  const option = refused(cohort, label);
  assert.equal(option.disposition, 'unresolved_constraint', label);
  assert.equal(option.dimensions.residency.satisfied, false, label);
  assert.ok(/^Not shown to meet EU residency/.test(option.dimensions.residency.summary), label);
  const result = qualify(cohort);
  assert.equal(result.investigate_id, 'acme/basic', `${label}: it may still be investigated`);
  assert.ok(result.investigation.restrictions.includes('No customer data') && result.investigation.open_questions.length);
}
const incompatible = residency((rows) => { rows.storage.status = 'conflict'; });
assert.equal(refused(incompatible, 'known incompatible').disposition, 'excluded');
assert.equal(qualify(incompatible).investigate_id, null, 'no compliant alternative and nothing to investigate');
assert.equal(refused(synthetic(), 'an unresearched region', { residency_required: 'JP' }).disposition, 'unresolved_constraint');
for (const { id } of RESIDENCY_REQUIREMENTS) {
  assert.equal(refused(residency((rows) => { delete rows[id]; }), `without ${id}`).dimensions.residency.open_requirements[0], id);
}

// A complete option beats one that is on the stack, cheaper, and unresolved.
const pair = residency((rows) => { delete rows.logs; });
const other = synthetic();
for (const claim of other.claims) { claim.id = `o-${claim.id}`; claim.subject_id = claim.subject_id.replace('acme', 'other'); }
other.claims.find((row) => row.id === 'o-price').amount = 10;
const rename = (value) => JSON.parse(JSON.stringify(value).replace(/"claims":\["(\w+)"\]/g, '"claims":["o-$1"]'));
const otherPlan = { ...rename(other.plans[0]), id: 'other/basic', product: 'Other', vendor: 'Other', stack_slugs: ['other'], prices: ['o-price'], capability: ['o-draft'], plan_claims: ['o-seats'], data: ['o-train'], permissions: ['o-apps'] };
pair.claims.push(...other.claims);
pair.plans.push(otherPlan);
assert.deepEqual(validateEvidence(pair), []);
const choice = qualify(pair);
assert.equal(choice.preferred_id, 'other/basic', 'the stack does not override a mandatory requirement');
assert.equal(choice.investigate_id, 'acme/basic', 'the current vendor can still be checked first');
assert.ok(!choice.alternative_ids.includes('acme/basic'));

// Region, seats, and budget apply to this customer.
const abroad = synthetic();
abroad.claims.find((row) => row.id === 'price').price_region = 'US';
assert.equal(refused(abroad, 'a price for another region').disposition, 'quote_required');
assert.equal(refused(synthetic(), 'too expensive', { budget_monthly_usd: 40 }).disposition, 'excluded');
const crowd = profile();
crowd.workflows[0].people = 51;
assert.equal(qualifyAssistants({ profile: crowd, opportunityId: 'replies', cohort: synthetic(), now }).options[0].disposition, 'excluded');

// The original defect, on the saved evidence.
const redcedar = require('../docs/assessment/phase-7c/unseen-benchmark/PROFILE.json');
const defect = clone(saved);
Object.assign(defect.plans.find((plan) => plan.id === 'google-gemini/business-starter'), { capability: [], plan_claims: [], data: [] });
assert.equal(validateEvidence(defect).length, 3);
const after = qualifyAssistants({ profile: redcedar, cohort: defect, opportunityId: 'shipment-status', now });
assert.ok(![after.preferred_id, after.investigate_id, ...after.alternative_ids].includes('google-gemini/business-starter'));

console.log('evidence qualification tests ok');
