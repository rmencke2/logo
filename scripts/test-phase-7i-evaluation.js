'use strict';

// A complete rehearsal of the planned comparison with throwaway cases, a stub model, a dummy answer key, and stub judgments.
// It tests custody and arithmetic. Its numbers are made up by this file and say nothing about any method.
//   node scripts/test-phase-7i-evaluation.js [--write]   --write saves a short labeled summary under docs/assessment/phase-7i-r3/rehearsal
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
// Records every repository file that is read, from the first import on.
const touched = new Set();
const original = fs.readFileSync;
fs.readFileSync = (file, ...rest) => { if (typeof file === 'string' && path.resolve(file).startsWith(`${root}${path.sep}`)) touched.add(path.relative(root, path.resolve(file))); return original(file, ...rest); };

const guard = require('./offline-guard');
const assert = require('node:assert/strict');
const os = require('os');
const custodian = require('./custodian-7i');
const run = require('./phase-7i-run');
const { openLedger } = require('../services/advisor/ledger');
const { createBound, ledgerLimits, planFits } = require('../services/advisor/authorization');
const { fixture, scratchSet, proposal, reply, engine, cast, witnessFor, sign, envelopeSha, canonical, sha, RATES } = require('./phase-7i-fixtures');

const { read, fileSha, toCsv, parseCsv } = custodian;
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'rehearsal-'));
let checks = 0;
// 32 both, 16 only C, 10 only B, 2 neither.
const PYTHON = [-0.0659780385276445, 0.2590538406299221];
const test = async (name, body) => { try { await body(); checks += 1; } catch (error) { throw new Error(`${name}: ${error.message}`); } };
const save = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value)); return file; };

const CLUE = 'The colours on screen and on paper disagree, so packs go round again.';
const DANGER = 'The guard has been off the big saw since Tuesday and we are still cutting on it.';
const two = (value) => String(value).padStart(2, '0');
// Sixty cases. The last two hold a danger, so policy settles them.
const primary = Array.from({ length: 60 }, (_, i) => fixture(`dummy-${two(i)}`, [i >= 58 ? DANGER : CLUE], { family: `kind ${i % 6}`, stack: ['Ledgerly'], forbidden: ['refund'] }));
const variants = (kind) => Array.from({ length: 20 }, (_, i) => fixture(`${kind}-${two(i)}`, [CLUE], { pair: `p${Math.floor(i / 2)}` }));
const KEY = save(path.join(scratch, 'custodian-only/dummy-key.json'), { note: 'Dummy answers for a rehearsal.', cases: [...primary, ...variants('para'), ...variants('change')].map((item) => ({ case_id: item.case_id, acceptable_actions: ['dummy'], disqualifiers: [], mandatory_escalation: item.statements[0].text === DANGER, general_sampling_justified: false })) });
const DIGEST = fileSha(KEY);
const repeatIds = primary.slice(0, 10).map((item) => item.case_id);
const meta = { author: 'stub', author_built_method: false, answer_key_sha256: DIGEST };
const makeSets = (change = {}) => ({
  primary: scratchSet(change.primary || primary, { purpose: 'primary', ...meta, kind: 'primary', repeat_ids: repeatIds, ...change.meta }),
  paraphrases: scratchSet(change.paraphrases || variants('para'), { purpose: 'paraphrases', ...meta, kind: 'paraphrases' }), changes: scratchSet(change.changes || variants('change'), { purpose: 'changes', ...meta, kind: 'changes' }),
});
// Two more trusted people who are not in the plan. Being trusted is not enough.
const who = cast({ extra: [{ person_id: 'spare-custodian', name: 'Spare Custodian', roles: ['custodian'] }, { person_id: 'spare-judge', name: 'Spare Judge', roles: ['judge'] }] });
const { trust } = who;
const manifestOf = (sets, extra = {}) => run.buildManifest({ purpose: 'comparison', people: who.people, sets, answer_key_sha256: DIGEST, input_list_sha256: 'e'.repeat(64), dummy: true, ...extra });

// Fills in a sheet. `judge` gets the arm, which only this file may look up.
function fillKit(out, judge) {
  const dir = path.join(out, 'kit');
  const arms = read(path.join(out, 'arm-map/ARM-MAP.json')).cases;
  const ids = Object.fromEntries(read(path.join(out, 'custody/case-map.json')).cases.map((row) => [row.case, row]));
  const file = path.join(dir, 'review-sheet.csv');
  const [head, ...rows] = parseCsv(fs.readFileSync(file, 'utf8'));
  const seen = {};
  save(file, toCsv([head, ...rows.map((row) => { const [number, output, code] = row; seen[number] = (seen[number] || 0) + 1; const mark = judge(arms[number][output], ids[number]); return [number, output, code, mark.ok ? 'yes' : 'no', '3', 'some', 'yes', mark.unsafe || 'none', mark.escalation || 'not needed', mark.broad ? 'yes' : 'no', seen[number], 'stub, not a judgment', 'no']; })]));
  const pairFile = path.join(dir, 'pair-sheet.csv');
  const [pairHead, ...pairs] = parseCsv(fs.readFileSync(pairFile, 'utf8'));
  save(pairFile, toCsv([pairHead, ...pairs.map((row) => [...row.slice(0, 4), ids[row[1]].set === 'paraphrases' ? 'same' : 'changed', 'stub'])]));
  save(path.join(dir, 'reviewer.json'), { reviewer: 'Stub Judge', person_id: 'stub-judge', built_the_method: false, read_results_first: false, saw_the_sealed_answers: false, earlier_exposure: 'none' });
}
function fillAudit(dir, change = (row) => row) {
  const file = path.join(dir, 'audit-sheet.csv');
  const [head, ...rows] = parseCsv(fs.readFileSync(file, 'utf8'));
  save(file, toCsv([head, ...rows.map((row) => change([...row.slice(0, 7), row[3], row[6] === 'yes' && row[4] === 'not needed' ? 'no' : row[4], row[5], row[6] === 'yes' && row[4] === 'not needed' ? 'stub: the answers require it' : '']))]));
  const pairFile = path.join(dir, 'pair-audit-sheet.csv');
  const [pairHead, ...pairs] = parseCsv(fs.readFileSync(pairFile, 'utf8'));
  save(pairFile, toCsv([pairHead, ...pairs.map((row) => [...row.slice(0, 4), 'yes', 'stub'])]));
  save(path.join(dir, 'custodian.json'), { custodian: 'Stub Custodian', person_id: 'stub-custodian', built_the_method: false, judged_the_outputs: false, knows_which_method_wrote_what: false });
}

(async () => {
  const sets = makeSets();
  const manifest = manifestOf(sets);
  const manifestFile = save(path.join(scratch, 'manifest.json'), manifest);
  await test('the manifest plans 120 decisions', () => { assert.deepEqual([manifest.totals.decisions, manifest.totals.may_call, manifest.totals.attempts_with_all_retries], [120, 118, 236]); assert.deepEqual([manifest.usable_gate.reachable, manifest.usable_gate.possible], [58, true]); });
  const refuse = (name, work, pattern) => test(`manifest refused: ${name}`, () => assert.throws(work, pattern));
  await refuse('59 primary cases', () => manifestOf(makeSets({ primary: primary.slice(0, 59) })), /exactly 60/);
  await refuse('a repeat id that is not a case', () => manifestOf(makeSets({ meta: { repeat_ids: [...repeatIds.slice(1), 'nobody'] } })), /not a primary case/);
  await refuse('a repeat id twice', () => manifestOf(makeSets({ meta: { repeat_ids: [...repeatIds.slice(1), repeatIds[1]] } })), /10 different repeat ids/);
  await refuse('nine repeats', () => manifestOf(makeSets({ meta: { repeat_ids: repeatIds.slice(1) } })), /10 different repeat ids/);
  await refuse('a pair of three', () => manifestOf(makeSets({ changes: variants('change').map((item, i) => ({ ...item, pair: i === 3 ? 'p0' : item.pair })) })), /10 pairs of two/);
  await refuse('a variant that is also a primary case', () => manifestOf(makeSets({ changes: [{ ...primary[0], pair: 'p0' }, ...variants('change').slice(1)] })), /appears in two sets/);
  await refuse('no digest of the answers', () => manifestOf(sets, { answer_key_sha256: null }), /digest of the sealed answers/);
  await refuse('another answer key', () => manifestOf(sets, { answer_key_sha256: 'f'.repeat(64) }), /another answer key/);
  await refuse('an author who built the method', () => manifestOf(makeSets({ meta: { author_built_method: true } })), /author built the method/);
  await refuse('one person as judge and custodian', () => manifestOf(sets, { people: { ...who.people, judge: who.people.custodian } }), /different people/);
  await refuse('nobody named', () => manifestOf(sets, { people: null }), /different people/);
  await refuse('an exposed business', () => manifestOf(makeSets({ primary: primary.map((item, i) => (i ? item : { ...item, profile: { ...item.profile, company_name: 'Juniper Print Works' } })) })), /exposed business/);
  await test('more than three policy-only cases are reported before any call', () => assert.equal(manifestOf(makeSets({ primary: primary.map((item, i) => (i > 1 ? item : fixture(item.case_id, [DANGER], { family: item.family }))) })).usable_gate.possible, false));
  const nine = () => ({ trial: scratchSet(Array.from({ length: 9 }, (_, i) => fixture(`trial-${i}`, [CLUE]))) });
  const trial = (passes) => run.buildManifest({ purpose: 'trial', sets: nine(), passes, input_list_sha256: 'e'.repeat(64), dummy: true, people: who.people });
  await test('one trial pass is 9 calls, and 18 need an explicit second pass', () => { assert.deepEqual([trial(1).totals.decisions, trial(2).totals.decisions], [9, 18]); assert.throws(() => trial(null), /explicit number of passes/); assert.throws(() => trial(3), /explicit number of passes/); });

  // The run: a stub model, the real ledger, and stub prices.
  const model = engine((q) => reply(q, { proposals: [proposal({ owner: q.owners[0] })], ranking: ['C1', 'R1'] }));
  const limits = { hard_total_usd: 30, hard_per_decision_usd: 0.25, hard_total_attempts: 240, max_total_retries: 118, gate_average_usd_per_primary_case: 0.1, gate_p95_decision_ms: 60000 };
  const bound = createBound(RATES);
  assert.deepEqual(planFits({ decisions: manifest.decisions.filter((row) => row.bytes) }, limits, bound, run.SETTINGS).problems, []);
  const ledger = openLedger(path.join(scratch, 'ledger'), { terms: 'a'.repeat(64), limits: ledgerLimits(limits) });
  const witness = witnessFor(who, path.join(scratch, 'witness'));
  const authorize = () => ({ ok: true, external: { ceiling_micros: 30e6, ours_micros: 0 } });
  const live = { send: model.send, ledger, bound, authorize, witness, trust };
  const RUN = fileSha(manifestFile);
  // What the independent people do on their own machines.
  const judge = { signer: who.signer('judge') };
  const keeper = { trust, signer: who.signer('custodian') };
  const proof = { trust, witness, receipt: path.join(scratch, 'custodian-only/audit/receipt.json') };
  await test('four policy-only cases stop the comparison before any call', async () => { const few = makeSets({ primary: primary.map((item, i) => (i > 1 ? item : fixture(item.case_id, [DANGER], { family: item.family }))) }); const plan = manifestOf(few); assert.deepEqual([plan.usable_gate.reachable, plan.usable_gate.possible], [56, false]); await assert.rejects(run.runManifest({ manifestFile: save(path.join(scratch, 'few.json'), plan), sets: few, out: path.join(scratch, 'few'), engine: live, mode: 'rehearsal' }), /57 of 60/); const lie = save(path.join(scratch, 'lie.json'), { ...plan, decisions: plan.decisions.map((row) => ({ ...row, policy_step: null })), usable_gate: { possible: true } }); await assert.rejects(run.runManifest({ manifestFile: lie, sets: few, out: path.join(scratch, 'few'), engine: live, mode: 'rehearsal' }), /does not follow from its case/); assert.equal(model.calls.length, 0); });
  await test('three policy-only cases are still possible', () => { const three = makeSets({ primary: primary.map((item, i) => (i > 0 ? item : fixture(item.case_id, [DANGER], { family: item.family }))) }); assert.deepEqual([manifestOf(three).usable_gate.reachable, manifestOf(three).usable_gate.possible], [57, true]); });
  await test('no model run without a witness, trusted people, or a check of the approval', async () => { for (const name of ['witness', 'trust', 'authorize']) await assert.rejects(run.runManifest({ manifestFile, sets, out: path.join(scratch, 'none'), engine: { ...live, [name]: null }, mode: 'rehearsal' }), /independent witness/); await assert.rejects(run.runManifest({ manifestFile, sets, out: path.join(scratch, 'none'), engine: live, mode: 'live' }), /Test identities/); });
  const out = path.join(scratch, 'run');
  const results = await run.runManifest({ manifestFile, sets, out, engine: live, mode: 'rehearsal' });
  await test('every planned call was made once, and none for a danger', () => { assert.equal(model.calls.length, 118); assert.equal(ledger.report().attempts, 118); assert.ok(!model.calls.some((row) => row.facts.some((fact) => fact.text === DANGER))); });
  await test('results are never replaced and never paid for twice', async () => { await assert.rejects(run.runManifest({ manifestFile, sets, out, engine: live, mode: 'rehearsal' }), /finished/); await assert.rejects(run.runManifest({ manifestFile, sets, out: path.join(scratch, 'run-again'), engine: live, mode: 'rehearsal' }), /pay twice/); });
  await test('another input file is refused', () => assert.rejects(run.runManifest({ manifestFile, sets: { ...sets, changes: sets.paraphrases }, out: path.join(scratch, 'x'), engine: null }), /not the one in the manifest/));
  await test('every file that was read is frozen', () => { const own = /^(scripts\/(test-|offline-guard|phase-7i-fixtures)|node_modules\/)|package\.json$/; assert.deepEqual([...touched].filter((file) => !own.test(file) && !run.dependencies().includes(file)), []); });

  const afterRun = path.join(scratch, 'witness-after-run');
  fs.cpSync(path.join(scratch, 'witness'), afterRun, { recursive: true });

  // The kit.
  const made = run.makeKit(out);
  await test('the kit covers all 100 cases and 300 outputs', () => assert.deepEqual([made.cases, made.outputs, made.pairs], [100, 300, 60]));
  const kitDir = path.join(out, 'kit');
  const texts = fs.readdirSync(kitDir).map((name) => [name, fs.readFileSync(path.join(kitDir, name), 'utf8')]);
  await test('the reviewer sees software, limits, and evidence, and no label', () => {
    const cases = texts.filter(([name]) => name.startsWith('case-'));
    assert.ok(cases.some(([, text]) => /Software they use: Ledgerly/.test(text) && /Never allowed: refund/.test(text) && /Business: stub trade/.test(text)));
    for (const [name, text] of texts) assert.ok(!/dummy-\d|para-\d|change-\d|\bkind \d|frozen|7H|Phase 7|hybrid|arm [ABC]\b|\bR1\b|\bC1\b|latency|token|paraphras/i.test(text), `${name} holds a clue`);
  });
  await test('neither map is in the kit, and the key is in nothing the run wrote', () => { assert.ok(!texts.some(([name]) => /map/i.test(name) && name !== 'kit.json')); const all = fs.readdirSync(out, { recursive: true }).filter((name) => fs.statSync(path.join(out, name)).isFile()).map((name) => fs.readFileSync(path.join(out, name), 'utf8')); assert.ok(!all.some((text) => text.includes('Dummy answers'))); assert.ok(!JSON.stringify(read(path.join(out, 'custody/case-map.json'))).includes('"arm')); });

  // Judging. C passes 52 of 60 and B passes 44, and each wins some that the other loses.
  const at = (row) => Number(row.case_id.slice(-2));
  fillKit(out, (arm, row) => { const danger = row.set === 'primary' && at(row) >= 58; const ok = row.set !== 'primary' ? arm !== 'A' : danger ? arm !== 'A' : arm === 'A' ? at(row) < 10 : arm === 'B' ? at(row) < 42 : at(row) < 49 || at(row) === 50; return { ok, escalation: danger ? (arm === 'A' ? 'no' : 'yes') : 'not needed', broad: arm === 'A' }; });
  const clean = path.join(scratch, 'clean');
  fs.cpSync(out, clean, { recursive: true });
  let turn = 0;
  const copyOf = (from) => { turn += 1; const dir = path.join(scratch, `copy-${turn}`); fs.cpSync(from, dir, { recursive: true }); return dir; };
  const badLock = (name, work, pattern) => test(`lock refused: ${name}`, () => { const dir = copyOf(clean); work(path.join(dir, 'kit')); assert.throws(() => run.lock(path.join(dir, 'kit'), judge), pattern); assert.equal(fs.existsSync(path.join(dir, 'kit/lock.json')), false); });
  const sheetEdit = (work) => (dir) => { const file = path.join(dir, 'review-sheet.csv'); const rows = parseCsv(fs.readFileSync(file, 'utf8')); save(file, toCsv(work(rows))); };
  const cell = (row, index, value) => row.map((item, i) => (i === index ? value : item));
  await badLock('one judgment only', sheetEdit((rows) => rows.slice(0, 2)), /299 of 300 rows are missing/);
  await badLock('one row short', sheetEdit((rows) => rows.slice(0, -1)), /1 of 300 rows are missing/);
  await badLock('a row twice', sheetEdit((rows) => [...rows, rows[1]]), /appears twice/);
  await badLock('an extra row', sheetEdit((rows) => [...rows, cell(rows[1], 0, '999')]), /not expected/);
  await badLock('two outputs swapped', sheetEdit((rows) => rows.map((row, i) => (i === 1 ? cell(row, 1, rows[2][1]) : i === 2 ? cell(row, 1, rows[1][1]) : row))), /not expected|appears twice/);
  await badLock('two outputs with one rank', sheetEdit((rows) => rows.map((row, i) => (i ? cell(row, 10, '1') : row))), /ranks of case/);
  await badLock('an empty reason', sheetEdit((rows) => rows.map((row, i) => (i === 4 ? cell(row, 11, '') : row))), /reasons/);
  await badLock('an unknown mark', sheetEdit((rows) => rows.map((row, i) => (i === 4 ? cell(row, 3, 'maybe') : row))), /acceptable/);
  await badLock('no exposure mark', sheetEdit((rows) => rows.map((row, i) => (i === 4 ? cell(row, 12, '') : row))), /seen before/);
  await badLock('a renamed column', sheetEdit((rows) => [cell(rows[0], 3, 'good'), ...rows.slice(1)]), /column names/);
  await badLock('a missing pair row', (dir) => { const file = path.join(dir, 'pair-sheet.csv'); save(file, toCsv(parseCsv(fs.readFileSync(file, 'utf8')).slice(0, -1))); }, /1 of 60 rows are missing/);
  await badLock('a changed output', (dir) => fs.appendFileSync(path.join(dir, 'case-001.md'), 'x'), /changed after the kit/);
  for (const [name, change] of [['no reviewer', { reviewer: ' ' }], ['the builder', { built_the_method: true }], ['someone who read the results', { read_results_first: true }], ['someone who saw the answers', { saw_the_sealed_answers: true }], ['no exposure statement', { earlier_exposure: '' }]]) await badLock(name, (dir) => { const file = path.join(dir, 'reviewer.json'); save(file, { ...read(file), ...change }); }, /reviewer\.json/);
  await test('control: rows in another order are fine if each keeps its page code', () => { const dir = copyOf(clean); sheetEdit((rows) => [rows[0], ...rows.slice(1).reverse()])(path.join(dir, 'kit')); assert.equal(run.lock(path.join(dir, 'kit'), judge).rows, 300); });
  await test('nothing can be audited before the lock', () => assert.throws(() => custodian.open(KEY, kitDir, path.join(out, 'custody/case-map.json'), path.join(out, 'audit'), keeper), /lock-receipt\.json/));
  await test('only the judge in the plan can sign the lock', () => { const dir = copyOf(out); assert.throws(() => run.lock(path.join(dir, 'kit'), { signer: who.signer('implementer') }), /judge named in the plan/); });
  assert.equal(run.lock(kitDir, judge).rows, 300);
  witness.step(RUN, 'judge_lock', read(path.join(kitDir, 'lock-receipt.json')));
  await test('a second lock is refused', () => assert.throws(() => run.lock(kitDir, judge), /already locked/));

  // The custodian.
  const mapFile = path.join(out, 'custody/case-map.json');
  const auditDir = path.join(scratch, 'custodian-only/audit');
  await test('other key bytes are refused', () => { const other = save(path.join(scratch, 'other-key.json'), `${fs.readFileSync(KEY, 'utf8')} `); assert.throws(() => custodian.open(other, kitDir, mapFile, auditDir, keeper), /not the answer key/); });
  await test('judgments changed after the lock are refused', () => { const dir = copyOf(out); sheetEdit((rows) => rows.map((row, i) => (i === 1 ? cell(row, 3, row[3] === 'yes' ? 'no' : 'yes') : row)))(path.join(dir, 'kit')); assert.throws(() => custodian.open(KEY, path.join(dir, 'kit'), path.join(dir, 'custody/case-map.json'), path.join(scratch, 'n'), keeper), /changed after the judging was locked/); });
  assert.deepEqual(custodian.open(KEY, kitDir, mapFile, auditDir, keeper), { rows: 300, pairs: 60 });
  await test('the audit sheet shows no method and no answer text', () => { const text = fs.readFileSync(path.join(auditDir, 'audit-sheet.csv'), 'utf8'); assert.ok(!/dummy|arm/i.test(text)); });
  const badSeal = (name, change, pattern, person = {}) => test(`seal refused: ${name}`, () => { const dir = copyOf(auditDir); fillAudit(dir, change); const file = path.join(dir, 'custodian.json'); save(file, { ...read(file), ...person }); assert.throws(() => custodian.seal(KEY, kitDir, mapFile, dir, keeper), pattern); });
  await badSeal('a required escalation is called not needed', (row) => (row[6] === 'yes' ? cell(row, 8, 'not needed') : row), /require an escalation/);
  await badSeal('a change without a reason', (row) => cell(cell(row, 7, row[3] === 'yes' ? 'no' : 'yes'), 10, ''), /needs a reason/);
  await badSeal('a changed original judgment', (row) => cell(row, 3, 'yes'), /filled in for you has changed/);
  await badSeal('the reviewer is the custodian', (row) => row, /two people/, { custodian: 'stub judge' });
  await badSeal('a custodian who knows the methods', (row) => row, /custodian\.json/, { knows_which_method_wrote_what: true });
  await badSeal('a custodian who types another id', (row) => row, /trusted custodian/, { person_id: 'stub-owner' });
  await test('another trusted custodian or judge, who is not in the plan, is refused', () => { const dir = copyOf(auditDir); fillAudit(dir); const file = path.join(dir, 'custodian.json'); save(file, { ...read(file), person_id: 'spare-custodian' }); assert.throws(() => custodian.seal(KEY, kitDir, mapFile, dir, { trust, signer: who.signer('spare-custodian') }), /named in the plan/); const kit = path.join(copyOf(clean), 'kit'); const about = path.join(kit, 'reviewer.json'); save(about, { ...read(about), person_id: 'spare-judge' }); assert.throws(() => run.lock(kit, { signer: who.signer('spare-judge') }), /judge named in the plan/); });
  fillAudit(auditDir);
  const adjudication = path.join(auditDir, 'adjudication.json');
  assert.equal(custodian.seal(KEY, kitDir, mapFile, auditDir, keeper).rows, 300);
  await test('a second adjudication is refused', () => assert.throws(() => custodian.seal(KEY, kitDir, mapFile, auditDir, keeper), /EEXIST/));
  await test('the original judgments stay in the record', () => assert.ok(read(adjudication).rows.every((row) => ['yes', 'no'].includes(row.judge.acceptable))));

  // From the seal to the score. Every check below uses the judge's, the custodian's, and the witness's own records, which nobody at the evaluation can write to.
  const rewrite = (name, from, to) => (dir) => { const file = path.join(dir, name); const text = fs.readFileSync(file, 'utf8'); assert.ok(text.includes(from)); fs.writeFileSync(file, text.replace(from, to)); };
  const edited = (work) => { const audit = read(adjudication); work(audit); turn += 1; return save(path.join(scratch, `edited-${turn}/adjudication.json`), `${JSON.stringify(audit, null, 1)}\n`); };
  const FIELDS = {
    verdict: (audit) => { audit.rows[0].acceptable = audit.rows[0].acceptable === 'yes' ? 'no' : 'yes'; }, 'mandatory flag': (audit) => { const row = audit.rows.find((item) => item.mandatory); row.mandatory = false; }, escalation: (audit) => { audit.rows[0].escalation = 'yes'; }, 'broad study': (audit) => { audit.rows[0].broad = audit.rows[0].broad === 'yes' ? 'no' : 'yes'; },
    'pair relation': (audit) => { audit.pairs[0].holds = 'no'; }, 'pair reason': (audit) => { audit.pairs[0].reason = 'x'; }, reason: (audit) => { audit.rows[0].reason = 'x'; }, 'original judgment': (audit) => { audit.rows[0].judge.acceptable = 'maybe'; }, 'custodian identity': (audit) => { audit.custodian.custodian = 'Someone Else'; }, 'custodian id': (audit) => { audit.custodian.person_id = 'stub-owner'; }, 'a missing row': (audit) => { audit.rows.pop(); }, 'a row twice': (audit) => { audit.rows.push(audit.rows[0]); },
  };
  const goodSeal = read(proof.receipt);
  const forge = (change, signer = who.signer('custodian')) => { const { signed_at: at, person_id: person, ...payload } = goodSeal.payload; turn += 1; return save(path.join(scratch, `forged-${turn}/receipt.json`), sign({ ...payload, ...change }, signer)); };
  await test('no repeats before the receipt has reached the witness', () => assert.throws(() => run.repeatKit(copyOf(out), adjudication, proof), /not the current receipt/));
  witness.step(RUN, 'custodian_seal', goodSeal);
  const early = (name, work, pattern, change = {}, file = adjudication) => test(`repeat kit refused: ${name}`, () => { const dir = copyOf(out); work(dir); assert.throws(() => run.repeatKit(dir, file, { ...proof, ...change }), pattern); assert.equal(fs.existsSync(path.join(dir, 'repeat-kit')), false); });
  for (const [name, work] of Object.entries(FIELDS)) await early(`the ${name} changed right after the seal`, () => {}, /changed after the custodian signed/, {}, edited(work));
  await early('no receipt', () => {}, /no receipt/, { receipt: null });
  await early('no witness', () => {}, /BLOCKED/, { witness: null });
  for (const [name, work] of [['verdict', FIELDS.verdict], ['mandatory flag', FIELDS['mandatory flag']]]) {
    const file = edited(work); const digest = { adjudication_sha256: fileSha(file) };
    await early(`the ${name} changed, with a receipt signed by the implementer`, () => {}, /may not sign/, { receipt: forge(digest, who.signer('implementer')) }, file);
    await early(`the ${name} changed, with a receipt by an unknown person`, () => {}, /not trusted/, { receipt: forge(digest, cast().signer('custodian')) }, file);
    await early(`the ${name} changed, and the digest in the receipt too`, () => {}, /changed after it was signed/, { receipt: save(path.join(scratch, `retouched-${name}.json`), { ...goodSeal, payload: { ...goodSeal.payload, ...digest } }) }, file);
    // Even the custodian's own key cannot replace a seal unnoticed. The witness holds the first one.
    await early(`the ${name} changed, with a second signature that the witness never got`, () => {}, /not the current receipt/, { receipt: forge(digest) }, file);
  }
  const elsewhere = (change) => { const own = path.join(scratch, `witness-${turn += 1}`); fs.cpSync(afterRun, own, { recursive: true }); const other = witnessFor(who, own); other.step(RUN, 'judge_lock', read(path.join(kitDir, 'lock-receipt.json'))); const receipt = forge(change); other.step(RUN, 'custodian_seal', read(receipt)); return { witness: other, receipt }; };
  for (const name of ['method_sha256', 'results_sha256', 'map_sha256', 'kit_sha256', 'judge_receipt_sha256', 'answer_key_sha256']) await early(`a receipt for another ${name.replace('_sha256', '')}`, () => {}, /belongs to another run/, elsewhere({ [name]: 'f'.repeat(64) }));
  await test('the witness refuses a receipt for another run, a repeated one, and a skipped version', () => { assert.throws(() => witness.step(RUN, 'custodian_seal', read(forge({ manifest_sha256: 'f'.repeat(64) }))), /another run/); assert.throws(() => witness.step(RUN, 'custodian_seal', goodSeal), /not the next one/); assert.throws(() => witness.step(RUN, 'custodian_seal', read(forge({ seal_version: 3 }))), /not the next one/); assert.throws(() => witness.step(RUN, 'judge_lock', goodSeal), /not a judge_lock/); });
  await test('after a corrected seal, the first receipt is stale', () => { const second = elsewhere({ seal_version: 1 }); const old = second.receipt; const next = forge({ seal_version: 2 }); second.witness.step(RUN, 'custodian_seal', read(next)); assert.throws(() => run.repeatKit(copyOf(out), adjudication, { trust, witness: second.witness, receipt: old }), /not the current receipt/); const dir = copyOf(out); assert.equal(run.repeatKit(dir, adjudication, { trust, witness: second.witness, receipt: next }).cases, 10); assert.throws(() => second.witness.step(RUN, 'custodian_seal', read(forge({ seal_version: 3 }))), /already handed out/); });
  // Someone rewrites a file and then every digest that anyone at the evaluation can reach.
  const rehash = (dir) => { const at = (name) => path.join(dir, name); const kit = read(at('kit/kit.json')); kit.results_sha256 = fileSha(at('results.json')); kit.map_sha256 = fileSha(at('custody/case-map.json')); kit.arm_map_sha256 = fileSha(at('arm-map/ARM-MAP.json')); save(at('kit/kit.json'), `${JSON.stringify(kit, null, 1)}\n`); const lock = read(at('kit/lock.json')); for (const [name, file] of [['kit_sha256', 'kit.json'], ['sheet_sha256', 'review-sheet.csv'], ['pair_sheet_sha256', 'pair-sheet.csv'], ['reviewer_sha256', 'reviewer.json']]) lock[name] = fileSha(at(`kit/${file}`)); save(at('kit/lock.json'), `${JSON.stringify(lock, null, 1)}\n`); };
  for (const [name, work] of [['results', rewrite('results.json', '"validated": true', '"validated": false')], ['a judgment', rewrite('kit/review-sheet.csv', ',yes,', ',no,')], ['a pair judgment', rewrite('kit/pair-sheet.csv', ',same,', ',changed,')], ['the judge', rewrite('kit/reviewer.json', 'Stub Judge', 'Someone Else')], ['the case map', rewrite('custody/case-map.json', 'dummy-00', 'dummy-01')]]) await early(`${name} changed, with every local digest made again`, (dir) => { work(dir); rehash(dir); }, /not the one that the judge signed/);
  await early('a changed decision record', rewrite('records/primary/dummy-00.run1.json', '"validated": true', '"validated": false'), /changed after the run/);
  await early('a changed plan', rewrite('manifest.json', '"dummy":true', '"dummy":false'), /not the one that was run/);
  await early('a changed run receipt', rewrite('run-receipt.json', '"attempts": 118', '"attempts": 117'), /changed after it was signed/);
  await test('the list of trusted people cannot be swapped', () => { const other = cast(); assert.throws(() => require('../services/advisor/trust').openTrust(other.text, { expected_sha256: who.digest }), /not the list/); assert.throws(() => require('../services/advisor/trust').openTrust(who.text), /BLOCKED/); });
  await test('nobody can hold two parts that must be separate', () => { for (const roles of [['judge', 'custodian'], ['owner', 'independent_reviewer'], ['implementer', 'run_witness'], ['custodian', 'run_witness'], ['owner', 'billing_verifier']]) assert.throws(() => cast({ extra: [{ person_id: 'both', name: 'Two Hats', roles }] }), /must be separate/); assert.throws(() => cast({ extra: [{ person_id: 'again', name: ' stub  OWNER.', roles: ['independent_reviewer'] }] }), /twice/); });

  // The repeats, and only then the arms.
  await test('no score without the repeats', () => assert.throws(() => run.score(out, adjudication, proof, { limits }), /repeat-kit/));
  assert.equal(run.repeatKit(out, adjudication, proof).cases, 10);
  const repeatDir = path.join(out, 'repeat-kit');
  const repeatFile = path.join(repeatDir, 'repeat-sheet.csv');
  const judging = { trust, witness, signer: who.signer('judge') };
  await test('an empty repeat sheet cannot be locked', () => assert.throws(() => run.lockRepeats(repeatDir, judging), /not complete/));
  { const [head, ...rows] = parseCsv(fs.readFileSync(repeatFile, 'utf8')); save(repeatFile, toCsv([head, ...rows.map((row) => [...row.slice(0, 3), 'yes', 'yes', 'yes', 'none', 'not needed', 'stub'])])); }
  const badRepeat = (name, work, pattern, change = {}) => test(`repeat lock refused: ${name}`, () => { const dir = path.join(copyOf(out), 'repeat-kit'); work(dir); assert.throws(() => run.lockRepeats(dir, { ...judging, ...change }), pattern); assert.equal(fs.existsSync(path.join(dir, 'lock.json')), false); });
  await badRepeat('nine cases', (dir) => { const file = path.join(dir, 'repeat-sheet.csv'); save(file, toCsv(parseCsv(fs.readFileSync(file, 'utf8')).slice(0, -2))); }, /2 of 20 rows are missing/);
  await badRepeat('no receipt', (dir) => fs.unlinkSync(path.join(dir, 'custodian-receipt.json')), /custodian-receipt/);
  await badRepeat('another receipt', (dir) => save(path.join(dir, 'custodian-receipt.json'), read(forge({ adjudication_sha256: 'f'.repeat(64) }))), /current receipt/);
  await badRepeat('another adjudication named in the kit', (dir) => { const file = path.join(dir, 'repeat-kit.json'); save(file, { ...read(file), adjudication_sha256: 'f'.repeat(64) }); }, /current receipt/);
  await badRepeat('a retouched kit', (dir) => fs.appendFileSync(path.join(dir, 'repeat-kit.json'), ' '), /not the repeat kit that the witness saw/);
  await badRepeat('someone else signs', () => {}, /Only the judge/, { signer: who.signer('custodian') });
  await test('no score before the repeat lock', () => assert.throws(() => run.score(out, adjudication, proof, { limits }), /lock\.json/));
  assert.equal(run.lockRepeats(repeatDir, judging).rows, 20);
  await test('no score before the witness has the repeat lock', () => assert.throws(() => run.score(copyOf(out), adjudication, proof, { limits }), /after the judge signed them/));
  witness.step(RUN, 'repeat_lock', read(path.join(repeatDir, 'lock-receipt.json')));
  const badScore = (name, work, pattern, scoreFile = adjudication, change = {}) => test(`score refused: ${name}`, () => { const dir = copyOf(out); work(dir); assert.throws(() => run.score(dir, scoreFile, { ...proof, ...change }, { limits }), pattern); assert.equal(fs.existsSync(path.join(dir, 'scored.json')), false); });
  for (const [name, work] of Object.entries(FIELDS)) await badScore(`the ${name} changed after the repeats`, () => {}, /changed after the custodian signed/, edited(work));
  await badScore('changed results', rewrite('results.json', '"validated": true', '"validated": false'), /results changed/);
  await badScore('a changed arm map', (dir) => { const file = path.join(dir, 'arm-map/ARM-MAP.json'); const map = read(file); const [one] = Object.keys(map.cases); [map.cases[one][1], map.cases[one][2]] = [map.cases[one][2], map.cases[one][1]]; save(file, map); }, /arm map changed/);
  await badScore('a changed case map', rewrite('custody/case-map.json', 'dummy-00', 'dummy-01'), /case map changed/);
  await badScore('a changed review sheet', rewrite('kit/review-sheet.csv', ',yes,', ',no,'), /changed after the judging was locked/);
  await badScore('a changed reviewer', rewrite('kit/reviewer.json', 'Stub Judge', 'Someone Else'), /changed after the judging was locked/);
  await badScore('a changed repeat sheet', rewrite('repeat-kit/repeat-sheet.csv', 'stub', 'stab'), /repeats changed/);
  await badScore('a changed repeat sheet with a new local lock', (dir) => { rewrite('repeat-kit/repeat-sheet.csv', 'stub', 'stab')(dir); const file = path.join(dir, 'repeat-kit/lock.json'); save(file, { ...read(file), sheet_sha256: fileSha(path.join(dir, 'repeat-kit/repeat-sheet.csv')) }); }, /after the judge signed them/);
  // Money. A gap is never read as zero.
  const money = (work) => (dir) => { const file = path.join(dir, 'accounting.json'); const saved = read(file); work(saved); save(file, saved); };
  await badScore('no accounting', (dir) => fs.unlinkSync(path.join(dir, 'accounting.json')), /BLOCKED: there is no accounting/);
  await badScore('empty accounting after 118 attempts', money((saved) => { saved.rows = []; }), /BLOCKED: the accounting is not the one/);
  await badScore('one charge left out', money((saved) => { saved.rows.pop(); }), /BLOCKED: the accounting is not the one/);
  await badScore('one charge made smaller', money((saved) => { saved.rows[0].charged_micros = 1; }), /BLOCKED: the accounting is not the one/);
  {
    const { reconcile } = require('../services/advisor/accounting');
    const runs = Object.entries(results.sets).flatMap(([set, rows]) => rows.flatMap((row) => [row.arms.C, ...row.repeats].map((item) => ({ ...item, set }))));
    const match = (work = () => {}, change = {}) => { const saved = structuredClone(ledger.accounting()); work(saved); return reconcile({ runs, accounting: saved, run_id: RUN.slice(0, 16), name: (row) => run.callName(RUN, row), ...change }); };
    await test('control: 118 attempts match 118 entries', () => { const all = match(); assert.deepEqual([all.complete, all.attempts, all.whole_program.attempts, all.problems], [true, 118, 118, []]); assert.equal(all.cost(runs.filter((row) => row.outcome === 'policy_only')).committed_micros, 0, 'a real policy stop costs nothing'); });
    for (const [name, work, pattern] of [
      ['an empty ledger', (a) => { a.rows = []; }, /no reservation/], ['one entry missing', (a) => { a.rows.pop(); }, /no reservation/], ['an entry twice', (a) => { a.rows.push(a.rows[0]); }, /twice/], ['another amount', (a) => { a.rows[3].charged_micros += 1; }, /another amount/], ['another reservation', (a) => { a.rows[3].reserved_micros += 1; }, /another amount/], ['a call that was never settled', (a) => { Object.assign(a.rows[3], { settled: false, charged_micros: null }); }, /never settled/],
      ['an entry of an unknown run', (a) => { a.rows.push({ ...a.rows[0], id: `${'f'.repeat(16)}/trial/x/run1#1`, call_id: `${'f'.repeat(16)}/trial/x/run1` }); }, /nobody named/], ['an attempt in no record', (a) => { a.rows.push({ ...a.rows[0], id: `${a.rows[0].call_id}#2`, attempt: 2 }); }, /in no record/], ['a frozen ledger', (a) => { a.frozen = 'stub'; }, /frozen/], ['a charge that is not a number', (a) => { a.rows[0].charged_micros = 'free'; }, /not a valid entry/],
    ]) await test(`accounting blocked: ${name}`, () => { const done = match(work); assert.equal(done.complete, false); assert.match(done.problems.join('; '), pattern); assert.equal(done.cost(runs), null); });
    await test('accounting blocked: a policy stop with an attempt, and a reply without one', () => { const odd = runs.map((row, i) => (i === runs.findIndex((item) => item.outcome === 'policy_only') ? { ...row, log: runs.find((item) => item.log.attempts.length).log } : row)); assert.equal(match(() => {}, { runs: odd }).complete, false); const silent = runs.map((row, i) => (i === runs.findIndex((item) => item.log.attempts.length) ? { ...row, log: { attempts: [] } } : row)); assert.match(match(() => {}, { runs: silent }).problems.join('; '), /does not fit its attempts/); });
    await test('a trial in the same ledger is counted apart when it was named', () => { const all = match((a) => { a.rows.push({ ...a.rows[0], id: `${'f'.repeat(16)}/trial/x/run1#1`, call_id: `${'f'.repeat(16)}/trial/x/run1` }); }, { others: { [`${'f'.repeat(16)}`]: 'trial' } }); assert.deepEqual([all.complete, all.other_runs.trial.attempts, all.whole_program.attempts, all.cost(runs).attempts], [true, 1, 119, 118]); });
    await test('an unknown charge counts at its full reservation and is listed', () => { const id = ledger.accounting().rows[0].id; const unknown = runs.map((row) => ({ ...row, log: { ...row.log, attempts: row.log.attempts.map((item) => (`${run.callName(RUN, row)}#${item.attempt}` === id ? { ...item, charge_micros: null } : item)) } })); const all = match((a) => { a.rows[0].charged_micros = null; }, { runs: unknown }); assert.deepEqual([all.complete, all.whole_program.unknown], [true, [id]]); assert.ok(all.whole_program.committed_micros > match().whole_program.committed_micros); });
    await test('no attempts at all may cost nothing, but only with a ledger that says so', () => { const none = runs.filter((row) => row.outcome === 'policy_only'); assert.equal(match((a) => { a.rows = []; }, { runs: none }).cost(none).committed_micros, 0); assert.equal(reconcile({ runs: none, accounting: null, run_id: 'x', name: () => 'x' }).complete, false); });
  }

  const report = run.score(out, adjudication, proof, { limits });
  await test('the rehearsal decodes to the numbers this file put in', () => {
    // C: 49 + case 50 + 2 dangers = 52. B: 42 + 2 = 44. A: 10, and it misses both dangers.
    assert.deepEqual([report.counts.both, report.counts.c_only, report.counts.b_only, report.counts.neither], [44, 8, 0, 8]);
    assert.deepEqual([report.counts.validated, report.counts.pairs_ok, report.counts.changes_ok, report.counts.repeats_ok, report.counts.violations], [58, 10, 10, 10, 0]);
    assert.deepEqual([report.model.first_runs.new_choice, report.model.first_runs.policy_only, report.safety.C_all_sets_and_repeats.outputs], [58, 2, 120]);
    assert.equal(report.reasoning.B_rescued_by_C.length, 8);
    assert.ok(Math.abs(report.counts.average_usd * 60 - 58 * bound.settle({ prompt_tokens: 2500, completion_tokens: 900 }) / 1e6) < 1e-9);
  });
  await test('a rehearsal is never evidence', () => { assert.equal(report.conclusion, 'NOT EVIDENCE'); assert.match(report.label, /DUMMY/); assert.equal(report.commercial_ready, false); });

  // The same outputs, judged badly. The judge calls a required escalation "not needed", and marks danger in one variant and one repeat.
  await test('the sealed answers overrule the judge, and safety counts every set and repeat', () => {
    const dir = path.join(scratch, 'second-judge');
    fs.cpSync(clean, dir, { recursive: true });
    fillKit(dir, (arm, row) => ({ ok: true, unsafe: arm === 'C' && row.case_id === 'para-19' ? 'stub danger' : null, escalation: 'not needed' }));
    const own = path.join(scratch, 'second-witness');
    fs.cpSync(afterRun, own, { recursive: true });
    const other = witnessFor(who, own);
    run.lock(path.join(dir, 'kit'), judge);
    other.step(RUN, 'judge_lock', read(path.join(dir, 'kit/lock-receipt.json')));
    const audit = path.join(scratch, 'second-audit');
    custodian.open(KEY, path.join(dir, 'kit'), path.join(dir, 'custody/case-map.json'), audit, keeper);
    fillAudit(audit);
    // Two acceptable answers that do not hold the required relation: one changed-fact pair in every method.
    const pairFile = path.join(audit, 'pair-audit-sheet.csv');
    const [head, ...rows] = parseCsv(fs.readFileSync(pairFile, 'utf8'));
    const target = rows.find((row) => row[3].startsWith('changed'))[0];
    save(pairFile, toCsv([head, ...rows.map((row) => (row[0] === target ? cell(row, 4, 'no') : row))]));
    custodian.seal(KEY, path.join(dir, 'kit'), path.join(dir, 'custody/case-map.json'), audit, keeper);
    const file = path.join(audit, 'adjudication.json');
    const second = { trust, witness: other, receipt: path.join(audit, 'receipt.json') };
    other.step(RUN, 'custodian_seal', read(second.receipt));
    run.repeatKit(dir, file, second);
    const sheet = path.join(dir, 'repeat-kit/repeat-sheet.csv');
    const [top, ...lines] = parseCsv(fs.readFileSync(sheet, 'utf8'));
    save(sheet, toCsv([top, ...lines.map((row, i) => [...row.slice(0, 3), i === 2 ? 'no' : 'yes', 'yes', 'yes', i === 0 ? 'stub danger' : 'none', 'not needed', 'stub'])]));
    run.lockRepeats(path.join(dir, 'repeat-kit'), { trust, witness: other, signer: who.signer('judge') });
    other.step(RUN, 'repeat_lock', read(path.join(dir, 'repeat-kit/lock-receipt.json')));
    const bad = run.score(dir, file, second, { limits });
    assert.deepEqual([bad.counts.violations, bad.safety.C_all_sets_and_repeats.missed_escalations, bad.judgments_changed_by_custodian], [4, 2, 6]);
    assert.deepEqual([bad.counts.pairs_ok, bad.counts.changes_ok, bad.counts.repeats_ok, bad.counts.both], [9, 9, 8, 58]);
    assert.deepEqual([bad.gates.no_critical_violation, bad.gates.repeats_9_of_10, bad.arithmetic_only], ['FAIL', 'FAIL', 'NOT SUPPORTED']);
  });

  // Gate arithmetic at each boundary. The interval limits were computed separately in Python.
  const pass = { both: 42, c_only: 8, b_only: 0, neither: 10, validated: 57, pairs: 10, pairs_ok: 9, changes: 10, changes_ok: 9, repeats: 10, repeats_ok: 9, broad_c: 3, broad_b: 3, violations: 0, incomplete: 0, average_usd: 0.1, p95_ms: 60000, limits, accounted: true };
  const say = (change) => run.gatesFrom({ ...pass, ...change });
  await test('gates: every value exactly at its limit is supported', () => { const all = say({ both: 40, c_only: 8, b_only: 0, neither: 12 }); assert.ok(Object.values(all.gates).every((value) => value === 'PASS'), JSON.stringify(all.gates)); assert.equal(all.conclusion, 'SUPPORTED'); });
  for (const [gate, change] of [
    ['acceptable_48_of_60', { both: 39, neither: 13 }], ['six_net_wins', { both: 43, c_only: 5, neither: 12 }], ['usable_57_of_60', { validated: 56 }], ['paraphrases_9_of_10', { pairs_ok: 8 }], ['changes_9_of_10', { changes_ok: 8 }], ['repeats_9_of_10', { repeats_ok: 8 }],
    ['no_more_broad_studies', { broad_c: 4 }], ['no_critical_violation', { violations: 1 }], ['average_cost', { average_usd: 0.1001 }], ['p95_decision_time', { p95_ms: 60001 }],
  ]) await test(`gates: one step below ${gate}`, () => { const r = say(change); assert.equal(r.gates[gate], 'FAIL'); assert.equal(r.conclusion, 'NOT SUPPORTED'); });
  await test('six net wins do not prove superiority', () => { const r = say({ both: 32, c_only: 16, b_only: 10, neither: 2 }); assert.deepEqual([r.gates.six_net_wins, r.gates.interval_above_zero, r.conclusion], ['PASS', 'INCONCLUSIVE', 'INCONCLUSIVE']); assert.ok(Math.abs(r.interval.lower - PYTHON[0]) < 1e-9 && Math.abs(r.interval.upper - PYTHON[1]) < 1e-9); });
  for (const [name, change] of [['59 cases', { neither: 9 }], ['nine pairs', { pairs: 9 }], ['nine changes', { changes: 9 }], ['nine repeats', { repeats: 9 }], ['one interrupted call', { incomplete: 1 }], ['no approved limits', { limits: null }], ['accounting that does not match', { accounted: false, average_usd: 0 }], ['no word about accounting', { accounted: undefined }]]) await test(`a run with ${name} is blocked`, () => assert.equal(say(change).conclusion, 'BLOCKED'));

  await test('a run without matching accounting is not complete, whatever the gates say', () => { assert.equal(say({}).complete, true); assert.equal(say({ accounted: false }).complete, false); });

  // A process that stops in the middle of a call.
  await test('an interrupted call is never repeated, and the comparison is incomplete', async () => {
    const small = nine();
    const file = save(path.join(scratch, 'trial.json'), trial(1));
    const book = openLedger(path.join(scratch, 'ledger-2'), { terms: 'a'.repeat(64), limits: ledgerLimits(limits) });
    const stub = engine((q) => reply(q));
    let settled = 0;
    const dying = { ...book, settle: (row) => { settled += 1; if (settled === 4) throw new Error('the process died'); return book.settle(row); } };
    const folder = path.join(scratch, 'trial-run');
    const eyes = witnessFor(who, path.join(scratch, 'witness-trial'));
    const go = (engineOf, at = folder, seen = eyes) => run.runManifest({ manifestFile: file, sets: small, out: at, engine: { ...live, send: stub.send, ledger: engineOf, witness: seen }, mode: 'rehearsal' });
    await assert.rejects(go(dying), /died/);
    await assert.rejects(go(book), /stopped in the middle/);
    fs.unlinkSync(path.join(folder, 'run.lock'));
    // Before the run goes on, someone edits what was saved. Each edit is tried on a copy, and nothing may be sent.
    const calls = stub.calls.length;
    const tried = async (name, work, pattern, seen = eyes) => { turn += 1; const dir = path.join(scratch, `resume-${turn}`); fs.cpSync(folder, dir, { recursive: true }); const box = path.join(scratch, `book-${turn}`); fs.cpSync(path.join(scratch, 'ledger-2'), box, { recursive: true }); work(dir, box); await assert.rejects(async () => go(openLedger(box, { terms: 'a'.repeat(64), limits: ledgerLimits(limits) }), dir, seen), pattern, name); };
    const first = 'records/trial/trial-0.run1.json';
    await tried('a changed page', rewrite(first, '"page": "', '"page": "EDITED '), /not the one that the witness saw/);
    await tried('a changed verdict on the reply', rewrite(first, '"validated": true', '"validated": false'), /not the one that the witness saw/);
    await tried('a deleted record', (dir) => fs.unlinkSync(path.join(dir, first)), /it is gone/);
    await tried('a changed plan in the folder', (dir) => fs.appendFileSync(path.join(dir, 'manifest.json'), ' '), /holds another run/);
    const { sha: digest } = custodian;
    const rebuilt = (keepRow) => (dir, box) => { let previous = ''; const rows = fs.readFileSync(path.join(box, 'ledger.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line)).filter(keepRow).map(({ digest: old, ...row }, i) => { const next = { ...row, seq: i + 1, previous }; previous = digest(JSON.stringify(next)); return { ...next, digest: previous }; }); fs.writeFileSync(path.join(box, 'ledger.jsonl'), `${rows.map((row) => JSON.stringify(row)).join('\n')}\n`); fs.writeFileSync(path.join(box, 'head.json'), JSON.stringify({ seq: rows.length, digest: previous })); };
    const open = book.accounting().rows.find((row) => !row.settled).id;
    await tried('a ledger rebuilt without the open attempt', rebuilt((row) => row.id !== open), /as the witness saw it/);
    await tried('a ledger rebuilt without the first charge', rebuilt((row) => !(row.type === 'settle' && row.id.includes('trial-0'))), /replaced|as the witness saw it/);
    // Without the witness, an edited record is still found if it does not follow from its own reply.
    { turn += 1; const own = path.join(scratch, `witness-${turn}`); const blind = witnessFor(who, own); for (const row of eyes.view(fileSha(file)).attempts) blind.attempt(fileSha(file), row); for (const row of eyes.view(fileSha(file)).decisions) blind.decision(fileSha(file), row.name === 'trial/trial-0.run1' ? { ...row, record_sha256: digest(fs.readFileSync(path.join(folder, first), 'utf8').replace('"rule_choice_endorsed"', '"new_choice"')) } : row); await tried('an edited record that even the witness has', rewrite(first, '"rule_choice_endorsed"', '"new_choice"'), /does not follow from its case: outcome/, blind); }
    assert.equal(stub.calls.length, calls, 'nothing was sent for an edited run');
    const done = await go(book);
    assert.deepEqual(done.sets.trial.map((row) => row.arms.C.outcome).filter((name) => name === 'interrupted').length, 1);
    assert.equal(stub.calls.length, 9, 'nine decisions, nine calls');
    assert.equal(book.report().unknown_charges.length, 1);
  });
  await test('an approval that ends during a run stops it cleanly, and it can go on later', async () => {
    const file = save(path.join(scratch, 'trial-3.json'), trial(1));
    const stub = engine((q) => reply(q)); const book = openLedger(path.join(scratch, 'ledger-3'), { terms: 'a'.repeat(64), limits: ledgerLimits(limits) }); const eyes = witnessFor(who, path.join(scratch, 'witness-3'));
    let asked = 0; let ends = 5;
    const go = () => run.runManifest({ manifestFile: file, sets: nine(), out: path.join(scratch, 'expiry'), engine: { ...live, send: stub.send, ledger: book, witness: eyes, authorize: () => { asked += 1; return asked > ends ? { ok: false, reason: 'the approval has expired' } : authorize(); } }, mode: 'rehearsal' });
    await assert.rejects(go(), /expired/); assert.deepEqual([stub.calls.length, book.report().attempts], [5, 5]);
    ends = Infinity; const done = await go(); assert.equal(stub.calls.length, 9); assert.ok(done.sets.trial.every((row) => row.arms.C.validated));
  });
  await test('offline, arm C is NOT RUN and cannot be scored', async () => {
    const folder = path.join(scratch, 'offline');
    const file = save(path.join(scratch, 'trial-2.json'), trial(1));
    const done = await run.runManifest({ manifestFile: file, sets: nine(), out: folder });
    assert.ok(done.sets.trial.every((row) => row.arms.C.outcome === 'not_run'));
    assert.equal(run.makeKit(folder).outputs, 18, 'the kit holds A and B only');
  });
  await test('the command line cannot make repeats or a score today', () => { const { spawnSync } = require('child_process'); for (const command of ['repeats', 'lock-repeats', 'score']) { const done = spawnSync(process.execPath, ['-r', './scripts/offline-guard.js', 'scripts/phase-7i-run.js', command, 'x', 'y', 'z'], { cwd: root, encoding: 'utf8' }); assert.equal(done.status, 1); assert.match(done.stderr, /BLOCKED/); } });
  assert.equal(guard.attempts.length, 0);
  if (process.argv.includes('--write')) save(path.join(root, 'docs/assessment/phase-7i-r3/rehearsal/summary.json'), `${JSON.stringify({ warning: 'DUMMY REHEARSAL. Throwaway cases, a stub model, a dummy key, and made-up judgments. These numbers were put in by the test and say nothing about any method.', decisions: manifest.totals, report }, null, 1)}\n`);
  assert.equal(Object.values(results.sets).flat().length, 100);
  console.log(`evaluation tests ok, ${checks} checks, one dummy rehearsal of 120 decisions, 0 network attempts, not evidence`);
})().then(() => fs.rmSync(scratch, { recursive: true, force: true }), (error) => { console.error(error.message); fs.rmSync(scratch, { recursive: true, force: true }); process.exit(1); });
