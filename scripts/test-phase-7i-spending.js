'use strict';

// Money, approval, and the freeze. All approvals here are stubs in scratch folders. None is an approval by anyone, and nothing is sent.
const guard = require('./offline-guard');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { openLedger } = require('../services/advisor/ledger');
const { createBound, checkAuthorization, createAuthorizer, externalRoom, planFits, FRAMING_TOKENS } = require('../services/advisor/authorization');
const { requestBody, runHybrid } = require('../services/advisor/hybrid');
const { SETTINGS, home, dependencies, methodHashes, freezeProblems, openLive } = require('./phase-7i-run');
const { table } = require('./phase-7i-plan');
const { sha } = require('./custodian-7i');
const { cast, papers, idOf, sign, envelopeSha, fixture, scratch: load, engine, reply, HEX: hex, RATES } = require('./phase-7i-fixtures');
const { proposeByRule } = require('../services/advisor/rules');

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
  const ROOM = { ceiling_micros: 1e9, ours_micros: 0 };
  const ask = (ledger, call, micros, attempt = 1, external = ROOM) => ledger.reserve({ call_id: call, attempt, micros, external });
  await test('control: reserve, settle, and use what is left', () => { const { ledger } = fresh(); assert.ok(ask(ledger, 'a', 600).ok); ledger.settle({ id: 'a#1', micros: 100 }); assert.ok(ask(ledger, 'b', 600).ok); assert.deepEqual([ledger.report().committed_micros, ledger.report().left_micros], [700, 300]); });
  await test('nothing passes the total', () => { const { ledger } = fresh(); ask(ledger, 'a', 600); assert.equal(ask(ledger, 'b', 401).reason, 'total_limit'); assert.ok(ask(ledger, 'b', 400).ok); });
  await test('limits for one decision, for attempts, and for retries', () => { const { ledger } = fresh({ attempts: 3, retries: 1 }); ask(ledger, 'a', 400); assert.equal(ask(ledger, 'a', 201, 2).reason, 'decision_limit'); assert.ok(ask(ledger, 'a', 100, 2).ok); ask(ledger, 'b', 10); assert.equal(ask(ledger, 'c', 10).reason, 'attempt_limit'); const other = fresh({ retries: 0 }).ledger; ask(other, 'a', 10); assert.equal(ask(other, 'a', 10, 2).reason, 'retry_limit'); });
  await test('one call id is used once, and settled once', () => { const { ledger } = fresh(); ask(ledger, 'a', 10); assert.equal(ask(ledger, 'a', 10).reason, 'already_used'); assert.equal(ask(ledger, 'a', 10, 3).reason, 'attempt_out_of_order'); ledger.settle({ id: 'a#1', micros: 5 }); assert.throws(() => ledger.settle({ id: 'a#1', micros: 1 }), /already settled/); assert.throws(() => ledger.settle({ id: 'z#1', micros: 1 }), /No reservation/); });
  await test('the room at the provider is checked under the same lock', () => { const { ledger } = fresh(); assert.equal(ask(ledger, 'a', 100, 1, null).reason, 'external_balance_unknown'); assert.equal(ask(ledger, 'a', 101, 1, { ceiling_micros: 100, ours_micros: 0 }).reason, 'external_limit'); assert.ok(ask(ledger, 'a', 100, 1, { ceiling_micros: 100, ours_micros: 0 }).ok); assert.equal(ask(ledger, 'b', 1, 1, { ceiling_micros: 100, ours_micros: 0 }).reason, 'external_limit'); assert.equal(ask(ledger, 'b', 1, 1, { ceiling_micros: 1000, ours_micros: 101 }).reason, 'external_usage_unexplained'); });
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

  // Separate processes, all after the same money. Our own limit has room for ten, and the provider for seven.
  await test('competing processes never reserve the same money', async () => {
    const dir = fs.mkdtempSync(path.join(scratch, 'race-'));
    const limits = { total_micros: 1000, per_decision_micros: 100, attempts: 1000, retries: 0 };
    const child = (name) => new Promise((resolve, reject) => {
      const code = `require('./scripts/offline-guard');const l=require('./services/advisor/ledger').openLedger(process.argv[1],{terms:'${TERMS}',limits:${JSON.stringify(limits)},wait_ms:20000});let n=0;for(let i=0;i<8;i+=1)if(l.reserve({call_id:'${name}'+i,attempt:1,micros:100,external:{ceiling_micros:700,ours_micros:0}}).ok)n+=1;console.log(n)`;
      const run = spawn(process.execPath, ['-e', code, dir], { cwd: path.join(__dirname, '..') });
      let text = '';
      run.stdout.on('data', (part) => { text += part; }); run.stderr.on('data', (part) => { text += part; });
      run.on('close', (status) => (status ? reject(new Error(text)) : resolve(Number(text))));
    });
    const won = await Promise.all(['a', 'b', 'c', 'd'].map(child));
    assert.equal(won.reduce((sum, value) => sum + value, 0), 7);
    assert.equal(openLedger(dir, { terms: TERMS, limits }).report().committed_micros, 700);
  });
  await test('a process that is killed after reserving leaves its reservation', async () => {
    const dir = fs.mkdtempSync(path.join(scratch, 'kill-'));
    const status = await new Promise((resolve) => { spawn(process.execPath, ['-e', `const l=require('./services/advisor/ledger').openLedger(process.argv[1],{terms:'${TERMS}',limits:${JSON.stringify(LIMITS)}});l.reserve({call_id:'a',attempt:1,micros:600,external:{ceiling_micros:1000,ours_micros:0}});process.kill(process.pid,'SIGKILL')`, dir], { cwd: path.join(__dirname, '..') }).on('close', (code, signal) => resolve(signal)); });
    assert.equal(status, 'SIGKILL'); assert.equal(again(dir).report().committed_micros, 600);
  });

  // The approval. Four signed papers by stub people. Each change must close it.
  const now = Date.parse('2026-12-21T12:00:00Z');
  const who = cast();
  const PLAN = { decisions: Array(120).fill({ bytes: 11000 }) };
  const about = { trust: who.trust, settings: SETTINGS, method_sha256: hex('1'), input_list_sha256: hex('2'), run_manifest_sha256: hex('3'), purpose: 'comparison', people: who.people, now, plan: PLAN };
  const make = (change) => papers(who, (row, by) => { row.approval.approved_on = '2026-12-20'; row.approval.expires_on = '2026-12-28'; change(row, by); }, { now });
  const why = (change = () => {}, extra = {}) => checkAuthorization(make(change), { ...about, ...extra }).problems;
  const MINE = 'approval'; const COST = 'cost_basis'; const LEFT = 'external_balance'; const VIEW = 'independent_review';
  const money = (usd) => (p) => { p[MINE].external_scope.usd = usd; p[LEFT].limit_micros = Math.round(usd * 1e6); };
  await test('control: complete stub papers pass the check', () => assert.deepEqual(why(), []));
  await test('the reviewer\'s case: one cent at the provider refuses the $22.20 plan', () => { const found = why(money(0.01)); assert.ok(found.some((text) => /may cost \$22\.20 and \$0\.01 is left at the provider/.test(text)), found.join()); });
  await test('the provider limit exactly at the cost of the plan passes, and one cent less does not', () => { assert.deepEqual(why(money(22.2)), []); assert.equal(why(money(22.19)).length, 1); });
  for (const [name, change, pattern] of [
    ['expired', (p) => { p[MINE].expires_on = '2026-12-20'; }, /expired/], ['approved for a year', (p) => { p[MINE].expires_on = '2027-12-20'; }, /31 days/], ['another purpose', (p) => { p[MINE].purposes = ['trial']; }, /does not cover/], ['another model', (p) => { p[MINE].model = 'gpt-6.3-astra'; }, /approved model/], ['another address', (p) => { p[MINE].endpoint = 'https://other.example/v1'; }, /approved endpoint/],
    ['another method', (p) => { p[MINE].method_sha256 = hex('9'); }, /another version/], ['other inputs', (p) => { p[MINE].input_list_sha256 = hex('9'); }, /another input list/], ['another manifest', (p) => { p[MINE].run_manifest_sha256 = []; }, /does not name this run/], ['real data', (p) => { p[MINE].data_boundary = 'any'; }, /synthetic/], ['another judge', (p) => { p[MINE].people.judge = 'stub-owner'; }, /another judge/],
    ['a review that is not finished', (p) => { p[VIEW].verdict = 'pending'; }, /no independent reviewer/], ['a review of another version', (p) => { p[VIEW].method_sha256 = hex('9'); }, /no independent reviewer/], ['a review of another plan', (p) => { p[VIEW].run_manifest_sha256 = [hex('9')]; }, /no independent reviewer/], ['the owner signs the review', (p, by) => { by[VIEW] = 'owner'; }, /stub-owner may not sign a independent_review/], ['the implementer signs the approval', (p, by) => { by[MINE] = 'implementer'; }, /may not sign a run_approval/], ['the owner signs the balance', (p, by) => { by[LEFT] = 'owner'; }, /may not sign a external_balance/],
    ['no rate', (p) => { delete p[COST].output_usd_per_million_tokens; }, /output_usd/], ['a rate as text', (p) => { p[COST].input_usd_per_million_tokens = '2'; }, /input_usd/], ['a rate of zero', (p) => { p[COST].input_usd_per_million_tokens = 0; }, /input_usd/], ['old rates', (p) => { p[COST].signed_at = '2026-12-14T12:00:00Z'; }, /not verified/], ['rates from the future', (p) => { p[COST].signed_at = '2026-12-30T00:00:00Z'; }, /in the future/], ['rates for another model', (p) => { p[COST].model = 'x'; }, /another model/], ['prices that the owner did not approve', (p) => { p[MINE].cost_basis_sha256 = hex('9'); }, /not the ones that the owner approved/],
    ['no source for the framing', (p) => { p[COST].sources.framing = ''; }, /no source for framing/], ['no evidence for the framing', (p) => { delete p[COST].framing_tokens_max; }, /cost bound depends/], ['more framing than reserved', (p) => { p[COST].framing_tokens_max = 2001; }, /cost bound depends/], ['reasoning not covered', (p) => { p[COST].output_limit_includes_reasoning = null; }, /cost bound depends/], ['an unknown tokenizer', (p) => { p[COST].token_is_at_least_one_byte = null; }, /cost bound depends/], ['an unknown price tier', (p) => { p[COST].pricing_tier = ''; }, /price tier/], ['a price that changes below the request size', (p) => { p[COST].long_context_from_tokens = 13000; }, /no safe cost bound/],
    ['another project at the provider', (p) => { p[LEFT].scope_id = 'other'; }, /not the one that the owner approved/], ['a limit above our own', money(100), /above the total limit/], ['an old balance', (p) => { p[LEFT].signed_at = '2026-12-21T11:00:00Z'; }, /too old/], ['no proof that the provider stops', (p) => { p[LEFT].hard_stop = false; }, /no evidence that the provider stops/], ['no amount left', (p) => { delete p[LEFT].limit_micros; }, /not complete|not the one/], ['a dedicated project that others use', (p) => { p[LEFT].used_micros = 5; }, /who else can spend/], ['spending that our record does not show', (p) => { p[LEFT].used_micros = 7e6; p[LEFT].ours_micros = 7e6; }, /counts \$7\.00 as ours/],
    ['a limit without a unit', (p) => { p[MINE].limits.max_usd = 15; }, /unknown limit/], ['a missing limit', (p) => { delete p[MINE].limits.gate_p95_decision_ms; }, /gate_p95/], ['a limit of text', (p) => { p[MINE].limits.hard_total_usd = '30'; }, /hard_total_usd/], ['another timeout', (p) => { p[MINE].limits.attempt_timeout_ms = 60000; }, /timeout/],
    ['too few attempts', (p) => { p[MINE].limits.hard_total_attempts = 216; }, /240 attempts and 216/], ['too little money', (p) => { p[MINE].limits.hard_total_usd = 15; money(15)(p); }, /\$15\.00 is approved/], ['too little for one decision', (p) => { p[MINE].limits.hard_per_decision_usd = 0.1; }, /one decision may cost \$0\.1850/],
  ]) await test(`approval refused: ${name}`, () => assert.ok(why(change).some((text) => pattern.test(text)), JSON.stringify(why(change))));
  await test('a missing or edited paper is refused', () => { for (const name of [MINE, COST, LEFT, VIEW]) { const set = make(() => {}); assert.ok(checkAuthorization({ ...set, [name]: null }, about).problems.length, name); const edited = structuredClone(set); edited[name].payload.note = 'x'; assert.match(checkAuthorization(edited, about).problems.join(), /changed after it was signed/); } });
  await test('one person cannot be owner and independent reviewer', () => { assert.throws(() => cast({ extra: [{ person_id: 'two-hats', name: 'Two Hats', roles: ['owner', 'independent_reviewer'] }] }), /must be separate/); assert.throws(() => cast({ extra: [{ person_id: 'second', name: 'stub owner', roles: ['judge'] }] }), /twice/); });
  await test('withdrawn authority closes the approval', () => { const gone = cast({ change: (row) => (row.person_id === idOf('independent_reviewer') ? { ...row, revoked_on: '2026-12-01' } : row) }); assert.match(checkAuthorization(papers(gone, () => {}, { now }), { ...about, trust: gone.trust }).problems.join(), /withdrawn/); });
  await test('money at the provider that others may use is taken off, and ours is not counted twice', () => {
    const base = { hard_stop: true, hard_stop_evidence: 'stub', limit_micros: 100, used_micros: 40, ours_micros: 10, others_may_spend_micros: 20 };
    assert.deepEqual(externalRoom({ ...base, scope_kind: 'shared' }).external, { ceiling_micros: 50, ours_micros: 10 });
    assert.ok(externalRoom({ ...base, scope_kind: 'shared', others_may_spend_micros: undefined }).problem); assert.ok(externalRoom({ ...base, scope_kind: 'dedicated' }).problem);
    const fit = (committed, ours, ceiling) => planFits({ decisions: [{ bytes: 11000 }], earlier: { attempts: 1, retries: 0, micros: committed }, external: { ceiling_micros: ceiling, ours_micros: ours } }, { ...make(() => {}).approval.payload.limits, max_total_retries: 0 }, bound, SETTINGS).problems;
    assert.deepEqual(fit(50000, 50000, 142500), []); assert.equal(fit(50000, 50000, 142499).length, 1); assert.deepEqual(fit(50000, 0, 142500), [], 'an open call that the provider does not show yet counts once');
  });

  // Retries. One attempt costs at most $0.0925 here.
  const limits = (change) => ({ ...make(() => {}).approval.payload.limits, ...change });
  const fits = (change, count = 120, earlier = {}) => planFits({ decisions: Array(count).fill({ bytes: 11000 }), earlier }, limits(change), bound, SETTINGS);
  await test('the reviewer\'s case: without retries, $0.0925 fits $0.10. With one retry it does not', () => { assert.deepEqual(fits({ max_total_retries: 0, hard_per_decision_usd: 0.1, hard_total_attempts: 120 }).problems, []); assert.match(fits({ max_total_retries: 1, hard_per_decision_usd: 0.1 }).problems.join(), /one decision may cost \$0\.1850/); });
  await test('the limit for one decision, exactly', () => { assert.deepEqual(fits({ max_total_retries: 0, hard_per_decision_usd: 0.0925 }).problems, []); assert.equal(fits({ max_total_retries: 0, hard_per_decision_usd: 0.092499 }).problems.length, 1); assert.deepEqual(fits({ hard_per_decision_usd: 0.185 }).problems, []); });
  await test('retries that were already used are gone', () => { const part = fits({ max_total_retries: 20, hard_per_decision_usd: 0.185 }, 10, { attempts: 30, retries: 15, micros: 0 }); assert.deepEqual([part.retries, part.attempts], [5, 45]); const none = fits({ max_total_retries: 20, hard_per_decision_usd: 0.1 }, 10, { attempts: 40, retries: 20, micros: 0 }); assert.deepEqual([none.retries, none.problems], [0, []]); });
  await test('the most expensive decisions get the retries that are left', () => { const plan = { decisions: [{ bytes: 1000 }, { bytes: 11000 }, { bytes: 5000 }] }; const cost = (bytes) => bound.reserve(bytes, SETTINGS.max_tokens); assert.equal(planFits(plan, limits({ max_total_retries: 1 }), bound, SETTINGS).micros, cost(1000) + 2 * cost(11000) + cost(5000)); });
  await test('money that was already used counts', () => assert.equal(fits({}, 120, { attempts: 18, micros: 9e6 }).problems.length, 2));
  await test('nothing is sent when the retry pool is empty, and the case stays in the count', async () => { const [{ data }] = load([fixture('pool', ['The colours on screen and on paper disagree, so packs go round again.'])]); const { ledger } = fresh({ total_micros: 1e6, per_decision_micros: 2e5, retries: 0 }); const stub = engine(Object.assign(new Error('timeout'), { code: 'timeout' })); const done = await runHybrid(data, proposeByRule(data), { ...stub, ledger, call_id: 'x/1' }); assert.deepEqual([done.outcome, stub.calls.length, ledger.report().attempts], ['transport_failure', 1, 1]); });

  // The papers are read again before every attempt.
  {
    let clock = now; let docs = make(() => {});
    const authorize = createAuthorizer({ read: () => docs, context: about, now: () => clock });
    await test('control: the papers hold before the first attempt', () => assert.deepEqual(authorize(), { ok: true, external: { ceiling_micros: 30e6, ours_micros: 0 } }));
    await test('a balance that gets old during the run stops it, and a new one lets it go on', () => { clock = now + 3600000; assert.match(authorize().reason, /too old/); docs = { ...docs, external_balance: papers(who, () => {}, { now: clock }).external_balance }; assert.equal(authorize().ok, true); });
    await test('an approval that ends during the run stops it', () => { clock = Date.parse('2026-12-29T00:00:01Z'); assert.match(authorize().reason, /expired/); clock = now; });
    await test('rates that get old during the run stop it', () => { clock = now + 7 * 86400000; assert.match(authorize().reason, /not verified/); clock = now + 60000; });
    await test('another approval cannot be slipped in during the run', () => { const before = docs; docs = { ...docs, approval: make((p) => { p.approval.limits.hard_total_usd = 31; }).approval }; assert.match(authorize().reason, /changed during the run|not the ones/); docs = before; });
    await test('an expiry between two attempts sends no retry', async () => { const [{ data }] = load([fixture('late', ['The colours on screen and on paper disagree, so packs go round again.'])]); clock = now; docs = make(() => {}); const live = createAuthorizer({ read: () => docs, context: about, now: () => clock }); const stub = engine(Object.assign(new Error('timeout'), { code: 'timeout' }), (q) => reply(q)); const send = async (row) => { clock = Date.parse('2026-12-29T00:00:01Z'); return stub.send(row); }; const done = await runHybrid(data, proposeByRule(data), { ...stub, send, authorize: live, call_id: 'x/1' }); assert.deepEqual([done.outcome, stub.calls.length, stub.ledger.rows.length], ['budget_stop', 1, 1]); });
  }
  await test('no approval, no run', () => { assert.deepEqual(checkAuthorization(null, about).problems, ['no approval was given']); assert.match(checkAuthorization(make(() => {}), { ...about, trust: null }).problems.join(), /BLOCKED/); assert.throws(() => openLive('none', {}), /approval\.json does not exist/); });
  await test('this checkout has no approval, balance, people, ledger, or signed input list', () => { for (const name of ['approval.json', 'external-balance.json', 'trust-anchor.json', 'ledger', 'manifests']) assert.equal(fs.existsSync(path.join(home, name)), false, name); const saved = (name) => JSON.parse(fs.readFileSync(path.join(home, name), 'utf8')); assert.equal(saved('input-list.json').reviewed_by, null); assert.equal(saved('trust-root.json').trust_anchor_sha256, null); });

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
    for (const need of ['services/advisor/risk.js', 'services/advisor/actions.js', 'services/advisor/render.js', 'services/advisor/transport.js', 'services/advisor/ledger.js', 'services/advisor/authorization.js', 'services/advisor/trust.js', 'services/advisor/journal.js', 'services/advisor/witness.js', 'services/advisor/accounting.js', 'services/advisor/clearance.js', 'docs/assessment/phase-7i-r3/trust-root.json', 'services/assessmentEngine/pricing.js', 'scripts/custodian-7i.js', 'data/intelligence/status-systems.json']) assert.ok(files.includes(need), need);
  });
  // The live command, in a scratch copy with stub papers. No key and no switch is ever set, so the last door stays shut.
  await test('the live command refuses step by step, and nothing is sent or reserved', () => {
    const root = path.join(__dirname, '..');
    const copy = path.join(scratch, 'live');
    for (const file of [...dependencies(), 'scripts/offline-guard.js', 'docs/assessment/phase-7i/development/cases.json']) { fs.mkdirSync(path.dirname(path.join(copy, file)), { recursive: true }); fs.copyFileSync(path.join(root, file), path.join(copy, file)); }
    const at = (name) => path.join(copy, 'docs/assessment/phase-7i-r3', name);
    const put = (name, value) => { fs.mkdirSync(path.dirname(at(name)), { recursive: true }); fs.writeFileSync(at(name), typeof value === 'string' ? value : JSON.stringify(value)); };
    const cli = (...args) => { const env = { PATH: process.env.PATH }; const done = spawnSync(process.execPath, ['-r', './scripts/offline-guard.js', 'scripts/phase-7i-run.js', ...args], { cwd: copy, env, encoding: 'utf8' }); return `${done.status} ${done.stdout}${done.stderr}`; };
    const list = JSON.parse(fs.readFileSync(path.join(home, 'input-list.json'), 'utf8'));
    const real = cast({ kind: 'operational' });
    put('input-list.json', list);
    put('spec.json', { purpose: 'trial', passes: 1, people: real.people, files: { trial: 'docs/assessment/phase-7i/development/cases.json' } });
    const live = () => cli('run', at('manifest.json'), at('out'), '--live');
    const makeManifest = () => { fs.rmSync(at('manifest.json'), { force: true }); assert.match(cli('manifest', at('spec.json'), at('manifest.json')), /"decisions": 9/); return sha(fs.readFileSync(at('manifest.json'))); };
    const freeze = () => { fs.rmSync(at('freeze.json'), { force: true }); assert.match(cli('freeze'), /^0 Frozen/); };
    makeManifest();
    assert.match(live(), /^1 .*nobody has reviewed the input list/i);
    put('input-list.json', { ...list, reviewed_by: 'Stub', reviewed_on: '2026-12-20' });
    assert.match(live(), /^1 [\s\S]*approval\.json does not exist/);
    put('approval.json', {});
    assert.match(live(), /^1 [\s\S]*not frozen/);
    freeze();
    assert.match(live(), /^1 [\s\S]*Trust is BLOCKED: nobody has made/, 'this is where the real checkout stops');
    // In this copy only, a list of throwaway people is named in the frozen method.
    const test7i = cast();
    put('trust-anchor.json', test7i.text); put('trust-root.json', { trust_anchor_sha256: test7i.digest }); freeze();
    assert.match(live(), /^1 [\s\S]*test identities/);
    put('trust-anchor.json', real.text); put('trust-root.json', { trust_anchor_sha256: real.digest });
    assert.match(live(), /^1 [\s\S]*changed after the freeze: docs\/assessment\/phase-7i-r3\/trust-root\.json/);
    freeze();
    const digest = makeManifest();
    const method = sha(JSON.stringify(methodHashes(copy)));
    const sheet = (change = () => {}) => { const { external_balance: balance, ...rest } = papers(real, (p, by) => { Object.assign(p.approval, { purposes: ['trial'], method_sha256: method, input_list_sha256: sha(fs.readFileSync(at('input-list.json'))), run_manifest_sha256: [digest] }); Object.assign(p.independent_review, { method_sha256: method, run_manifest_sha256: [digest] }); change(p, by); }); put('approval.json', rest); put('external-balance.json', balance); fs.rmSync(at('ledger'), { recursive: true, force: true }); };
    sheet((p, by) => { by.independent_review = 'owner'; });
    assert.match(live(), /^1 [\s\S]*may not sign a independent_review/);
    sheet();
    assert.match(live(), /^1 [\s\S]*not in the manifests folder/);
    fs.mkdirSync(at('manifests')); fs.copyFileSync(at('manifest.json'), at(`manifests/${digest}.json`));
    sheet((p) => { p.approval.limits.hard_total_attempts = 9; });
    assert.match(live(), /^1 [\s\S]*16 attempts and 9 are approved/);
    sheet((p) => { p.approval.external_scope.usd = 0.01; p.external_balance.limit_micros = 10000; });
    assert.match(live(), /^1 [\s\S]*\$0\.01 is left at the provider/);
    sheet(); fs.unlinkSync(at('external-balance.json'));
    assert.match(live(), /^1 [\s\S]*no signed external_balance/);
    sheet();
    assert.match(live(), /^1 [\s\S]*no independent run witness is connected/, 'with every paper in order, it still stops here');
    assert.equal(fs.readFileSync(at('ledger/ledger.jsonl'), 'utf8').trim().split('\n').length, 1, 'only the opening line');
    assert.equal(fs.existsSync(at('out')), false);
    fs.appendFileSync(path.join(copy, 'services/advisor/risk.js'), '\n');
    assert.match(live(), /^1 [\s\S]*changed after the freeze: services\/advisor\/risk\.js/);
  });
  assert.equal(guard.attempts.length, 0);
  console.log(`spending tests ok, ${checks} checks, ${dependencies().length} frozen files, 0 network attempts, $0`);
})().then(() => fs.rmSync(scratch, { recursive: true, force: true }), (error) => { console.error(error.message); fs.rmSync(scratch, { recursive: true, force: true }); process.exit(1); });
