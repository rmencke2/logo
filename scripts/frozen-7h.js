'use strict';

// Runs the reviewed Phase 7H code from Git, in a temporary folder. The current code is never used for arm A.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const COMMIT = '232063015678b91d930841a2748ece3b3b6caa11';
const root = path.join(__dirname, '..');
// INFLUZER_GIT_DIR lets an exported copy of the repository read the history it came from.
const git = (args, options) => execFileSync('git', [...(process.env.INFLUZER_GIT_DIR ? [`--git-dir=${process.env.INFLUZER_GIT_DIR}`] : []), ...args], { cwd: root, maxBuffer: 1 << 30, ...options });

function extract(paths = ['services', 'utils', 'scripts', 'data', 'package.json', 'docs/assessment']) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'frozen-7h-'));
  const archive = path.join(dir, 'source.tar');
  fs.writeFileSync(archive, git(['archive', COMMIT, ...paths]));
  execFileSync('tar', ['-xf', archive, '-C', dir]);
  fs.unlinkSync(archive);
  return dir;
}

const CHILD = `
const { sheetFor, replayClock } = require('./scripts/phase-7h-cycle');
const { loadCohort, loadStatusSystems } = require('./services/intelligence/aiCohort');
const cases = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const cohort = loadCohort(); const systems = loadStatusSystems(); const now = replayClock(cohort);
process.stdout.write(JSON.stringify(cases.map((item) => {
  try { const r = sheetFor({ profile: item.profile, opportunityId: item.profile.workflows[0].id, statements: item.statements, observations: item.observations, system: item.system || null }, { cohort, systems, now }); return { decision: r.decision, sheet: r.markdown }; }
  catch (error) { return { limitation: String(error.message) }; }
})));`;

function decideFrozen(cases) {
  const dir = extract(['services', 'utils', 'scripts', 'data', 'package.json', 'docs/assessment/phase-7c', 'docs/assessment/phase-7e', 'docs/assessment/phase-7h/development-fixture']);
  try {
    const run = spawnSync(process.execPath, ['-e', CHILD], { cwd: dir, input: JSON.stringify(cases), maxBuffer: 1 << 28, encoding: 'utf8', env: { PATH: process.env.PATH } });
    if (run.status !== 0) throw new Error(`Frozen 7H failed: ${run.stderr.slice(0, 400)}`);
    return JSON.parse(run.stdout);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// Puts a native 7H decision into the shared page. It selects and shortens. It adds no reasoning.
function normalizeFrozen({ decision }, data) {
  const { experiment, causes } = decision;
  const lines = (rows) => rows.filter((row) => row.kind !== 'reason').map((row) => row.text).slice(0, 3).join('; ');
  const size = Number(experiment.title.match(/\d+/)?.[0] || 0);
  const steps = [...experiment.today.map((row) => row.text), ...experiment.steps];
  return {
    id: 'A1', origin: 'frozen_7h', kind: decision.status === 'keep' ? 'leave' : size ? 'check' : 'try', cause: causes[0].label, action: `${experiment.title}. ${steps.join(' ')}`,
    owner: experiment.owner, where: size ? `Finished and new ${decision.words.items}, in a shared sheet` : 'The work itself', supports: [], against: [], quotes: [], supports_text: lines(causes[0].evidence), against_text: lines(causes[0].contrary),
    uncertainty: causes[0].contrary.at(-1).text,
    if_true: decision.option ? 'keep the change and compare again after ten more' : `take the next step for the largest cause, for example: ${decision.answers.slice(0, 2).map((row) => `${row.finding}, ${row.action.toLowerCase()}`).join('; ')}`,
    if_false: decision.option ? experiment.reversal : 'keep the current process', question: decision.question?.text || 'None.', success: experiment.success, stop: experiment.stop,
    alternatives: decision.comparison.filter((row) => row.id !== decision.option).slice(0, 3).map((row) => ({ kind: row.id, text: row.name, effort: row.effort.toLowerCase() })),
    cases_to_inspect: size, effort_minutes: null, words: data.words,
  };
}

module.exports = { COMMIT, extract, decideFrozen, normalizeFrozen };

if (require.main === module) {
  // The original Phase 7H suites against the original Phase 7H code.
  const dir = extract();
  let failed = 0;
  for (const suite of ['test-phase-7h-controls.js', 'test-discovery.js', 'test-phase-7h-regression.js']) {
    // Review material that was never committed is only copied so that the hash list can find it.
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'docs/assessment/phase-7h/frozen-hashes.json'), 'utf8'));
    for (const file of Object.keys(manifest.files)) if (!fs.existsSync(path.join(dir, file)) && fs.existsSync(path.join(root, file))) { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.copyFileSync(path.join(root, file), path.join(dir, file)); }
    const run = spawnSync(process.execPath, [`scripts/${suite}`], { cwd: dir, encoding: 'utf8' });
    if (run.status !== 0) failed += 1;
    console.log(`${run.status} ${suite}: ${(run.stdout + run.stderr).trim().split('\n').pop()}`);
  }
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(failed ? 1 : 0);
}
