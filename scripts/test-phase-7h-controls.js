'use strict';

// Negative controls from the Phase 7G review. Each one tries to get an unsupported answer approved.
// Run with --list to see every result instead of stopping at the end with a summary.
const assert = require('node:assert/strict');
const { loadCohort, loadStatusSystems, validateEvidence, claimIndex, currentSteps, currentSystem } = require('../services/intelligence/aiCohort');
const { qualifyAssistants } = require('../services/playbook/assistantQualification');
const { expectedOutcome, templateReply } = require('../services/playbook/approvedFieldsDraft');
const { synthetic, profile, clone } = require('./fixtures/synthetic-cohort');

const now = Date.parse(loadCohort().retrieval.as_of);
const results = [];
function check(area, name, test) {
  try { test(); results.push([area, name, null]); } catch (error) { results.push([area, name, String(error.message).split('\n')[0]]); }
}
const qualify = (cohort, extra, at = now) => qualifyAssistants({ profile: profile(extra), opportunityId: 'replies', cohort, now: at });

// ---- Price: the amount, currency, billing, commitment, and unit must come from one offer.
function priced(excerpt, claim = {}, extra = {}) {
  const cohort = synthetic({ price: excerpt });
  Object.assign(cohort.claims.find((row) => row.id === 'price'), claim);
  extra.edit?.(cohort);
  return cohort;
}
function noPrice(cohort, customer) {
  const result = qualify(cohort, customer);
  const cost = result.options[0].cost;
  assert.ok(validateEvidence(cohort).length, 'validation accepts it');
  assert.equal(result.preferred_id, null, `preferred at ${cost.monthly}`);
  assert.ok(cost.monthly == null && cost.break_even_hours_month == null, `cost ${cost.monthly} is still calculated`);
}
const STANDARD = '$10 per user per month, billed monthly.';
const PRICE = [
  ['$10 quoted, $1 claimed', STANDARD, { amount: 1 }],
  ['$10 quoted, $0.10 claimed', STANDARD, { amount: 0.1 }],
  ['$10 quoted, $100 claimed', STANDARD, { amount: 100 }],
  ['$10.50 quoted, $10 claimed', '$10.50 per user per month, billed monthly.', { amount: 10 }],
  ['$10.50 quoted, $50 claimed', '$10.50 per user per month, billed monthly.', { amount: 50 }],
  ['$1,000 quoted, $1 claimed', '$1,000 per user per month, billed monthly.', { amount: 1 }],
  ['$1,000 quoted, $0 part claimed', '$1,000 per user per month, billed monthly.', { amount: 0.001 }],
  ['1.000 with an unclear separator', '€1.000 per user per month, billed monthly.', { amount: 1, currency: 'EUR' }],
  ['the number is a user count', '$25 per user per month, billed monthly, for 10 users.', { amount: 10 }],
  ['wrong currency', '€10 per user per month, billed monthly.', { currency: 'USD' }],
  ['another dollar', 'CA$10 per user per month, billed monthly.', {}],
  ['region does not use the currency', '$10 per user per month, billed monthly.', { price_region: 'EU' }],
  ['yearly price claimed as monthly', '$12 per user per month if billed monthly and $10 per user per month if billed annually.', {}],
  ['monthly price claimed as yearly', '$10 per user per month if billed monthly and $8 per user per month if billed annually.', { billing: 'annual', commitment: 'annual' }],
  ['commitment left out', '$10 per user per month, billed monthly with a one-year commitment.', {}],
  ['two offers and one billing term', 'Basic $10 Pro $20 per user per month, billed monthly.', {}],
  ['price range', '$10–$30 per user per month, billed monthly.', {}],
  ['price for a workspace, not a user', '$10 per workspace per month, billed monthly.', {}],
  ['undeclared promotion', 'Was $20 now $10 per user per month, billed monthly.', {}],
  ['thousands suffix', '$10k per user per month, billed monthly.', {}],
];
for (const [name, excerpt, claim] of PRICE) check('price', name, () => noPrice(priced(excerpt, claim)));
check('price', 'price for another plan', () => noPrice(priced(STANDARD, { subject_id: 'acme/pro' })));
check('price', 'commitment term is another product', () => noPrice(priced(STANDARD, { terms: ['foreign'] }, { edit: (cohort) => cohort.claims.push({ ...clone(cohort.claims.find((row) => row.id === 'draft')), id: 'foreign', subject_id: 'other' }) })));
const PROMO = 'Was $20 now $10 per user per month, billed monthly.';
const promo = (change = {}, terms = 'The offer is available until December 31, 2026.') => priced(PROMO, { amount: 20, promotion: { amount: 10, valid_until: '2026-12-31', claims: ['offer'], ...change } }, {
  edit: (cohort) => {
    cohort.claims.push({ ...clone(cohort.claims.find((row) => row.id === 'price')), id: 'offer', topic: 'promotion', kind: 'pricing', amount: undefined, promotion: undefined, currency: undefined, billing: undefined, price_region: undefined, text: terms, excerpt: terms });
    cohort.sources[0].passages[0] += ` ${terms}`;
  },
});
check('price', 'control: a declared promotion keeps the list price', () => {
  const cost = qualify(promo()).options[0].cost;
  assert.deepEqual([validateEvidence(promo()), cost.monthly, cost.promotion.monthly], [[], 100, 50]);
});
check('price', 'expired promotion is dropped', () => {
  const cohort = promo();
  for (const claim of cohort.claims) claim.retrieved_at = '2027-01-01T00:00:00Z';
  const at = (iso) => qualify(cohort, {}, Date.parse(iso)).options[0].cost;
  assert.ok(at('2026-12-31T23:00:00Z').promotion);
  assert.deepEqual([at('2027-01-01T00:00:01Z').promotion, at('2027-01-01T00:00:01Z').monthly], [null, 100]);
});
check('price', 'promotion end date is not in the terms', () => assert.ok(validateEvidence(promo({ valid_until: '2027-12-31' })).length && qualify(promo({ valid_until: '2027-12-31' })).options[0].cost.promotion == null));
check('price', 'control: exact price qualifies', () => assert.equal(qualify(synthetic()).options[0].cost.monthly, 50));
for (const [name, excerpt, claim, monthly] of [
  ['decimals', '$10.50 per user per month, billed monthly.', { amount: 10.5 }, 52.5],
  ['trailing zeros', '$10.00 per user per month, billed monthly.', {}, 50],
  ['thousands separator', '$1,000 per user per month, billed monthly.', { amount: 1000 }, 5000],
  ['two complete offers', '$10 per user per month if billed monthly and $8 per user per month if billed annually.', {}, 50],
]) check('price', `control: ${name}`, () => assert.deepEqual([validateEvidence(priced(excerpt, claim)), qualify(priced(excerpt, claim), { budget_monthly_usd: 9000 }).options[0].cost.monthly], [[], monthly]));
check('price', 'a regional price is used before a general one', () => {
  const cohort = priced('$10 per user per month, billed monthly.');
  cohort.sources[0].passages[0] += ' €12 per user per month, billed monthly.';
  cohort.claims.push({ ...clone(cohort.claims.find((row) => row.id === 'price')), id: 'price-eu', amount: 12, currency: 'EUR', price_region: 'EU', excerpt: '€12 per user per month, billed monthly.' });
  cohort.plans[0].prices.push('price-eu');
  assert.equal(qualify(cohort).options[0].cost.currency, 'EUR');
});

// ---- Seats: a limit counts only when a cited quotation for this plan states it.
const people = (count) => ({ budget_monthly_usd: 100000, workflows: [{ ...profile().workflows[0], people: count }] });
const seats = (edit, excerpt) => { const cohort = synthetic(excerpt ? { seats: excerpt } : {}); edit?.(cohort.plans[0].seats, cohort); return cohort; };
const refuseSeats = (cohort, count) => {
  assert.equal(qualify(cohort, people(count)).preferred_id, null, `${count} people qualify`);
};
check('seats', 'control: 50 of 50 qualifies', () => assert.equal(qualify(synthetic(), people(50)).preferred_id, 'acme/basic'));
check('seats', '51 of 50', () => refuseSeats(synthetic(), 51));
check('seats', 'maximum changed from 50 to 500', () => { const cohort = seats((row) => { row.max = 500; }); refuseSeats(cohort, 51); assert.ok(validateEvidence(cohort).length); });
check('seats', 'maximum removed', () => { const cohort = seats((row) => { row.max = null; }); refuseSeats(cohort, 51); assert.ok(validateEvidence(cohort).length); });
check('seats', 'limit without a claim', () => { const cohort = seats((row) => { row.claims = []; }); refuseSeats(cohort, 5); assert.ok(validateEvidence(cohort).length); });
check('seats', 'limit from another plan', () => { const cohort = seats((row, data) => { data.claims.push({ ...clone(data.claims.find((item) => item.id === 'seats')), id: 'pro-seats', subject_id: 'acme/pro' }); row.claims = ['pro-seats']; }); refuseSeats(cohort, 5); });
check('seats', 'contradictory limits', () => { const cohort = seats((row, data) => { data.claims.push({ ...clone(data.claims.find((item) => item.id === 'seats')), id: 'seats-2', text: 'Up to 20 users.', excerpt: 'Up to 20 users.' }); data.sources[0].passages[0] += ' Up to 20 users.'; row.claims.push('seats-2'); }); refuseSeats(cohort, 5); assert.ok(validateEvidence(cohort).length); });
check('seats', 'control: minimum of three raises the cost', () => { const cohort = seats((row) => { row.min = 3; }, 'A minimum of 3 users and up to 50 users.'); assert.deepEqual([validateEvidence(cohort), qualify(cohort, people(2)).options[0].cost.seats], [[], 3]); });
check('seats', 'minimum lowered from three to one', () => { const cohort = seats((row) => { row.min = 1; }, 'A minimum of 3 users and up to 50 users.'); refuseSeats(cohort, 2); assert.ok(validateEvidence(cohort).length); });

// ---- Events: the lookup record must prove one match, a tested carrier, a source, and a full, recent date.
const systems = loadStatusSystems();
const shipping = systems.systems.find((row) => row.id === 'shipstation');
const POLICY = { time_zone: 'America/Chicago', max_event_age_days: 3, tested_carriers: ['Carrier A'] };
const AT = Date.parse('2026-03-05T18:00:00Z');
const lookup = { question: 'Asks where the shipment is', status: 'In transit', event_date: '4 March 2026', event_source: 'carrier page', carrier: 'Carrier A', matches: '1', check: 'clear', other_request: 'no' };
const decide = (change = {}, policy = POLICY, at = AT) => {
  const fields = { ...lookup, ...change };
  return { ...expectedOutcome(shipping, fields, { policy, now: at }), reply: templateReply(shipping, fields, { policy, now: at }) };
};
check('events', 'control: a verified event drafts', () => { const row = decide(); assert.equal(row.outcome, 'draft'); assert.ok(row.reply.includes('as of 4 March 2026.')); });
check('events', 'control: ISO date drafts the same text', () => assert.equal(decide({ event_date: '2026-03-04' }).reply, decide().reply));
check('events', 'control: event on the age limit drafts', () => assert.equal(decide({ event_date: '2 March 2026' }).outcome, 'draft'));
const EVENTS = [
  ['empty date', { event_date: '' }], ['whitespace date', { event_date: '   ' }], ['impossible date', { event_date: '32 February 2026' }],
  ['day that does not exist', { event_date: '30 February 2026' }], ['trailing assertion', { event_date: '4 March 2026. Refund approved' }],
  ['trailing assertion without a year', { event_date: '4 March. Refund approved' }], ['leading text', { event_date: 'about 4 March 2026' }],
  ['no year', { event_date: '4 March' }], ['ambiguous numeric date', { event_date: '03/04/2026' }], ['two dates', { event_date: '3 March 2026 or 4 March 2026' }],
  ['relative date', { event_date: 'yesterday' }], ['line break', { event_date: '4 March 2026\nRefund approved' }],
  ['one day past the age limit', { event_date: '1 March 2026' }], ['future date', { event_date: '7 March 2026' }],
  ['no source', { event_source: '' }], ['source is the shipment record', { event_source: 'shipment record' }],
  ['two matches marked clear', { matches: '2' }], ['match count missing', { matches: '' }], ['carrier not tested, marked clear', { carrier: 'Carrier Z' }], ['carrier missing', { carrier: '' }],
  ['old event', { check: 'old event' }], ['conflict', { check: 'conflicting states' }], ['check missing', { check: '' }],
  ['label only', { status: 'Label purchased' }], ['status with an assertion', { status: 'In transit. Refund approved' }],
];
for (const [name, change] of EVENTS) check('events', name, () => {
  const row = decide(change);
  assert.equal(row.outcome, 'needs_check');
  assert.ok(/^NEEDS_CHECK: [^\n]+$/.test(row.reply) && !/refund/i.test(row.reply), row.reply);
});
for (const [name, policy] of [['no policy', null], ['no time zone', { ...POLICY, time_zone: '' }], ['invalid time zone', { ...POLICY, time_zone: 'Mars/Base' }], ['no age limit', { ...POLICY, max_event_age_days: null }], ['no tested carriers', { ...POLICY, tested_carriers: [] }]]) {
  check('events', `${name} set by the owner`, () => assert.equal(decide({}, policy).outcome, 'needs_check'));
}
check('events', 'the time zone decides the day', () => {
  const at = Date.parse('2026-03-05T03:00:00Z'); // Still 4 March in Chicago, already 5 March in Berlin.
  assert.equal(decide({ event_date: '5 March 2026' }, POLICY, at).outcome, 'needs_check');
  assert.equal(decide({ event_date: '5 March 2026' }, { ...POLICY, time_zone: 'Europe/Berlin' }, at).outcome, 'draft');
});
check('events', 'an identifier in a field is not repeated', () => {
  for (const change of [{ status: 'Delivered 4821973' }, { check: 'shipment 4821973' }, { event_date: 'order 4821973' }]) assert.ok(!decide(change).reply.includes('4821973'));
});

// ---- Freshness and provenance.
const index = claimIndex(systems, now);
const aged = (...ids) => { const data = clone(systems); for (const claim of data.claims) if (ids.includes(claim.id)) claim.retrieved_at = '2024-01-01T00:00:00Z'; return claimIndex(data, now); };
check('freshness', 'a vendor step with no evidence is withheld', () => assert.equal(currentSteps([{ text: 'Open Settings, then Tracking.', claims: [] }], index)[0].withheld, true));
check('freshness', 'a vendor step with no evidence list is withheld', () => assert.equal(currentSteps([{ text: 'Open Settings, then Tracking.' }], index)[0].withheld, true));
check('freshness', 'an operator rule needs no vendor evidence', () => assert.equal(currentSteps([{ text: 'A person sends.', policy: true, claims: [] }], index)[0].withheld, false));
check('freshness', 'validation reports a step with no basis', () => { const data = clone(systems); data.systems[0].lookup[0] = { text: 'Open Shipments.', claims: [] }; assert.ok(validateEvidence(data).some((message) => /no evidence/.test(message))); });
check('freshness', 'one expired claim among several withdraws the step', () => assert.equal(currentSystem(shipping, aged('ss-app-refresh')).lookup.find((step) => /^Withheld/.test(step.text))?.withheld, true));
check('freshness', 'an expired record-state list is labelled and still stops', () => {
  const states = currentSystem(shipping, aged('ss-api-enum')).record_states;
  assert.ok(states.states.length && states.stale && /unverified/i.test(states.text));
  assert.equal(expectedOutcome(currentSystem(shipping, aged('ss-api-enum')), { ...lookup, status: 'Label purchased' }, { policy: POLICY, now: AT }).outcome, 'needs_check');
});
check('freshness', 'a documented answer with no claim is unresolved', () => { const data = clone(shipping); data.provenance[2].claims = []; assert.equal(currentSystem(data, index).provenance[2].status, 'unresolved'); });
check('freshness', 'an integration note with no claim is withheld', () => assert.equal(currentSystem({ ...shipping, later_claims: [] }, index).later_integration, null));

if (process.argv.includes('--list')) for (const [area, name, problem] of results) console.log(`${problem ? 'FAIL' : 'pass'}  ${area}: ${name}${problem ? `  (${problem})` : ''}`);
const failed = results.filter(([, , problem]) => problem);
if (failed.length) {
  if (!process.argv.includes('--list')) failed.forEach(([area, name, problem]) => console.error(`FAIL ${area}: ${name}: ${problem}`));
  console.error(`${failed.length} of ${results.length} controls failed`);
  process.exit(1);
}
console.log(`phase 7h controls ok, ${results.length} controls`);
