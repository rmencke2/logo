'use strict';

// Negative controls from the independent Phase 7H review, with the positive controls that must keep working.
// Run with --list to see every result.
const assert = require('node:assert/strict');
const { loadCohort, loadStatusSystems, validateEvidence, claimIndex, currentSystem } = require('../services/intelligence/aiCohort');
const { qualifyAssistants } = require('../services/playbook/assistantQualification');
const { expectedOutcome, templateReply } = require('../services/playbook/approvedFieldsDraft');
const { discover, decide } = require('../services/discovery/discover');
const { subjectOf, assertSameSubject } = require('../services/discovery/subject');
const { sheet } = require('../services/discovery/sheet');
const { synthetic, profile, clone } = require('./fixtures/synthetic-cohort');

const now = Date.parse(loadCohort().retrieval.as_of);
const results = [];
function check(area, name, test) {
  try { test(); results.push([area, name, null]); } catch (error) { results.push([area, name, String(error.message).split('\n')[0]]); }
}

// ---- Offers. Every term must belong to one offer for the claimed plan.
const US = { region: 'US', residency_required: null };
function priced(excerpt, claim = {}, seats = {}) {
  const cohort = synthetic({ price: excerpt });
  Object.assign(cohort.claims.find((row) => row.id === 'price'), { price_region: 'US' }, claim);
  Object.assign(cohort.plans[0].seats, seats);
  return cohort;
}
const qualify = (cohort, customer = US) => qualifyAssistants({ profile: profile(customer), opportunityId: 'replies', cohort, now });
function refused(cohort) {
  assert.ok(validateEvidence(cohort).length, 'validation accepts it');
  const result = qualify(cohort);
  const { cost } = result.options[0];
  assert.equal(result.preferred_id, null, 'preferred');
  assert.ok(cost.monthly == null && cost.break_even_hours_month == null && cost.over_budget == null, 'a cost, break-even, or budget result is still calculated');
  // The same result as the reader would see it, in the decision that uses the price.
  const customer = { ...profile(US), company_name: 'Test Desk', forbidden: [] };
  customer.workflows = [{ ...customer.workflows[0], statement: 'The team spends 10 hours a week answering status messages.', function: 'support' }];
  const qualification = qualifyAssistants({ profile: customer, opportunityId: 'replies', cohort, now });
  const decision = discover({ profile: customer, workflowId: 'replies', qualification });
  assert.equal(decision.economics.ai_monthly_usd, null, 'the decision uses the price');
  assert.ok(!/list price/.test(sheet(decision, { companyName: 'Test Desk' }).markdown), 'the sheet prints the price');
}
for (const [name, excerpt, claim] of [
  ['Canada only, US claimed', 'Canada only. $10 per user per month, billed monthly.'],
  ['restriction after the price', '$10 per user per month, billed monthly. Available in Canada only.'],
  ['restriction with other words', 'For customers in Canada: $10 per user per month, billed monthly.'],
  ['region excluded', '$10 per user per month, billed monthly. Not available in the United States.'],
  ['restricted place not recognized', 'Offer valid only in Ruritania. $10 per user per month, billed monthly.'],
  ['worldwide claimed, restricted offer', 'US only. $10 per user per month, billed monthly.', { price_region: '*' }],
  ['unit borrowed from the next plan', 'Basic $10 per month. Pro $25 per user per month.'],
  ['unit borrowed from the previous plan', 'Pro $25 per user per month. Basic $10 per month.'],
  ['price of another named plan', 'Pro $10 per user per month, billed monthly.'],
  ['commitment before the price', 'Annual commitment required. $10 per user per month, billed monthly.'],
  ['commitment in other words', 'Minimum term of 12 months. $10 per user per month, billed monthly.'],
  ['commitment after the price', '$10 per user per month, billed monthly. A yearly contract is required.'],
  ['introductory price not declared', '$10 per user per month, billed monthly, for the first 3 months.'],
  ['new customers only', 'New customers only: $10 per user per month, billed monthly.'],
  ['starting price', 'Starting from $10 per user per month, billed monthly.'],
  ['seat limit inside the price is ignored', '$10 per user per month, billed monthly, for up to 3 users.'],
  ['seat minimum inside the price is ignored', '$10 per user per month, billed monthly, with at least 10 users.'],
  ['cadence borrowed from the next plan', 'Basic $10 per user. Pro $25 per user per month, billed monthly.'],
]) check('offers', name, () => refused(priced(excerpt, claim)));
const accepted = (excerpt, claim, seats, monthly = 50) => { const cohort = priced(excerpt, claim, seats); assert.deepEqual([validateEvidence(cohort), qualify(cohort).options[0].cost.monthly], [[], monthly]); };
check('offers', 'control: plain offer', () => accepted('$10 per user per month, billed monthly.'));
check('offers', 'control: US only for a US customer', () => accepted('US only. $10 per user per month, billed monthly.'));
check('offers', 'control: own terms beside another plan', () => accepted('Basic $10 per user per month. Pro $25 per user per month.'));
check('offers', 'control: a declared commitment before the price', () => accepted('Annual commitment required. $10 per user per month, billed monthly.', { commitment: 'annual' }));
check('offers', 'control: no commitment stated in words', () => accepted('No annual commitment. $10 per user per month, billed monthly.'));
check('offers', 'control: shared terms for every plan', () => accepted('Prices are per user per month, billed monthly. Basic $10. Pro $25.'));
check('offers', 'control: a commitment for the other price only', () => accepted('$10 per user per month, billed monthly. With an annual commitment, $8 per user per month.'));
check('offers', 'control: the saved vendor evidence still validates', () => assert.deepEqual([validateEvidence(loadCohort()), validateEvidence(loadStatusSystems())], [[], []]));

// ---- Customer binding.
const print = (change = {}) => ({
  id: 'print-a', assessment: { id: 'as-1', version: 1 }, company_name: 'Print Desk', region: 'US', stack: [{ name: 'Shared folder', slug: 'shared-folder' }], forbidden: [], goals: [],
  workflows: [{ id: 'packs', function: 'planning', statement: 'Two planners spend ten hours a week preparing job packs.', people: 2, hours_per_week: 10, hours_are_total: true, hourly_rate_usd: 30, volume: 'about 100 job packs a month' }], ...change,
});
const ids = { customer_id: 'print-a', assessment_id: 'as-1', assessment_version: 1 };
const seen = (change = {}) => ({ ...ids, workflow_id: 'packs', metric: 'avoidable_share', value: 1, sample: 30, complete: 30, cohort: 'past', basis: 'measured', source: 'tally', ...change });
const decideFor = (observations, statements = [], who = print()) => discover({ profile: who, workflowId: 'packs', observations, statements });
check('binding', 'control: own observation is used', () => assert.equal(decideFor([seen()]).option, 'prevent'));
for (const [name, change] of [
  ['another customer', { customer_id: 'other' }], ['no customer', { customer_id: undefined }], ['another assessment', { assessment_id: 'as-2' }],
  ['no assessment', { assessment_id: undefined }], ['an older version of the assessment', { assessment_version: 0 }], ['no version', { assessment_version: undefined }], ['version as text', { assessment_version: '1' }],
]) {
  for (const sample of [1, 30]) check('binding', `observation from ${name}, sample ${sample}`, () => assert.throws(() => decideFor([seen({ ...change, sample, complete: sample })]), /refused/));
  check('binding', `statement from ${name}`, () => assert.throws(() => decideFor([], [{ ...ids, text: 'We chase people.', source: 'x', ...change }]), /refused/));
}
check('binding', 'the same facts in another customer give another subject', () => assert.notEqual(subjectOf(print(), 'packs'), subjectOf(print({ id: 'print-b' }), 'packs')));
check('binding', 'another version gives another subject', () => assert.notEqual(subjectOf(print(), 'packs'), subjectOf(print({ assessment: { id: 'as-1', version: 2 } }), 'packs')));
check('binding', 'a profile without an assessment cannot be combined', () => {
  const subject = subjectOf(print({ assessment: undefined }), 'packs');
  assert.throws(() => assertSameSubject(subject, { discovery: { subject } }));
  assert.throws(() => decideFor([seen()], [], print({ assessment: undefined })), /refused/);
});
check('binding', 'a qualification from an identical company is refused', () => {
  const [a, b] = ['desk-a', 'desk-b'].map((id) => ({ ...profile(US), id, assessment: { id: `as-${id}`, version: 1 }, company_name: 'Same Name', forbidden: [] }));
  const qualification = qualifyAssistants({ profile: b, opportunityId: 'replies', cohort: synthetic(), now });
  const [mine] = [clone(a)].map((who) => { who.workflows[0].statement = 'x'; return who; });
  b.workflows[0].statement = 'x';
  assert.throws(() => discover({ profile: mine, workflowId: 'replies', qualification: qualifyAssistants({ profile: b, opportunityId: 'replies', cohort: synthetic(), now }) }), /not made for/);
  assert.ok(qualification.subject);
});

// ---- Event policy.
const shipping = loadStatusSystems().systems.find((row) => row.id === 'shipstation');
const POLICY = { time_zone: 'America/Chicago', max_event_age_days: 3, tested_carriers: ['Carrier A'] };
const AT = Date.parse('2026-03-05T18:00:00Z');
const lookup = { question: 'Asks where the shipment is', status: 'In transit', event_date: '5 March 2026', event_source: 'carrier page', carrier: 'Carrier A', matches: '1', check: 'clear', other_request: 'no' };
function outcome(policy = {}, change = {}, at = AT) {
  const context = { policy: { ...POLICY, ...policy }, now: at };
  const fields = { ...lookup, ...change };
  const text = templateReply(shipping, fields, context);
  const result = expectedOutcome(shipping, fields, context).outcome;
  assert.equal(result === 'draft', !text.startsWith('NEEDS_CHECK'), 'the draft rule and the saved reply disagree');
  return result;
}
for (const [name, policy, change] of [
  ['carrier list is a string, part of the name', { tested_carriers: 'Carrier A' }, { carrier: 'Carrier' }], ['carrier list is a string, same name', { tested_carriers: 'Carrier A' }],
  ['carrier list holds a blank', { tested_carriers: ['Carrier A', ''] }, { carrier: '' }], ['carrier list holds a number', { tested_carriers: ['Carrier A', 7] }],
  ['part of a carrier name', {}, { carrier: 'Carrier' }], ['other case', {}, { carrier: 'carrier a' }], ['carrier given as a list', {}, { carrier: ['Carrier A'] }],
  ['blank age limit', { max_event_age_days: '' }], ['age limit as text', { max_event_age_days: '3' }], ['age limit true', { max_event_age_days: true }], ['age limit in a list', { max_event_age_days: [3] }],
  ['negative age limit', { max_event_age_days: -1 }], ['age limit not a number', { max_event_age_days: NaN }], ['endless age limit', { max_event_age_days: Infinity }],
  ['blank time zone', { time_zone: ' ' }], ['time zone does not exist', { time_zone: 'Mars/Base' }], ['time zone is a number', { time_zone: 5 }],
  ['malformed date', {}, { event_date: '2026-3-5' }], ['date as a list', {}, { event_date: ['5 March 2026'] }], ['event source given as a list', {}, { event_source: ['carrier page'] }],
]) check('events', name, () => assert.equal(outcome(policy, change), 'needs_check'));
check('events', 'approved sources given as a string', () => assert.equal(expectedOutcome({ ...shipping, event_sources: 'carrier page' }, { ...lookup, event_source: 'carrier' }, { policy: POLICY, now: AT }).outcome, 'needs_check'));
check('events', 'control: exact carrier', () => assert.equal(outcome(), 'draft'));
check('events', 'control: an age limit of zero accepts today', () => assert.equal(outcome({ max_event_age_days: 0 }), 'draft'));
check('events', 'an age limit of zero refuses yesterday', () => assert.equal(outcome({ max_event_age_days: 0 }, { event_date: '4 March 2026' }), 'needs_check'));
check('events', 'control: the last allowed day', () => assert.equal(outcome({}, { event_date: '2 March 2026' }), 'draft'));

// ---- Inference and measurement.
const pool = (rows) => new Map(rows.map((row) => [row.metric, { basis: 'measured', ...row }]));
check('measurement', 'one observation does not establish a cause', () => assert.notEqual(decideFor([seen({ sample: 1, complete: 1 })]).status, 'test'));
check('measurement', '26 complete rows of 30 are not enough', () => assert.notEqual(decideFor([seen({ complete: 26 })]).status, 'test'));
check('measurement', 'control: 27 complete rows of 30 are enough', () => assert.equal(decideFor([seen({ complete: 27 })]).status, 'test'));
check('measurement', 'more complete rows than rows', () => assert.throws(() => decideFor([seen({ complete: 31 })]), /refused/));
check('measurement', '80% of cases can be 16.7% of the time', () => {
  const rows = pool([{ metric: 'avoidable_share', value: 0.8, sample: 100, complete: 100, minutes_per_case: { these: 1, others: 20 } }, { metric: 'exception_time_share', value: 20 * 20 / 480, sample: 100, complete: 100 }]);
  const result = decide(rows, 43);
  assert.equal(result.option, 'exceptions');
  assert.ok(Math.abs(result.pools.find((row) => row.cause === 'avoidable').share - 80 / 480) < 1e-9);
});
check('measurement', 'a share of cases never beats a share of time', () => {
  const result = decide(pool([{ metric: 'avoidable_share', value: 0.8, sample: 100, complete: 100 }, { metric: 'exception_time_share', value: 0.6, sample: 100, complete: 100 }]), 43);
  assert.equal(result.option, 'exceptions');
});
check('measurement', 'a share of cases alone is not called the largest cause', () => {
  const decision = decideFor([seen()]);
  assert.ok(!/largest cause/.test(decision.summary) && /how much time/i.test(decision.summary), decision.summary);
  assert.equal(decision.comparison.find((row) => row.id === 'prevent').most_hours_month, null, 'hours are claimed from a share of cases');
});
check('measurement', 'a timed figure from finished cases', () => assert.throws(() => decideFor([seen({ metric: 'time_share.make', value: 0.5, cohort: 'past' })]), /refused/));
check('measurement', 'a measured figure that names no sample group', () => assert.throws(() => decideFor([seen({ cohort: undefined })]), /refused/));
check('measurement', 'net time subtracts setup and extra steps', () => {
  const { netMinutes } = require('../services/discovery/effort');
  assert.deepEqual(netMinutes({ monthly_minutes: 1000, time_share: 0.5, coverage: 0.5, extra_minutes: 50, setup_minutes: 300, months: 3 }), { per_month: 200, over_period: 300 });
  assert.equal(netMinutes({ monthly_minutes: null, time_share: 0.5, coverage: 1 }), null, 'a missing denominator gives no figure');
  assert.equal(netMinutes({ monthly_minutes: 1000, time_share: null, coverage: 1 }), null);
});
check('measurement', 'typing speed is a scenario, not a limit', () => {
  const desk = { ...print(), workflows: [{ ...print().workflows[0], statement: 'Two people spend ten hours a week answering status messages.', volume: 'about 200 messages a month' }] };
  const decision = discover({ profile: desk, workflowId: 'packs' });
  const text = sheet(decision, { companyName: 'x' }).markdown;
  assert.ok(!/at most \d+% of the time|probably not the main cost|should take about/.test(text), text.match(/at most \d+% of the time|probably not the main cost|should take about/)?.[0]);
});

// ---- The first step as printed.
check('sheets', 'past reasons and future timings are two samples', () => {
  const { cohorts } = decideFor([]).experiment;
  assert.deepEqual(cohorts.map((row) => row.id), ['past', 'timed']);
  for (const row of cohorts) assert.ok(row.size > 0 && row.complete_needed === Math.ceil(row.size * 0.9) && row.stop && row.fields.length, row.id);
  assert.notEqual(cohorts[0].stop, cohorts[1].stop);
});
check('sheets', 'no reference to a table that may be elsewhere', () => assert.ok(!/table below/.test(JSON.stringify(decideFor([]).experiment))));
check('sheets', 'the attention filter is tested on ordinary shipments too', () => {
  const system = currentSystem(shipping, claimIndex(loadStatusSystems(), now));
  assert.ok(system.levers.some((row) => /ordinary shipments/i.test(row.quick_check || '') && /time/i.test(row.quick_check)));
});

if (process.argv.includes('--list')) for (const [area, name, problem] of results) console.log(`${problem ? 'FAIL' : 'pass'}  ${area}: ${name}${problem ? `  (${problem})` : ''}`);
const failed = results.filter(([, , problem]) => problem);
if (failed.length) {
  if (!process.argv.includes('--list')) failed.forEach(([area, name, problem]) => console.error(`FAIL ${area}: ${name}: ${problem}`));
  console.error(`${failed.length} of ${results.length} controls failed`);
  process.exit(1);
}
console.log(`phase 7i controls ok, ${results.length} controls`);
