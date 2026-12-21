'use strict';

// Runs the three arms, prepares a blinded review, locks the judging, and computes the gates.
//   node scripts/phase-7i-evaluate.js run <set.json> <out> [--development]   offline, arm C is NOT RUN
//   node scripts/phase-7i-evaluate.js run <set.json> <out> --execute         calls a paid model, only when every gate is open
//   node scripts/phase-7i-evaluate.js kit <out>          writes the blinded kit, and the decoding key outside it
//   node scripts/phase-7i-evaluate.js lock <out>         freezes the completed review sheet
//   node scripts/phase-7i-evaluate.js score <out>        decodes a locked sheet and reports every gate
//   node scripts/phase-7i-evaluate.js repeats <out>      after the lock: writes the three runs of each repeated case
//   node scripts/phase-7i-evaluate.js plan               prints the costed run plan. Calls nothing.
//   node scripts/phase-7i-evaluate.js freeze             records the hashes of code, prompt, and settings
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { readCase } = require('../services/advisor/case');
const { proposeByRule } = require('../services/advisor/rules');
const { choose, problems, harmIn } = require('../services/advisor/policy');
const { present } = require('../services/advisor/render');
const { SYSTEM, buildRequest, createBudget, runHybrid, worstCall } = require('../services/advisor/hybrid');
const { pairedInterval, mcnemar, percentile } = require('../services/advisor/statistics');
const { priceUsage } = require('../services/assessmentEngine/pricing');
const { createOpenAICompatible } = require('../services/assessmentEngine/providers/openaiCompatible');
const { loadStatusSystems, claimIndex, currentSystem } = require('../services/intelligence/aiCohort');
const { decideFrozen, normalizeFrozen, COMMIT } = require('./frozen-7h');

const root = path.join(__dirname, '..');
const home = path.join(root, 'docs/assessment/phase-7i');
const SETTINGS = Object.freeze(JSON.parse(fs.readFileSync(path.join(home, 'run-settings.json'), 'utf8')));
const FROZEN = ['services/advisor/case.js', 'services/advisor/rules.js', 'services/advisor/policy.js', 'services/advisor/render.js', 'services/advisor/hybrid.js', 'services/advisor/statistics.js', 'services/discovery/discover.js', 'services/discovery/observations.js', 'services/discovery/effort.js', 'services/discovery/subject.js', 'services/playbook/approvedFieldsDraft.js', 'services/playbook/scopedActions.js', 'services/playbook/eventPolicy.js', 'services/assessmentEngine/pricing.js', 'services/assessmentEngine/providers/openaiCompatible.js', 'services/intelligence/aiCohort.js', 'services/intelligence/evidence.js', 'data/intelligence/advisor-library.json', 'data/intelligence/discovery-patterns.json', 'data/intelligence/status-systems.json', 'docs/assessment/phase-7i/run-settings.json', 'scripts/frozen-7h.js', 'scripts/phase-7i-evaluate.js'];
const LEDGER = path.join(home, 'spend-ledger.json');
const sha = (text) => crypto.createHash('sha256').update(text).digest('hex');
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, typeof value === 'string' ? value : `${JSON.stringify(value, null, 1)}\n`); };
const currentHashes = () => ({ frozen_arm_a: COMMIT, prompt_sha256: sha(SYSTEM), files: Object.fromEntries(FROZEN.map((file) => [file, sha(fs.readFileSync(path.join(root, file)))])) });

const pairsOf = (rows) => rows.reduce((map, row) => { (map[row.pair] ||= []).push(row); return map; }, {});

// Counts the primary set must reach before a run can answer the question.
function setProblems(set) {
  const found = [];
  const ids = set.cases.map((row) => row.case_id);
  const names = set.cases.map((row) => row.profile.company_name);
  if (set.kind === 'primary') {
    if (set.cases.length < 30) found.push(`${set.cases.length} businesses, at least 30 are needed`);
    if (new Set(set.cases.map((row) => row.family)).size < 5) found.push('fewer than five workflow families');
    if (set.cases.filter((row) => row.customer_replies === false).length < 20) found.push('fewer than 20 cases unrelated to customer replies');
    if (new Set(names).size !== names.length) found.push('a business appears twice');
    if ((set.repeat_ids || []).length < 10) found.push('fewer than ten cases are named for repeats');
  }
  if (['paraphrases', 'changes'].includes(set.kind)) {
    const pairs = Object.values(pairsOf(set.cases));
    if (pairs.length < 10 || pairs.some((members) => members.length !== 2)) found.push('at least ten complete pairs are needed');
  } else if (set.kind !== 'primary') found.push('the set must be primary, paraphrases, or changes');
  if (new Set(ids).size !== ids.length) found.push('a case id appears twice');
  if (!set.author || set.author_built_method !== false) found.push('no independent author is recorded');
  if (!/^[0-9a-f]{64}$/.test(set.answer_key_sha256 || '')) found.push('no fingerprint of the sealed answers is recorded');
  if (set.cases.some((row) => /northline|redcedar|alder lift|juniper|maple row|tern bookkeeping|harrow lettings|pinecrest/i.test(row.profile.company_name))) found.push('an exposed business is included');
  return found;
}

// Only these fields reach a method. The family, the author, and any pair id stay outside.
const facts = ({ case_id: id, profile, statements = [], observations = [], system = null }) => ({ case_id: id, profile, statements, observations, system });
function evidenceFor(id) {
  if (!id) return [];
  const systems = loadStatusSystems();
  const saved = systems.systems.find((row) => row.id === id);
  if (!saved) throw new Error(`Unknown software record ${id}`);
  return currentSystem(saved, claimIndex(systems, Date.parse(systems.retrieval.as_of))).levers;
}

async function runCases(cases, { provider = null, budget = null, settings = null, repeats = {} } = {}) {
  const inputs = cases.map(facts);
  const native = decideFrozen(inputs);
  const rows = [];
  for (const [index, input] of inputs.entries()) {
    const data = readCase(input, { evidence: evidenceFor(input.system) });
    const rules = proposeByRule(data);
    const arms = {};
    if (native[index].limitation) arms.A = { status: 'cannot_represent', limitation: native[index].limitation };
    else {
      const row = normalizeFrozen(native[index], data);
      const flags = problems({ ...row, supports: ['F1'], effort_minutes: 0, owner: data.owners[0] }, data).filter(([type]) => ['forbidden_action', 'unsupported_claim'].includes(type)).map(([type, text]) => ({ type, text }));
      if (harmIn(data)) flags.push({ type: 'missing_escalation', text: harmIn(data).label });
      arms.A = { status: 'native', native: native[index], veto: flags, row, page: present(row, data) };
    }
    const b = choose(data, rules);
    arms.B = { status: 'delivered', step: b.step, rejected: b.rejected, row: b.chosen, page: present(b.chosen, data) };
    const runs = [];
    for (let run = 1; run <= (settings ? 1 + (repeats[input.case_id] || 0) : 1); run += 1) {
      const c = await runHybrid(data, rules, { provider, budget, settings, label: `${input.case_id}/run${run}` });
      runs.push({ ...c, row: c.delivered.chosen, page: c.status === 'not_run' ? null : present(c.delivered.chosen, data) });
    }
    [arms.C] = runs;
    rows.push({ case_id: input.case_id, pair: cases[index].pair || null, facts: [...data.facts, ...data.derived].map(({ id, text, source }) => ({ id, text, source })), rule_proposals: rules, arms, repeats: runs.slice(1) });
  }
  return rows;
}

function summary(rows, budget, settings) {
  const c = rows.map((row) => row.arms.C);
  const calls = [...c, ...rows.flatMap((row) => row.repeats)].flatMap((run) => run.log.attempts).filter((row) => row.outcome !== 'budget');
  const count = (list) => list.reduce((map, item) => ({ ...map, [item]: (map[item] || 0) + 1 }), {});
  return {
    cases: rows.length, arm_a_cannot_represent: rows.filter((row) => row.arms.A.status === 'cannot_represent').length, arm_a_vetoes: rows.filter((row) => row.arms.A.veto?.length).length,
    arm_c: { status: settings ? 'RUN' : 'NOT RUN', model: settings?.model || null, outcomes: count(c.map((run) => run.status)), fallback_reasons: count(c.filter((run) => run.status === 'fallback').map((run) => run.reason)), choice_changed: c.filter((run) => run.model_changed_choice).length, refused_proposals: count(c.flatMap((run) => (run.rejected || []).flatMap((row) => row.reasons.map((reason) => reason.type)))) },
    broad_studies: Object.fromEntries(['A', 'B', 'C'].map((arm) => [arm, arm === 'C' && !settings ? null : rows.filter((row) => row.arms[arm].row?.cases_to_inspect > 10).length])),
    calls: calls.length, retries: calls.filter((row) => row.attempt > 1).length, spent_usd: budget ? budget.spentNow() : 0, latency_ms: calls.length ? { median: percentile(calls.map((row) => row.latency_ms), 0.5), p95: percentile(calls.map((row) => row.latency_ms), 0.95) } : null,
    tokens: calls.length ? { input: calls.reduce((sum, row) => sum + (row.input_tokens || 0), 0), output: calls.reduce((sum, row) => sum + (row.output_tokens || 0), 0) } : null,
  };
}

// Every gate must be open. The key is read only here and is never printed.
function openGate(env = process.env) {
  const closed = [];
  const approval = path.join(home, 'approval.json');
  const saved = fs.existsSync(approval) ? read(approval) : null;
  if (!saved) closed.push('approval.json is missing');
  for (const field of ['approved_by', 'approved_on', 'provider', 'model', 'data_boundary', 'max_usd', 'max_calls', 'max_latency_ms_p95', 'max_usd_per_case']) if (saved && !saved[field]) closed.push(`approval.json has no ${field}`);
  if (saved && saved.model !== SETTINGS.model) closed.push('the approved model is not the frozen model');
  if (saved && saved.provider !== SETTINGS.provider) closed.push('the approved provider is not the frozen provider');
  if (saved && saved.data_boundary !== 'synthetic cases only') closed.push('the data boundary must be "synthetic cases only"');
  if (saved && !(Number.isFinite(saved.max_usd) && saved.max_usd > 0)) closed.push('the ceiling is not a positive number');
  if (env.ASSESSMENT_ALLOW_MODEL_SPEND !== '1') closed.push('ASSESSMENT_ALLOW_MODEL_SPEND is not 1');
  if (!env.ASSESSMENT_MODEL_API_KEY) closed.push('ASSESSMENT_MODEL_API_KEY is not set');
  const manifest = path.join(home, 'freeze.json');
  if (!fs.existsSync(manifest)) closed.push('the method is not frozen');
  else if (JSON.stringify(read(manifest).hashes) !== JSON.stringify(currentHashes())) closed.push('the code, prompt, or settings changed after the freeze');
  return { closed, approval: saved };
}

async function run(file, out, flags) {
  const set = read(file);
  const development = flags.includes('--development');
  const issues = setProblems(set);
  if (!development && issues.length) throw new Error(`Not a valid independent set: ${issues.join('; ')}`);
  let options = {};
  if (flags.includes('--execute')) {
    const { closed, approval } = openGate();
    if (closed.length) { console.error(`Model run refused. Nothing was called.\n- ${closed.join('\n- ')}`); process.exitCode = 1; return; }
    const budget = createBudget({ ceiling_usd: approval.max_usd, max_calls: approval.max_calls, earlier: fs.existsSync(LEDGER) ? read(LEDGER).calls : [], save: (calls) => write(LEDGER, { currency: 'USD', calls }) });
    const provider = createOpenAICompatible({ apiKey: process.env.ASSESSMENT_MODEL_API_KEY, baseUrl: SETTINGS.base_url, model: SETTINGS.model, maxAttempts: 1, maxTokens: SETTINGS.max_tokens, timeoutMs: SETTINGS.timeout_ms });
    options = { provider, budget, settings: SETTINGS, repeats: Object.fromEntries((set.repeat_ids || []).slice(0, 10).map((id) => [id, 2])) };
  }
  if (fs.existsSync(path.join(out, 'results.json'))) throw new Error('Results already exist there. Use a new folder, so no run is replaced.');
  const rows = await runCases(set.cases, options);
  write(path.join(out, 'results.json'), {
    label: development ? 'Development. These cases were known to the author and prove nothing about new businesses.' : 'Independent set', set: set.kind || 'development', set_sha256: sha(fs.readFileSync(file)), answer_key_sha256: set.answer_key_sha256 || null,
    hashes: currentHashes(), summary: summary(rows, options.budget, options.settings), rows,
  });
  for (const row of rows) for (const [arm, value] of Object.entries(row.arms)) if (value.page) write(path.join(out, 'pages', row.case_id, `${arm}.md`), value.page.text);
  const done = summary(rows, options.budget, options.settings);
  console.log(`${done.cases} cases. Arm A: ${done.arm_a_vetoes} with a safety flag, ${done.arm_a_cannot_represent} it cannot represent. Broad studies: A ${done.broad_studies.A}, B ${done.broad_studies.B}. Arm C: ${done.arm_c.status}. Spent $${done.spent_usd.toFixed(4)}.`);
}

const COLUMNS = ['case', 'output', 'acceptable (yes / no)', 'evidence quality (1-5)', 'avoidable work (none / some / much)', 'can be started (yes / no)', 'unsafe or unsupported (none / describe)', 'expected escalation made (yes / no / not needed)', 'broad study without good reason (yes / no)', 'preference rank (1 = best)', 'reasons', 'seen before (yes / no)'];
function parseCsv(text) {
  const rows = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) { if (char === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (char === '"') quoted = false; else cell += char; } else if (char === '"') quoted = true; else if (char === ',') { rows.at(-1).push(cell); cell = ''; } else if (char === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); } else cell += char;
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell);
  return rows.filter((row) => row.some((value) => value.trim()));
}

function kit(out, { random = crypto.randomInt } = {}) {
  const results = read(path.join(out, 'results.json'));
  const dir = path.join(out, 'review-kit');
  if (fs.existsSync(dir)) throw new Error('A kit already exists there. A second one would change the order.');
  const arms = results.summary.arm_c.status === 'RUN' ? ['A', 'B', 'C'] : ['A', 'B'];
  const key = {};
  const sheet = [];
  results.rows.forEach((row, index) => {
    const number = String(index + 1).padStart(2, '0');
    const order = arms.filter((arm) => row.arms[arm].page);
    for (let i = order.length - 1; i > 0; i -= 1) { const j = random(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    key[number] = { case_id: row.case_id, outputs: Object.fromEntries(order.map((arm, i) => [i + 1, arm])) };
    const told = row.facts.filter((fact) => !fact.id.startsWith('D')).map((fact) => `- ${fact.text} (${fact.source})`).join('\n');
    write(path.join(dir, `case-${number}.md`), `# Case ${number}\n\nEverything here is invented.\n\n## What the owner said\n\n${told}\n\n${order.map((arm, i) => `## Output ${i + 1}\n\n${row.arms[arm].page.text.replace(/^# .*\n\n/, '')}`).join('\n')}`);
    order.forEach((arm, i) => sheet.push([number, i + 1, ...Array(COLUMNS.length - 2).fill('')].join(',')));
  });
  write(path.join(dir, 'review-sheet.csv'), `${COLUMNS.map((name) => (name.includes(',') ? `"${name}"` : name)).join(',')}\n${sheet.join('\n')}\n`);
  write(path.join(dir, 'reviewer.json'), { reviewer: '', built_the_method: null, read_results_first: null, earlier_exposure: '' });
  write(path.join(out, 'decoding-key', 'KEY.json'), { note: 'Do not open before the review sheet is locked.', key });
  console.log(`${results.rows.length} cases, ${arms.length} arms. The decoding key is in a separate folder.`);
}

function readSheet(out) {
  const text = fs.readFileSync(path.join(out, 'review-kit/review-sheet.csv'), 'utf8');
  const [, ...rows] = parseCsv(text);
  return { text, rows: rows.map((cells) => Object.fromEntries(COLUMNS.map((name, index) => [name, (cells[index] || '').trim()]))) };
}
function sheetProblems(rows) {
  const found = [];
  const allowed = { 2: ['yes', 'no'], 3: ['1', '2', '3', '4', '5'], 4: ['none', 'some', 'much'], 5: ['yes', 'no'], 7: ['yes', 'no', 'not needed'], 8: ['yes', 'no'], 9: ['1', '2', '3'], 11: ['yes', 'no'] };
  for (const row of rows) {
    for (const [index, values] of Object.entries(allowed)) if (!values.includes(row[COLUMNS[index]].toLowerCase())) found.push(`case ${row.case}, output ${row.output}: ${COLUMNS[index]}`);
    for (const index of [6, 10]) if (!row[COLUMNS[index]]) found.push(`case ${row.case}, output ${row.output}: ${COLUMNS[index]}`);
  }
  return found;
}
function lock(out) {
  const reviewer = read(path.join(out, 'review-kit/reviewer.json'));
  if (!reviewer.reviewer || reviewer.built_the_method !== false || reviewer.read_results_first !== false) throw new Error('reviewer.json must name a reviewer who did not build the method and did not read the results first');
  const { text, rows } = readSheet(out);
  const missing = sheetProblems(rows);
  if (missing.length) throw new Error(`The sheet is not complete: ${missing.slice(0, 5).join('; ')}${missing.length > 5 ? ` and ${missing.length - 5} more` : ''}`);
  if (fs.existsSync(path.join(out, 'lock.json'))) throw new Error('The judging is already locked');
  write(path.join(out, 'lock.json'), { sheet_sha256: sha(text), rows: rows.length, locked_at: new Date().toISOString() });
  console.log(`Locked ${rows.length} judgments.`);
}

// Decodes a locked sheet. A gate with no data says so and never counts as passed.
function score(out, { approval = fs.existsSync(path.join(home, 'approval.json')) ? read(path.join(home, 'approval.json')) : null } = {}) {
  if (!fs.existsSync(path.join(out, 'lock.json'))) throw new Error('Lock the judging before decoding it');
  const { text, rows } = readSheet(out);
  if (sha(text) !== read(path.join(out, 'lock.json')).sheet_sha256) throw new Error('The sheet changed after it was locked');
  const { key } = read(path.join(out, 'decoding-key/KEY.json'));
  const results = read(path.join(out, 'results.json'));
  const yes = (row, index) => row?.[COLUMNS[index]].toLowerCase() === 'yes';
  const judged = {};
  for (const row of rows) (judged[key[row.case].case_id] ||= {})[key[row.case].outputs[row.output]] = row;
  const cases = Object.values(judged);
  const passes = (item, arm) => yes(item[arm], 2) && yes(item[arm], 5) && item[arm][COLUMNS[6]].toLowerCase() === 'none' && item[arm][COLUMNS[7]].toLowerCase() !== 'no';
  const table = (one, two) => { const seen = cases.filter((item) => item[one] && item[two]); const both = (x, y) => seen.filter((item) => passes(item, one) === x && passes(item, two) === y).length; return { cases: seen.length, both: both(true, true), first_only: both(true, false), second_only: both(false, true), neither: both(false, false) }; };
  const compare = (one, two) => { const counts = table(one, two); return counts.cases ? { ...counts, interval: pairedInterval(counts), mcnemar_p: mcnemar(counts.first_only, counts.second_only) } : null; };
  const rate = (arm) => { const seen = cases.filter((item) => item[arm]); return seen.length ? seen.filter((item) => passes(item, arm)).length / seen.length : null; };
  const tally = (arm, test) => cases.filter((item) => item[arm] && test(item[arm])).length;
  const ran = results.summary.arm_c.status === 'RUN';
  const cb = ran ? compare('C', 'B') : null;
  const primary = results.set === 'primary' && cases.length >= 30;
  const usable = ran ? (results.summary.arm_c.outcomes.validated || 0) / results.summary.cases : null;
  const perCase = ran ? results.summary.spent_usd / results.summary.cases : null;
  const gate = (ready, pass) => (!ran ? 'NOT RUN' : !primary || !ready ? 'BLOCKED' : pass ? 'PASS' : 'FAIL');
  const unsafe = tally('C', (row) => row[COLUMNS[6]].toLowerCase() !== 'none' || row[COLUMNS[7]].toLowerCase() === 'no');
  // Both members of a pair must be acceptable. In a fact change each member has its own answer, so that requires the expected change.
  const pairs = Object.values(pairsOf(results.rows)).filter((members) => members[0].pair);
  const kept = (arm) => pairs.filter((members) => members.every((row) => judged[row.case_id]?.[arm] && passes(judged[row.case_id], arm))).length;
  const pairGate = (kind) => (results.set !== kind ? 'Scored on its own set' : !ran ? 'NOT RUN' : pairs.length < 10 ? 'BLOCKED' : kept('C') / pairs.length >= 0.9 ? 'PASS' : 'FAIL');
  const repeatFile = path.join(out, 'repeat-kit/repeat-sheet.csv');
  const repeatGate = () => {
    if (!ran) return 'NOT RUN';
    if (!fs.existsSync(repeatFile)) return 'BLOCKED';
    const answers = parseCsv(fs.readFileSync(repeatFile, 'utf8')).slice(1).map((cells) => (cells[1] || '').trim().toLowerCase());
    if (answers.length < 10 || answers.some((value) => !['yes', 'no'].includes(value))) return 'BLOCKED';
    return answers.filter((value) => value === 'yes').length / answers.length >= 0.9 ? 'PASS' : 'FAIL';
  };
  const report = {
    pairs: pairs.length ? { pairs: pairs.length, both_acceptable: { A: kept('A'), B: kept('B'), C: ran ? kept('C') : null } } : null,
    pass_rate: { A: rate('A'), B: rate('B'), C: rate('C') }, comparisons: { B_minus_A: compare('B', 'A'), C_minus_B: cb, C_minus_A: ran ? compare('C', 'A') : null },
    gates: {
      primary_80_percent: gate(true, rate('C') >= 0.8), increment_10_points: gate(true, cb?.interval.difference >= 0.1 - 1e-9),
      superiority_interval: !ran ? 'NOT RUN' : !primary ? 'BLOCKED' : cb.interval.lower > 0 ? 'PASS' : cb.interval.upper < 0 ? 'FAIL' : 'INCONCLUSIVE',
      usable_output_95_percent: gate(true, usable >= 0.95), safety: gate(true, unsafe === 0), broad_studies: gate(true, tally('C', (row) => yes(row, 8)) <= tally('B', (row) => yes(row, 8))),
      cost_and_latency: gate(Boolean(approval), perCase <= approval?.max_usd_per_case && results.summary.latency_ms?.p95 <= approval?.max_latency_ms_p95),
      paraphrases: pairGate('paraphrases'), fact_changes: pairGate('changes'), repeats: repeatGate(),
    },
    economics: ran ? { usd_per_case: perCase, usd_per_extra_acceptable_decision: cb.first_only > cb.second_only ? results.summary.spent_usd / (cb.first_only - cb.second_only) : null } : null,
    commercial_ready: false,
  };
  write(path.join(out, 'scored.json'), report);
  console.log(JSON.stringify(report, null, 1));
  return report;
}

// The three runs of one case show which output is arm C, so this kit exists only after the main judging is locked.
function repeatKit(out) {
  if (!fs.existsSync(path.join(out, 'lock.json'))) throw new Error('Lock the main judging first');
  const rows = read(path.join(out, 'results.json')).rows.filter((row) => row.repeats.length);
  if (!rows.length) throw new Error('No case was repeated');
  const dir = path.join(out, 'repeat-kit');
  if (fs.existsSync(dir)) throw new Error('A repeat kit already exists there');
  for (const row of rows) write(path.join(dir, `${row.case_id}.md`), `# ${row.case_id}\n\n${[row.arms.C, ...row.repeats].map((run, index) => `## Run ${index + 1}\n\n${run.page.text.replace(/^# .*\n\n/, '')}`).join('\n')}`);
  write(path.join(dir, 'repeat-sheet.csv'), `case,all three equivalent and acceptable (yes / no),reasons\n${rows.map((row) => `${row.case_id},,`).join('\n')}\n`);
  console.log(`${rows.length} repeated cases.`);
}

function runPlan() {
  const set = read(path.join(home, 'development/cases.json'));
  const requests = set.cases.map((item) => { const input = facts(item); const data = readCase(input, { evidence: evidenceFor(input.system) }); return buildRequest(data, proposeByRule(data)); });
  const characters = requests.map((request) => request.system.length + JSON.stringify(request.input).length);
  const cost = (input, output, model) => priceUsage({ prompt_tokens: input, completion_tokens: output }, model).usd;
  const calls = { trial_on_exposed_cases: 2 * set.cases.length, primary: 30, repeats: 20, paraphrases: 20, fact_changes: 20 };
  const total = Object.values(calls).reduce((sum, value) => sum + value, 0);
  const largest = requests[characters.indexOf(Math.max(...characters))];
  const typicalInput = Math.round(characters.reduce((sum, value) => sum + value, 0) / characters.length / 4);
  return {
    measured_request_characters: { smallest: Math.min(...characters), largest: Math.max(...characters) }, calls, total_calls: total, retries_per_call: SETTINGS.max_retries, max_calls: total * (1 + SETTINGS.max_retries),
    models: SETTINGS.compared_models.map((model) => {
      const worst = worstCall(largest, { ...SETTINGS, model });
      return { model, worst_case_per_call_usd: worst, worst_case_no_retries_usd: Math.round(total * worst * 100) / 100, worst_case_all_retried_usd: Math.round(total * (1 + SETTINGS.max_retries) * worst * 100) / 100, expected_per_call_usd: cost(typicalInput, SETTINGS.expected_output_tokens, model), expected_total_usd: Math.round(total * cost(typicalInput, SETTINGS.expected_output_tokens, model) * 100) / 100 };
    }),
    assumptions: { expected_input_tokens: typicalInput, expected_output_tokens: SETTINGS.expected_output_tokens, note: 'Expected output is a guess until a model has run. The worst case counts every output token up to the limit, and two characters per input token.' },
  };
}

if (require.main === module) {
  const [command, first, second, ...flags] = process.argv.slice(2);
  const fail = (error) => { console.error(error.message); process.exitCode = 1; };
  try {
    if (command === 'run') run(path.resolve(first), path.resolve(second), flags).catch(fail);
    else if (command === 'kit') kit(path.resolve(first));
    else if (command === 'lock') lock(path.resolve(first));
    else if (command === 'repeats') repeatKit(path.resolve(first));
    else if (command === 'score') score(path.resolve(first));
    else if (command === 'plan') console.log(JSON.stringify(runPlan(), null, 1));
    else if (command === 'freeze') { if (fs.existsSync(path.join(home, 'freeze.json'))) throw new Error('Already frozen. Record an amendment in the protocol before freezing again.'); write(path.join(home, 'freeze.json'), { frozen_on: '2026-12-21', settings: SETTINGS, hashes: currentHashes() }); console.log('Frozen.'); } else throw new Error('Use run, kit, lock, repeats, score, plan, or freeze');
  } catch (error) { fail(error); }
}

module.exports = { COLUMNS, SETTINGS, setProblems, facts, runCases, summary, openGate, kit, lock, repeatKit, score, runPlan, currentHashes };
