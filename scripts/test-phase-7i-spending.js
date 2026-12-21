'use strict';

// Money, approval, and the freeze. All approvals here are stubs in scratch folders. None is an approval by anyone, and nothing is sent.
const guard = require('./offline-guard');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { openLedger } = require('../services/advisor/ledger');
const { createBound, checkAuthorization, planFits, FRAMING_TOKENS } = require('../services/advisor/authorization');
const { requestBody } = require('../services/advisor/hybrid');
const { SETTINGS, home, dependencies, methodHashes, freezeProblems, openLive } = require('./phase-7i-run');
const { table } = require('./phase-7i-plan');
const { sha } = require('./custodian-7i');
const { RATES } = require('./phase-7i-fixtures');

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'spending-'));
let checks = 0;
const test = async (name, body) => { try { await body(); checks += 1; } catch (error) { throw new Error(`${name}: ${error.message}`); } };
const TERMS = 'a'.repeat(64);
const LIMITS = { total_micros: 1000, per_decision_micros: 600, attempts: 10, retries: 5 };
const fresh = (limits = {}) => { const dir = fs.mkdtempSync(path.join(scratch, 'ledger-')); return { dir, ledger: openLedger(dir, { terms: TERMS, limits: { ...LIMITS, ...limits }, wait_ms: 200 }) }; };
const again = (dir) => openLedger(dir, { terms: TERMS, limits: LIMITS, wait_ms: 200 });

(async () => {
  // The bound.
  const bound = createBound(RATES);
  await test('the bound counts bytes, not characters', () => { const body = requestBody({ system: 'é漢🙂'.repeat(100), input: {} }, SETTINGS); assert.ok(body.length > 900); assert.equal(bound.reserve(body.length, 10), Math.ceil((body.length + FRAMING_TOKENS) * 2.5 + 100)); });
  await test('the bound is never below a charge for as many tokens as bytes', () => { for (const bytes of [1, 999, 12345]) assert.ok(bound.reserve(bytes, 700) >= bound.settle({ prompt_tokens: bytes + FRAMING_TOKENS, completion_tokens: 700 })); });
  await test('no bound without a size, a limit, or below the long-context price', () => { for (const [bytes, output] of [[0, 10], [NaN, 10], [100, undefined], [100, 1.5], [272000, 10]]) assert.equal(bound.reserve(bytes, output), null); });
  await test('unusable usage has no price', () => { for (const usage of [null, {}, { prompt_tokens: 5 }, { prompt_tokens: 5, completion_tokens: -1 }, { prompt_tokens: 5, completion_tokens: 5, total_tokens: 11 }, { prompt_tokens: 0, completion_tokens: 5 }, { prompt_tokens: 5, completion_tokens: 5, completion_tokens_details: { reasoning_tokens: 9 } }]) assert.equal(bound.settle(usage), null, JSON.stringify(usage)); });

  // The ledger.
  const ask = (ledger, call, micros, attempt = 1) => ledger.reserve({ call_id: call, attempt, micros });
  await test('control: reserve, settle, and use what is left', () => { const { ledger } = fresh(); assert.ok(ask(ledger, 'a', 600).ok); ledger.settle({ id: 'a#1', micros: 100 }); assert.ok(ask(ledger, 'b', 600).ok); assert.deepEqual([ledger.report().committed_micros, ledger.report().left_micros], [700, 300]); });
  await test('nothing passes the total', () => { const { ledger } = fresh(); ask(ledger, 'a', 600); assert.equal(ask(ledger, 'b', 401).reason, 'total_limit'); assert.ok(ask(ledger, 'b', 400).ok); });
  await test('limits for one decision, for attempts, and for retries', () => { const { ledger } = fresh({ attempts: 3, retries: 1 }); ask(ledger, 'a', 400); assert.equal(ask(ledger, 'a', 201, 2).reason, 'decision_limit'); assert.ok(ask(ledger, 'a', 100, 2).ok); ask(ledger, 'b', 10); assert.equal(ask(ledger, 'c', 10).reason, 'attempt_limit'); const other = fresh({ retries: 0 }).ledger; ask(other, 'a', 10); assert.equal(ask(other, 'a', 10, 2).reason, 'retry_limit'); });
  await test('one call id is used once, and settled once', () => { const { ledger } = fresh(); ask(ledger, 'a', 10); assert.equal(ask(ledger, 'a', 10).reason, 'already_used'); assert.equal(ask(ledger, 'a', 10, 3).reason, 'attempt_out_of_order'); ledger.settle({ id: 'a#1', micros: 5 }); assert.throws(() => ledger.settle({ id: 'a#1', micros: 1 }), /already settled/); assert.throws(() => ledger.settle({ id: 'z#1', micros: 1 }), /No reservation/); });
  await test('bad amounts are refused', () => { const { ledger } = fresh(); for (const value of [0, -1, 1.5, null, NaN, Infinity, '5']) assert.equal(ask(ledger, 'a', value).reason, 'no_safe_bound'); });
  await test('a restart keeps an open reservation', () => { const { dir, ledger } = fresh(); ask(ledger, 'a', 600); const next = again(dir); assert.deepEqual(next.report().unknown_charges, [{ id: 'a#1', reserved_micros: 600, outstanding: true }]); assert.equal(ask(next, 'b', 500).reason, 'total_limit'); });
  await test('an unknown charge keeps its reservation for ever', () => { const { dir, ledger } = fresh(); ask(ledger, 'a', 600); ledger.settle({ id: 'a#1', micros: null }); assert.equal(again(dir).report().committed_micros, 600); });
  await test('an overrun is recorded in full and stops everything until a person reconciles it', () => { const { dir, ledger } = fresh(); ask(ledger, 'a', 100); ledger.settle({ id: 'a#1', micros: 170 }); const report = again(dir).report(); assert.deepEqual([report.committed_micros, report.overruns], [170, [{ id: 'a#1', reserved_micros: 100, charged_micros: 170 }]]); assert.match(ask(ledger, 'b', 1).reason, /ledger_frozen/); assert.throws(() => ledger.reconcile({ by: '', reason: '' })); ledger.reconcile({ by: 'stub', reason: 'test' }); assert.ok(ask(ledger, 'b', 1).ok); assert.equal(ledger.report().overruns.length, 1, 'the overrun stays in the record'); });
  await test('other terms cannot use the ledger', () => { const { dir } = fresh(); assert.throws(() => openLedger(dir, { terms: 'b'.repeat(64), limits: LIMITS }), /other approved terms/); assert.throws(() => openLedger(dir, { terms: TERMS, limits: { ...LIMITS, total_micros: 5000 } }), /other approved terms/); });
  const damage = (name, work, pattern) => test(`damage is found: ${name}`, () => { const { dir, ledger } = fresh(); ask(ledger, 'a', 100); ask(ledger, 'b', 100); work(path.join(dir, 'ledger.jsonl'), dir); assert.throws(() => again(dir), pattern); });
  await damage('a changed amount', (file) => fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('"micros":100', '"micros":1')), /damaged/);
  await damage('a removed last line', (file) => fs.writeFileSync(file, `${fs.readFileSync(file, 'utf8').trim().split('\n').slice(0, -1).join('\n')}\n`), /lines are missing/);
  await damage('a cut last line', (file) => fs.writeFileSync(file, fs.readFileSync(file, 'utf8').slice(0, -9)), /cut off/);
  await damage('a missing file', (file) => fs.unlinkSync(file), /missing/);
  await damage('a missing head', (file, dir) => fs.unlinkSync(path.join(dir, 'head.json')), /missing/);
  await test('a crash between the line and the head loses nothing', () => { const { dir, ledger } = fresh(); ask(ledger, 'a', 100); const head = fs.readFileSync(path.join(dir, 'head.json')); ask(ledger, 'b', 100); fs.writeFileSync(path.join(dir, 'head.json'), head); assert.equal(again(dir).report().committed_micros, 200); });
  await test('a lock left by a crash is not broken', () => { const { dir, ledger } = fresh(); fs.writeFileSync(path.join(dir, 'ledger.lock'), '1'); assert.throws(() => ask(ledger, 'a', 1), /locked/); });

  // Separate processes, all after the same money. Ten of 100 fit.
  await test('competing processes never reserve the same money', async () => {
    const dir = fs.mkdtempSync(path.join(scratch, 'race-'));
    const limits = { total_micros: 1000, per_decision_micros: 100, attempts: 1000, retries: 0 };
    const child = (name) => new Promise((resolve, reject) => {
      const code = `require('./scripts/offline-guard');const l=require('./services/advisor/ledger').openLedger(process.argv[1],{terms:'${TERMS}',limits:${JSON.stringify(limits)},wait_ms:20000});let n=0;for(let i=0;i<8;i+=1)if(l.reserve({call_id:'${name}'+i,attempt:1,micros:100}).ok)n+=1;console.log(n)`;
      const run = spawn(process.execPath, ['-e', code, dir], { cwd: path.join(__dirname, '..') });
      let text = '';
      run.stdout.on('data', (part) => { text += part; }); run.stderr.on('data', (part) => { text += part; });
      run.on('close', (status) => (status ? reject(new Error(text)) : resolve(Number(text))));
    });
    const won = await Promise.all(['a', 'b', 'c', 'd'].map(child));
    assert.equal(won.reduce((sum, value) => sum + value, 0), 10);
    assert.equal(openLedger(dir, { terms: TERMS, limits }).report().committed_micros, 1000);
  });
  await test('a process that is killed after reserving leaves its reservation', async () => {
    const dir = fs.mkdtempSync(path.join(scratch, 'kill-'));
    const status = await new Promise((resolve) => { spawn(process.execPath, ['-e', `const l=require('./services/advisor/ledger').openLedger(process.argv[1],{terms:'${TERMS}',limits:${JSON.stringify(LIMITS)}});l.reserve({call_id:'a',attempt:1,micros:600});process.kill(process.pid,'SIGKILL')`, dir], { cwd: path.join(__dirname, '..') }).on('close', (code, signal) => resolve(signal)); });
    assert.equal(status, 'SIGKILL'); assert.equal(again(dir).report().committed_micros, 600);
  });

  // The approval. The stub is complete, and each change must close it.
  const now = Date.parse('2026-12-21T12:00:00Z');
  const hex = (letter) => letter.repeat(64);
  const about = { settings: SETTINGS, method_sha256: hex('1'), input_list_sha256: hex('2'), run_manifest_sha256: hex('3'), purpose: 'comparison', now, plan: { decisions: Array(120).fill({ bytes: 11000 }) } };
  const stub = () => ({
    approved_by: 'Stub Owner', approved_on: '2026-12-20', expires_on: '2026-12-28', purposes: ['comparison'], provider: SETTINGS.provider, endpoint: SETTINGS.endpoint, model: SETTINGS.model, method_sha256: hex('1'), input_list_sha256: hex('2'), run_manifest_sha256: [hex('3')], data_boundary: 'synthetic cases only',
    independent_review: { reviewer: 'Stub Reviewer', verdict: 'approved to run', method_sha256: hex('1') }, rates: { ...RATES, model: SETTINGS.model, verified_on: '2026-12-20', verified_by: 'Stub Owner', source: 'stub', output_limit_includes_reasoning: true, token_is_at_least_one_byte: true }, external_ceiling: { kind: 'stub project limit', usd: 30, confirmed_by: 'Stub Owner' },
    limits: { hard_total_usd: 30, hard_per_decision_usd: 0.2, hard_total_attempts: 240, max_total_retries: 120, attempt_timeout_ms: SETTINGS.attempt_timeout_ms, gate_average_usd_per_primary_case: 0.1, gate_p95_decision_ms: 60000 },
  });
  const why = (change, extra = {}) => { const terms = stub(); change(terms); return checkAuthorization(terms, { ...about, ...extra }); };
  await test('control: a complete stub passes the check', () => assert.deepEqual(why(() => {}), []));
  for (const [name, change, pattern] of [
    ['nobody approved', (t) => { t.approved_by = ''; }, /no owner/], ['expired', (t) => { t.expires_on = '2026-12-20'; }, /expired/], ['approved for a year', (t) => { t.expires_on = '2027-12-20'; }, /31 days/], ['another purpose', (t) => { t.purposes = ['trial']; }, /does not cover/], ['another model', (t) => { t.model = 'gpt-6.3-astra'; }, /approved model/], ['another address', (t) => { t.endpoint = 'https://other.example/v1'; }, /approved endpoint/],
    ['another method', (t) => { t.method_sha256 = hex('9'); }, /another version/], ['other inputs', (t) => { t.input_list_sha256 = hex('9'); }, /another input list/], ['another manifest', (t) => { t.run_manifest_sha256 = []; }, /does not name this run/], ['real data', (t) => { t.data_boundary = 'any'; }, /synthetic/], ['no independent review', (t) => { t.independent_review.verdict = 'pending'; }, /no independent reviewer/],
    ['no rate', (t) => { delete t.rates.output_usd_per_million_tokens; }, /output_usd/], ['a rate as text', (t) => { t.rates.input_usd_per_million_tokens = '2'; }, /input_usd/], ['a rate of zero', (t) => { t.rates.input_usd_per_million_tokens = 0; }, /input_usd/], ['old rates', (t) => { t.rates.verified_on = '2026-12-01'; }, /not verified/], ['rates from the future', (t) => { t.rates.verified_on = '2026-12-30'; }, /not verified/], ['rates for another model', (t) => { t.rates.model = 'x'; }, /another model/], ['no source', (t) => { t.rates.source = ''; }, /no source/], ['reasoning not covered', (t) => { t.rates.output_limit_includes_reasoning = null; }, /two facts/],
    ['no ceiling at the provider', (t) => { delete t.external_ceiling; }, /ceiling at the provider/], ['a ceiling above the limit', (t) => { t.external_ceiling.usd = 100; }, /ceiling at the provider/], ['a limit without a unit', (t) => { t.limits.max_usd = 15; }, /unknown limit/], ['a missing limit', (t) => { delete t.limits.gate_p95_decision_ms; }, /gate_p95/], ['an infinite limit', (t) => { t.limits.hard_total_usd = Infinity; }, /hard_total_usd/], ['another timeout', (t) => { t.limits.attempt_timeout_ms = 60000; }, /timeout/],
    ['too few attempts', (t) => { t.limits.hard_total_attempts = 216; }, /240 attempts and 216/], ['too little money', (t) => { t.limits.hard_total_usd = 15; t.external_ceiling.usd = 15; }, /\$15\.00 is approved/], ['too little for one decision', (t) => { t.limits.hard_per_decision_usd = 0.1; }, /one decision/],
  ]) await test(`approval refused: ${name}`, () => assert.ok(why(change).some((text) => pattern.test(text)), JSON.stringify(why(change))));
  await test('a smaller number of retries, approved beforehand, can fit', () => assert.deepEqual(why((t) => { t.limits.max_total_retries = 20; t.limits.hard_total_attempts = 140; t.limits.hard_total_usd = 15; t.external_ceiling.usd = 15; }), []));
  await test('money that was already used counts', () => assert.ok(planFits({ decisions: Array(120).fill({ bytes: 11000 }), earlier: { attempts: 18, micros: 9e6 } }, stub().limits, createBound(RATES), SETTINGS).problems.length === 2));
  await test('no approval, no run', () => { assert.deepEqual(checkAuthorization(null, about), ['no approval was given']); assert.throws(() => openLive('none', {}), /approval\.json does not exist/); });
  await test('this checkout has no approval, no ledger, and no signed input list', () => { assert.equal(fs.existsSync(path.join(home, 'approval.json')), false); assert.equal(fs.existsSync(path.join(home, 'ledger')), false); assert.equal(JSON.parse(fs.readFileSync(path.join(home, 'input-list.json'), 'utf8')).reviewed_by, null); });

  // The plan.
  const plan = table();
  await test('the plan counts 120, 129, and 138 first calls', () => assert.deepEqual(Object.values(plan.models[SETTINGS.model].plans).map((row) => [row.initial_calls, row.attempts_if_all_are_retried]), [[120, 240], [129, 258], [138, 276]]));
  await test('$15 and 216 attempts cannot guarantee the plan', () => assert.equal(plan.models[SETTINGS.model].proposed_15_usd_and_216_attempts.length, 3));

  // The freeze. Each frozen file is changed in turn in a copy.
  await test('any changed dependency blocks a run', () => {
    const root = path.join(__dirname, '..');
    const copy = path.join(scratch, 'copy');
    const files = dependencies();
    for (const file of files) { fs.mkdirSync(path.dirname(path.join(copy, file)), { recursive: true }); fs.copyFileSync(path.join(root, file), path.join(copy, file)); }
    const hashes = methodHashes(copy);
    const freeze = { hashes, method_sha256: sha(JSON.stringify(hashes)) };
    assert.deepEqual(freezeProblems(freeze, copy), []);
    for (const file of files) { const at = path.join(copy, file); const before = fs.readFileSync(at); fs.appendFileSync(at, '\n'); assert.deepEqual(freezeProblems(freeze, copy), [file]); fs.writeFileSync(at, before); }
    const first = path.join(copy, 'services/advisor/policy.js');
    fs.writeFileSync(path.join(copy, 'services/advisor/extra.js'), ''); fs.appendFileSync(first, "\nrequire('./extra');\n");
    assert.deepEqual(freezeProblems(freeze, copy).sort(), ['services/advisor/extra.js', 'services/advisor/policy.js']);
    for (const need of ['services/advisor/risk.js', 'services/advisor/actions.js', 'services/advisor/render.js', 'services/advisor/transport.js', 'services/advisor/ledger.js', 'services/advisor/authorization.js', 'services/assessmentEngine/pricing.js', 'scripts/custodian-7i.js', 'data/intelligence/status-systems.json']) assert.ok(files.includes(need), need);
  });
  // The live command, in a scratch copy with stub papers. No key and no switch is ever set, so the last door stays shut.
  await test('the live command refuses step by step, and nothing is sent or reserved', () => {
    const root = path.join(__dirname, '..');
    const copy = path.join(scratch, 'live');
    for (const file of [...dependencies(), 'scripts/offline-guard.js', 'docs/assessment/phase-7i/development/cases.json']) { fs.mkdirSync(path.dirname(path.join(copy, file)), { recursive: true }); fs.copyFileSync(path.join(root, file), path.join(copy, file)); }
    const at = (name) => path.join(copy, 'docs/assessment/phase-7i-r2', name);
    const put = (name, value) => { fs.mkdirSync(path.dirname(at(name)), { recursive: true }); fs.writeFileSync(at(name), JSON.stringify(value)); };
    const cli = (...args) => { const env = { PATH: process.env.PATH }; const done = spawnSync(process.execPath, ['-r', './scripts/offline-guard.js', 'scripts/phase-7i-run.js', ...args], { cwd: copy, env, encoding: 'utf8' }); return `${done.status} ${done.stdout}${done.stderr}`; };
    const list = JSON.parse(fs.readFileSync(path.join(home, 'input-list.json'), 'utf8'));
    put('input-list.json', list);
    put('spec.json', { purpose: 'trial', passes: 1, files: { trial: 'docs/assessment/phase-7i/development/cases.json' } });
    const live = () => cli('run', at('manifest.json'), at('out'), '--live');
    const makeManifest = () => { fs.rmSync(at('manifest.json'), { force: true }); assert.match(cli('manifest', at('spec.json'), at('manifest.json')), /"decisions": 9/); return sha(fs.readFileSync(at('manifest.json'))); };
    makeManifest();
    assert.match(live(), /^1 .*nobody has reviewed the input list/i);
    put('input-list.json', { ...list, reviewed_by: 'Stub', reviewed_on: '2026-12-20' });
    const digest = makeManifest();
    assert.match(live(), /^1 [\s\S]*approval\.json does not exist/);
    const today = new Date().toISOString().slice(0, 10);
    const terms = stub();
    const method = methodHashes(copy); const methodDigest = sha(JSON.stringify(method));
    Object.assign(terms, { approved_on: today, expires_on: today, purposes: ['trial'], method_sha256: methodDigest, input_list_sha256: sha(fs.readFileSync(at('input-list.json'))), run_manifest_sha256: [digest] });
    terms.independent_review.method_sha256 = methodDigest; terms.rates.verified_on = today;
    put('approval.json', terms);
    assert.match(live(), /^1 [\s\S]*not frozen/);
    assert.match(cli('freeze'), /^0 Frozen/);
    assert.match(live(), /^1 [\s\S]*not in the manifests folder/);
    fs.mkdirSync(at('manifests')); fs.copyFileSync(at('manifest.json'), at(`manifests/${digest}.json`));
    put('approval.json', { ...terms, limits: { ...terms.limits, hard_total_attempts: 9 } });
    assert.match(live(), /^1 [\s\S]*16 attempts and 9 are approved/);
    fs.rmSync(at('ledger'), { recursive: true });
    put('approval.json', terms);
    assert.match(live(), /^1 [\s\S]*spending switch or the key is not set/);
    assert.equal(fs.readFileSync(at('ledger/ledger.jsonl'), 'utf8').trim().split('\n').length, 1, 'only the opening line');
    assert.equal(fs.existsSync(at('out/records')), false);
    fs.appendFileSync(path.join(copy, 'services/advisor/risk.js'), '\n');
    assert.match(live(), /^1 [\s\S]*changed after the freeze: services\/advisor\/risk\.js/);
  });
  assert.equal(guard.attempts.length, 0);
  console.log(`spending tests ok, ${checks} checks, ${dependencies().length} frozen files, 0 network attempts, $0`);
})().then(() => fs.rmSync(scratch, { recursive: true, force: true }), (error) => { console.error(error.message); fs.rmSync(scratch, { recursive: true, force: true }); process.exit(1); });
