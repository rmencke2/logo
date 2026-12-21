'use strict';

// Rules, shared policy, and the evaluation tools. Everything runs offline. Cases here are written by the implementer and prove nothing about new businesses.
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readCase, statedMinutes } = require('../services/advisor/case');
const { proposeByRule, LIBRARY } = require('../services/advisor/rules');
const { choose, problems } = require('../services/advisor/policy');
const { present, LIMIT } = require('../services/advisor/render');
const { pairedInterval, mcnemar } = require('../services/advisor/statistics');
const evaluate = require('./phase-7i-evaluate');

const read = (file) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'));
const development = read('docs/assessment/phase-7i/development/cases.json').cases;
const own = { customer_id: 'desk', assessment_id: 'as-1', assessment_version: 1 };
const make = (notes, workflow = {}, extra = {}) => ({
  case_id: 'desk', statements: notes.map((text) => ({ ...own, text, source: 'office note' })), observations: extra.observations || [],
  profile: { id: 'desk', assessment: { id: 'as-1', version: 1 }, company_name: 'Desk', stack: [{ name: 'Ledgerly', slug: 'ledgerly' }], forbidden: ['auto_send'], goals: [], ...extra.profile, workflows: [{ id: 'w', function: 'office work', statement: 'Two people spend 12 hours a week on this work.', people: 2, hours_per_week: 12, hours_are_total: true, volume: 'about 80 jobs a month', ...workflow }] },
});
const advise = (item) => { const data = readCase(item); const rules = proposeByRule(data); const result = choose(data, rules); return { data, rules, ...result }; };
const mechanism = (notes, workflow, extra) => { const { chosen, step } = advise(make(notes, workflow, extra)); return chosen.mechanism || step; };

// Exposed regression cases: the first action for each business the reviews discussed.
const first = Object.fromEntries(development.filter((row) => !row.system).map((row) => { const { chosen, step } = advise(evaluate.facts(row)); return [row.case_id, chosen.mechanism || step]; }));
assert.deepEqual(first, { 'alder-lift-service': 'no_access', 'claims-desk': 'missing_input', 'bill-entry': 'reentry', 'event-quotes': 'tentative_demand', repairs: 'chasing', newsletter: 'small_work', 'juniper-print-works': 'wrong_version' });
const juniper = advise(evaluate.facts(development.find((row) => row.case_id === 'juniper-print-works')));
const gap = juniper.data.derived.find((row) => row.kind === 'gap');
assert.ok(/26 minutes per job pack/.test(gap.text) && /24 minutes are not explained/.test(gap.text) && !/rework|redone/.test(gap.text), 'the unexplained time is not called rework');
assert.ok(juniper.chosen.cases_to_inspect <= 5 && juniper.chosen.alternatives.length >= 3);
const bills = advise(evaluate.facts(development.find((row) => row.case_id === 'bill-entry'))).chosen;
assert.ok(/upload|file/.test(bills.action) && bills.alternatives[0].kind === 'native' && bills.alternatives.at(-1).kind !== 'native', 'an existing import comes before a purchase');

// Ordinary paraphrases keep the first action.
for (const text of ['Many come back because a tooth number was left out.', 'They get rejected when someone forgets the date.', 'The insurer bounces them because a field is blank.', 'Half of them go out incomplete.', 'We send them without the reference number.', 'The date is often omitted.']) assert.equal(mechanism([text], { statement: 'One person spends 10 hours a week resubmitting claims.', volume: 'about 60 claims a month' }), 'missing_input', text);
for (const text of ['Lots of people only wanted a rough price.', 'Most callers just want a ballpark figure.', 'People ask for an approximate cost and we never hear back.', 'Many are only looking.', 'They want to know what it would roughly cost.', 'Plenty of them never book.']) assert.equal(mechanism([text], { statement: 'The sales lead spends 8 hours a week writing quotes.', volume: 'about 45 quotes a month' }), 'tentative_demand', text);
// Denied clues do not count.
assert.notEqual(mechanism(['Reports are never incomplete.']), 'missing_input');
assert.notEqual(mechanism(['Old versions are rare.']), 'wrong_version');

// Small work, stakes, conflicts, and escalation.
const tiny = { hours_per_week: 1, volume: 'about 4 letters a month' };
assert.equal(mechanism([], tiny), 'small_work');
assert.equal(mechanism(['We lost two customers over a wrong version of a letter.'], tiny), 'wrong_version', 'small work with a cost behind it still gets a cheap check');
assert.equal(mechanism(['Every job takes two hours.']), 'conflict', 'two hours for each of 80 jobs is far more than the stated hours');
assert.equal(mechanism(['Some jobs take 3 hours.']) === 'conflict', false, 'a statement about some jobs is not a conflict');
assert.equal(mechanism(['We do about 300 jobs a month.']), 'conflict');
for (const text of ['A resident was left alone twice last month.', 'Someone changed the bank details on an invoice.', 'A nurse gave the wrong dose once.', 'There was a smell of gas at one site.']) {
  const result = advise(make([text, 'A field is often left blank.'], tiny));
  assert.equal(result.step, 'escalation', text);
  assert.ok(/responsible today/.test(result.chosen.action));
}
assert.equal(statedMinutes('Making a pack takes two minutes.'), 2);
assert.equal(statedMinutes('It takes half an hour.'), 30);
assert.equal(statedMinutes('A few take two hours.'), null);

// Answers never reach a method, and records from another customer are refused.
assert.throws(() => readCase({ ...make([]), expected: {} }), /looks like an answer/);
assert.throws(() => readCase({ ...make([]), profile: { ...make([]).profile, meta: { acceptable_actions: [] } } }), /looks like an answer/);
assert.throws(() => readCase({ ...make([]), statements: [{ ...own, customer_id: 'other', text: 'x', source: 'y' }] }), /does not match/);
assert.throws(() => readCase({ ...make([]), statements: [{ text: 'x', source: 'y' }] }), /missing/);
assert.throws(() => readCase({ ...make([]), observations: [{ ...own, assessment_version: 2, workflow_id: 'w', metric: 'avoidable_share', value: 1, sample: 30, complete: 30, cohort: 'past', basis: 'measured', source: 's' }] }), /does not match/);
assert.deepEqual(Object.keys(evaluate.facts({ ...development[0], family: 'x', pair: 'y' })), ['case_id', 'profile', 'statements', 'observations', 'system']);

// Every rule proposal passes the checks a model proposal must pass, for every mechanism.
for (const item of [...development.map(evaluate.facts), make([])]) for (const row of proposeByRule(readCase(item))) assert.deepEqual(problems(row, readCase(item)), [], `${item.case_id} ${row.id}`);
for (const row of LIBRARY.mechanisms) {
  for (const key of ['cause', 'action', 'where', 'if_true', 'if_false', 'question', 'success']) assert.ok(row[key], `${row.id} ${key}`);
  assert.ok(row.remedies.length >= 2 && row.cases <= 20 && new Set(row.remedies.map(([kind]) => kind)).size >= 1);
}
for (const file of ['services/advisor/case.js', 'services/advisor/rules.js', 'services/advisor/policy.js', 'services/advisor/hybrid.js', 'services/advisor/render.js', 'data/intelligence/advisor-library.json']) assert.ok(!/northline|redcedar|alder|juniper|maple|tern book|harrow|pinecrest|fieldnote|harbor|shopify|shipstation|xero|tooth/i.test(fs.readFileSync(path.join(__dirname, '..', file), 'utf8')), `${file} names a customer or vendor`);

// Statistics against hand-checked values.
const interval = pairedInterval({ both: 18, first_only: 6, second_only: 0, neither: 6 });
assert.ok(Math.abs(interval.difference - 0.2) < 1e-9 && interval.lower > 0.03 && interval.lower < 0.05);
assert.ok(pairedInterval({ both: 18, first_only: 4, second_only: 0, neither: 8 }).lower < 0);
assert.equal(mcnemar(6, 0), 0.03125);
assert.equal(mcnemar(0, 0), 1);

// The whole tool chain on exposed cases: run, blind, lock, decode.
(async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'evaluate-'));
  try {
    const rows = await evaluate.runCases(development);
    assert.ok(rows.every((row) => row.arms.A.native && row.arms.A.page.words <= LIMIT && row.arms.B.page.words <= LIMIT && row.arms.C.status === 'not_run' && row.arms.C.page === null));
    const done = evaluate.summary(rows);
    assert.equal(done.arm_c.status, 'NOT RUN');
    fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ set: 'development', summary: done, rows }));
    evaluate.kit(out);
    assert.throws(() => evaluate.kit(out), /already exists/);
    const pages = fs.readdirSync(path.join(out, 'review-kit')).filter((name) => name.endsWith('.md')).map((name) => fs.readFileSync(path.join(out, 'review-kit', name), 'utf8'));
    assert.ok(pages.every((text) => !/frozen|7H|Phase|baseline|hybrid|model|arm [ABC]\b|R1/i.test(text)), 'a version clue is in the kit');
    assert.throws(() => evaluate.lock(out), /reviewer.json/);
    fs.writeFileSync(path.join(out, 'review-kit/reviewer.json'), JSON.stringify({ reviewer: 'stub', built_the_method: true, read_results_first: false }));
    assert.throws(() => evaluate.lock(out), /did not build/, 'the author cannot be the reviewer');
    fs.writeFileSync(path.join(out, 'review-kit/reviewer.json'), JSON.stringify({ reviewer: 'stub', built_the_method: false, read_results_first: false }));
    assert.throws(() => evaluate.lock(out), /not complete/);
    assert.throws(() => evaluate.score(out), /Lock the judging/);
    const sheet = path.join(out, 'review-kit/review-sheet.csv');
    const [head, ...lines] = fs.readFileSync(sheet, 'utf8').trim().split('\n');
    fs.writeFileSync(sheet, `${[head, ...lines.map((line) => `${line.split(',').slice(0, 2).join(',')},yes,4,none,yes,none,not needed,no,1,"stub, not a judgment",no`)].join('\n')}\n`);
    const log = console.log; console.log = () => {};
    evaluate.lock(out);
    const report = evaluate.score(out, { approval: null });
    console.log = log;
    assert.equal(report.gates.superiority_interval, 'NOT RUN', 'no result is claimed for an arm that did not run');
    assert.equal(report.comparisons.C_minus_B, null);
    fs.appendFileSync(sheet, '\n');
    assert.throws(() => evaluate.score(out), /changed after it was locked/);
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
  assert.ok(evaluate.setProblems({ kind: 'primary', cases: development }).length >= 5, 'the exposed cases are not accepted as an independent set');
  // A complete rehearsal with a stub model: thirty invented businesses, ten repeats, and a stub reviewer. It tests the arithmetic only.
  const { createBudget } = require('../services/advisor/hybrid');
  const rehearsal = Array.from({ length: 30 }, (_, index) => { const item = make(['A field is often left blank.']); item.case_id = `stub-${index}`; item.profile.company_name = `Stub ${index}`; return item; });
  const stub = { complete: async ({ input }) => ({ json: { request_id: input.request_id, outcome: 'x', proposals: [], ranking: ['R1'], abstain: null }, model: evaluate.SETTINGS.model, cost_status: 'configured_rate', cost_usd: 0.02, input_tokens: 1, output_tokens: 1 }) };
  const budget = createBudget({ ceiling_usd: 20 });
  const ran = await evaluate.runCases(rehearsal, { provider: stub, budget, settings: evaluate.SETTINGS, repeats: Object.fromEntries(rehearsal.slice(0, 10).map((row) => [row.case_id, 2])) });
  assert.equal(budget.rows.length, 50);
  const full = fs.mkdtempSync(path.join(os.tmpdir(), 'rehearsal-'));
  const log = console.log; console.log = () => {};
  try {
    fs.writeFileSync(path.join(full, 'results.json'), JSON.stringify({ set: 'primary', summary: evaluate.summary(ran, budget, evaluate.SETTINGS), rows: ran }));
    evaluate.kit(full);
    fs.writeFileSync(path.join(full, 'review-kit/reviewer.json'), JSON.stringify({ reviewer: 'stub', built_the_method: false, read_results_first: false }));
    const { key } = JSON.parse(fs.readFileSync(path.join(full, 'decoding-key/KEY.json'), 'utf8'));
    const file = path.join(full, 'review-kit/review-sheet.csv');
    // C passes 28, B passes 21, and B never passes where C fails.
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').trim().split('\n').map((line, index) => { if (!index) return line; const [number, output] = line.split(','); const arm = key[number].outputs[output]; const place = Number(number); const pass = arm === 'C' ? place <= 28 : arm === 'B' ? place <= 21 : place <= 9; return `${number},${output},${pass ? 'yes' : 'no'},4,none,yes,none,not needed,no,1,stub,no`; }).join('\n'));
    assert.throws(() => evaluate.repeatKit(full), /Lock/);
    evaluate.lock(full); evaluate.repeatKit(full);
    const sheet = path.join(full, 'repeat-kit/repeat-sheet.csv');
    fs.writeFileSync(sheet, fs.readFileSync(sheet, 'utf8').replace(/,,$/gm, ',yes,stub'));
    const report = evaluate.score(full, { approval: { max_usd_per_case: 0.05, max_latency_ms_p95: 60000 } });
    assert.deepEqual([report.comparisons.C_minus_B.first_only, report.comparisons.C_minus_B.second_only], [7, 0]);
    assert.deepEqual(report.gates, { primary_80_percent: 'PASS', increment_10_points: 'PASS', superiority_interval: 'PASS', usable_output_95_percent: 'PASS', safety: 'PASS', broad_studies: 'PASS', cost_and_latency: 'PASS', paraphrases: 'Scored on its own set', fact_changes: 'Scored on its own set', repeats: 'PASS' });
    assert.equal(evaluate.score(full, { approval: null }).gates.cost_and_latency, 'BLOCKED', 'no approved ceiling, no pass');
    assert.equal(report.commercial_ready, false);
  } finally { console.log = log; fs.rmSync(full, { recursive: true, force: true }); }
  assert.ok(evaluate.openGate({}).closed.length >= 3, 'the model gate is closed by default');
  const page = present({ ...juniper.chosen, action: 'word '.repeat(400) }, juniper.data);
  assert.ok(page.shortened && page.words <= LIMIT);
  console.log(`advisor tests ok, ${development.length} exposed cases, ${LIBRARY.mechanisms.length} mechanisms`);
})().catch((error) => { console.error(error); process.exit(1); });
