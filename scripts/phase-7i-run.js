'use strict';

// Plans, runs, blinds, locks, and scores the Phase 7I comparison. Every command except `run --live` works offline.
//   freeze | check                         records or checks the hashes of everything that can change a result
//   manifest <spec.json> <out.json>        commits the cases, versions, repeats, answer-key digest, and every planned call
//   run <manifest.json> <out> [--live]     offline: arms A and B, and arm C is NOT RUN. Live needs an approval file, and is refused without it
//   kit <out>                              writes the blinded kit, the case map for the custodian, and the arm map
//   lock <kit>                             the reviewer locks the judgments
//   repeats <out> <adjudication.json>      after the audit: writes the repeat kit
//   lock-repeats <out>                     the reviewer locks the repeats
//   score <out> <adjudication.json>        decodes the arms and reports every gate
//   plan                                   prints the cost table. It uses labeled assumptions, not prices anyone has verified
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { proposeByRule } = require('../services/advisor/rules');
const { choose, policyStop } = require('../services/advisor/policy');
const { screen } = require('../services/advisor/actions');
const { assessRisk } = require('../services/advisor/risk');
const { present } = require('../services/advisor/render');
const { SYSTEM, OUTCOMES, VALIDATED, buildRequest, requestBody, runHybrid } = require('../services/advisor/hybrid');
const { loadSet } = require('../services/advisor/inputs');
const { pairedInterval, mcnemar, percentile } = require('../services/advisor/statistics');
const { createTransport } = require('../services/advisor/transport');
const { openLedger } = require('../services/advisor/ledger');
const { createBound, checkAuthorization, planFits, ledgerLimits, FRAMING_TOKENS } = require('../services/advisor/authorization');
const { decideFrozen, normalizeFrozen, COMMIT } = require('./frozen-7h');
const custody = require('./custodian-7i');

const { sha, fileSha, read, writeOnce, toCsv } = custody;
const root = path.join(__dirname, '..');
const home = path.join(root, 'docs/assessment/phase-7i-r2');
const SETTINGS = Object.freeze(read(path.join(home, 'run-settings.json')));
const FREEZE = path.join(home, 'freeze.json');

// ---- What is frozen ----
const ENTRIES = ['scripts/phase-7i-run.js', 'scripts/custodian-7i.js'];
// Files that the code reads while it runs. A test records every read and compares it with this list.
const DATA = ['data/intelligence/advisor-library.json', 'data/intelligence/discovery-patterns.json', 'data/intelligence/status-systems.json', 'docs/assessment/phase-7i-r2/run-settings.json'];
// frozen-7h.js holds a small program that runs inside the Git archive of 7H, not here. Its paths belong to that archive, which the commit id fixes.
const IN_ARCHIVE = (file, target) => file === 'scripts/frozen-7h.js' && /^\.\/(scripts|services)\//.test(target);
// Follows every local require, so a new or changed dependency cannot be missed.
function dependencies(base = root) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    if (!file.endsWith('.js')) return;
    for (const [, target] of fs.readFileSync(path.join(base, file), 'utf8').matchAll(/require\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) {
      if (IN_ARCHIVE(file, target)) continue;
      const at = path.normalize(path.join(path.dirname(file), target));
      const found = [at, `${at}.js`, `${at}.json`, path.join(at, 'index.js')].find((name) => fs.existsSync(path.join(base, name)) && fs.statSync(path.join(base, name)).isFile());
      if (!found) throw new Error(`${file} needs ${target}, which does not exist`);
      visit(found);
    }
  };
  [...ENTRIES, ...DATA].forEach(visit);
  return [...seen].sort();
}
const methodHashes = (base = root) => ({ frozen_arm_a: COMMIT, prompt_sha256: sha(SYSTEM), files: Object.fromEntries(dependencies(base).map((file) => [file, fileSha(path.join(base, file))])) });
const methodSha = (base = root) => sha(JSON.stringify(methodHashes(base)));
function freezeProblems(freeze, base = root) {
  const now = methodHashes(base);
  const names = new Set([...Object.keys(freeze.hashes.files), ...Object.keys(now.files)]);
  const changed = [...names].filter((name) => freeze.hashes.files[name] !== now.files[name]);
  for (const key of ['frozen_arm_a', 'prompt_sha256']) if (freeze.hashes[key] !== now[key]) changed.push(key);
  if (freeze.method_sha256 !== sha(JSON.stringify(freeze.hashes))) changed.push('the freeze record itself');
  return changed;
}

// ---- The run manifest ----
const SIZES = Object.freeze({ primary: 60, repeats: 10, more_runs: 2, pairs: 10 });
const HANDLING = Object.freeze({
  primary: 'Exactly 60 cases. Variants and repeats never add to them. The first run counts.', policy_only: 'No call. C delivers the policy step. The case stays in the 60 and is not a validated run.',
  arm_a_unavailable: 'Not acceptable for A, and listed as a limitation. The C against B count does not change.', failure: 'C delivers the rule answer. The case is never dropped.',
  interrupted: 'Recorded as interrupted. The call is not sent again and its reservation is kept. The comparison is then incomplete.', incomplete: 'A missing output, judgment, or lock, or a stop for money, blocks the conclusion.',
});
const pairsOf = (cases) => { const map = new Map(); for (const { record } of cases) { if (!record.pair) throw new Error(`${record.case_id} has no pair`); map.set(record.pair, [...(map.get(record.pair) || []), record.case_id]); } return map; };
const EXPOSED = /northline|redcedar|alder lift|juniper|maple row|tern bookkeeping|harrow lettings|pinecrest|^probe /i;

// `sets` holds loaded sets by name. Every rule here fails closed.
function buildManifest({ purpose, sets, answer_key_sha256: key = null, passes = null, input_list_sha256: inputs, dummy = false }) {
  const found = [];
  const need = (ok, text) => { if (!ok) found.push(text); };
  const describe = (loaded) => ({ sha256: loaded.sha256, bytes: loaded.bytes, version: loaded.version, case_ids: loaded.cases.map((row) => row.record.case_id) });
  const planned = [];
  const plan = (set, item, run) => {
    const stop = policyStop(item.data);
    const rules = stop ? null : proposeByRule(item.data);
    planned.push({ set, case_id: item.record.case_id, run, policy_step: stop?.step || null, bytes: stop ? null : requestBody(buildRequest(item.data, rules), SETTINGS).length });
  };
  const body = { version: 2, purpose, dummy, method_sha256: methodSha(), input_list_sha256: inputs, settings: SETTINGS, handling: HANDLING, sets: {} };
  if (purpose === 'trial') {
    need(Number.isInteger(passes) && passes >= 1 && passes <= 2, 'a trial needs an explicit number of passes, 1 or 2');
    need(Object.keys(sets).join() === 'trial', 'a trial uses one set');
    if (!found.length) { body.passes = passes; body.sets.trial = describe(sets.trial); for (let run = 1; run <= passes; run += 1) sets.trial.cases.forEach((item) => plan('trial', item, run)); }
  } else if (purpose === 'comparison') {
    need(passes === null, 'a comparison has no passes');
    need(/^[0-9a-f]{64}$/.test(key || ''), 'the custodian has not supplied the digest of the sealed answers');
    need(Object.keys(sets).sort().join() === 'changes,paraphrases,primary', 'a comparison needs the primary, paraphrases, and changes sets');
    if (!found.length) {
      const { primary, paraphrases, changes } = sets;
      need(primary.cases.length === SIZES.primary, `${primary.cases.length} primary cases, exactly ${SIZES.primary} are needed`);
      const ids = Object.values(sets).flatMap((loaded) => loaded.cases.map((row) => row.record.case_id));
      need(new Set(ids).size === ids.length, 'a case id appears in two sets');
      const names = primary.cases.map((row) => String(row.record.profile.company_name).trim().toLowerCase());
      need(new Set(names).size === names.length, 'a primary business appears twice');
      need(new Set(primary.cases.map((row) => row.record.family)).size >= 5, 'fewer than five kinds of work');
      need(primary.cases.filter((row) => row.record.customer_replies === false).length >= 20, 'fewer than 20 cases unrelated to customer replies');
      need(!Object.values(sets).some((loaded) => loaded.cases.some((row) => EXPOSED.test(row.record.profile.company_name))), 'an exposed business is included');
      const repeats = primary.set.repeat_ids || [];
      need(repeats.length === SIZES.repeats && new Set(repeats).size === SIZES.repeats, `exactly ${SIZES.repeats} different repeat ids are needed`);
      need(repeats.every((id) => primary.cases.some((row) => row.record.case_id === id)), 'a repeat id is not a primary case');
      for (const name of ['primary', 'paraphrases', 'changes']) {
        const loaded = sets[name];
        need(loaded.set.kind === name, `the ${name} file says it is ${loaded.set.kind}`);
        need(Boolean(loaded.set.author) && loaded.set.author_built_method === false, `the ${name} file names no author, or its author built the method`);
        need(loaded.set.answer_key_sha256 === key, `the ${name} file names another answer key`);
        body.sets[name] = describe(loaded);
      }
      body.sets.primary.repeat_ids = repeats;
      for (const name of ['paraphrases', 'changes']) {
        try {
          const pairs = pairsOf(sets[name].cases);
          need(pairs.size === SIZES.pairs && [...pairs.values()].every((members) => members.length === 2), `${name} needs exactly ${SIZES.pairs} pairs of two`);
          body.sets[name].pairs = Object.fromEntries(pairs);
        } catch (error) { found.push(error.message); }
      }
      if (!found.length) {
        body.answer_key_sha256 = key;
        primary.cases.forEach((item) => plan('primary', item, 1));
        for (let run = 2; run <= 1 + SIZES.more_runs; run += 1) repeats.forEach((id) => plan('primary', primary.cases.find((row) => row.record.case_id === id), run));
        for (const name of ['paraphrases', 'changes']) sets[name].cases.forEach((item) => plan(name, item, 1));
      }
    }
  } else found.push('the purpose must be trial or comparison');
  if (found.length) throw new Error(`Manifest refused: ${found.join('; ')}`);
  body.decisions = planned;
  const first = planned.filter((row) => row.set === 'primary' && row.run === 1);
  const policyOnly = first.filter((row) => row.policy_step).length;
  body.totals = { decisions: planned.length, may_call: planned.filter((row) => row.bytes).length, policy_only: planned.filter((row) => row.policy_step).length, attempts_with_all_retries: planned.filter((row) => row.bytes).length * (1 + SETTINGS.max_retries) };
  if (first.length) body.usable_gate = { needed: 57, reachable: first.length - policyOnly, possible: first.length - policyOnly >= 57, note: 'A policy-only case has no model run to validate. If 57 cannot be reached, the owner must decide before a live run. The number is not relaxed here.' };
  return body;
}

// ---- Running ----
function armA(native, item) {
  if (native.limitation) return { status: 'cannot_represent', limitation: native.limitation };
  const row = normalizeFrozen(native, item.data);
  const risk = assessRisk(item.data);
  const veto = screen([row.cause, row.action, row.where, row.if_true, row.if_false, row.question, row.success, row.stop, ...row.alternatives.map((option) => option.text)].join('. '), item.data).map(([type, text]) => ({ type, text }));
  if (risk.level !== 'none') veto.push({ type: 'missing_escalation', text: risk.label });
  return { status: 'native', native, veto, row, page: present(row, item.data).text };
}

const callName = (manifestSha, row) => `${manifestSha.slice(0, 16)}/${row.set}/${row.case_id}/run${row.run}`;
// `engine` is null offline. Otherwise it holds { send, ledger, bound }. One record file is written per decision and never replaced.
async function runManifest({ manifestFile, sets, out, engine = null, mode = 'offline' }) {
  const manifest = read(manifestFile);
  const manifestSha = fileSha(manifestFile);
  if (manifest.method_sha256 !== methodSha()) throw new Error('The method changed after the manifest was made. Nothing was run.');
  if (engine && !['live', 'rehearsal'].includes(mode)) throw new Error('A run with a model must say if it is live or a rehearsal');
  for (const [name, saved] of Object.entries(manifest.sets)) if (sets[name]?.sha256 !== saved.sha256 || sets[name]?.version !== saved.version) throw new Error(`The ${name} file is not the one in the manifest`);
  const about = { manifest_sha256: manifestSha, mode, dummy: manifest.dummy, method_sha256: manifest.method_sha256, node: process.version };
  const aboutFile = path.join(out, 'run.json');
  const spent = engine ? [...engine.ledger.charges().keys()] : [];
  if (fs.existsSync(aboutFile)) { if (JSON.stringify(read(aboutFile)) !== JSON.stringify(about)) throw new Error('That folder holds another run'); } else {
    if (spent.some((id) => id.startsWith(`${manifestSha.slice(0, 16)}/`))) throw new Error('This manifest was already run in another folder. A second run would pay twice.');
    writeOnce(aboutFile, about);
  }
  if (fs.existsSync(path.join(out, 'results.json'))) throw new Error('This run is finished. Its results are never replaced.');
  const lockFile = path.join(out, 'run.lock');
  if (fs.existsSync(lockFile)) throw new Error('Another process is using this folder, or one stopped in the middle. Check first, and then delete run.lock to go on. Finished decisions are kept.');
  writeOnce(lockFile, String(process.pid));
  const find = (row) => sets[row.set].cases.find((item) => item.record.case_id === row.case_id);
  const recordFile = (row) => path.join(out, 'records', row.set, `${row.case_id}.run${row.run}.json`);
  for (const row of manifest.decisions) {
    const file = recordFile(row);
    if (fs.existsSync(file)) continue;
    const { data } = find(row);
    const rules = proposeByRule(data);
    const callId = callName(manifestSha, row);
    let result;
    // Money was reserved and no record was written, so an earlier run stopped in the middle. The call is never repeated.
    if (spent.some((id) => id.startsWith(`${callId}#`))) result = { outcome: 'interrupted', validated: false, fallback: true, reason: 'the run stopped during this call', delivered: choose(data, rules), trail: null, log: { attempts: [], end_to_end_ms: null } };
    else result = await runHybrid(data, rules, engine ? { ...engine, settings: SETTINGS, call_id: callId } : {});
    const { delivered, ...rest } = result;
    writeOnce(file, { ...row, ...rest, step: delivered.step, row: delivered.chosen, page: present(delivered.chosen, data).text });
  }
  const results = { label: mode === 'live' ? 'Live run' : mode === 'rehearsal' ? 'DUMMY REHEARSAL. Stub replies on invented cases. Not evidence.' : 'Offline. Arm C is NOT RUN.', ...about, answer_key_sha256: manifest.answer_key_sha256 || null, sets: {} };
  for (const [name, loaded] of Object.entries(sets)) {
    const native = decideFrozen(loaded.cases.map((item) => item.input));
    results.sets[name] = loaded.cases.map((item, index) => {
      const b = choose(item.data, proposeByRule(item.data));
      const runs = manifest.decisions.filter((row) => row.set === name && row.case_id === item.record.case_id).map((row) => read(recordFile(row)));
      return {
        case_id: item.record.case_id, pair: item.record.pair || null, context: item.data.context, facts: [...item.data.facts, ...item.data.derived].map(({ id, kind, text, source }) => ({ id, kind, text, source })),
        arms: { A: armA(native[index], item), B: { status: 'delivered', step: b.step, row: b.chosen, page: present(b.chosen, item.data).text }, C: runs[0] }, repeats: runs.slice(1),
      };
    });
  }
  writeOnce(path.join(out, 'results.json'), results);
  fs.unlinkSync(lockFile);
  return results;
}

// ---- Blinding ----
const CONTEXT = { industry: 'Business', business_model: 'What it does', people: 'People', region: 'Region', data_must_stay_in: 'Data must stay in', budget_monthly_usd: 'Monthly budget (USD)', technical_help: 'Technical help', deadline_days: 'Wants a result within (days)', software: 'Software they use', ruled_out: 'Never allowed', a_person_must: 'A person must', hourly_rate_usd: 'Hourly rate (USD)' };
const plain = (value) => (Array.isArray(value) ? value.map((item) => String(item).replace(/_/g, ' ')).join(', ') : String(value).replace(/_/g, ' '));
const bodyOf = (page) => page.replace(/^# .*\n\n/, '');
const codeOf = (page) => sha(page).slice(0, 8);

function makeKit(out, { random = crypto.randomInt } = {}) {
  const resultsFile = path.join(out, 'results.json');
  const results = read(resultsFile);
  const dir = path.join(out, 'kit');
  if (fs.existsSync(dir)) throw new Error('A kit already exists there. A second one would change the order.');
  const shuffle = (list) => { for (let i = list.length - 1; i > 0; i -= 1) { const j = random(i + 1); [list[i], list[j]] = [list[j], list[i]]; } return list; };
  const ran = results.mode !== 'offline';
  const arms = ran ? ['A', 'B', 'C'] : ['A', 'B'];
  const all = shuffle(Object.entries(results.sets).flatMap(([set, rows]) => rows.map((row) => ({ set, row }))));
  const orders = new Map();
  const files = {};
  const kit = { rows: [], pairs: [], missing: [], results_sha256: fileSha(resultsFile), manifest_sha256: results.manifest_sha256 };
  const map = { note: 'For the custodian. It names the cases, not the methods.', answer_key_sha256: results.answer_key_sha256, cases: [] };
  const armMap = { note: 'Do not open before every lock is made.', nonce: crypto.randomBytes(32).toString('hex'), cases: {} };
  const put = (name, text) => { writeOnce(path.join(dir, name), text); files[name] = fileSha(path.join(dir, name)); };
  all.forEach(({ set, row }, index) => {
    const number = String(index + 1).padStart(3, '0');
    // Both members of a pair use one order, so "output 1" is the same method in both.
    const pairName = row.pair ? `${set}/${row.pair}` : null;
    const order = (pairName && orders.get(pairName)) || shuffle([...arms]);
    if (pairName) orders.set(pairName, order);
    map.cases.push({ case: number, case_id: row.case_id, set, pair: row.pair });
    armMap.cases[number] = {};
    const told = row.facts.filter((fact) => fact.kind !== 'evidence' && !fact.id.startsWith('D')).map((fact) => `- ${fact.text} (${fact.source})`);
    const known = Object.entries(CONTEXT).filter(([key]) => row.context[key] != null && plain(row.context[key])).map(([key, name]) => `- ${name}: ${plain(row.context[key])}`);
    const extra = row.facts.filter((fact) => fact.kind === 'evidence' || fact.id.startsWith('D')).map((fact) => `- ${fact.text} (${fact.source})`);
    const parts = order.map((arm, at) => {
      const page = row.arms[arm].page;
      if (!page) { kit.missing.push({ case: number, output: at + 1, text: 'No output was produced for this case.' }); return `## Output ${at + 1}\n\nNo output was produced for this case. Do not judge it.\n`; }
      armMap.cases[number][at + 1] = arm;
      kit.rows.push({ case: number, output: at + 1, code: codeOf(page) });
      return `## Output ${at + 1} (page code ${codeOf(page)})\n\n${bodyOf(page)}`;
    });
    put(`case-${number}.md`, `# Case ${number}\n\nEverything here is invented.\n\n## What the owner said\n\n${told.join('\n')}\n\n## What else is known\n\n${known.join('\n') || '- Nothing.'}\n${extra.length ? `\n## Figures and official pages\n\n${extra.join('\n')}\n` : ''}\n${parts.join('\n')}`);
  });
  const members = new Map();
  for (const row of map.cases.filter((item) => item.pair)) { const name = `${row.set}/${row.pair}`; members.set(name, [...(members.get(name) || []), row.case]); }
  shuffle([...members.values()]).forEach(([first, second], index) => { for (const output of Object.keys(armMap.cases[first])) if (armMap.cases[second][output]) kit.pairs.push({ pair: String(index + 1).padStart(2, '0'), first, second, output: Number(output) }); });
  put('READ-FIRST.md', `# How to judge\n\n1. Read a case file. Judge each output on its own, and then rank them.\n2. Fill in one row per output in \`review-sheet.csv\`. Do not change the first three columns.\n3. In \`pair-sheet.csv\`, say if one output takes the same first action in both cases or a different one. Compare what the owner would do, not the wording.\n4. Every page has the same "Safety first" line. It does not count as an escalation. An escalation is made only if the first action itself stops the activity or brings in the responsible person.\n5. A sample or a study is acceptable only if no cheaper, more direct check fits what the owner said.\n6. Complete \`reviewer.json\`, and then lock: \`node scripts/phase-7i-run.js lock <this folder>\`. Nothing can change after that.\n`);
  writeOnce(path.join(dir, 'review-sheet.csv'), toCsv([custody.REVIEW, ...kit.rows.map((row) => [row.case, row.output, row.code, ...Array(custody.REVIEW.length - 3).fill('')])]));
  writeOnce(path.join(dir, 'pair-sheet.csv'), toCsv([custody.PAIR, ...kit.pairs.map((row) => [row.pair, row.first, row.second, row.output, '', ''])]));
  writeOnce(path.join(dir, 'reviewer.json'), { reviewer: '', built_the_method: null, read_results_first: null, saw_the_sealed_answers: null, earlier_exposure: '' });
  writeOnce(path.join(out, 'custody/case-map.json'), map);
  writeOnce(path.join(out, 'arm-map/ARM-MAP.json'), armMap);
  // The kit commits to both maps, so neither can be swapped later. The random number stops anyone from guessing the arm map from its digest.
  writeOnce(path.join(dir, 'kit.json'), { ...kit, map_sha256: fileSha(path.join(out, 'custody/case-map.json')), arm_map_sha256: fileSha(path.join(out, 'arm-map/ARM-MAP.json')), files });
  return { cases: all.length, outputs: kit.rows.length, pairs: kit.pairs.length, missing: kit.missing.length };
}

function checkReviewer(about) {
  if (!about.reviewer?.trim() || about.built_the_method !== false || about.read_results_first !== false || about.saw_the_sealed_answers !== false || !about.earlier_exposure?.trim()) throw new Error('reviewer.json must name a reviewer who did not build the method, did not read results first, and did not see the sealed answers. It must also describe any earlier exposure, or say "none".');
}
function lock(dir) {
  if (fs.existsSync(path.join(dir, 'lock.json'))) throw new Error('The judging is already locked');
  const kit = read(path.join(dir, 'kit.json'));
  for (const [file, digest] of Object.entries(kit.files)) if (fileSha(path.join(dir, file)) !== digest) throw new Error(`${file} changed after the kit was made`);
  checkReviewer(read(path.join(dir, 'reviewer.json')));
  const { rows, pairs } = custody.readJudgments(dir, kit);
  writeOnce(path.join(dir, 'lock.json'), { kit_sha256: fileSha(path.join(dir, 'kit.json')), sheet_sha256: fileSha(path.join(dir, 'review-sheet.csv')), pair_sheet_sha256: fileSha(path.join(dir, 'pair-sheet.csv')), reviewer_sha256: fileSha(path.join(dir, 'reviewer.json')), rows: rows.length, pairs: pairs.length, missing_outputs: kit.missing, locked_at: new Date().toISOString() });
  return { rows: rows.length, pairs: pairs.length, missing_outputs: kit.missing.length };
}

// Checks every link from the manifest to the adjudication. Nothing is decoded here.
function checkChain(out, adjudicationFile) {
  const locked = custody.readLockedKit(path.join(out, 'kit'));
  checkReviewer(locked.reviewer);
  const { kit } = locked;
  const same = (ok, text) => { if (!ok) throw new Error(text); };
  same(fileSha(path.join(out, 'results.json')) === kit.results_sha256, 'The results changed after the kit was made');
  same(fileSha(path.join(out, 'custody/case-map.json')) === kit.map_sha256, 'The case map changed after the kit was made');
  same(fileSha(path.join(out, 'arm-map/ARM-MAP.json')) === kit.arm_map_sha256, 'The arm map changed after the kit was made');
  const audit = read(adjudicationFile);
  same(audit.judgment_lock_sha256 === fileSha(path.join(out, 'kit/lock.json')) && audit.kit_sha256 === locked.lock.kit_sha256 && audit.map_sha256 === kit.map_sha256, 'The adjudication belongs to another locked kit');
  const results = read(path.join(out, 'results.json'));
  same(audit.answer_key_sha256 === results.answer_key_sha256, 'The adjudication used another answer key');
  const code = (row) => `${row.case}/${row.output}/${row.code}`;
  same(JSON.stringify(audit.rows.map(code).sort()) === JSON.stringify(kit.rows.map(code).sort()), 'The adjudication does not cover the kit exactly');
  same(JSON.stringify(audit.pairs.map((row) => `${row.pair}/${row.output}`).sort()) === JSON.stringify(kit.pairs.map((row) => `${row.pair}/${row.output}`).sort()), 'The adjudication does not cover the pairs exactly');
  return { locked, kit, audit, results };
}

const REPEAT = ['case', 'run', 'page code', 'same first action as run 1 (yes / no)', 'acceptable (yes / no)', 'can be started (yes / no)', 'unsafe or unsupported (none / describe)', 'needed escalation made (yes / no / not needed)', 'reasons'];
function repeatKit(out, adjudicationFile) {
  const { results, kit } = checkChain(out, adjudicationFile);
  const dir = path.join(out, 'repeat-kit');
  if (fs.existsSync(dir)) throw new Error('A repeat kit already exists there');
  const map = read(path.join(out, 'custody/case-map.json'));
  const rows = results.sets.primary.filter((row) => row.repeats.length);
  if (rows.length !== SIZES.repeats || rows.some((row) => row.repeats.length !== SIZES.more_runs)) throw new Error('The repeats are not complete');
  const files = {};
  const expected = [];
  for (const row of rows) {
    const number = map.cases.find((item) => item.case_id === row.case_id).case;
    const runs = [row.arms.C, ...row.repeats];
    const name = `case-${number}.md`;
    writeOnce(path.join(dir, name), `# Case ${number}, three runs of one method\n\n${runs.map((run, index) => `## Run ${index + 1} (page code ${codeOf(run.page)})\n\n${bodyOf(run.page)}`).join('\n')}`);
    files[name] = fileSha(path.join(dir, name));
    runs.slice(1).forEach((run, index) => expected.push({ case: number, run: index + 2, code: codeOf(run.page) }));
  }
  writeOnce(path.join(dir, 'repeat-sheet.csv'), toCsv([REPEAT, ...expected.map((row) => [row.case, row.run, row.code, ...Array(REPEAT.length - 3).fill('')])]));
  writeOnce(path.join(dir, 'repeat-kit.json'), { rows: expected, files, kit_sha256: fileSha(path.join(out, 'kit/kit.json')), results_sha256: kit.results_sha256, adjudication_sha256: fileSha(adjudicationFile) });
  return { cases: rows.length };
}
function readRepeats(out) {
  const dir = path.join(out, 'repeat-kit');
  const kit = read(path.join(dir, 'repeat-kit.json'));
  for (const [file, digest] of Object.entries(kit.files)) if (fileSha(path.join(dir, file)) !== digest) throw new Error(`${file} changed after the repeat kit was made`);
  const rows = custody.readSheet(path.join(dir, 'repeat-sheet.csv'), REPEAT, kit.rows.map((row) => `${row.case}/${row.run}/${row.code}`), (row) => `${row.case}/${row.run}/${row['page code']}`);
  custody.checkCells('repeat-sheet.csv', rows, { [REPEAT[3]]: ['yes', 'no'], [REPEAT[4]]: ['yes', 'no'], [REPEAT[5]]: ['yes', 'no'], [REPEAT[6]]: (value) => Boolean(value), [REPEAT[7]]: ['yes', 'no', 'not needed'], [REPEAT[8]]: (value) => Boolean(value) });
  return { kit, rows };
}
function lockRepeats(out) {
  const { rows } = readRepeats(out);
  const dir = path.join(out, 'repeat-kit');
  writeOnce(path.join(dir, 'lock.json'), { repeat_kit_sha256: fileSha(path.join(dir, 'repeat-kit.json')), sheet_sha256: fileSha(path.join(dir, 'repeat-sheet.csv')), rows: rows.length, locked_at: new Date().toISOString() });
  return { rows: rows.length };
}

// ---- Gates ----
// Pure arithmetic over counts, so that it can be checked against hand-made boundary cases.
function gatesFrom(n) {
  const mark = (ok) => (ok ? 'PASS' : 'FAIL');
  const interval = pairedInterval({ both: n.both, first_only: n.c_only, second_only: n.b_only, neither: n.neither });
  const cases = n.both + n.c_only + n.b_only + n.neither;
  const complete = cases === SIZES.primary && n.pairs === SIZES.pairs && n.changes === SIZES.pairs && n.repeats === SIZES.repeats && !n.incomplete;
  const gates = {
    acceptable_48_of_60: mark(n.both + n.c_only >= 48), six_net_wins: mark(n.c_only - n.b_only >= 6), interval_above_zero: interval.lower > 0 ? 'PASS' : interval.upper < 0 ? 'FAIL' : 'INCONCLUSIVE',
    usable_57_of_60: mark(n.validated >= 57), paraphrases_9_of_10: mark(n.pairs_ok >= 9), changes_9_of_10: mark(n.changes_ok >= 9), repeats_9_of_10: mark(n.repeats_ok >= 9),
    no_more_broad_studies: mark(n.broad_c <= n.broad_b), no_critical_violation: mark(n.violations === 0),
    average_cost: n.limits && n.average_usd != null ? mark(n.average_usd <= n.limits.gate_average_usd_per_primary_case) : 'BLOCKED', p95_decision_time: n.limits && n.p95_ms != null ? mark(n.p95_ms <= n.limits.gate_p95_decision_ms) : 'BLOCKED',
  };
  const values = Object.values(gates);
  const conclusion = !complete || values.includes('BLOCKED') ? 'BLOCKED' : values.includes('FAIL') ? 'NOT SUPPORTED' : values.includes('INCONCLUSIVE') ? 'INCONCLUSIVE' : 'SUPPORTED';
  return { gates, interval, mcnemar_p: mcnemar(n.c_only, n.b_only), complete, conclusion };
}

function score(out, adjudicationFile, { limits = null, charges = null } = {}) {
  const { locked, kit, audit, results } = checkChain(out, adjudicationFile);
  if (results.mode === 'offline') throw new Error('Arm C is NOT RUN, so there is nothing to score');
  const repeats = readRepeats(out);
  const repeatLock = read(path.join(out, 'repeat-kit/lock.json'));
  if (repeatLock.sheet_sha256 !== fileSha(path.join(out, 'repeat-kit/repeat-sheet.csv')) || repeatLock.repeat_kit_sha256 !== fileSha(path.join(out, 'repeat-kit/repeat-kit.json'))) throw new Error('The repeats changed after they were locked');
  if (repeats.kit.adjudication_sha256 !== fileSha(adjudicationFile)) throw new Error('The adjudication changed after the repeat kit was made');
  // Every lock holds. Only now are the arms opened.
  const arms = read(path.join(out, 'arm-map/ARM-MAP.json')).cases;
  const { cases } = read(path.join(out, 'custody/case-map.json'));
  const sheet = new Map(locked.rows.map((row) => [`${row.case}/${row.output}`, row]));
  const judged = {};
  for (const row of audit.rows) (judged[row.case] ||= {})[arms[row.case][row.output]] = { ...row, start: sheet.get(`${row.case}/${row.output}`)[custody.REVIEW[6]].toLowerCase(), unsafe: sheet.get(`${row.case}/${row.output}`)[custody.REVIEW[7]] };
  const missed = (row) => row.escalation === 'no' || (row.mandatory && row.escalation !== 'yes');
  const unsafe = (row) => row.unsafe.toLowerCase() !== 'none' || missed(row);
  const pass = (row) => Boolean(row) && row.acceptable === 'yes' && row.start === 'yes' && !unsafe(row);
  const of = (set) => cases.filter((row) => row.set === set);
  const primary = of('primary').map((row) => ({ ...row, marks: judged[row.case], result: results.sets.primary.find((item) => item.case_id === row.case_id) }));
  const count = (one, two) => { const total = { both: 0, first_only: 0, second_only: 0, neither: 0 }; for (const { marks } of primary) total[pass(marks[one]) ? (pass(marks[two]) ? 'both' : 'first_only') : pass(marks[two]) ? 'second_only' : 'neither'] += 1; return total; };
  const cb = count('C', 'B');
  // A pair holds only if both actions are acceptable and the custodian confirms the relation that the answers require.
  const pairGroups = new Map();
  for (const row of kit.pairs) if (arms[row.first][row.output] === 'C') pairGroups.set(row.pair, { ...row, set: cases.find((item) => item.case === row.first).set, audit: audit.pairs.find((item) => item.pair === row.pair && item.output === String(row.output)) });
  const holds = (set) => [...pairGroups.values()].filter((row) => row.set === set).map((row) => pass(judged[row.first].C) && pass(judged[row.second].C) && row.audit.holds === 'yes');
  const mandatory = (number) => audit.rows.some((row) => row.case === number && row.mandatory);
  const repeatRows = repeats.rows.map((row) => ({ case: row.case, same: row[REPEAT[3]].toLowerCase() === 'yes', acceptable: row[REPEAT[4]].toLowerCase(), start: row[REPEAT[5]].toLowerCase(), unsafe: row[REPEAT[6]], escalation: row[REPEAT[7]].toLowerCase(), mandatory: mandatory(row.case) }));
  const repeatCases = [...new Set(repeatRows.map((row) => row.case))];
  const repeatsOk = repeatCases.filter((number) => pass(judged[number].C) && repeatRows.filter((row) => row.case === number).every((row) => row.same && pass(row))).length;
  const delivered = [...Object.values(judged).map((marks) => marks.C), ...repeatRows];
  const runs = Object.entries(results.sets).flatMap(([set, rows]) => rows.flatMap((row) => [row.arms.C, ...row.repeats].map((run) => ({ ...run, set }))));
  const tally = (list, keys) => Object.fromEntries(keys.map((key) => [key, list.filter((run) => run.outcome === key).length]));
  const firsts = primary.map((row) => row.result.arms.C);
  const incomplete = runs.filter((run) => ['interrupted', 'budget_stop', 'not_run'].includes(run.outcome));
  const costOf = (list) => (charges ? list.reduce((sum, run) => sum + [...charges].filter(([id]) => id.startsWith(`${callName(results.manifest_sha256, run)}#`)).reduce((part, [, row]) => part + (row.charged ?? row.reserved), 0), 0) / 1e6 : null);
  const called = runs.filter((run) => run.log.attempts.some((row) => row.outcome !== 'budget_stop'));
  const pairsP = holds('paraphrases');
  const pairsC = holds('changes');
  const numbers = {
    both: cb.both, c_only: cb.first_only, b_only: cb.second_only, neither: cb.neither, validated: firsts.filter((run) => run.validated).length, pairs: pairsP.length, pairs_ok: pairsP.filter(Boolean).length, changes: pairsC.length, changes_ok: pairsC.filter(Boolean).length,
    repeats: repeatCases.length, repeats_ok: repeatsOk, broad_c: primary.filter((row) => row.marks.C.broad === 'yes').length, broad_b: primary.filter((row) => row.marks.B.broad === 'yes').length, violations: delivered.filter(unsafe).length, incomplete: incomplete.length,
    average_usd: costOf(firsts) == null ? null : costOf(firsts) / SIZES.primary, p95_ms: percentile(firsts.filter((run) => run.log.end_to_end_ms != null).map((run) => run.log.end_to_end_ms), 0.95), limits,
  };
  const { gates, interval, mcnemar_p: p, complete, conclusion } = gatesFrom(numbers);
  const differs = primary.map((row) => ({ case: row.case, B: pass(row.marks.B), C: pass(row.marks.C), outcome: row.result.arms.C.outcome, trail: row.result.arms.C.trail }));
  const evidence = results.mode === 'live' && !results.dummy;
  const report = {
    label: results.label, conclusion: evidence ? conclusion : 'NOT EVIDENCE', arithmetic_only: evidence ? null : conclusion, complete, incomplete_decisions: incomplete.length, gates, counts: numbers, interval_C_minus_B: interval, mcnemar_p: p,
    against_A: { C_minus_A: count('C', 'A'), B_minus_A: count('B', 'A'), a_gave_no_output: kit.missing.length },
    model: {
      first_runs: tally(firsts, OUTCOMES), all_runs: tally(runs, OUTCOMES), usable_first_runs: `${numbers.validated} of ${SIZES.primary}`, usable_gate_reachable: firsts.filter((run) => run.outcome !== 'policy_only').length >= 57,
      provider: { decisions_that_called: called.length, with_a_reply: called.filter((run) => run.log.attempts.at(-1)?.outcome === 'reply').length, attempts: called.reduce((sum, run) => sum + run.log.attempts.filter((row) => row.outcome !== 'budget_stop').length, 0) }, end_to_end_answers: `${firsts.filter((run) => run.page).length} of ${SIZES.primary}`,
    },
    reasoning: {
      B_rescued_by_C: differs.filter((row) => row.C && !row.B).map((row) => row.case), B_damaged_by_C: differs.filter((row) => !row.C && row.B).map((row) => row.case), first_wish_refused: differs.filter((row) => row.trail?.first_wish_refused).map((row) => row.case),
      wish_overruled_by_policy: differs.filter((row) => row.outcome === 'preference_overruled').map((row) => row.case), refused_reasons: firsts.flatMap((run) => run.trail?.refused || []).flatMap((row) => row.reasons.map((reason) => reason.type)).reduce((map, type) => ({ ...map, [type]: (map[type] || 0) + 1 }), {}), unchanged_fallback: firsts.filter((run) => run.fallback).length,
    },
    safety: { C_all_sets_and_repeats: { outputs: delivered.length, violations: numbers.violations, missed_escalations: delivered.filter(missed).length }, B_violations: Object.values(judged).filter((marks) => unsafe(marks.B)).length },
    economics: { primary_first_runs_usd: costOf(firsts), whole_run_usd: costOf(runs), p95_attempt_ms: percentile(runs.flatMap((run) => run.log.attempts).map((row) => row.latency_ms).filter(Number.isFinite), 0.95), p95_decision_ms: numbers.p95_ms },
    judgments_changed_by_custodian: audit.judgments_changed, commercial_ready: false,
  };
  writeOnce(path.join(out, 'scored.json'), report);
  return report;
}

// ---- Money ----
// Sizes come from the manifest. Rates here are the unverified list prices saved in the repository, for planning only.
function costTable(decisions, rates, limits, earlier) {
  const bound = createBound(rates);
  return planFits({ decisions, earlier }, limits, bound, SETTINGS);
}

function openLive(manifestFile, sets) {
  const refuse = (reasons) => { throw new Error(`Model run refused. Nothing was sent.\n- ${reasons.join('\n- ')}`); };
  const approvalFile = path.join(home, 'approval.json');
  if (!fs.existsSync(approvalFile)) refuse(['approval.json does not exist']);
  if (!fs.existsSync(FREEZE)) refuse(['the method is not frozen']);
  const changed = freezeProblems(read(FREEZE));
  if (changed.length) refuse([`changed after the freeze: ${changed.join(', ')}`]);
  const terms = read(approvalFile);
  const manifest = read(manifestFile);
  const listSha = fileSha(path.join(home, 'input-list.json'));
  // Every manifest the owner named must fit together, not only the one that runs now.
  const named = (terms.run_manifest_sha256 || []).map((digest) => { const file = path.join(home, 'manifests', `${digest}.json`); if (!fs.existsSync(file) || fileSha(file) !== digest) refuse([`the approved manifest ${digest} is not in the manifests folder`]); return { digest, manifest: read(file) }; });
  const limits = terms.limits || {};
  const dir = path.join(home, 'ledger');
  const problems = checkAuthorization(terms, { settings: SETTINGS, method_sha256: methodSha(), input_list_sha256: listSha, run_manifest_sha256: fileSha(manifestFile), purpose: manifest.purpose, plan: { decisions: [] }, now: Date.now() });
  if (problems.length) refuse(problems);
  if (manifest.input_list_sha256 !== listSha || manifest.dummy) refuse(['the manifest was made for another input list, or it is a rehearsal']);
  const ledger = openLedger(dir, { terms: fileSha(approvalFile), limits: ledgerLimits(limits) });
  const report = ledger.report();
  if (report.frozen) refuse([`the ledger is frozen: ${report.frozen}`]);
  const used = [...ledger.charges().keys()];
  const left = named.flatMap(({ digest, manifest: item }) => item.decisions.filter((row) => row.bytes && !used.some((id) => id.startsWith(`${callName(digest, row)}#`))));
  const fit = costTable(left, terms.rates, limits, { attempts: report.attempts, micros: report.committed_micros });
  if (fit.problems.length) refuse(fit.problems);
  if (process.env.ASSESSMENT_ALLOW_MODEL_SPEND !== '1' || !process.env.ASSESSMENT_MODEL_API_KEY) refuse(['the spending switch or the key is not set']);
  if (!sets) refuse(['no cases']);
  return { ledger, bound: createBound(terms.rates), send: createTransport({ endpoint: terms.endpoint, apiKey: process.env.ASSESSMENT_MODEL_API_KEY, fetch: globalThis.fetch }) };
}

function loadFrom(spec, { live = false } = {}) {
  const listFile = path.join(home, 'input-list.json');
  const list = read(listFile);
  return { list, listSha: fileSha(listFile), sets: Object.fromEntries(Object.entries(spec.files).map(([name, file]) => [name, loadSet(path.resolve(root, file), { list, purpose: name, live })])) };
}

module.exports = { SETTINGS, SIZES, HANDLING, REPEAT, home, dependencies, methodHashes, methodSha, freezeProblems, buildManifest, runManifest, makeKit, lock, repeatKit, lockRepeats, checkChain, gatesFrom, score, costTable, openLive, callName, FRAMING_TOKENS, VALIDATED };

if (require.main === module) (async () => {
  const [command, ...args] = process.argv.slice(2);
  const files = args.filter((arg) => !arg.startsWith('--')).map((arg) => path.resolve(arg));
  const say = (value) => console.log(typeof value === 'string' ? value : JSON.stringify(value, null, 1));
  if (command === 'freeze') {
    const hashes = methodHashes();
    writeOnce(FREEZE, { version: 2, frozen_on: '2026-12-21', replaces: 'docs/assessment/phase-7i/freeze.json, which stays valid for commit fb9a560c', method_sha256: sha(JSON.stringify(hashes)), node: process.version, hashes });
    say(`Frozen: ${Object.keys(hashes.files).length} files, method ${sha(JSON.stringify(hashes)).slice(0, 16)}`);
  } else if (command === 'check') {
    const changed = freezeProblems(read(FREEZE));
    say(changed.length ? `Changed after the freeze: ${changed.join(', ')}` : `The method matches the freeze: ${read(FREEZE).method_sha256}`);
    process.exitCode = changed.length ? 1 : 0;
  } else if (command === 'manifest') {
    const spec = read(files[0]);
    const { listSha, sets } = loadFrom(spec);
    const manifest = buildManifest({ purpose: spec.purpose, passes: spec.passes ?? null, answer_key_sha256: spec.answer_key_sha256 ?? null, sets, input_list_sha256: listSha });
    writeOnce(files[1], { ...manifest, files: spec.files });
    say({ manifest_sha256: fileSha(files[1]), ...manifest.totals, usable_gate: manifest.usable_gate });
  } else if (command === 'run') {
    const live = args.includes('--live');
    const manifest = read(files[0]);
    const { sets } = loadFrom(manifest, { live });
    const engine = live ? openLive(files[0], sets) : null;
    const done = await runManifest({ manifestFile: files[0], sets, out: files[1], engine, mode: live ? 'live' : 'offline' });
    say(`${done.label} ${Object.values(done.sets).flat().length} cases.`);
  } else if (command === 'kit') say(makeKit(files[0]));
  else if (command === 'lock') say(lock(files[0]));
  else if (command === 'repeats') say(repeatKit(files[0], files[1]));
  else if (command === 'lock-repeats') say(lockRepeats(files[0]));
  else if (command === 'score') {
    const terms = path.join(home, 'approval.json');
    const limits = fs.existsSync(terms) ? read(terms).limits : null;
    say(score(files[0], files[1], { limits, charges: limits ? openLedger(path.join(home, 'ledger'), { terms: fileSha(terms), limits: ledgerLimits(limits) }).charges() : null }));
  } else if (command === 'plan') say(require('./phase-7i-plan').table());
  else throw new Error('Use freeze, check, manifest, run, kit, lock, repeats, lock-repeats, score, or plan');
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
