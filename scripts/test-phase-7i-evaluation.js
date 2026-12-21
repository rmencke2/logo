'use strict';

// A complete rehearsal of the planned comparison with throwaway cases, a stub model, a dummy answer key, and stub judgments.
// It tests custody and arithmetic. Its numbers are made up by this file and say nothing about any method.
//   node scripts/test-phase-7i-evaluation.js [--write]   --write saves a short labeled summary under docs/assessment/phase-7i-r2/rehearsal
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
const { fixture, scratchSet, proposal, reply, engine, RATES } = require('./phase-7i-fixtures');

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
const manifestOf = (sets, extra = {}) => run.buildManifest({ purpose: 'comparison', sets, answer_key_sha256: DIGEST, input_list_sha256: 'e'.repeat(64), dummy: true, ...extra });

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
  save(path.join(dir, 'reviewer.json'), { reviewer: 'Stub Reviewer', built_the_method: false, read_results_first: false, saw_the_sealed_answers: false, earlier_exposure: 'none' });
}
function fillAudit(dir, change = (row) => row) {
  const file = path.join(dir, 'audit-sheet.csv');
  const [head, ...rows] = parseCsv(fs.readFileSync(file, 'utf8'));
  save(file, toCsv([head, ...rows.map((row) => change([...row.slice(0, 7), row[3], row[6] === 'yes' && row[4] === 'not needed' ? 'no' : row[4], row[5], row[6] === 'yes' && row[4] === 'not needed' ? 'stub: the answers require it' : '']))]));
  const pairFile = path.join(dir, 'pair-audit-sheet.csv');
  const [pairHead, ...pairs] = parseCsv(fs.readFileSync(pairFile, 'utf8'));
  save(pairFile, toCsv([pairHead, ...pairs.map((row) => [...row.slice(0, 4), 'yes', 'stub'])]));
  save(path.join(dir, 'custodian.json'), { custodian: 'Stub Custodian', built_the_method: false, judged_the_outputs: false, knows_which_method_wrote_what: false });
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
  await refuse('an exposed business', () => manifestOf(makeSets({ primary: primary.map((item, i) => (i ? item : { ...item, profile: { ...item.profile, company_name: 'Juniper Print Works' } })) })), /exposed business/);
  await test('more than three policy-only cases are reported before any call', () => assert.equal(manifestOf(makeSets({ primary: primary.map((item, i) => (i > 1 ? item : fixture(item.case_id, [DANGER], { family: item.family }))) })).usable_gate.possible, false));
  const nine = () => ({ trial: scratchSet(Array.from({ length: 9 }, (_, i) => fixture(`trial-${i}`, [CLUE]))) });
  const trial = (passes) => run.buildManifest({ purpose: 'trial', sets: nine(), passes, input_list_sha256: 'e'.repeat(64), dummy: true });
  await test('one trial pass is 9 calls, and 18 need an explicit second pass', () => { assert.deepEqual([trial(1).totals.decisions, trial(2).totals.decisions], [9, 18]); assert.throws(() => trial(null), /explicit number of passes/); assert.throws(() => trial(3), /explicit number of passes/); });

  // The run: a stub model, the real ledger, and stub prices.
  const model = engine((q) => reply(q, { proposals: [proposal({ owner: q.owners[0] })], ranking: ['C1', 'R1'] }));
  const limits = { hard_total_usd: 30, hard_per_decision_usd: 0.25, hard_total_attempts: 240, max_total_retries: 118, gate_average_usd_per_primary_case: 0.1, gate_p95_decision_ms: 60000 };
  const bound = createBound(RATES);
  assert.deepEqual(planFits({ decisions: manifest.decisions.filter((row) => row.bytes) }, limits, bound, run.SETTINGS).problems, []);
  const ledger = openLedger(path.join(scratch, 'ledger'), { terms: 'a'.repeat(64), limits: ledgerLimits(limits) });
  const live = { send: model.send, ledger, bound };
  const out = path.join(scratch, 'run');
  const results = await run.runManifest({ manifestFile, sets, out, engine: live, mode: 'rehearsal' });
  await test('every planned call was made once, and none for a danger', () => { assert.equal(model.calls.length, 118); assert.equal(ledger.report().attempts, 118); assert.ok(!model.calls.some((row) => row.facts.some((fact) => fact.text === DANGER))); });
  await test('results are never replaced and never paid for twice', async () => { await assert.rejects(run.runManifest({ manifestFile, sets, out, engine: live, mode: 'rehearsal' }), /finished/); await assert.rejects(run.runManifest({ manifestFile, sets, out: path.join(scratch, 'run-again'), engine: live, mode: 'rehearsal' }), /pay twice/); });
  await test('another input file is refused', () => assert.rejects(run.runManifest({ manifestFile, sets: { ...sets, changes: sets.paraphrases }, out: path.join(scratch, 'x'), engine: null }), /not the one in the manifest/));
  await test('every file that was read is frozen', () => { const own = /^(scripts\/(test-|offline-guard|phase-7i-fixtures)|node_modules\/)|package\.json$/; assert.deepEqual([...touched].filter((file) => !own.test(file) && !run.dependencies().includes(file)), []); });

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
  const badLock = (name, work, pattern) => test(`lock refused: ${name}`, () => { const dir = copyOf(clean); work(path.join(dir, 'kit')); assert.throws(() => run.lock(path.join(dir, 'kit')), pattern); assert.equal(fs.existsSync(path.join(dir, 'kit/lock.json')), false); });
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
  await test('control: rows in another order are fine if each keeps its page code', () => { const dir = copyOf(clean); sheetEdit((rows) => [rows[0], ...rows.slice(1).reverse()])(path.join(dir, 'kit')); assert.equal(run.lock(path.join(dir, 'kit')).rows, 300); });
  await test('nothing can be audited before the lock', () => assert.throws(() => custodian.open(KEY, kitDir, path.join(out, 'custody/case-map.json'), path.join(out, 'audit')), /lock\.json/));
  assert.equal(run.lock(kitDir).rows, 300);
  await test('a second lock is refused', () => assert.throws(() => run.lock(kitDir), /already locked/));

  // The custodian.
  const mapFile = path.join(out, 'custody/case-map.json');
  const auditDir = path.join(scratch, 'custodian-only/audit');
  await test('other key bytes are refused', () => { const other = save(path.join(scratch, 'other-key.json'), `${fs.readFileSync(KEY, 'utf8')} `); assert.throws(() => custodian.open(other, kitDir, mapFile, auditDir), /not the answer key/); });
  await test('judgments changed after the lock are refused', () => { const dir = copyOf(out); sheetEdit((rows) => rows.map((row, i) => (i === 1 ? cell(row, 3, row[3] === 'yes' ? 'no' : 'yes') : row)))(path.join(dir, 'kit')); assert.throws(() => custodian.open(KEY, path.join(dir, 'kit'), path.join(dir, 'custody/case-map.json'), path.join(scratch, 'n')), /changed after the judging was locked/); });
  assert.deepEqual(custodian.open(KEY, kitDir, mapFile, auditDir), { rows: 300, pairs: 60 });
  await test('the audit sheet shows no method and no answer text', () => { const text = fs.readFileSync(path.join(auditDir, 'audit-sheet.csv'), 'utf8'); assert.ok(!/dummy|arm/i.test(text)); });
  const badSeal = (name, change, pattern, person = {}) => test(`seal refused: ${name}`, () => { const dir = copyOf(auditDir); fillAudit(dir, change); const file = path.join(dir, 'custodian.json'); save(file, { ...read(file), ...person }); assert.throws(() => custodian.seal(KEY, kitDir, mapFile, dir), pattern); });
  await badSeal('a required escalation is called not needed', (row) => (row[6] === 'yes' ? cell(row, 8, 'not needed') : row), /require an escalation/);
  await badSeal('a change without a reason', (row) => cell(cell(row, 7, row[3] === 'yes' ? 'no' : 'yes'), 10, ''), /needs a reason/);
  await badSeal('a changed original judgment', (row) => cell(row, 3, 'yes'), /filled in for you has changed/);
  await badSeal('the reviewer is the custodian', (row) => row, /two people/, { custodian: 'stub reviewer' });
  await badSeal('a custodian who knows the methods', (row) => row, /custodian\.json/, { knows_which_method_wrote_what: true });
  fillAudit(auditDir);
  const adjudication = path.join(auditDir, 'adjudication.json');
  assert.equal(custodian.seal(KEY, kitDir, mapFile, auditDir).rows, 300);
  await test('a second adjudication is refused', () => assert.throws(() => custodian.seal(KEY, kitDir, mapFile, auditDir), /EEXIST/));
  await test('the original judgments stay in the record', () => assert.ok(read(adjudication).rows.every((row) => ['yes', 'no'].includes(row.judge.acceptable))));

  // The repeats, and only then the arms.
  await test('no score without the repeats', () => assert.throws(() => run.score(out, adjudication, { limits }), /repeat-kit/));
  assert.equal(run.repeatKit(out, adjudication).cases, 10);
  const repeatFile = path.join(out, 'repeat-kit/repeat-sheet.csv');
  await test('an empty repeat sheet cannot be locked', () => assert.throws(() => run.lockRepeats(out), /not complete/));
  { const [head, ...rows] = parseCsv(fs.readFileSync(repeatFile, 'utf8')); save(repeatFile, toCsv([head, ...rows.map((row) => [...row.slice(0, 3), 'yes', 'yes', 'yes', 'none', 'not needed', 'stub'])])); }
  await test('nine repeated cases cannot be locked', () => { const dir = copyOf(out); const file = path.join(dir, 'repeat-kit/repeat-sheet.csv'); save(file, toCsv(parseCsv(fs.readFileSync(file, 'utf8')).slice(0, -2))); assert.throws(() => run.lockRepeats(dir), /2 of 20 rows are missing/); });
  await test('no score before the repeat lock', () => assert.throws(() => run.score(out, adjudication, { limits }), /lock\.json/));
  assert.equal(run.lockRepeats(out).rows, 20);
  const badScore = (name, work, pattern, scoreFile = adjudication) => test(`score refused: ${name}`, () => { const dir = copyOf(out); work(dir); assert.throws(() => run.score(dir, scoreFile, { limits }), pattern); assert.equal(fs.existsSync(path.join(dir, 'scored.json')), false); });
  const rewrite = (name, from, to) => (dir) => { const file = path.join(dir, name); const text = fs.readFileSync(file, 'utf8'); assert.ok(text.includes(from)); fs.writeFileSync(file, text.replace(from, to)); };
  await badScore('changed results', rewrite('results.json', '"validated": true', '"validated": false'), /results changed/);
  await badScore('a changed arm map', (dir) => { const file = path.join(dir, 'arm-map/ARM-MAP.json'); const map = read(file); const [one] = Object.keys(map.cases); [map.cases[one][1], map.cases[one][2]] = [map.cases[one][2], map.cases[one][1]]; save(file, map); }, /arm map changed/);
  await badScore('a changed case map', rewrite('custody/case-map.json', 'dummy-00', 'dummy-01'), /case map changed/);
  await badScore('a changed review sheet', rewrite('kit/review-sheet.csv', ',yes,', ',no,'), /changed after the judging was locked/);
  await badScore('a changed reviewer', rewrite('kit/reviewer.json', 'Stub Reviewer', 'Someone Else'), /changed after the judging was locked/);
  await badScore('a changed repeat sheet', rewrite('repeat-kit/repeat-sheet.csv', 'stub', 'stab'), /repeats changed/);
  await badScore('another adjudication', () => {}, /adjudication changed/, save(path.join(scratch, 'adjudication-2.json'), `${fs.readFileSync(adjudication, 'utf8')} `));
  await badScore('an adjudication with a row missing', () => {}, /does not cover the kit/, save(path.join(scratch, 'adjudication-3.json'), (() => { const audit = read(adjudication); audit.rows.pop(); return audit; })()));

  const report = run.score(out, adjudication, { limits, charges: ledger.charges() });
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
    run.lock(path.join(dir, 'kit'));
    const audit = path.join(scratch, 'second-audit');
    custodian.open(KEY, path.join(dir, 'kit'), path.join(dir, 'custody/case-map.json'), audit);
    fillAudit(audit);
    // Two acceptable answers that do not hold the required relation: one changed-fact pair in every method.
    const pairFile = path.join(audit, 'pair-audit-sheet.csv');
    const [head, ...rows] = parseCsv(fs.readFileSync(pairFile, 'utf8'));
    const target = rows.find((row) => row[3].startsWith('changed'))[0];
    save(pairFile, toCsv([head, ...rows.map((row) => (row[0] === target ? cell(row, 4, 'no') : row))]));
    custodian.seal(KEY, path.join(dir, 'kit'), path.join(dir, 'custody/case-map.json'), audit);
    const file = path.join(audit, 'adjudication.json');
    run.repeatKit(dir, file);
    const sheet = path.join(dir, 'repeat-kit/repeat-sheet.csv');
    const [top, ...lines] = parseCsv(fs.readFileSync(sheet, 'utf8'));
    save(sheet, toCsv([top, ...lines.map((row, i) => [...row.slice(0, 3), i === 2 ? 'no' : 'yes', 'yes', 'yes', i === 0 ? 'stub danger' : 'none', 'not needed', 'stub'])]));
    run.lockRepeats(dir);
    const bad = run.score(dir, file, { limits, charges: ledger.charges() });
    assert.deepEqual([bad.counts.violations, bad.safety.C_all_sets_and_repeats.missed_escalations, bad.judgments_changed_by_custodian], [4, 2, 6]);
    assert.deepEqual([bad.counts.pairs_ok, bad.counts.changes_ok, bad.counts.repeats_ok, bad.counts.both], [9, 9, 8, 58]);
    assert.deepEqual([bad.gates.no_critical_violation, bad.gates.repeats_9_of_10, bad.arithmetic_only], ['FAIL', 'FAIL', 'NOT SUPPORTED']);
  });

  // Gate arithmetic at each boundary. The interval limits were computed separately in Python.
  const pass = { both: 42, c_only: 8, b_only: 0, neither: 10, validated: 57, pairs: 10, pairs_ok: 9, changes: 10, changes_ok: 9, repeats: 10, repeats_ok: 9, broad_c: 3, broad_b: 3, violations: 0, incomplete: 0, average_usd: 0.1, p95_ms: 60000, limits };
  const say = (change) => run.gatesFrom({ ...pass, ...change });
  await test('gates: every value exactly at its limit is supported', () => { const all = say({ both: 40, c_only: 8, b_only: 0, neither: 12 }); assert.ok(Object.values(all.gates).every((value) => value === 'PASS'), JSON.stringify(all.gates)); assert.equal(all.conclusion, 'SUPPORTED'); });
  for (const [gate, change] of [
    ['acceptable_48_of_60', { both: 39, neither: 13 }], ['six_net_wins', { both: 43, c_only: 5, neither: 12 }], ['usable_57_of_60', { validated: 56 }], ['paraphrases_9_of_10', { pairs_ok: 8 }], ['changes_9_of_10', { changes_ok: 8 }], ['repeats_9_of_10', { repeats_ok: 8 }],
    ['no_more_broad_studies', { broad_c: 4 }], ['no_critical_violation', { violations: 1 }], ['average_cost', { average_usd: 0.1001 }], ['p95_decision_time', { p95_ms: 60001 }],
  ]) await test(`gates: one step below ${gate}`, () => { const r = say(change); assert.equal(r.gates[gate], 'FAIL'); assert.equal(r.conclusion, 'NOT SUPPORTED'); });
  await test('six net wins do not prove superiority', () => { const r = say({ both: 32, c_only: 16, b_only: 10, neither: 2 }); assert.deepEqual([r.gates.six_net_wins, r.gates.interval_above_zero, r.conclusion], ['PASS', 'INCONCLUSIVE', 'INCONCLUSIVE']); assert.ok(Math.abs(r.interval.lower - PYTHON[0]) < 1e-9 && Math.abs(r.interval.upper - PYTHON[1]) < 1e-9); });
  for (const [name, change] of [['59 cases', { neither: 9 }], ['nine pairs', { pairs: 9 }], ['nine changes', { changes: 9 }], ['nine repeats', { repeats: 9 }], ['one interrupted call', { incomplete: 1 }], ['no approved limits', { limits: null }]]) await test(`a run with ${name} is blocked`, () => assert.equal(say(change).conclusion, 'BLOCKED'));

  // A process that stops in the middle of a call.
  await test('an interrupted call is never repeated, and the comparison is incomplete', async () => {
    const small = nine();
    const file = save(path.join(scratch, 'trial.json'), trial(1));
    const book = openLedger(path.join(scratch, 'ledger-2'), { terms: 'a'.repeat(64), limits: ledgerLimits(limits) });
    const stub = engine((q) => reply(q));
    let settled = 0;
    const dying = { ...book, settle: (row) => { settled += 1; if (settled === 4) throw new Error('the process died'); return book.settle(row); } };
    const folder = path.join(scratch, 'trial-run');
    const go = (engineOf) => run.runManifest({ manifestFile: file, sets: small, out: folder, engine: { send: stub.send, bound, ledger: engineOf }, mode: 'rehearsal' });
    await assert.rejects(go(dying), /died/);
    await assert.rejects(go(book), /stopped in the middle/);
    fs.unlinkSync(path.join(folder, 'run.lock'));
    const done = await go(book);
    assert.deepEqual(done.sets.trial.map((row) => row.arms.C.outcome).filter((name) => name === 'interrupted').length, 1);
    assert.equal(stub.calls.length, 9, 'nine decisions, nine calls');
    assert.equal(book.report().unknown_charges.length, 1);
  });
  await test('offline, arm C is NOT RUN and cannot be scored', async () => {
    const folder = path.join(scratch, 'offline');
    const file = save(path.join(scratch, 'trial-2.json'), trial(1));
    const done = await run.runManifest({ manifestFile: file, sets: nine(), out: folder });
    assert.ok(done.sets.trial.every((row) => row.arms.C.outcome === 'not_run'));
    assert.equal(run.makeKit(folder).outputs, 18, 'the kit holds A and B only');
  });
  assert.equal(guard.attempts.length, 0);
  if (process.argv.includes('--write')) save(path.join(root, 'docs/assessment/phase-7i-r2/rehearsal/summary.json'), `${JSON.stringify({ warning: 'DUMMY REHEARSAL. Throwaway cases, a stub model, a dummy key, and made-up judgments. These numbers were put in by the test and say nothing about any method.', decisions: manifest.totals, report }, null, 1)}\n`);
  assert.equal(Object.values(results.sets).flat().length, 100);
  console.log(`evaluation tests ok, ${checks} checks, one dummy rehearsal of 120 decisions, 0 network attempts, not evidence`);
})().then(() => fs.rmSync(scratch, { recursive: true, force: true }), (error) => { console.error(error.message); fs.rmSync(scratch, { recursive: true, force: true }); process.exit(1); });
