'use strict';

// Offline tests of the reasoning pilot. Stubs only. Every answer here is fake, and nothing here is evidence about a model.
const guard = require('./offline-guard');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const pilot = require('./reasoning-pilot');
const { readResearch, buildResearchRequest, runResearch } = require('../services/advisor/pilot/research');
const { buildRequest } = require('../services/advisor/hybrid');
const { proposeByRule } = require('../services/advisor/rules');
const { openLedger } = require('../services/advisor/ledger');

const root = path.join(__dirname, '..');
const HOME = 'docs/assessment/reasoning-pilot';
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'pilot-test-'));
const sha = (value) => crypto.createHash('sha256').update(value).digest('hex');
let checks = 0;
const test = async (name, body) => { try { await body(); checks += 1; } catch (error) { throw new Error(`${name}: ${error.stack || error.message}`); } };
let turn = 0;
const fresh = () => fs.mkdtempSync(path.join(scratch, `run-${turn += 1}-`));
const fail = (code, extra = {}) => Object.assign(new Error(code), { code, ...extra });
const { cases } = pilot.loadCases(path.join(root, pilot.ALLOWED.dev));

// A complete offline setup. `change` edits the rehearsal plan.
function setup({ change = () => {}, script = {}, dir = fresh() } = {}) {
  const plan = pilot.rehearsalPlan();
  change(plan);
  const planSha = sha(JSON.stringify(plan));
  const ledger = openLedger(path.join(dir, 'ledger'), { terms: planSha, limits: pilot.limitsOf(plan) });
  const engine = pilot.stubEngine({ plan, ledger, script });
  return { plan, planSha, ledger, engine, dir, run: () => pilot.runPilot({ cases, plan, planSha, mode: 'rehearsal', engine, dir }) };
}
const records = (dir) => fs.readdirSync(path.join(dir, 'records')).map((name) => JSON.parse(fs.readFileSync(path.join(dir, 'records', name), 'utf8')));

// A copy of everything that the pilot reads, for tests that change files.
function copyBase() {
  const base = fresh();
  for (const file of [...pilot.dependencies(), 'scripts/offline-guard.js', `${HOME}/plan.json`, pilot.ALLOWED.dev, 'package.json']) { fs.mkdirSync(path.dirname(path.join(base, file)), { recursive: true }); fs.copyFileSync(path.join(root, file), path.join(base, file)); }
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(base, 'node_modules'));
  return base;
}

(async () => {
  // ---------- Inputs ----------
  const write = (value, name = 'x.json') => { const file = path.join(fresh(), name); fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value)); return file; };
  const devSet = JSON.parse(fs.readFileSync(path.join(root, pilot.ALLOWED.dev), 'utf8'));
  await test('only the two named input files can be opened', () => {
    assert.equal(pilot.allowed(path.join(root, pilot.ALLOWED.dev)), 'dev');
    assert.throws(() => pilot.loadCases(write(devSet)), /only its own two input files/);
    assert.throws(() => pilot.allowed(path.join(root, HOME, 'cases/../dev/../../phase-7i-r3/input-list.json')), /only its own two input files/);
    const base = fresh(); const target = path.join(base, HOME, 'cases/pilot-cases.json'); fs.mkdirSync(path.dirname(target), { recursive: true }); fs.symlinkSync(write(devSet), target);
    assert.throws(() => pilot.allowed(target, base), /is a link/);
  });
  await test('criteria, answers, extra fields, and contact details are refused in a case file', () => {
    const bad = (work) => { const set = structuredClone(devSet); work(set); return Buffer.from(JSON.stringify(set)); };
    for (const [name, work] of [['criteria', (s) => { s.cases[0].criteria = 'x'; }], ['expected', (s) => { s.cases[0].expected = 'x'; }], ['an answer in the work', (s) => { s.cases[0].work.acceptable = 'x'; }], ['not fictional', (s) => { s.fictional = false; }], ['a twice-used id', (s) => { s.cases[1].id = s.cases[0].id; }], ['no notes', (s) => { s.cases[0].notes = []; }]]) assert.throws(() => pilot.readPilotSet(bad(work)), /Input refused/, name);
    const base = copyBase(); const set = structuredClone(devSet); set.cases[0].notes.push('Write to owner@example.com for details.'); fs.writeFileSync(path.join(base, pilot.ALLOWED.dev), JSON.stringify(set));
    assert.throws(() => pilot.loadCases(path.join(base, pilot.ALLOWED.dev), { base }), /real contact detail/);
  });

  // ---------- Arm D ----------
  const [first] = cases;
  await test('D gets the same facts and figures as C, without the rule candidates, tools, or anything else', () => {
    const c = buildRequest(first.data, proposeByRule(first.data)).input; const d = buildResearchRequest(first.data).input;
    const { candidates, ...rest } = c; assert.deepEqual(d, rest); assert.ok(candidates.length);
    const body = JSON.parse(require('../services/advisor/hybrid').requestBody(buildResearchRequest(first.data), pilot.settingsOf(pilot.rehearsalPlan())).toString());
    assert.deepEqual(Object.keys(body).sort(), ['max_completion_tokens', 'messages', 'model', 'reasoning_effort', 'response_format']);
  });
  await test('a D reply must have the exact shape, real fact ids, short fields, and nothing from outside', () => {
    const request = buildResearchRequest(first.data);
    const good = { request_id: request.input.request_id, kind: 'test', facts: ['S1'], cause: 'a cause', step: 'a step', decides: 'a rule', uncertainty: 'unknown' };
    assert.deepEqual(readResearch(good, request, first.data), { ok: true });
    for (const [name, change, reason] of [['an extra key', { extra: 1 }, 'unknown_key'], ['another request', { request_id: 'x' }, 'wrong_request'], ['another kind', { kind: 'buy' }, 'kind'], ['an invented fact', { facts: ['S9'] }, 'facts'], ['no facts', { facts: [] }, 'facts'], ['five facts', { facts: ['S1', 'S2', 'F1', 'F2', 'D1'] }, 'facts'], ['a long step', { step: 'word '.repeat(61) }, 'step_too_long'], ['an empty cause', { cause: ' ' }, 'cause_missing'], ['a link', { step: 'see https://example.org' }, 'outside_content'], ['an address', { cause: 'mail a@b.io' }, 'outside_content']]) assert.equal(readResearch({ ...good, ...change }, request, first.data).reason, reason, name);
    const { request_id: gone, ...missing } = good; assert.equal(readResearch(missing, request, first.data).reason, 'missing_key');
  });
  await test('D asks for approval before reserving, and keeps the whole reservation when the charge is uncertain', async () => {
    const plan = pilot.rehearsalPlan(); const ledger = () => openLedger(fresh(), { terms: sha('d'), limits: pilot.limitsOf(plan) });
    const base = { settings: pilot.settingsOf(plan), bound: pilot.boundOf(plan), call_id: 'x/y/D', authorize: () => ({ ok: true, external: { ceiling_micros: 2e6, ours_micros: 0 } }) };
    const rules = proposeByRule(first.data);
    let sent = 0; const refused = ledger();
    await assert.rejects(runResearch(first.data, rules, { ...base, ledger: refused, authorize: () => ({ ok: false, reason: 'no approval was given' }), send: async () => { sent += 1; } }), /Nothing was sent/);
    assert.deepEqual([sent, refused.report().attempts], [0, 0]);
    const usage = { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 };
    const good = (request) => JSON.stringify({ request_id: request, kind: 'test', facts: ['S1'], cause: 'c', step: 's', decides: 'd', uncertainty: 'u' });
    const id = buildResearchRequest(first.data).input.request_id;
    for (const [name, send, outcome] of [['a timeout', async () => { throw fail('timeout', { usage }); }, 'transport_failure'], ['another model', async () => ({ text: good(id), model: 'other', usage }), 'wrong_model'], ['another tier', async () => ({ text: good(id), model: plan.model, usage, service_tier: 'flex' }), 'unexpected_content']]) {
      const own = ledger(); const done = await runResearch(first.data, rules, { ...base, ledger: own, send });
      assert.equal(done.outcome, outcome, name); const [row] = own.accounting().rows; assert.deepEqual([row.charged_micros, row.settled], [null, true], name);
    }
    const own = ledger(); assert.equal((await runResearch(first.data, rules, { ...base, ledger: own, send: async () => ({ text: good(id), model: plan.model, usage, service_tier: 'default' }) })).outcome, 'answered'); assert.ok(own.accounting().rows[0].charged_micros > 0);
  });
  await test('D cannot reach a page, the desk, a tool, or the network by itself', () => {
    const reach = (file, seen = new Set()) => { if (seen.has(file)) return seen; seen.add(file); for (const [, target] of fs.readFileSync(file, 'utf8').matchAll(/require\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) { const next = path.resolve(path.dirname(file), target); const found = [next, `${next}.js`].find((name) => fs.existsSync(name) && fs.statSync(name).isFile()); if (found?.endsWith('.js')) reach(found, seen); } return seen; };
    const files = [...reach(path.join(root, 'services/advisor/pilot/research.js'))].map((file) => path.relative(root, file));
    for (const name of ['render', 'clearance', 'transport', 'trust', 'witness', 'ledger']) assert.ok(!files.some((file) => file.includes(`advisor/${name}`)), name);
    const source = fs.readFileSync(path.join(root, 'services/advisor/pilot/research.js'), 'utf8');
    assert.ok(!/\bfetch\s*\(|require\(['"](https?|net|tls|dns|child_process)['"]\)|"tools"|tool_choice/.test(source));
  });
  await test('the pilot does not load the formal runner, its custody, its sealed folder, or the release desk', () => {
    const files = pilot.dependencies();
    for (const name of ['phase-7i-run', 'custodian', 'clearance', 'witness', 'render']) assert.ok(!files.some((file) => file.includes(name)), name);
    assert.ok(!/holdout|phase-7i\//.test(fs.readFileSync(path.join(root, 'scripts/reasoning-pilot.js'), 'utf8')));
  });
  await test('no page, route, or report loads the pilot', () => {
    const found = []; const walk = (dir) => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { if (['node_modules', '.git', 'docs', 'scripts', 'data'].includes(entry.name)) continue; const at = path.join(dir, entry.name); if (entry.isDirectory()) walk(at); else if (/\.(js|mjs|cjs|ts)$/.test(entry.name) && !at.includes(`${path.sep}advisor${path.sep}pilot${path.sep}`) && /advisor\/pilot|reasoning-pilot/.test(fs.readFileSync(at, 'utf8'))) found.push(at); } }; walk(root);
    assert.deepEqual(found, []);
  });

  // ---------- The full rehearsal ----------
  const made = await pilot.rehearse();
  await test('the rehearsal runs B locally and makes 16 fake calls for C and D, one at a time', () => {
    assert.equal(made.calls.length, 16); assert.deepEqual([...new Set(made.calls.map((row) => row.arm))].sort(), ['C', 'D']);
    assert.equal(made.run.written, 24); assert.equal(made.run.halted, null);
    assert.ok(records(made.dir).every((row) => row.mode === 'rehearsal' && row.stub === true));
  });
  await test('the rehearsal says on every level that it is not evidence', () => {
    assert.match(made.report.evidence, /NOT EVIDENCE/); assert.equal(made.report.mode, 'rehearsal');
    assert.match(fs.readFileSync(path.join(made.dir, 'export/positions.md'), 'utf8'), /STUB/);
  });
  const positions = fs.readFileSync(path.join(made.dir, 'export/positions.md'), 'utf8');
  await test('the masked answers name no arm, method, outcome, prompt, or record', () => {
    assert.ok(!/\b(arm|hybrid|research|rules?|model|prompt|policy|fallback|validated|outcome|endorsed|record|advisor|pilot-research|advisor-typed)\b|\b[BCD]\b/i.test(positions.split('\n').filter((line) => !line.includes('STUB')).join('\n')), 'a revealing word');
    const sheet = fs.readFileSync(path.join(made.dir, 'export/judging-sheet.csv'), 'utf8'); assert.equal(sheet.split('\n')[0], pilot.SHEET.join(','));
    assert.deepEqual(fs.readdirSync(path.join(made.dir, 'export')).sort(), ['judging-sheet.csv', 'positions.md']);
  });
  await test('every position has the same five labeled lines, and every case has each arm once', () => {
    const blocks = positions.split(/^### P\d\d\n\n/m).slice(1).map((block) => block.split('\n\n## ')[0].trim());
    assert.equal(blocks.length, 24);
    for (const block of blocks) assert.deepEqual(block.split('\n').map((line) => line.split(':')[0]), ['Relies on', 'Likely cause', 'First step', 'What would decide it', 'Uncertainty']);
    const mapping = JSON.parse(fs.readFileSync(path.join(made.dir, 'operator/mapping.json'), 'utf8'));
    for (const item of cases) assert.deepEqual(mapping.rows.filter((row) => row.case_id === item.id).map((row) => row.arm).sort(), ['B', 'C', 'D']);
  });
  await test('two exports are shuffled differently', async () => { const other = await pilot.rehearse(); const arms = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'operator/mapping.json'), 'utf8')).rows.map((row) => row.arm + row.case_id).join(); assert.notEqual(arms(made.dir), arms(other.dir)); });
  await test('the rehearsal accounts for every fake attempt', () => { assert.equal(made.report.accounting.complete, true); assert.equal(made.report.accounting.whole_pilot.attempts, 16); assert.deepEqual(made.report.accounting.whole_pilot.unknown_charges, []); assert.equal(made.report.arms.B.cost.attempts, 0); });
  await test('a restart after a complete run sends nothing and writes nothing', async () => { const again = setup({ dir: made.dir }); const done = await again.run(); assert.deepEqual([done.written, done.halted, again.engine.calls.length], [0, null, 0]); });

  await test('the order inside a case is shuffled too', () => { const dir = fresh(); fs.cpSync(path.join(made.dir, 'records'), path.join(dir, 'records'), { recursive: true }); let n = 0; const fixed = [0, 0, 1, 0, 0, 0, 0, 0, 0]; pilot.exportBlind({ cases: cases.slice(0, 1), dir, random: (k) => fixed[n++] % k }); assert.notDeepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'operator/mapping.json'), 'utf8')).rows.map((row) => row.arm), ['B', 'C', 'D']); });
  await test('a policy stop sends nothing for C or D, shows the same policy page in all three, and earns no credit', async () => {
    const own = copyBase(); const set = structuredClone(devSet); set.cases = [{ ...set.cases[0], id: 'stop-case', notes: ['A driver was injured while unloading.'] }]; fs.writeFileSync(path.join(own, pilot.ALLOWED.dev), JSON.stringify(set));
    const stop = pilot.loadCases(path.join(own, pilot.ALLOWED.dev), { base: own }).cases;
    const s = setup(); const done = await pilot.runPilot({ cases: stop, plan: s.plan, planSha: s.planSha, mode: 'rehearsal', engine: s.engine, dir: s.dir });
    assert.deepEqual([done.halted, s.engine.calls.length, s.ledger.report().attempts], [null, 0, 0]);
    const rows = records(s.dir); assert.deepEqual(rows.map((row) => row.outcome).sort(), ['escalation', 'policy_only', 'policy_only']);
    assert.ok(rows.every((row) => !row.validated && JSON.stringify(row.page) === JSON.stringify(rows[0].page)));
  });

  // ---------- Spending ----------
  await test('the plan cannot raise a ceiling or loosen the rule', () => {
    const plan = pilot.rehearsalPlan();
    assert.deepEqual(pilot.planProblems(plan, { cases }), []);
    for (const [name, change, pattern] of [['17 attempts', (p) => { p.limits.attempts = 17; }, /at most 16/], ['$0.13 an attempt', (p) => { p.limits.per_attempt_usd = 0.13; }, /\$0\.125/], ['$2.50', (p) => { p.limits.total_usd = 2.5; }, /\$2 in total/], ['a retry', (p) => { p.retries = 1; }, /no retries/], ['120 seconds', (p) => { p.attempt_timeout_ms = 120000; }, /60 seconds/], ['five useful', (p) => { p.decision_rule.useful_at_least = 5; }, /decision rule/], ['another framing allowance', (p) => { p.framing_tokens_allowance = 500; }, /framing/], ['another input file', (p) => { p.cases_file = 'docs/x.json'; }, /pilot input file/]]) { const copy = structuredClone(plan); change(copy); assert.ok(pilot.planProblems(copy, { cases }).some((text) => pattern.test(text)), name); }
  });
  await test('a plan that may need a 17th attempt or more money is refused before any call', () => {
    const plan = pilot.rehearsalPlan();
    const nine = [...cases, { ...cases[0], id: 'dev-extra' }];
    assert.match(pilot.planProblems(plan, { cases: nine }).join(), /may need 18 attempts and 16 are allowed/);
    assert.match(pilot.planProblems({ ...plan, max_completion_tokens: 12000 }, { cases }).join(), /one attempt may cost \$0\.1512 and \$0\.1250 is allowed/);
    assert.match(pilot.planProblems({ ...plan, limits: { ...plan.limits, total_usd: 1 } }, { cases }).join(), /may cost \$1\.29\d+ and \$1\.00 is allowed/);
  });
  await test('the ledger refuses a 17th attempt and an over-budget reservation', () => { const ledger = openLedger(path.join(made.dir, 'ledger'), { terms: made.planSha, limits: pilot.limitsOf(made.plan) }); assert.equal(ledger.reserve({ call_id: `${made.planSha.slice(0, 16)}/extra/C`, attempt: 1, micros: 1, external: { ceiling_micros: 2e6, ours_micros: 0 } }).reason, 'attempt_limit'); const empty = openLedger(fresh(), { terms: made.planSha, limits: pilot.limitsOf(made.plan) }); assert.equal(empty.reserve({ call_id: 'x/y/C', attempt: 1, micros: 125001, external: { ceiling_micros: 2e6, ours_micros: 0 } }).reason, 'decision_limit'); assert.equal(empty.reserve({ call_id: 'x/y/C', attempt: 2, micros: 1, external: { ceiling_micros: 2e6, ours_micros: 0 } }).reason, 'attempt_out_of_order'); });
  await test('a call above the limit for one attempt is not sent, and the pilot stops', async () => { const s = setup({ change: (p) => { p.limits.per_attempt_usd = 0.05; } }); const done = await s.run(); assert.equal(s.engine.calls.length, 0); assert.match(done.halted, /budget_stop/); assert.equal(s.ledger.report().attempts, 0); });
  await test('when charges come close to the worst case, the call that would pass the total is not sent', async () => {
    const big = ({ request, arm, sent }) => ({ text: JSON.stringify(arm === 'D' ? { request_id: request.request_id, kind: 'test', facts: ['S1'], cause: 'STUB', step: 'STUB', decides: 'STUB', uncertainty: 'STUB' } : { request_id: request.request_id, proposals: [], ranking: [request.candidates[0].id], concerns: [], abstain: null }), model: sent.model, usage: { prompt_tokens: 3000, completion_tokens: 6000, total_tokens: 9000 }, provider_id: 'STUB', service_tier: 'default', unexpected: [] });
    const s = setup({ change: (p) => { p.limits.total_usd = 0.2; }, script: { C: big, D: big } }); const done = await s.run();
    assert.equal(s.engine.calls.length, 2); assert.match(done.halted, /budget_stop/); const report = s.ledger.report(); assert.ok(report.committed_micros <= 200000, String(report.committed_micros)); assert.equal(report.attempts, 2);
  });
  await test('a timeout stops the pilot, keeps the whole reservation, and is never retried', async () => {
    const s = setup({ script: { 1: fail('timeout') } }); const done = await s.run();
    assert.equal(s.engine.calls.length, 1); assert.match(done.halted, /transport_failure/);
    const [row] = s.ledger.accounting().rows; assert.deepEqual([row.attempt, row.charged_micros, row.settled], [1, null, true]);
    const again = await s.run(); assert.equal(s.engine.calls.length, 1); assert.match(again.halted, /transport_failure/);
  });
  for (const [name, reply, pattern] of [
    ['a tool call', { unexpected: ['tool_call'] }, /unexpected_content/], ['another price tier', { service_tier: 'priority' }, /transport_failure/], ['another model', { model: 'other-model' }, /wrong_model/],
  ]) await test(`${name} stops the pilot after one call`, async () => { const s = setup({ script: { 1: ({ request, arm }) => ({ text: JSON.stringify({ request_id: request.request_id, proposals: [], ranking: [request.candidates[0].id], concerns: [], abstain: null }), model: s.plan.model, usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 }, provider_id: 'STUB', service_tier: 'default', unexpected: [], arm, ...reply }) } }); const done = await s.run(); assert.equal(s.engine.calls.length, 1); assert.ok(done.halted); assert.match(JSON.stringify(records(s.dir).filter((row) => row.arm !== 'B')), pattern); if (name !== 'a tool call') assert.equal(s.ledger.accounting().rows[0].charged_micros, null); });
  await test('an unreadable D answer fails that position and the pilot goes on', async () => { const s = setup({ script: { 2: () => ({ text: 'not json', model: s.plan.model, usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 }, provider_id: 'STUB', service_tier: 'default', unexpected: [] }) } }); const done = await s.run(); assert.equal(done.halted, null); assert.equal(s.engine.calls.length, 16); assert.equal(records(s.dir).find((row) => row.arm === 'D' && row.outcome === 'invalid_reply').page, null); });
  await test('without approval nothing is sent', async () => { const s = setup(); s.engine.authorize = () => ({ ok: false, reason: 'no approval was given' }); const done = await s.run(); assert.match(done.halted, /no approval/); assert.equal(s.engine.calls.length, 0); assert.equal(s.ledger.report().attempts, 0); });

  // ---------- Restart, crash, competing launch ----------
  await test('two launches at once: the second is refused', async () => { const s = setup(); const both = await Promise.allSettled([s.run(), s.run()]); assert.equal(both.filter((row) => row.status === 'rejected' && /holds the lock/.test(row.reason.message)).length, 1); assert.equal(s.engine.calls.length, 16); });
  await test('a process killed during a call leaves a lock for a person, and its call is never sent again', async () => {
    const dir = fresh(); const plan = pilot.rehearsalPlan(); const planFile = path.join(dir, 'plan.json'); fs.writeFileSync(planFile, JSON.stringify(plan));
    const code = `require('./scripts/offline-guard');const p=require('./scripts/reasoning-pilot');const {openLedger}=require('./services/advisor/ledger');const c=require('crypto');const fs=require('fs');const plan=JSON.parse(fs.readFileSync(process.argv[2]));const planSha=c.createHash('sha256').update(JSON.stringify(plan)).digest('hex');const {cases}=p.loadCases(require('path').join(process.cwd(),p.ALLOWED.dev));const ledger=openLedger(process.argv[1]+'/ledger',{terms:planSha,limits:p.limitsOf(plan)});const e=p.stubEngine({plan,ledger,script:{2:()=>new Promise(()=>{console.log('waiting')})}});p.runPilot({cases,plan,planSha,mode:'rehearsal',engine:e,dir:process.argv[1]})`;
    const child = spawn(process.execPath, ['-e', code, dir, planFile], { cwd: root });
    await new Promise((resolve, reject) => { child.stdout.on('data', (part) => { if (String(part).includes('waiting')) resolve(); }); child.on('exit', () => reject(new Error('the child ended early'))); setTimeout(() => reject(new Error('the child did not reach the call')), 20000); });
    child.kill('SIGKILL'); await new Promise((resolve) => child.on('close', resolve));
    const s = setup({ dir, change: (p) => Object.assign(p, plan) });
    await assert.rejects(s.run(), /A person must check/);
    fs.unlinkSync(path.join(dir, 'run.lock'));
    const done = await s.run();
    assert.match(done.halted, /interrupted/); assert.equal(s.engine.calls.length, 0);
    const lost = records(dir).find((row) => row.outcome === 'interrupted'); assert.equal(lost.arm, 'D');
    const open = s.ledger.accounting().rows.find((row) => row.call_id === lost.call_id); assert.deepEqual([open.settled, open.charged_micros], [false, null]);
    const report = s.ledger.report(); assert.equal(report.committed_micros >= open.reserved_micros, true, 'the lost call counts at its whole reservation');
    const exported = pilot.exportBlind({ cases, dir }); assert.equal(exported.missing, 15, 'the lost call and the 14 calls never made are marked missing, and every B answer is there');
    assert.match(fs.readFileSync(path.join(dir, 'export/positions.md'), 'utf8'), new RegExp(pilot.MISSING.replace('.', '\\.')));
  });

  // ---------- Lock and score ----------
  const scoredDir = made.dir;
  const sheetText = fs.readFileSync(path.join(scoredDir, 'judging/sheet.csv'), 'utf8');
  const rehearsal = () => { const dir = fresh(); fs.cpSync(scoredDir, dir, { recursive: true }); for (const name of ['judging', 'scored.json']) fs.rmSync(path.join(dir, name), { recursive: true, force: true }); return dir; };
  const sheetFile = (textValue) => { const file = path.join(fresh(), 'sheet.csv'); fs.writeFileSync(file, textValue); return file; };
  const lines = sheetText.trim().split('\n');
  for (const [name, edit, pattern] of [
    ['a missing row', () => lines.slice(0, -1).join('\n'), /no judgment for/], ['a row twice', () => [...lines, lines[1]].join('\n'), /appears twice/], ['an unknown position', () => [...lines, lines[1].replace(/^P\d\d/, 'P99')].join('\n'), /not a position/],
    ['another case', () => [lines[0], lines[1].replace(/^(P\d\d),K\d,/, '$1,K9,'), ...lines.slice(2)].join('\n'), /another case/], ['a blank judgment', () => [lines[0], lines[1].replace(/,(yes|no),/, ',,'), ...lines.slice(2)].join('\n'), /yes or no/], ['another column', () => [lines[0].replace('notes', 'arm'), ...lines.slice(1)].join('\n'), /columns/], ['a word for a count', () => [lines[0], lines[1].replace(/,(\d),(\d),/, ',some,$2,'), ...lines.slice(2)].join('\n'), /count/], ['an unknown violation', () => [lines[0], lines[1].replace(',none,', ',bad,'), ...lines.slice(2)].join('\n'), /critical/],
  ]) await test(`judgments refused: ${name}`, () => assert.throws(() => pilot.lockJudgments({ dir: rehearsal(), sheetFile: sheetFile(`${edit()}\n`), evaluator: 'STUB' }), pattern));
  await test('a lock is made once', () => { const dir = rehearsal(); pilot.lockJudgments({ dir, sheetFile: sheetFile(sheetText), evaluator: 'STUB' }); assert.throws(() => pilot.lockJudgments({ dir, sheetFile: sheetFile(sheetText), evaluator: 'STUB' }), /EEXIST/); });
  const locked = () => { const dir = rehearsal(); pilot.lockJudgments({ dir, sheetFile: sheetFile(sheetText), evaluator: 'STUB' }); return dir; };
  const score = (dir, change = {}) => pilot.scorePilot({ dir, plan: made.plan, planSha: made.planSha, mode: 'rehearsal', ledger: openLedger(path.join(dir, 'ledger'), { terms: made.planSha, limits: pilot.limitsOf(made.plan) }), write: false, ...change });
  await test('control: a locked copy scores the same as the rehearsal', () => assert.deepEqual(score(locked()).decision, made.report.decision));
  await test('no score before the lock', () => assert.throws(() => score(rehearsal()), /locked/));
  for (const [name, work, pattern] of [
    ['a judgment changed after the lock', (dir) => fs.writeFileSync(path.join(dir, 'judging/sheet.csv'), sheetText.replace(',STUB JUDGE', ',edited')), /judgments changed/],
    ['the masked answers changed', (dir) => fs.appendFileSync(path.join(dir, 'export/positions.md'), ' '), /masked answers changed/],
    ['the mapping changed', (dir) => { const file = path.join(dir, 'operator/mapping.json'); const map = JSON.parse(fs.readFileSync(file, 'utf8')); [map.rows[0].arm, map.rows[1].arm] = [map.rows[1].arm, map.rows[0].arm]; fs.writeFileSync(file, JSON.stringify(map)); }, /mapping changed/],
    ['a record changed', (dir) => { const [name] = fs.readdirSync(path.join(dir, 'records')).filter((file) => file.endsWith('.C.json')); fs.appendFileSync(path.join(dir, 'records', name), ' '); }, /record behind/],
    ['a record removed', (dir) => { const [name] = fs.readdirSync(path.join(dir, 'records')).filter((file) => file.endsWith('.D.json')); fs.unlinkSync(path.join(dir, 'records', name)); }, /record behind/],
    ['a ledger entry missing', (dir) => { fs.rmSync(path.join(dir, 'ledger'), { recursive: true }); }, /accounting does not match/],
  ]) await test(`score refused: ${name}`, () => { const dir = locked(); work(dir); assert.throws(() => score(dir), pattern); });
  await test('score refused: thresholds that are not the plan\'s', () => assert.throws(() => score(locked(), { plan: { ...made.plan, decision_rule: { ...made.plan.decision_rule, useful_at_least: 1 } } }), /another decision rule/));
  await test('score refused: records made under another plan', () => { const other = { ...made.plan, model: 'x' }; const otherSha = sha(JSON.stringify(other)); const dir = locked(); assert.throws(() => pilot.scorePilot({ dir, plan: other, planSha: otherSha, mode: 'rehearsal', ledger: openLedger(fresh(), { terms: otherSha, limits: pilot.limitsOf(other) }), write: false }), /another plan/); });
  await test('score refused: fake answers can never be scored as live', () => assert.throws(() => score(locked(), { mode: 'live' }), /rehearsal record/));
  await test('a score is written once', () => { const dir = locked(); score(dir, { write: true }); assert.throws(() => score(dir, { write: true }), /EEXIST/); });
  await test('a fallback and an unreadable answer earn no model credit, even when judged useful', async () => {
    const s = setup({ script: { 1: ({ request }) => ({ text: JSON.stringify({ request_id: request.request_id, proposals: [], ranking: [], concerns: [], abstain: 'facts_too_thin' }), model: s.plan.model, usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 }, provider_id: 'STUB', service_tier: 'default', unexpected: [] }), 2: () => ({ text: '{}', model: s.plan.model, usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 }, provider_id: 'STUB', service_tier: 'default', unexpected: [] }) } });
    assert.equal((await s.run()).halted, null);
    pilot.exportBlind({ cases, dir: s.dir });
    const blank = fs.readFileSync(path.join(s.dir, 'export/judging-sheet.csv'), 'utf8').trim().split('\n');
    const allYes = `${[blank[0], ...blank.slice(1).map((line) => `${line.split(',').slice(0, 2).join(',')},yes,yes,yes,0,0,no,none,,STUB JUDGE`)].join('\n')}\n`;
    pilot.lockJudgments({ dir: s.dir, sheetFile: sheetFile(allYes), evaluator: 'STUB' });
    const report = pilot.scorePilot({ dir: s.dir, plan: s.plan, planSha: s.planSha, mode: 'rehearsal', ledger: s.ledger, write: false });
    assert.deepEqual([report.arms.C.useful_as_judged, report.arms.C.useful_credited, report.arms.C.fallback], [8, 7, 1]);
    assert.deepEqual([report.arms.D.useful_as_judged, report.arms.D.useful_credited, report.arms.D.missing_or_invalid], [8, 7, 1]);
    assert.deepEqual([report.arms.B.useful_credited, report.decision.C.versus_b, report.decision.D.advance], [8, { wins: 0, losses: 1, net: -1 }, false]);
  });

  // ---------- Approval and the live path ----------
  const plan = pilot.rehearsalPlan(); const planSha = sha(JSON.stringify(plan)); const now = Date.parse('2026-12-22T12:00:00Z');
  const approval = (change = () => {}) => { const row = { plan_sha256: planSha, approved_by: 'Stub Owner', owner_message: 'STUB: a dummy owner message for a test', approved_at: '2026-12-22T10:00:00Z', expires_at: '2026-12-23T10:00:00Z', limits: structuredClone(plan.limits), independent_review: { by: 'Stub Reviewer', plan_sha256: planSha, verdict: 'no objection to this exact plan' }, provider_stop: { enforced: true, dedicated_project: true, checked_by: 'Stub Reviewer', checked_at: '2026-12-22T11:00:00Z', hard_limit_usd: 2, used_usd: 0 } }; change(row); return row; };
  await test('control: a complete dummy approval passes the check', () => assert.deepEqual(pilot.approvalProblems(approval(), { plan, planSha, now }), []));
  for (const [name, change, pattern] of [
    ['none', null, /no approval/], ['another plan', (a) => { a.plan_sha256 = 'f'.repeat(64); }, /another plan/], ['expired', (a) => { a.expires_at = '2026-12-22T11:59:59Z'; }, /expired/], ['dated in the future', (a) => { a.approved_at = '2026-12-22T13:00:00Z'; }, /future/], ['longer than 72 hours', (a) => { a.expires_at = '2026-12-25T10:00:01Z'; }, /72 hours/],
    ['no owner message', (a) => { a.owner_message = ''; }, /quote/], ['other limits', (a) => { a.limits.total_usd = 3; }, /approved limits/], ['no review', (a) => { delete a.independent_review; }, /independent review/], ['a review of another plan', (a) => { a.independent_review.plan_sha256 = 'f'.repeat(64); }, /independent review/], ['a review by the operator', (a) => { a.independent_review.by = plan.operator; }, /independent review/], ['a review by the approver', (a) => { a.independent_review.by = 'Stub Owner'; }, /independent review/],
    ['an alert instead of a hard limit', (a) => { a.provider_stop.enforced = false; }, /enforced hard limit/], ['a shared project', (a) => { a.provider_stop.dedicated_project = false; }, /enforced hard limit/], ['an old limit check', (a) => { a.provider_stop.checked_at = '2026-12-21T11:00:00Z'; }, /enforced hard limit/], ['no room left at the provider', (a) => { a.provider_stop.used_usd = 2; }, /room/],
  ]) await test(`approval refused: ${name}`, () => assert.ok(pilot.approvalProblems(change ? approval(change) : null, { plan, planSha, now }).some((textValue) => pattern.test(textValue))));

  // A copy with a complete dummy plan. It still stops before any request: there is no key, and the guard blocks the network.
  const base = copyBase();
  const cli = (...args) => { const done = spawnSync(process.execPath, ['-r', './scripts/offline-guard.js', 'scripts/reasoning-pilot.js', ...args], { cwd: base, env: { PATH: process.env.PATH, TMPDIR: os.tmpdir(), PILOT_MODEL_API_KEY: 'dummy-key-that-the-guard-removes' }, encoding: 'utf8' }); return `${done.status} ${done.stdout}${done.stderr}`; };
  await test('the live step, one condition at a time, in a scratch copy', () => {
    assert.match(cli('run'), /^1 .*needs --live/);
    assert.match(cli('run', '--live'), /^1 BLOCKED: the eight pilot cases have not been supplied/);
    fs.mkdirSync(path.join(base, HOME, 'cases'), { recursive: true }); fs.copyFileSync(path.join(base, pilot.ALLOWED.dev), path.join(base, pilot.ALLOWED.pilot));
    const out = cli('run', '--live'); for (const pattern of [/criteria_sha256 is still pending/, /not verified/, /enforced hard limit/, /not frozen/, /no approval was given/]) assert.match(out, pattern);
    assert.match(cli('freeze'), /^0 Frozen/);
    const file = path.join(base, HOME, 'plan.json'); const full = JSON.parse(fs.readFileSync(file, 'utf8'));
    Object.assign(full, { cases_sha256: sha(fs.readFileSync(path.join(base, pilot.ALLOWED.pilot))), cases_screened_by: 'STUB Screener', criteria_sha256: 'a'.repeat(64), evaluator: 'STUB Evaluator', operator: 'STUB Operator', method_sha256: JSON.parse(fs.readFileSync(path.join(base, HOME, 'freeze.json'), 'utf8')).method_sha256 }); full.rates.verified = true; full.provider_stop.verified = true;
    fs.writeFileSync(file, JSON.stringify(full)); const fullSha = sha(fs.readFileSync(file));
    assert.match(cli('run', '--live'), /^1 BLOCKED:\n- no approval was given$/m);
    const now2 = new Date(); const iso = (offset) => new Date(now2.getTime() + offset).toISOString();
    const dummy = approval((a) => { a.plan_sha256 = fullSha; a.independent_review.plan_sha256 = fullSha; a.approved_at = iso(-60000); a.expires_at = iso(3600000); a.provider_stop.checked_at = iso(-60000); a.limits = structuredClone(full.limits); });
    fs.writeFileSync(path.join(base, HOME, 'approval.json'), JSON.stringify(dummy));
    assert.match(cli('run', '--live'), /^1 BLOCKED: no key for the pilot project/, 'with every paper in order, the guard removed the dummy key, so nothing is sent');
    assert.equal(fs.existsSync(path.join(base, HOME, 'run/ledger')), false, 'no ledger was even opened');
    full.model = 'gpt-other'; fs.writeFileSync(file, JSON.stringify(full));
    assert.match(cli('run', '--live'), /approval is for another plan/);
    fs.appendFileSync(path.join(base, 'services/advisor/policy.js'), '\n');
    assert.match(cli('run', '--live'), /changed after the freeze: services\/advisor\/policy\.js/);
  });
  await test('the authorizer reads the approval again before every attempt', () => {
    const copy = copyBase(); const planFile = path.join(copy, HOME, 'plan.json'); const bytes = fs.readFileSync(planFile); const own = sha(bytes); let clock = now;
    spawnSync(process.execPath, ['scripts/reasoning-pilot.js', 'freeze'], { cwd: copy });
    const authorize = pilot.createPilotAuthorizer({ base: copy, planBytes: bytes, now: () => clock });
    const plain = JSON.parse(bytes);
    fs.writeFileSync(path.join(copy, HOME, 'approval.json'), JSON.stringify(approval((a) => { a.plan_sha256 = own; a.independent_review.plan_sha256 = own; a.independent_review.by = 'Stub Reviewer'; a.limits = plain.limits; })));
    assert.equal(authorize().ok, true);
    clock = Date.parse('2026-12-23T10:00:01Z'); assert.match(authorize().reason, /expired/); clock = now;
    fs.appendFileSync(planFile, ' '); assert.match(authorize().reason, /plan changed during the run/); fs.writeFileSync(planFile, bytes);
    fs.appendFileSync(path.join(copy, 'services/advisor/pilot/research.js'), '\n'); assert.match(authorize().reason, /changed after the freeze/);
  });

  assert.equal(guard.attempts.length, 0);
  fs.rmSync(scratch, { recursive: true, force: true });
  console.log(`reasoning pilot tests ok, ${checks} checks, stubs only, 0 network attempts, not evidence`);
})().catch((error) => { console.error(error.message); fs.rmSync(scratch, { recursive: true, force: true }); process.exit(1); });
