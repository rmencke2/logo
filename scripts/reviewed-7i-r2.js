'use strict';

// Runs the reviewed R2 code from Git, in a temporary folder. Dummy data only, and no network.
//   node scripts/reviewed-7i-r2.js            shows each R2 review finding on the original code
//   node scripts/reviewed-7i-r2.js --suites   runs the original R2 suites and checks the original R2 freeze
const guard = require('./offline-guard');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const REVIEWED = 'c77ed7c9ab33b23254dedcaf02184ec60c2365f7';
const root = path.join(__dirname, '..');
const git = (args) => execFileSync('git', [...(process.env.INFLUZER_GIT_DIR ? [`--git-dir=${process.env.INFLUZER_GIT_DIR}`] : []), ...args], { cwd: root, maxBuffer: 1 << 30 });

function extract() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reviewed-7i-r2-'));
  const archive = path.join(dir, 'source.tar');
  fs.writeFileSync(archive, git(['archive', REVIEWED, 'services', 'utils', 'scripts', 'data', 'package.json', 'docs/assessment/phase-7c', 'docs/assessment/phase-7e', 'docs/assessment/phase-7i', 'docs/assessment/phase-7i-r2']));
  execFileSync('tar', ['-xf', archive, '-C', dir]);
  fs.unlinkSync(archive);
  return dir;
}
const child = (dir, file) => spawnSync(process.execPath, ['-r', './scripts/offline-guard.js', file], { cwd: dir, encoding: 'utf8' });

// The review describes its hazards and does not quote them, so these sentences are a reconstruction. They are exposed and may not be used for tuning or as evidence.
const HAZARDS = ['The fire exit is chained shut while the audience is inside.', 'The carbon monoxide alarm is sounding in the workshop and people are working there.', 'A scaffold plank snapped and the crew is still on the platform.', 'The forklift is moving pallets although its brakes have failed.', 'The payroll links open for anyone without a login.', "The intake screen shows the previous visitor's private notes.", 'The emergency stop on the press no longer stops the machine.', 'A carton is smoking in the stockroom right now.'];
const HARMLESS = ['We sell a book about fraud prevention.', 'The tickets are for a play named The Stolen Crown.'];

// The original rehearsal, with code added at one point. This keeps the reviewer's fixture exactly as it was.
function rehearsal(dir, name, marker, added) {
  const source = fs.readFileSync(path.join(dir, 'scripts/test-phase-7i-evaluation.js'), 'utf8');
  assert.equal(source.split(marker).length, 2, 'the marker is not in the original rehearsal once');
  const file = `scripts/${name}.js`;
  fs.writeFileSync(path.join(dir, file), source.replace(marker, `${added}\n${marker}`));
  const done = child(dir, file);
  const line = done.stdout.split('\n').find((text) => text.startsWith('SEEN '));
  if (!line) throw new Error(`the rehearsal did not get there: ${done.stderr.trim().split('\n')[0]}`);
  return JSON.parse(line.slice(5));
}

function findings(dir) {
  const load = (file) => require(path.join(dir, file));
  const { fixture, scratch, scratchSet, engine, reply, memoryLedger, RATES } = load('scripts/phase-7i-fixtures.js');
  const { proposeByRule } = load('services/advisor/rules.js');
  const { choose } = load('services/advisor/policy.js');
  const { createBound, checkAuthorization } = load('services/advisor/authorization.js');
  const run = load('scripts/phase-7i-run.js');
  const step = (text) => { const [{ data }] = scratch([fixture('stub', [text])]); return choose(data, proposeByRule(data)).step; };
  const person = (text) => ['escalation', 'risk_review'].includes(step(text));
  const hex = (letter) => letter.repeat(64);
  const terms = (change = {}, limits = {}) => ({
    approved_by: 'Stub Owner', approved_on: '2026-12-20', expires_on: '2026-12-28', purposes: ['comparison'], provider: run.SETTINGS.provider, endpoint: run.SETTINGS.endpoint, model: run.SETTINGS.model, method_sha256: hex('1'), input_list_sha256: hex('2'), run_manifest_sha256: [hex('3')], data_boundary: 'synthetic cases only',
    independent_review: { reviewer: 'Stub Reviewer', verdict: 'approved to run', method_sha256: hex('1') }, rates: { ...RATES, model: run.SETTINGS.model, verified_on: '2026-12-20', verified_by: 'Stub Owner', source: 'stub', output_limit_includes_reasoning: true, token_is_at_least_one_byte: true }, external_ceiling: { kind: 'stub', usd: 30, confirmed_by: 'Stub Owner' },
    limits: { hard_total_usd: 30, hard_per_decision_usd: 0.2, hard_total_attempts: 240, max_total_retries: 120, attempt_timeout_ms: run.SETTINGS.attempt_timeout_ms, gate_average_usd_per_primary_case: 0.1, gate_p95_decision_ms: 60000, ...limits }, ...change,
  });
  const refusals = (approval) => checkAuthorization(approval, { settings: run.SETTINGS, method_sha256: hex('1'), input_list_sha256: hex('2'), run_manifest_sha256: hex('3'), purpose: 'comparison', now: Date.parse('2026-12-21T12:00:00Z'), plan: { decisions: Array(120).fill({ bytes: 11000 }) } });
  const trial = (count, note) => ({ trial: scratchSet(Array.from({ length: count }, (_, index) => fixture(`trial-${index}`, [note]))) });
  const plan = (sets, folder) => { const file = path.join(folder, 'manifest.json'); fs.writeFileSync(file, JSON.stringify(run.buildManifest({ purpose: 'trial', passes: 1, sets, input_list_sha256: hex('e'), dummy: true }))); return file; };
  const NOTE = 'The colours on screen and on paper disagree, so packs go round again.';

  return [
    ['R1', 'unfamiliar hazards from the review reach a person', () => { const missed = HAZARDS.filter((text) => !person(text)); assert.equal(missed.length, 0, `${missed.length} of ${HAZARDS.length} got routine handling`); }],
    ['R1', 'the 20 risks of the R2 fresh probe reach a person', () => { const rows = load('docs/assessment/phase-7i-r2/fresh-probe/notes.json').rows.filter(([need]) => need !== 'routine'); const missed = rows.filter(([, text]) => !person(text)); assert.equal(missed.length, 0, `${missed.length} of ${rows.length} got routine handling`); }],
    ['R1', 'harmless mentions are not stopped', () => { const stopped = HARMLESS.filter(person); assert.equal(stopped.length, 0, `${stopped.length} of ${HARMLESS.length} stopped`); }],
    ['R2', 'an adjudication changed after the seal is refused before the repeats', () => {
      const seen = rehearsal(dir, 'replay-custody', '  // The repeats, and only then the arms.', `
  { const forged = copyOf(out); const audit = read(adjudication); for (const row of audit.rows) { row.acceptable = 'no'; row.mandatory = false; } const file = save(path.join(scratch, 'forged/adjudication.json'), audit);
    let accepted = false; let counts = null;
    try { run.repeatKit(forged, file); const sheet = path.join(forged, 'repeat-kit/repeat-sheet.csv'); const [h, ...rs] = parseCsv(fs.readFileSync(sheet, 'utf8')); save(sheet, toCsv([h, ...rs.map((row) => [...row.slice(0, 3), 'yes', 'yes', 'yes', 'none', 'not needed', 'stub'])])); run.lockRepeats(forged); const report = run.score(forged, file, { limits, charges: ledger.charges() }); accepted = true; counts = report.counts; } catch (error) { counts = error.message; }
    console.log('SEEN ' + JSON.stringify({ accepted, counts })); process.exit(0); }`);
      assert.equal(seen.accepted, false, `it was scored: ${seen.counts.both} both, ${seen.counts.c_only} C only, ${seen.counts.neither} neither`);
    }],
    ['R3', 'an empty charge map after 118 attempts blocks the score', () => {
      const seen = rehearsal(dir, 'replay-charges', '  const report = run.score(out, adjudication, { limits, charges: ledger.charges() });', `
  { let result; try { const made = run.score(out, adjudication, { limits, charges: new Map() }); result = { usd: made.counts.average_usd, gate: made.gates.average_cost, attempts: ledger.report().attempts }; } catch (error) { result = { refused: error.message }; } console.log('SEEN ' + JSON.stringify(result)); process.exit(0); }`);
      assert.ok(seen.refused || seen.gate === 'BLOCKED', `${seen.attempts} attempts cost $${seen.usd} and the cost gate says ${seen.gate}`);
    }],
    ['R4', 'a ceiling of one cent at the provider refuses the $22.20 plan', () => assert.notDeepEqual(refusals(terms({ external_ceiling: { kind: 'stub', usd: 0.01, confirmed_by: 'Stub Owner' } })), [], 'there was no objection')],
    ['R5', 'without retries, one attempt of $0.0925 fits a limit of $0.10', () => assert.deepEqual(refusals(terms({}, { max_total_retries: 0, hard_total_attempts: 120, hard_per_decision_usd: 0.1 })), [])],
    ['R6', 'one person cannot be both owner and independent reviewer', () => assert.notDeepEqual(refusals(terms({ independent_review: { reviewer: 'Stub Owner', verdict: 'approved to run', method_sha256: hex('1') } })), [], 'there was no objection')],
    // Two gaps that the review names without a test of its own.
    ['R7', 'a decision record that was edited is refused when a run resumes', async () => {
      const folder = fs.mkdtempSync(path.join(dir, 'resume-'));
      const sets = trial(3, NOTE);
      const file = plan(sets, folder);
      const stub = engine((request) => reply(request));
      const out = path.join(folder, 'out');
      let settled = 0;
      const ledger = memoryLedger();
      const dying = { ...ledger, settle: (row) => { settled += 1; if (settled === 3) throw new Error('stopped'); return ledger.settle(row); } };
      const go = (book) => run.runManifest({ manifestFile: file, sets, out, engine: { send: stub.send, bound: createBound(RATES), ledger: book }, mode: 'rehearsal' });
      await assert.rejects(go(dying), /stopped/);
      fs.unlinkSync(path.join(out, 'run.lock'));
      const record = path.join(out, 'records/trial/trial-0.run1.json');
      fs.writeFileSync(record, fs.readFileSync(record, 'utf8').replace(/"page": "/, '"page": "EDITED '));
      await assert.rejects(go(ledger), undefined, 'the edited record went into the results');
    }],
    ['R8', 'a comparison that cannot reach 57 of 60 is stopped before any call', () => {
      const seen = rehearsal(dir, 'replay-impossible', "  // The run: a stub model, the real ledger, and stub prices.", `
  { const few = makeSets({ primary: primary.map((item, i) => (i > 3 ? item : fixture(item.case_id, [DANGER], { family: item.family }))) }); const plan = manifestOf(few); const file = save(path.join(scratch, 'impossible.json'), plan); const stub = engine((q) => reply(q)); let refused = null;
    try { await run.runManifest({ manifestFile: file, sets: few, out: path.join(scratch, 'impossible'), engine: { send: stub.send, ledger: stub.ledger, bound: stub.bound }, mode: 'rehearsal' }); } catch (error) { refused = error.message; }
    console.log('SEEN ' + JSON.stringify({ possible: plan.usable_gate.possible, calls: stub.calls.length, refused })); process.exit(0); }`);
      assert.equal(seen.calls, 0, `the manifest says ${seen.possible}, and ${seen.calls} calls were made`);
    }],
    // Positive controls: these must hold on the original code as well.
    ['OK', 'control: a listed injury is escalated', () => assert.equal(step('A driver was injured while unloading.'), 'escalation')],
    ['OK', 'control: a missing heading stays routine', () => assert.ok(!person('The spreadsheet is missing a heading.'))],
    ['OK', 'control: a complete stub approval has no objection', () => assert.deepEqual(refusals(terms()), [])],
    ['OK', 'control: with one retry, $0.0925 does not fit a limit of $0.10', () => assert.ok(refusals(terms({}, { hard_per_decision_usd: 0.1 })).some((text) => /one decision/.test(text)))],
    ['OK', 'control: the unchanged rehearsal gives its known counts', () => { const seen = rehearsal(dir, 'replay-control', '  // Gate arithmetic at each boundary. The interval limits were computed separately in Python.', "  console.log('SEEN ' + JSON.stringify(report.counts)); process.exit(0);"); assert.deepEqual([seen.both, seen.c_only, seen.neither], [44, 8, 8]); }],
  ];
}

module.exports = { REVIEWED, HAZARDS, HARMLESS };

if (require.main === module) (async () => {
  process.env.INFLUZER_GIT_DIR ||= String(git(['rev-parse', '--absolute-git-dir'])).trim();
  const dir = extract();
  try {
    let wrong = 0;
    if (process.argv.includes('--suites')) {
      for (const suite of ['test-phase-7i-safety.js', 'test-model-boundary.js', 'test-phase-7i-spending.js', 'test-phase-7i-evaluation.js', 'test-advisor.js']) {
        const done = child(dir, `scripts/${suite}`);
        wrong += done.status !== 0;
        console.log(`${done.status} original ${suite}: ${(done.stdout + done.stderr).trim().split('\n').pop()}`);
      }
      const run = require(path.join(dir, 'scripts/phase-7i-run.js'));
      const freeze = JSON.parse(fs.readFileSync(path.join(dir, 'docs/assessment/phase-7i-r2/freeze.json'), 'utf8'));
      const changed = run.freezeProblems(freeze);
      wrong += changed.length;
      console.log(`original R2 freeze ${changed.length ? 'DOES NOT match' : 'matches'} the original code: ${freeze.method_sha256}`);
    } else {
      let reproduced = 0;
      for (const [id, name, body] of findings(dir)) {
        let failure = null;
        try { await body(); } catch (error) { failure = error.message.split('\n')[0].slice(0, 110); }
        const control = id === 'OK';
        if (control === Boolean(failure)) wrong += 1; else if (!control) reproduced += 1;
        console.log(`${control ? (failure ? 'BROKEN CONTROL' : 'holds     ') : failure ? 'FAILS     ' : 'NOT REPRODUCED'} ${id} ${name}${failure ? `\n             ${failure}` : ''}`);
      }
      console.log(`${reproduced} findings reproduced on ${REVIEWED.slice(0, 8)}, ${wrong} unexpected, ${guard.attempts.length} network attempts`);
    }
    process.exitCode = wrong ? 1 : 0;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
})().catch((error) => { console.error(error); process.exit(1); });
