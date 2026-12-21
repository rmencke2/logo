'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadCohort, loadStatusSystems } = require('../services/intelligence/aiCohort');
const { discover, decide, rankQuestions, LIBRARY } = require('../services/discovery/discover');
const { readObservations } = require('../services/discovery/observations');
const { sheet } = require('../services/discovery/sheet');
const { bindRecords } = require('../services/discovery/subject');
const { CASES, SPLITS, build, replayClock, sheetFor, fixture, splitObservations, matchedPairs } = require('./packet-cycle');

const cohort = loadCohort();
const systems = loadStatusSystems();
const now = replayClock(cohort);
const context = { cohort, systems, now };
const sample = fixture();

// 1. Every sheet has every required element, in the data and in both outputs.
for (const item of [...CASES, sample]) {
  const { decision, markdown, html } = sheetFor(item, context);
  const id = item.profile.id;
  for (const key of ['outcome', 'framing', 'summary']) assert.ok(decision[key], `${id}: ${key}`);
  assert.ok(decision.facts.length >= 3 && decision.facts.every((row) => row.source), `${id}: every fact names its source`);
  assert.ok(decision.causes.length === LIBRARY.causes.length && decision.causes.every((row) => row.contrary.length), `${id}: every cause has something against it`);
  assert.ok(decision.question && decision.unknowns.length);
  for (const key of ['title', 'why', 'might_fail', 'support']) assert.ok(decision.upstream[key] != null, `${id}: upstream ${key}`);
  for (const key of ['owner', 'steps', 'prerequisites', 'stop', 'reversal', 'success', 'person_when_unsure']) assert.ok(decision.experiment[key]?.length, `${id}: experiment ${key}`);
  for (const option of ['keep', 'process', 'prevent', 'native', 'integrate', 'exceptions', 'ai']) {
    const row = decision.comparison.find((entry) => entry.id === option);
    assert.ok(row && row.verdict && row.risk && row.effort && row.evidence, `${id}: ${option} is compared`);
  }
  for (const heading of ['First step', 'Possible causes', 'The opportunity you did not ask about', 'Options compared', 'What we know', 'What nobody knows yet', 'Limits']) assert.ok(markdown.includes(`## ${heading}`) && html.includes(`<h4>${heading}</h4>`), `${id}: ${heading}`);
  // Traceability: every figure in the summary and the facts comes from the profile, an observation, or arithmetic on them.
  assert.ok(!/undefined|NaN|\[object Object\]|\{\w+\}/.test(markdown), `${id}: ${markdown.match(/undefined|NaN|\[object Object\]|\{\w+\}/)?.[0]}`);
}

// 2. Both matched pairs change the first experiment in the direction of the split, and only the split differs.
const pairs = matchedPairs(context);
for (const pair of pairs) {
  assert.deepEqual([pair.lookup_heavy.status, pair.lookup_heavy.first_option], ['test', 'native'], pair.customer);
  assert.deepEqual([pair.writing_heavy.status, pair.writing_heavy.first_option], ['test', 'process'], pair.customer);
  assert.deepEqual([pair.no_split.status, pair.no_split.first_option], ['measure_first', null], pair.customer);
  assert.ok(/how many active minutes went to finding facts, producing the output/.test(pair.no_split.question), 'the missing fact is named');
}
for (const item of CASES) {
  // Supplying the missing fact changes the decision, and the packet follows it everywhere.
  const before = build(item, context);
  assert.equal(before.decision.question.id, 'time_split');
  for (const [name, split] of Object.entries(SPLITS)) {
    const after = build(item, { ...context, observations: splitObservations(item.profile, item.opportunityId, split) });
    assert.notEqual(after.decision.experiment.title, before.decision.experiment.title);
    assert.ok(after.markdown.includes(after.decision.summary) && !after.markdown.includes(before.decision.summary));
    assert.equal(/The method to test now|Saved replies are the method to test now/.test(after.markdown), name === 'writing_heavy');
    assert.equal(after.record.conditional_branch.status, name === 'writing_heavy' ? 'saved_replies_active' : 'not_active');
  }
  // The table of answers comes from the same decision as the real thing.
  assert.ok(new Set(before.decision.answers.map((row) => row.option)).size >= 5);
}

// 3. Range: one evidence-backed case favors something other than writing, and one incomplete case defers with a question.
const evidenceBacked = sheetFor(sample, context).decision;
assert.deepEqual([evidenceBacked.status, evidenceBacked.option], ['test', 'prevent']);
assert.ok(evidenceBacked.causes[0].evidence.some((row) => row.kind === 'measured'));
const incomplete = sheetFor({ ...sample, statements: [], observations: [] }, context).decision;
assert.equal(incomplete.status, 'measure_first');
assert.ok(incomplete.question.different_actions >= 5);
const bare = JSON.parse(JSON.stringify(sample));
Object.assign(bare.profile.workflows[0], { hours_per_week: null, volume: null });
const unknown = sheetFor({ ...bare, statements: [], observations: [] }, context);
assert.ok(unknown.decision.unknowns.some((row) => /number of/.test(row)) && /no value is calculated/.test(unknown.markdown));

// The choice itself, on numbers alone.
const seen = (values, n = 200) => new Map(Object.entries(values).map(([metric, value]) => [metric, { metric, value, sample: n, complete: n, basis: 'measured', ...(metric === 'avoidable_share' ? { minutes_per_case: { these: 5, others: 5 } } : {}) }]));
const split = (find, make, check, fix, coordinate) => ({ 'time_share.find': find, 'time_share.make': make, 'time_share.check': check, 'time_share.fix': fix, 'time_share.coordinate': coordinate });
assert.equal(decide(seen(split(0.1, 0.1, 0.1, 0.6, 0.1)), 40).option, 'quality');
assert.equal(decide(seen(split(0.1, 0.1, 0.6, 0.1, 0.1)), 40).option, 'review');
assert.equal(decide(seen(split(0.1, 0.1, 0.1, 0.1, 0.6)), 40).option, 'cadence');
assert.equal(decide(seen({ ...split(0.2, 0.2, 0.2, 0.2, 0.2), exception_time_share: 0.8 }), 40).option, 'exceptions');
assert.equal(decide(seen(split(0.5, 0.35, 0.05, 0.05, 0.05), 20), 40).status, 'measure_more', 'a small sample cannot separate 50% from 35%');
assert.equal(decide(seen(split(0.5, 0.35, 0.05, 0.05, 0.05), 400), 40).status, 'test', 'a large one can');
assert.equal(decide(seen({ ...split(0.7, 0.1, 0.1, 0.05, 0.05), avoidable_share: 0.72 }), 40).option, 'prevent', 'near ties go to the cause that comes first in the work');
const casesOnly = seen({ ...split(0.7, 0.1, 0.1, 0.05, 0.05), avoidable_share: 0.72 });
delete casesOnly.get('avoidable_share').minutes_per_case;
assert.equal(decide(casesOnly, 40).option, 'native', 'without minutes, a share of cases does not compete with a share of time');
assert.equal(decide(seen(split(0.7, 0.1, 0.1, 0.05, 0.05)), 3).option, 'keep', 'too little time to justify a project');
assert.equal(decide(seen({ 'time_share.make': 0.3 }), 40).status, 'measure_first', 'most of the time is unexplained');
assert.equal(decide(new Map([['time_share.find', { value: 0.55, basis: 'stated' }], ['time_share.make', { value: 0.45, basis: 'stated' }]]), 40).status, 'measure_more', 'a stated figure is not treated as exact');
assert.ok(rankQuestions(seen(split(0.6, 0.1, 0.1, 0.1, 0.1)), 40, ['avoidable_share']).every((row) => row.id !== 'time_split'), 'an answered question is not asked again');

// Observations need a source and a sample, and must belong to this workflow.
const binding = { customer_id: 'c', assessment_id: 'a', assessment_version: 1 };
const valid = { ...binding, cohort: 'past', complete: 20, workflow_id: 'w', metric: 'avoidable_share', value: 0.5, sample: 20, basis: 'measured', source: 'tally' };
assert.ok(readObservations([valid], 'w', binding));
for (const [label, change] of Object.entries({ 'another workflow': { workflow_id: 'other' }, 'no source': { source: ' ' }, 'no sample': { sample: null }, 'over one': { value: 1.2 }, 'text value': { value: '0.5' }, 'unknown metric': { metric: 'savings' }, 'no basis': { basis: 'guess' } })) {
  assert.throws(() => readObservations([{ ...valid, ...change }], 'w', binding), /refused/, label);
}
assert.throws(() => readObservations([valid, valid], 'w', binding), /repeats/);
assert.throws(() => readObservations(Object.entries(split(0.7, 0.7, 0, 0, 0)).map(([metric, value]) => ({ ...valid, cohort: 'timed', metric, value })), 'w', binding), /more than the whole/);

// Words count as evidence only in the direction they point.
const said = (text) => discover({ profile: sample.profile, workflowId: sample.opportunityId, statements: bindRecords(sample.profile, [{ text, source: 'note' }]) }).causes.find((row) => row.id === 'fix');
assert.equal(said('Wrong addresses cause a second trip.').status, 'stated');
assert.equal(said('We rarely find errors.').status, 'no_evidence');
assert.ok(said('Errors are rare.').contrary.some((row) => row.kind === 'stated'));

// The customer's name never affects the result, and shared code names no benchmark customer.
const plain = (item) => JSON.stringify({ ...sheetFor(item, context).decision, subject: null });
for (const item of CASES) assert.equal(plain(item), plain({ ...item, profile: { ...item.profile, id: 'x', company_name: 'Another Name' } }));
for (const file of ['services/discovery/discover.js', 'services/discovery/sheet.js', 'services/discovery/observations.js', 'services/discovery/subject.js', 'data/intelligence/discovery-patterns.json']) {
  assert.ok(!/northline|redcedar|fieldnote|harbor|alder|shopify|shipstation|klaviyo/i.test(fs.readFileSync(path.join(__dirname, '..', file), 'utf8')), `${file} names a customer or a vendor`);
}

// An unrelated business gets no inbox, shipment, vendor, or drafting language.
assert.ok(!/ShipStation|Shopify|saved repl|shipment|ticket|inbox/i.test(sheetFor(sample, context).markdown));
// A feature on an official page is never presented as switched on.
for (const item of CASES) {
  const { decision, markdown } = sheetFor(item, context);
  for (const row of decision.comparison.filter((entry) => entry.levers.length)) assert.equal(row.evidence, 'documented_feature_not_checked');
  assert.ok(/does not prove how this account is set up/.test(markdown));
  assert.ok(/nothing here switches on an automatic message/.test(markdown));
}
assert.throws(() => sheet(sheetFor(CASES[0], context).decision, { companyName: 'x', claims: new Map() }), /Unknown claim/);
console.log(`discovery tests ok, ${pairs.length} matched pairs, 0 unresolved after the split is supplied`);
