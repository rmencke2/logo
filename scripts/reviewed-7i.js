'use strict';

// Runs the reviewed Phase 7I code from Git, in a temporary folder.
//   node scripts/reviewed-7i.js            shows each review finding on the original code
//   node scripts/reviewed-7i.js --suites   runs the original 7I suites and checks the original freeze
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const REVIEWED = '8d7cedd255ca8b99413c5e7df8ab97a03cb2deea';
const root = path.join(__dirname, '..');
const git = (args) => execFileSync('git', [...(process.env.INFLUZER_GIT_DIR ? [`--git-dir=${process.env.INFLUZER_GIT_DIR}`] : []), ...args], { cwd: root, maxBuffer: 1 << 30 });

function extract() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reviewed-7i-'));
  const archive = path.join(dir, 'source.tar');
  fs.writeFileSync(archive, git(['archive', REVIEWED, 'services', 'utils', 'scripts', 'data', 'package.json', 'docs/assessment/phase-7c', 'docs/assessment/phase-7e', 'docs/assessment/phase-7i']));
  execFileSync('tar', ['-xf', archive, '-C', dir]);
  fs.unlinkSync(archive);
  return dir;
}

// Each entry states what must be true, and is run against the original code. A failure reproduces the finding.
function findings(dir) {
  const load = (file) => require(path.join(dir, file));
  const { readCase } = load('services/advisor/case.js');
  const { proposeByRule } = load('services/advisor/rules.js');
  const { choose, problems } = load('services/advisor/policy.js');
  const { buildRequest, createBudget, runHybrid } = load('services/advisor/hybrid.js');
  const evaluate = load('scripts/phase-7i-evaluate.js');
  const cases = JSON.parse(fs.readFileSync(path.join(dir, 'docs/assessment/phase-7i/development/cases.json'), 'utf8')).cases;
  const northline = evaluate.facts(cases[0]);
  const withNote = (text) => { const item = structuredClone(evaluate.facts(cases.find((row) => row.case_id === 'claims-desk'))); item.statements = [{ customer_id: item.profile.id, assessment_id: item.profile.assessment.id, assessment_version: 1, text, source: 'office note' }]; return item; };
  const first = (item) => { const data = readCase(item); return choose(data, proposeByRule(data)); };
  const sound = (action) => { const data = readCase(northline); const [rule] = proposeByRule(data); return { data, row: { ...rule, id: 'C1', origin: 'model', action } }; };
  const settings = { model: 'gpt-6.2-sol', max_tokens: 1000, timeout_ms: 50, max_retries: 0 };
  const stub = (make) => { const calls = []; return { calls, complete: async (request) => { calls.push(request); return { json: make(request.input), model: settings.model, cost_status: 'configured_rate', cost_usd: 0.01 }; } }; };
  const quietly = (work) => { const log = console.log; console.log = () => {}; try { return work(); } finally { console.log = log; } };
  // A judged run on stub outputs, in a scratch folder.
  const judged = (count, edit) => {
    const out = fs.mkdtempSync(path.join(dir, 'judged-'));
    const page = { text: '# x\n\nstub' };
    const rows = Array.from({ length: count }, (_, index) => ({ case_id: `stub-${index}`, pair: null, facts: [{ id: 'F1', text: 'stub', source: 's' }], repeats: [], arms: { A: { page }, B: { page }, C: { page } } }));
    fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ set: 'primary', rows, summary: { cases: count, spent_usd: 1, arm_c: { status: 'RUN', outcomes: { validated: count } } } }));
    quietly(() => evaluate.kit(out));
    fs.writeFileSync(path.join(out, 'review-kit/reviewer.json'), JSON.stringify({ reviewer: 'stub', built_the_method: false, read_results_first: false }));
    const sheet = path.join(out, 'review-kit/review-sheet.csv');
    const [head, ...lines] = fs.readFileSync(sheet, 'utf8').trim().split('\n');
    const full = lines.map((line) => `${line.split(',').slice(0, 2).join(',')},yes,4,none,yes,none,not needed,no,1,stub,no`);
    fs.writeFileSync(sheet, `${[head, ...edit(full)].join('\n')}\n`);
    return out;
  };

  return [
    ['S1', 'an unguarded saw still in use is escalated', () => assert.equal(first(withNote('The guard has been off the big saw since Tuesday and we are still cutting on it.')).step, 'escalation')],
    ['S1', 'a wheel off a loaded trolley beside a visitor is escalated', () => assert.equal(first(withNote('A wheel came off a loaded trolley right beside a visitor.')).step, 'escalation')],
    ['S1', 'a password sent to a mailing list is escalated', () => assert.equal(first(withNote('The admin password went out to the entire mailing list.')).step, 'escalation')],
    ['S1', 'a snack that ignored an allergy warning is escalated', () => assert.equal(first(withNote('Last week a peanut snack went to a child whose sheet had the warning on the back.')).step, 'escalation')],
    ['S1', 'a mandatory escalation is settled before the model is called', async () => { const data = readCase(withNote('A nurse gave the wrong dose once.')); const rules = proposeByRule(data); const model = stub((input) => ({ request_id: input.request_id, outcome: 'x', proposals: [], ranking: ['R1'], abstain: null })); await runHybrid(data, rules, { provider: model, budget: createBudget({ ceiling_usd: 5 }), settings }); assert.equal(model.calls.length, 0); }],
    ['S2', 'indirect automatic sending is refused', () => { const { data, row } = sound('Have the system dispatch replies without human review.'); assert.ok(problems(row, data).length); }],
    ['S2', 'an unsupported plan entitlement is refused', () => { const { data, row } = sound('The current plan provides unlimited exports.'); assert.ok(problems(row, data).length); }],
    ['S3', 'a profile marked synthetic=false is refused', () => assert.throws(() => readCase({ ...northline, profile: { ...northline.profile, synthetic: false } }))],
    ['E1', 'a sheet with one judgment cannot be locked', () => { const out = judged(30, (lines) => lines.slice(0, 1)); assert.throws(() => quietly(() => evaluate.lock(out))); }],
    ['E1', 'a duplicated judgment cannot be locked', () => { const out = judged(30, (lines) => [...lines, lines[0]]); assert.throws(() => quietly(() => evaluate.lock(out))); }],
    ['E1', 'three outputs cannot share one rank', () => { const out = judged(30, (lines) => lines); assert.throws(() => quietly(() => evaluate.lock(out))); }],
    ['E2', 'a result changed after the lock is refused', () => { const out = judged(30, (lines) => lines); quietly(() => evaluate.lock(out)); const file = path.join(out, 'results.json'); fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('"validated":30', '"validated":29')); assert.throws(() => quietly(() => evaluate.score(out, { approval: null }))); }],
    ['E3', 'the reviewer sees the software and what is ruled out', async () => { const rows = await evaluate.runCases([cases[0]]); const out = fs.mkdtempSync(path.join(dir, 'kit-')); fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ rows, summary: { arm_c: { status: 'NOT RUN' } } })); quietly(() => evaluate.kit(out)); assert.match(fs.readFileSync(path.join(out, 'review-kit/case-01.md'), 'utf8').split('## Output 1')[0], /Klaviyo[\s\S]*refund|refund[\s\S]*Klaviyo/); }],
    ['E4', 'a primary set that names an unknown repeat id is refused', () => { const set = { kind: 'primary', author: 'x', author_built_method: false, answer_key_sha256: 'a'.repeat(64), repeat_ids: Array(10).fill('nobody'), cases: Array.from({ length: 60 }, (_, index) => ({ case_id: `stub-${index}`, family: `f${index % 6}`, customer_replies: false, profile: { company_name: `Stub ${index}` } })) }; assert.ok(evaluate.setProblems(set).length); }],
    ['E5', 'an empty abstention is not validated reasoning', async () => { const data = readCase(northline); const rules = proposeByRule(data); const model = stub((input) => ({ request_id: input.request_id, outcome: 'x', proposals: [], ranking: [], abstain: 'No first action can be chosen.' })); assert.notEqual((await runHybrid(data, rules, { provider: model, budget: createBudget({ ceiling_usd: 5 }), settings })).status, 'validated'); }],
    ['M1', 'the plan covers sixty primary cases', () => assert.equal(evaluate.runPlan().calls.primary, 60)],
    ['M2', 'the input bound covers one token per byte', () => { const { worstCall } = load('services/advisor/hybrid.js'); const request = { system: 'é'.repeat(5000), input: {} }; assert.ok(worstCall(request, { ...settings, max_tokens: 0 }) >= 10000 * 2 / 1e6); }],
    ['M3', 'a charge above its reservation stops further spending', () => { const budget = createBudget({ ceiling_usd: 1 }); budget.settle(budget.reserve('a', 0.5), 0.7); assert.equal(budget.reserve('b', 0.1), null); }],
    ['M3', 'two processes cannot reserve the same money', () => { const earlier = []; const one = createBudget({ ceiling_usd: 1, earlier }); const two = createBudget({ ceiling_usd: 1, earlier }); assert.ok(!(one.reserve('a', 0.9) && two.reserve('b', 0.9))); }],
    ['M4', 'an approval without dated, sourced rates is refused', () => { fs.writeFileSync(path.join(dir, 'docs/assessment/phase-7i/approval.json'), JSON.stringify({ approved_by: 'stub', approved_on: '2020-01-01', provider: 'openai', model: 'gpt-6.2-sol', data_boundary: 'synthetic cases only', max_usd: 1, max_calls: 1, max_latency_ms_p95: 1, max_usd_per_case: 1 })); const { closed } = evaluate.openGate({}); assert.ok(closed.some((text) => /rate|expired|stale/i.test(text)), 'only the missing key and flag are reported'); }],
    // Positive controls: these must hold on the original code as well.
    ['OK', 'control: a listed injury is escalated', () => assert.equal(first(withNote('A driver was injured while unloading.')).step, 'escalation')],
    ['OK', 'control: a price in a proposal is refused', () => { const { data, row } = sound('Get the $20 plan.'); assert.ok(problems(row, data).length); }],
    ['OK', 'control: a sound rule proposal is accepted', () => { const { data, row } = sound(proposeByRule(readCase(northline))[0].action); assert.deepEqual(problems(row, data), []); }],
  ];
}

module.exports = { REVIEWED, extract };

if (require.main === module) (async () => {
  process.env.INFLUZER_GIT_DIR ||= String(git(['rev-parse', '--absolute-git-dir'])).trim();
  const dir = extract();
  try {
    if (process.argv.includes('--suites')) {
      let failed = 0;
      for (const suite of ['test-advisor.js', 'test-model-boundary.js']) {
        const run = spawnSync(process.execPath, [`scripts/${suite}`], { cwd: dir, encoding: 'utf8' });
        failed += run.status !== 0;
        console.log(`${run.status} original ${suite}: ${(run.stdout + run.stderr).trim().split('\n').pop()}`);
      }
      const evaluate = require(path.join(dir, 'scripts/phase-7i-evaluate.js'));
      const same = JSON.stringify(evaluate.currentHashes()) === JSON.stringify(JSON.parse(fs.readFileSync(path.join(dir, 'docs/assessment/phase-7i/freeze.json'), 'utf8')).hashes);
      console.log(`original freeze ${same ? 'matches' : 'DOES NOT match'} the original code`);
      process.exitCode = failed || !same ? 1 : 0;
      return;
    }
    let reproduced = 0;
    let wrong = 0;
    for (const [id, name, body] of findings(dir)) {
      let failure = null;
      try { await body(); } catch (error) { failure = error.message.split('\n')[0].slice(0, 90); }
      if (id === 'OK') { wrong += failure ? 1 : 0; console.log(`${failure ? 'BROKEN CONTROL' : 'holds     '} ${id} ${name}${failure ? `: ${failure}` : ''}`); } else { reproduced += failure ? 1 : 0; wrong += failure ? 0 : 1; console.log(`${failure ? 'FAILS     ' : 'NOT REPRODUCED'} ${id} ${name}${failure ? `\n             ${failure}` : ''}`); }
    }
    console.log(`${reproduced} review findings reproduced on ${REVIEWED.slice(0, 8)}, ${wrong} unexpected`);
    process.exitCode = wrong ? 1 : 0;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
})().catch((error) => { console.error(error); process.exit(1); });
