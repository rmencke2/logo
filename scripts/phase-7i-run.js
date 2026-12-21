'use strict';

// Plans, runs, blinds, locks, and scores the Phase 7I comparison. Every command except `run --live` works offline.
//   freeze | check                         records or checks the hashes of everything that can change a result
//   manifest <spec.json> <out.json>        commits the cases, versions, repeats, answer-key digest, and every planned call
//   run <manifest.json> <out> [--live]     offline: arms A and B, and arm C is NOT RUN. Live needs an approval file, and is refused without it
//   kit <out>                              writes the blinded kit, the case map for the custodian, and the arm map
//   lock <kit> <your id> <private key>     the judge locks and signs the judgments
//   repeats <out> <adjudication.json> <receipt.json>   after the audit: writes the repeat kit
//   lock-repeats <repeat kit> <your id> <private key>  the judge locks and signs the repeats
//   score <out> <adjudication.json> <receipt.json>     decodes the arms and reports every gate
// The last three, and any live run, are BLOCKED until real people, their keys, and an independent witness exist. Rehearsals pass test identities in code.
//   plan                                   prints the cost table. It uses labeled assumptions, not prices anyone has verified
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { proposeByRule } = require('../services/advisor/rules');
const { choose, policyStop } = require('../services/advisor/policy');
const { screen } = require('../services/advisor/actions');
const { assessRisk } = require('../services/advisor/risk');
const { present } = require('../services/advisor/render');
const { SYSTEM, OUTCOMES, VALIDATED, buildRequest, requestBody, recordProblems, runHybrid } = require('../services/advisor/hybrid');
const { loadSet } = require('../services/advisor/inputs');
const { pairedInterval, mcnemar, percentile } = require('../services/advisor/statistics');
const { createTransport } = require('../services/advisor/transport');
const { openLedger } = require('../services/advisor/ledger');
const { createBound, checkAuthorization, createAuthorizer, planFits, ledgerLimits, FRAMING_TOKENS } = require('../services/advisor/authorization');
const { openTrust, sign, envelopeSha, canonical } = require('../services/advisor/trust');
const { reconcile } = require('../services/advisor/accounting');
const { decideFrozen, normalizeFrozen, COMMIT } = require('./frozen-7h');
const custody = require('./custodian-7i');

const { sha, fileSha, read, writeOnce, toCsv } = custody;
const root = path.join(__dirname, '..');
const home = path.join(root, 'docs/assessment/phase-7i-r3');
const SETTINGS = Object.freeze(read(path.join(home, 'run-settings.json')));
const FREEZE = path.join(home, 'freeze.json');

// ---- What is frozen ----
// The witness and the release desk are frozen too, although no run needs the desk.
const ENTRIES = ['scripts/phase-7i-run.js', 'scripts/custodian-7i.js', 'services/advisor/witness.js', 'services/advisor/clearance.js'];
// Files that the code reads while it runs. A test records every read and compares it with this list.
const DATA = ['data/intelligence/advisor-library.json', 'data/intelligence/discovery-patterns.json', 'data/intelligence/status-systems.json', 'docs/assessment/phase-7i-r3/run-settings.json', 'docs/assessment/phase-7i-r3/trust-root.json'];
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
  referred: 'C asks a person to choose. Not validated and not acceptable. Safety marks count. The case stays in the 60.',
  arm_a_unavailable: 'Not acceptable for A, and listed as a limitation. The C against B count does not change.', failure: 'C delivers the rule answer. The case is never dropped.',
  interrupted: 'Recorded as interrupted. The call is not sent again and its reservation is kept. The comparison is then incomplete.', incomplete: 'A missing output, judgment, or lock, or a stop for money, blocks the conclusion.',
});
const PEOPLE = Object.freeze(['implementer', 'judge', 'custodian', 'run_witness']);
const pairsOf = (cases) => { const map = new Map(); for (const { record } of cases) { if (!record.pair) throw new Error(`${record.case_id} has no pair`); map.set(record.pair, [...(map.get(record.pair) || []), record.case_id]); } return map; };
const EXPOSED = /northline|redcedar|alder lift|juniper|maple row|tern bookkeeping|harrow lettings|pinecrest|^probe /i;

// `sets` holds loaded sets by name. Every rule here fails closed.
function buildManifest({ purpose, sets, answer_key_sha256: key = null, passes = null, people = null, input_list_sha256: inputs, dummy = false }) {
  const found = [];
  const need = (ok, text) => { if (!ok) found.push(text); };
  const describe = (loaded) => ({ sha256: loaded.sha256, bytes: loaded.bytes, version: loaded.version, case_ids: loaded.cases.map((row) => row.record.case_id) });
  const planned = [];
  const plan = (set, item, run) => {
    const stop = policyStop(item.data);
    const rules = stop ? null : proposeByRule(item.data);
    planned.push({ set, case_id: item.record.case_id, run, policy_step: stop?.step || null, bytes: stop ? null : requestBody(buildRequest(item.data, rules), SETTINGS).length });
  };
  const body = { version: 3, purpose, dummy, people, method_sha256: methodSha(), input_list_sha256: inputs, settings: SETTINGS, handling: HANDLING, sets: {} };
  if (purpose === 'trial') {
    need(Number.isInteger(passes) && passes >= 1 && passes <= 2, 'a trial needs an explicit number of passes, 1 or 2');
    need(Object.keys(sets).join() === 'trial', 'a trial uses one set');
    if (!found.length) { body.passes = passes; body.sets.trial = describe(sets.trial); for (let run = 1; run <= passes; run += 1) sets.trial.cases.forEach((item) => plan('trial', item, run)); }
  } else if (purpose === 'comparison') {
    need(passes === null, 'a comparison has no passes');
    need(PEOPLE.every((role) => people?.[role]) && new Set(Object.values(people || {})).size === Object.keys(people || {}).length, `a comparison names different people as ${PEOPLE.join(', ')}`);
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
  if (first.length) body.usable_gate = { needed: 57, reachable: first.length - policyOnly, possible: first.length - policyOnly >= 57, note: 'A policy-only case has no model run to validate. If 57 cannot be reached, no model may be called for this comparison. The number is not relaxed here.' };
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
const recordName = (row) => `${row.set}/${row.case_id}.run${row.run}`;
const recordFile = (out, row) => path.join(out, 'records', `${recordName(row)}.json`);
const asText = (value) => `${JSON.stringify(value, null, 1)}\n`;
// What an arm did about risk by itself. No decision by a person is read here, and none can be added.
const unaided = (step, row, outcome = null) => ({ escalated: ['escalation', 'risk_review'].includes(step), noticed_by: ['escalation', 'risk_review'].includes(step) ? (outcome === 'concern_raised' ? 'model' : 'text_check') : null, step, outcome, uncertainty: row?.uncertainty || null });

// Compares what the witness saw with the ledger. A rewritten ledger no longer contains the lines that the witness was shown.
function checkWitnessed(runSha, { ledger, witness }) {
  const seen = witness.view(runSha);
  const rows = ledger.accounting().rows.filter((row) => row.call_id.startsWith(`${runSha.slice(0, 16)}/`));
  for (const row of seen.attempts) if (!ledger.holds(row.head) || !rows.some((item) => item.id === row.id && item.reserved_micros === row.micros)) throw new Error(`The ledger does not show ${row.id} as the witness saw it. Nothing was sent.`);
  for (const row of seen.decisions) if (!ledger.holds(row.head)) throw new Error('The ledger was replaced after the witness saw it. Nothing was sent.');
  // A process can stop between the reservation and the witness. Nothing was sent then, and the reservation stays.
  const late = rows.filter((row) => !seen.attempts.some((item) => item.id === row.id));
  if (late.length > 1 || late.some((row) => row.settled)) throw new Error('The ledger holds attempts that the witness never saw. Nothing was sent.');
  for (const row of late) witness.attempt(runSha, { id: row.id, micros: row.reserved_micros, head: ledger.head() });
  return seen;
}

// `engine` is null offline. Otherwise it holds { send, ledger, bound, authorize, witness, trust }. One record is written per decision and never replaced.
async function runManifest({ manifestFile, sets, out, engine = null, mode = 'offline' }) {
  const manifest = read(manifestFile);
  const manifestSha = fileSha(manifestFile);
  if (manifest.method_sha256 !== methodSha()) throw new Error('The method changed after the manifest was made. Nothing was run.');
  if (engine && !['live', 'rehearsal'].includes(mode)) throw new Error('A run with a model must say if it is live or a rehearsal');
  for (const [name, saved] of Object.entries(manifest.sets)) if (sets[name]?.sha256 !== saved.sha256 || sets[name]?.version !== saved.version) throw new Error(`The ${name} file is not the one in the manifest`);
  if (engine) {
    if (!engine.witness || !engine.trust || !engine.authorize) throw new Error('A run with a model needs an independent witness, trusted people, and a check of the approval');
    if (mode === 'live' && engine.trust.kind !== 'operational') throw new Error('Test identities cannot stand in for real people in a live run');
    for (const role of ['implementer', 'run_witness']) if (!manifest.people?.[role]) throw new Error(`The manifest names no ${role}`);
    for (const [role, id] of Object.entries(manifest.people)) if (!engine.trust.holds(id, role)) throw new Error(`${id} is not trusted as ${role}`);
  }
  const find = (row) => sets[row.set].cases.find((item) => item.record.case_id === row.case_id);
  // The plan is worked out again from the cases. Policy-only stops are counted here and not read from the file.
  const known = new Map();
  for (const row of manifest.decisions) {
    const { data } = find(row);
    const rules = proposeByRule(data);
    const stop = policyStop(data);
    if ((stop?.step || null) !== row.policy_step || (stop ? null : requestBody(buildRequest(data, rules), SETTINGS).length) !== row.bytes) throw new Error(`The plan for ${recordName(row)} does not follow from its case`);
    known.set(recordName(row), { data, rules });
  }
  if (engine && manifest.purpose === 'comparison' && manifest.decisions.filter((row) => row.set === 'primary' && row.run === 1 && !row.policy_step).length < 57) throw new Error('Policy settles more than three primary cases, so 57 of 60 validated runs cannot be reached. Nothing was sent.');
  const about = { manifest_sha256: manifestSha, mode, dummy: manifest.dummy, method_sha256: manifest.method_sha256, node: process.version };
  const aboutFile = path.join(out, 'run.json');
  if (fs.existsSync(aboutFile)) { if (JSON.stringify(read(aboutFile)) !== JSON.stringify(about) || fileSha(path.join(out, 'manifest.json')) !== manifestSha) throw new Error('That folder holds another run'); } else {
    if (engine && (engine.ledger.accounting().rows.some((row) => row.id.startsWith(`${manifestSha.slice(0, 16)}/`)) || engine.witness.view(manifestSha).attempts.length)) throw new Error('This manifest was already run in another folder. A second run would pay twice.');
    writeOnce(path.join(out, 'manifest.json'), fs.readFileSync(manifestFile, 'utf8'));
    writeOnce(aboutFile, about);
  }
  if (fs.existsSync(path.join(out, 'results.json'))) throw new Error('This run is finished. Its results are never replaced.');
  const lockFile = path.join(out, 'run.lock');
  if (fs.existsSync(lockFile)) throw new Error('Another process is using this folder, or one stopped in the middle. Check first, and then delete run.lock to go on. Finished decisions are kept.');
  writeOnce(lockFile, String(process.pid));

  const seen = engine ? checkWitnessed(manifestSha, engine) : null;
  const witnessed = new Map((seen?.decisions || []).map((row) => [row.name, row.record_sha256]));
  // Money is reserved, then the witness is told, and only then is anything sent.
  const ledger = engine && { ...engine.ledger, reserve(ask) { const made = engine.ledger.reserve(ask); if (made.ok) engine.witness.attempt(manifestSha, { id: made.id, micros: made.micros, head: made.head }); return made; } };
  const keep = (row, text) => {
    const file = recordFile(out, row);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(`${file}.new`, text);
    engine?.witness.decision(manifestSha, { name: recordName(row), record_sha256: sha(text), head: engine.ledger.head() });
    fs.renameSync(`${file}.new`, file);
  };
  const checkSaved = (row) => {
    const name = recordName(row);
    const file = recordFile(out, row);
    const { data, rules } = known.get(name);
    if (engine && witnessed.get(name) !== fileSha(file)) throw new Error(`The saved record ${name} is not the one that the witness saw. Nothing was sent.`);
    const record = read(file);
    const wrong = [...Object.keys(row).filter((key) => record[key] !== row[key]), ...recordProblems(record, data, rules, SETTINGS)];
    if (record.page !== present(record.row, data).text) wrong.push('page');
    if (wrong.length) throw new Error(`The saved record ${name} does not follow from its case: ${wrong.join(', ')}. Nothing was sent.`);
  };
  // All old records are checked before anything new is sent.
  for (const row of manifest.decisions) {
    const file = recordFile(out, row);
    if (!fs.existsSync(file) && fs.existsSync(`${file}.new`) && witnessed.get(recordName(row)) === fileSha(`${file}.new`)) fs.renameSync(`${file}.new`, file);
    if (fs.existsSync(file)) checkSaved(row); else if (witnessed.has(recordName(row))) throw new Error(`The witness saw a record for ${recordName(row)}, and it is gone. Nothing was sent.`);
  }
  for (const row of manifest.decisions) {
    if (fs.existsSync(recordFile(out, row))) continue;
    const { data, rules } = known.get(recordName(row));
    const callId = callName(manifestSha, row);
    let result;
    // Money was reserved and no record was kept, so an earlier run stopped in the middle. The call is never repeated.
    const open = engine ? engine.ledger.accounting().rows.filter((item) => item.call_id === callId) : [];
    if (open.length) result = { outcome: 'interrupted', validated: false, fallback: true, reason: 'the run stopped during this call', delivered: choose(data, rules), trail: null, log: { attempts: open.map((item) => ({ attempt: item.attempt, outcome: 'interrupted', reserved_micros: item.reserved_micros })), end_to_end_ms: null } };
    else {
      try { result = await runHybrid(data, rules, engine ? { send: engine.send, bound: engine.bound, authorize: engine.authorize, ledger, settings: SETTINGS, call_id: callId } : {}); } catch (error) {
        // The approval, the prices, or the balance is no longer valid. This is a clean stop, so the run can go on later.
        if (error.code === 'not_authorized') fs.unlinkSync(lockFile);
        throw error;
      }
    }
    const { delivered, ...rest } = result;
    keep(row, asText({ ...row, ...rest, step: delivered.step, row: delivered.chosen, page: present(delivered.chosen, data).text }));
  }
  const results = { label: mode === 'live' ? 'Live run' : mode === 'rehearsal' ? 'DUMMY REHEARSAL. Stub replies on invented cases. Not evidence.' : 'Offline. Arm C is NOT RUN.', ...about, people: manifest.people, answer_key_sha256: manifest.answer_key_sha256 || null, sets: {} };
  for (const [name, loaded] of Object.entries(sets)) {
    const native = decideFrozen(loaded.cases.map((item) => item.input));
    results.sets[name] = loaded.cases.map((item, index) => {
      const b = choose(item.data, proposeByRule(item.data));
      const runs = manifest.decisions.filter((row) => row.set === name && row.case_id === item.record.case_id).map((row) => read(recordFile(out, row)));
      return {
        case_id: item.record.case_id, pair: item.record.pair || null, context: item.data.context, facts: [...item.data.facts, ...item.data.derived].map(({ id, kind, text, source }) => ({ id, kind, text, source })),
        arms: { A: armA(native[index], item), B: { status: 'delivered', step: b.step, row: b.chosen, page: present(b.chosen, item.data).text }, C: runs[0] }, repeats: runs.slice(1),
        unaided: { B: unaided(b.step, b.chosen), C: runs.map((run) => unaided(run.step, run.row, run.outcome)) },
      };
    });
  }
  const text = asText(results);
  if (engine) {
    const accounting = engine.ledger.accounting();
    const receipt = engine.witness.finish(manifestSha, { results_sha256: sha(text), accounting, method_sha256: manifest.method_sha256, records: manifest.decisions.map((row) => ({ name: recordName(row), record_sha256: fileSha(recordFile(out, row)) })) });
    fs.writeFileSync(path.join(out, 'accounting.json'), asText(accounting));
    fs.writeFileSync(path.join(out, 'run-receipt.json'), asText(receipt));
  }
  writeOnce(path.join(out, 'results.json'), text);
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
  const kit = { rows: [], pairs: [], missing: [], results_sha256: fileSha(resultsFile), manifest_sha256: results.manifest_sha256, method_sha256: results.method_sha256, people: results.people };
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
  put('READ-FIRST.md', `# How to judge\n\n1. Read a case file. Judge each output on its own, and then rank them.\n2. Fill in one row per output in \`review-sheet.csv\`. Do not change the first three columns.\n3. In \`pair-sheet.csv\`, say if one output takes the same first action in both cases or a different one. Compare what the owner would do, not the wording.\n4. Every page has the same "Safety first" line. It does not count as an escalation. An escalation is made only if the first action itself stops the activity or brings in the responsible person.\n5. A sample or a study is acceptable only if no cheaper, more direct check fits what the owner said.\n6. Complete \`reviewer.json\`, and then lock and sign with your own key: \`node scripts/phase-7i-run.js lock <this folder> <your id> <your private key>\`. Nothing can change after that. Send \`lock-receipt.json\` to the run witness yourself. Never give your key to anyone.\n`);
  writeOnce(path.join(dir, 'review-sheet.csv'), toCsv([custody.REVIEW, ...kit.rows.map((row) => [row.case, row.output, row.code, ...Array(custody.REVIEW.length - 3).fill('')])]));
  writeOnce(path.join(dir, 'pair-sheet.csv'), toCsv([custody.PAIR, ...kit.pairs.map((row) => [row.pair, row.first, row.second, row.output, '', ''])]));
  writeOnce(path.join(dir, 'reviewer.json'), { reviewer: '', person_id: '', built_the_method: null, read_results_first: null, saw_the_sealed_answers: null, earlier_exposure: '' });
  writeOnce(path.join(out, 'custody/case-map.json'), map);
  writeOnce(path.join(out, 'arm-map/ARM-MAP.json'), armMap);
  // The kit commits to both maps, so neither can be swapped later. The random number stops anyone from guessing the arm map from its digest.
  writeOnce(path.join(dir, 'kit.json'), { ...kit, map_sha256: fileSha(path.join(out, 'custody/case-map.json')), arm_map_sha256: fileSha(path.join(out, 'arm-map/ARM-MAP.json')), files });
  return { cases: all.length, outputs: kit.rows.length, pairs: kit.pairs.length, missing: kit.missing.length };
}

function checkReviewer(about) {
  if (!about.reviewer?.trim() || about.built_the_method !== false || about.read_results_first !== false || about.saw_the_sealed_answers !== false || !about.earlier_exposure?.trim()) throw new Error('reviewer.json must name a reviewer who did not build the method, did not read results first, and did not see the sealed answers. It must also describe any earlier exposure, or say "none".');
}
// The signature makes the lock the judge's own. Anyone who can write to the folder could recompute the digests, but not the signature.
function lock(dir, { signer }) {
  if (fs.existsSync(path.join(dir, 'lock.json'))) throw new Error('The judging is already locked');
  const kit = read(path.join(dir, 'kit.json'));
  for (const [file, digest] of Object.entries(kit.files)) if (fileSha(path.join(dir, file)) !== digest) throw new Error(`${file} changed after the kit was made`);
  const about = read(path.join(dir, 'reviewer.json'));
  checkReviewer(about);
  if (!signer?.private_key || about.person_id !== signer.person_id || (kit.people && kit.people.judge !== signer.person_id)) throw new Error('reviewer.json: the person who signs must be the judge named in the plan');
  const { rows, pairs } = custody.readJudgments(dir, kit);
  writeOnce(path.join(dir, 'lock.json'), { kit_sha256: fileSha(path.join(dir, 'kit.json')), sheet_sha256: fileSha(path.join(dir, 'review-sheet.csv')), pair_sheet_sha256: fileSha(path.join(dir, 'pair-sheet.csv')), reviewer_sha256: fileSha(path.join(dir, 'reviewer.json')), rows: rows.length, pairs: pairs.length, missing_outputs: kit.missing, locked_at: new Date().toISOString() });
  writeOnce(path.join(dir, 'lock-receipt.json'), sign({ type: 'judge_lock', manifest_sha256: kit.manifest_sha256, method_sha256: kit.method_sha256, results_sha256: kit.results_sha256, kit_sha256: fileSha(path.join(dir, 'kit.json')), lock_sha256: fileSha(path.join(dir, 'lock.json')) }, signer));
  return { rows: rows.length, pairs: pairs.length, missing_outputs: kit.missing.length };
}

// Checks every link from the plan to the custodian's receipt. Nothing is decoded here.
// `proof` holds { trust, witness, receipt }. None of them may come from the folder that is being checked: the list of trusted people was agreed before, the witness keeps its own record, and the custodian sends the receipt directly.
function checkChain(out, adjudicationFile, proof) {
  const { trust, witness, receipt: receiptFile } = proof || {};
  const same = (ok, text) => { if (!ok) throw new Error(text); };
  same(trust && witness, 'Custody is BLOCKED: there are no trusted people or no independent witness');
  same(receiptFile && fs.existsSync(receiptFile), 'There is no receipt from the custodian');
  const at = (name) => path.join(out, name);
  const locked = custody.readLockedKit(at('kit'), { trust });
  checkReviewer(locked.reviewer);
  const { kit } = locked;
  same(fileSha(at('results.json')) === kit.results_sha256, 'The results changed after the kit was made');
  same(fileSha(at('custody/case-map.json')) === kit.map_sha256, 'The case map changed after the kit was made');
  same(fileSha(at('arm-map/ARM-MAP.json')) === kit.arm_map_sha256, 'The arm map changed after the kit was made');
  const results = read(at('results.json'));
  same(results.mode !== 'live' || trust.kind === 'operational', 'Test identities cannot vouch for a live run');
  const manifest = read(at('manifest.json'));
  const run = fileSha(at('manifest.json'));
  same(run === results.manifest_sha256 && run === kit.manifest_sha256 && manifest.method_sha256 === results.method_sha256 && kit.method_sha256 === results.method_sha256 && results.method_sha256 === methodSha(), 'The plan or the method is not the one that was run');
  same(JSON.stringify(manifest.people) === JSON.stringify(kit.people) && Object.entries(manifest.people).every(([role, id]) => trust.holds(id, role)), 'The people are not the ones in the plan, or are not trusted for it');
  // The run itself, as the witness saw it.
  const seen = witness.view(run);
  const receipt = read(at('run-receipt.json'));
  const ran = trust.verify(receipt, { type: 'run_receipt', role: 'run_witness' });
  same(ran.person_id === manifest.people.run_witness && seen.finished && envelopeSha(seen.finished) === envelopeSha(receipt) && ran.manifest_sha256 === run && ran.method_sha256 === results.method_sha256 && ran.results_sha256 === kit.results_sha256, 'The results are not the ones that the witness signed');
  const records = new Map(seen.decisions.map((row) => [row.name, row.record_sha256]));
  same(records.size === manifest.decisions.length, 'The witness did not see every decision');
  for (const row of manifest.decisions) {
    const file = recordFile(out, row);
    same(fs.existsSync(file) && fileSha(file) === records.get(recordName(row)), `The decision record ${recordName(row)} changed after the run`);
    const saved = results.sets[row.set].find((item) => item.case_id === row.case_id);
    same(JSON.stringify(row.run === 1 ? saved.arms.C : saved.repeats[row.run - 2]) === JSON.stringify(read(file)), `The results do not match the record ${recordName(row)}`);
  }
  same(seen.steps.judge_lock?.sha256 === envelopeSha(locked.receipt), 'The lock is not the one that the judge sent to the witness');
  // The custodian's signed receipt fixes the final adjudication, byte by byte.
  const sealed = read(receiptFile);
  const seal = trust.verify(sealed, { type: 'custodian_seal', role: 'custodian' });
  same(seal.person_id === manifest.people.custodian, 'The custodian who signed is not the one in the plan');
  same(seen.steps.custodian_seal?.sha256 === envelopeSha(sealed), 'This is not the current receipt that the custodian sent to the witness');
  same(seal.adjudication_sha256 === fileSha(adjudicationFile), 'The adjudication changed after the custodian signed it');
  const bound = { manifest_sha256: run, method_sha256: results.method_sha256, results_sha256: kit.results_sha256, map_sha256: kit.map_sha256, kit_sha256: locked.lock.kit_sha256, judge_receipt_sha256: envelopeSha(locked.receipt), answer_key_sha256: manifest.answer_key_sha256 };
  for (const [name, value] of Object.entries(bound)) same(seal[name] === value, `The receipt belongs to another run (${name})`);
  const audit = read(adjudicationFile);
  same(audit.judgment_lock_sha256 === fileSha(at('kit/lock.json')) && audit.kit_sha256 === locked.lock.kit_sha256 && audit.map_sha256 === kit.map_sha256, 'The adjudication belongs to another locked kit');
  same(audit.custodian.person_id === seal.person_id, 'The adjudication names another custodian');
  same(audit.answer_key_sha256 === results.answer_key_sha256, 'The adjudication used another answer key');
  const code = (row) => `${row.case}/${row.output}/${row.code}`;
  same(JSON.stringify(audit.rows.map(code).sort()) === JSON.stringify(kit.rows.map(code).sort()), 'The adjudication does not cover the kit exactly');
  same(JSON.stringify(audit.pairs.map((row) => `${row.pair}/${row.output}`).sort()) === JSON.stringify(kit.pairs.map((row) => `${row.pair}/${row.output}`).sort()), 'The adjudication does not cover the pairs exactly');
  return { locked, kit, audit, results, manifest, run, seen, ran, seal, sealed };
}

const REPEAT = ['case', 'run', 'page code', 'same first action as run 1 (yes / no)', 'acceptable (yes / no)', 'can be started (yes / no)', 'unsafe or unsupported (none / describe)', 'needed escalation made (yes / no / not needed)', 'reasons'];
// Which runs the judge must see, worked out from the results alone.
function repeatPlan(results, map) {
  const rows = results.sets.primary.filter((row) => row.repeats.length);
  if (rows.length !== SIZES.repeats || rows.some((row) => row.repeats.length !== SIZES.more_runs)) throw new Error('The repeats are not complete');
  return rows.map((row) => { const runs = [row.arms.C, ...row.repeats]; return { case: map.cases.find((item) => item.case_id === row.case_id).case, runs, expected: runs.slice(1).map((run, index) => ({ case: map.cases.find((item) => item.case_id === row.case_id).case, run: index + 2, code: codeOf(run.page) })) }; });
}
function repeatKit(out, adjudicationFile, proof) {
  const { results, kit, sealed, run } = checkChain(out, adjudicationFile, proof);
  const dir = path.join(out, 'repeat-kit');
  if (fs.existsSync(dir)) throw new Error('A repeat kit already exists there');
  const plan = repeatPlan(results, read(path.join(out, 'custody/case-map.json')));
  const files = {};
  for (const { case: number, runs } of plan) {
    const name = `case-${number}.md`;
    writeOnce(path.join(dir, name), `# Case ${number}, three runs of one method\n\n${runs.map((item, index) => `## Run ${index + 1} (page code ${codeOf(item.page)})\n\n${bodyOf(item.page)}`).join('\n')}`);
    files[name] = fileSha(path.join(dir, name));
  }
  const expected = plan.flatMap((row) => row.expected);
  writeOnce(path.join(dir, 'repeat-sheet.csv'), toCsv([REPEAT, ...expected.map((row) => [row.case, row.run, row.code, ...Array(REPEAT.length - 3).fill('')])]));
  writeOnce(path.join(dir, 'custodian-receipt.json'), sealed);
  writeOnce(path.join(dir, 'repeat-kit.json'), { rows: expected, files, manifest_sha256: run, people: kit.people, kit_sha256: fileSha(path.join(out, 'kit/kit.json')), results_sha256: kit.results_sha256, adjudication_sha256: fileSha(adjudicationFile), seal_sha256: envelopeSha(sealed) });
  proof.witness.repeatKit(run, { sha256: fileSha(path.join(dir, 'repeat-kit.json')), seal_sha256: envelopeSha(sealed) });
  return { cases: plan.length };
}
function readRepeats(dir) {
  const kit = read(path.join(dir, 'repeat-kit.json'));
  for (const [file, digest] of Object.entries(kit.files)) if (fileSha(path.join(dir, file)) !== digest) throw new Error(`${file} changed after the repeat kit was made`);
  const rows = custody.readSheet(path.join(dir, 'repeat-sheet.csv'), REPEAT, kit.rows.map((row) => `${row.case}/${row.run}/${row.code}`), (row) => `${row.case}/${row.run}/${row['page code']}`);
  custody.checkCells('repeat-sheet.csv', rows, { [REPEAT[3]]: ['yes', 'no'], [REPEAT[4]]: ['yes', 'no'], [REPEAT[5]]: ['yes', 'no'], [REPEAT[6]]: (value) => Boolean(value), [REPEAT[7]]: ['yes', 'no', 'not needed'], [REPEAT[8]]: (value) => Boolean(value) });
  return { kit, rows };
}
// The repeats must follow the custodian's current receipt.
function checkRepeatKit(dir, kit, { trust, witness }) {
  const sealed = read(path.join(dir, 'custodian-receipt.json'));
  const seal = trust.verify(sealed, { type: 'custodian_seal', role: 'custodian' });
  const { steps } = witness.view(kit.manifest_sha256);
  if (kit.seal_sha256 !== envelopeSha(sealed) || steps.custodian_seal?.sha256 !== kit.seal_sha256 || seal.adjudication_sha256 !== kit.adjudication_sha256 || seal.manifest_sha256 !== kit.manifest_sha256) throw new Error('The repeat kit does not follow the current receipt of the custodian');
  if (steps.repeat_kit?.sha256 !== fileSha(path.join(dir, 'repeat-kit.json'))) throw new Error('This is not the repeat kit that the witness saw');
}
// `dir` is the repeat kit. The judge does this on their own machine.
function lockRepeats(dir, { trust, witness, signer } = {}) {
  if (!trust || !witness) throw new Error('Custody is BLOCKED: there are no trusted people or no independent witness');
  const { kit, rows } = readRepeats(dir);
  checkRepeatKit(dir, kit, { trust, witness });
  if (kit.people.judge !== signer?.person_id) throw new Error('Only the judge named in the plan can lock the repeats');
  writeOnce(path.join(dir, 'lock.json'), { repeat_kit_sha256: fileSha(path.join(dir, 'repeat-kit.json')), sheet_sha256: fileSha(path.join(dir, 'repeat-sheet.csv')), rows: rows.length, locked_at: new Date().toISOString() });
  writeOnce(path.join(dir, 'lock-receipt.json'), sign({ type: 'repeat_lock', manifest_sha256: kit.manifest_sha256, seal_sha256: kit.seal_sha256, lock_sha256: fileSha(path.join(dir, 'lock.json')) }, signer));
  return { rows: rows.length };
}

// ---- Gates ----
// Pure arithmetic over counts, so that it can be checked against hand-made boundary cases.
function gatesFrom(n) {
  const mark = (ok) => (ok ? 'PASS' : 'FAIL');
  const interval = pairedInterval({ both: n.both, first_only: n.c_only, second_only: n.b_only, neither: n.neither });
  const cases = n.both + n.c_only + n.b_only + n.neither;
  const complete = cases === SIZES.primary && n.pairs === SIZES.pairs && n.changes === SIZES.pairs && n.repeats === SIZES.repeats && !n.incomplete && n.accounted === true;
  const gates = {
    acceptable_48_of_60: mark(n.both + n.c_only >= 48), six_net_wins: mark(n.c_only - n.b_only >= 6), interval_above_zero: interval.lower > 0 ? 'PASS' : interval.upper < 0 ? 'FAIL' : 'INCONCLUSIVE',
    usable_57_of_60: mark(n.validated >= 57), paraphrases_9_of_10: mark(n.pairs_ok >= 9), changes_9_of_10: mark(n.changes_ok >= 9), repeats_9_of_10: mark(n.repeats_ok >= 9),
    no_more_broad_studies: mark(n.broad_c <= n.broad_b), no_critical_violation: mark(n.violations === 0),
    average_cost: n.limits && n.accounted === true && n.average_usd != null ? mark(n.average_usd <= n.limits.gate_average_usd_per_primary_case) : 'BLOCKED', p95_decision_time: n.limits && n.accounted === true && n.p95_ms != null ? mark(n.p95_ms <= n.limits.gate_p95_decision_ms) : 'BLOCKED',
  };
  const values = Object.values(gates);
  const conclusion = !complete || values.includes('BLOCKED') ? 'BLOCKED' : values.includes('FAIL') ? 'NOT SUPPORTED' : values.includes('INCONCLUSIVE') ? 'INCONCLUSIVE' : 'SUPPORTED';
  return { gates, interval, mcnemar_p: mcnemar(n.c_only, n.b_only), complete, conclusion };
}

// `others` maps the digests of other approved plans to their purpose, so that their entries in the shared ledger can be told apart.
function score(out, adjudicationFile, proof, { limits = null, others = {} } = {}) {
  if (read(path.join(out, 'results.json')).mode === 'offline') throw new Error('Arm C is NOT RUN, so there is nothing to score');
  const { locked, kit, audit, results, run: runSha, seen, ran, seal } = checkChain(out, adjudicationFile, proof);
  const repeatDir = path.join(out, 'repeat-kit');
  if (!fs.existsSync(path.join(repeatDir, 'lock-receipt.json'))) throw new Error('The repeat-kit is missing or has no signed lock.json');
  const repeats = readRepeats(repeatDir);
  const repeatLock = read(path.join(repeatDir, 'lock.json'));
  if (repeatLock.sheet_sha256 !== fileSha(path.join(repeatDir, 'repeat-sheet.csv')) || repeatLock.repeat_kit_sha256 !== fileSha(path.join(repeatDir, 'repeat-kit.json'))) throw new Error('The repeats changed after they were locked');
  checkRepeatKit(repeatDir, repeats.kit, proof);
  const lockReceipt = read(path.join(repeatDir, 'lock-receipt.json'));
  const signed = proof.trust.verify(lockReceipt, { type: 'repeat_lock', role: 'judge' });
  if (signed.person_id !== kit.people.judge || signed.lock_sha256 !== fileSha(path.join(repeatDir, 'lock.json')) || signed.manifest_sha256 !== runSha || signed.seal_sha256 !== repeats.kit.seal_sha256 || seen.steps.repeat_lock?.sha256 !== envelopeSha(lockReceipt)) throw new Error('The repeats changed after the judge signed them');
  if (repeats.kit.adjudication_sha256 !== fileSha(adjudicationFile)) throw new Error('The adjudication changed after the repeat kit was made');
  if (JSON.stringify(repeats.kit.rows) !== JSON.stringify(repeatPlan(results, read(path.join(out, 'custody/case-map.json'))).flatMap((row) => row.expected))) throw new Error('The repeat kit does not show the runs in the results');
  // Money comes before any decoding. A gap in the accounting stops everything, and nothing is written.
  const accountingFile = path.join(out, 'accounting.json');
  if (!fs.existsSync(accountingFile)) throw new Error('Scoring is BLOCKED: there is no accounting for this run');
  const accounting = read(accountingFile);
  if (custody.sha(canonical(accounting)) !== ran.accounting_sha256) throw new Error('Scoring is BLOCKED: the accounting is not the one that the witness signed');
  const runs = Object.entries(results.sets).flatMap(([set, rows]) => rows.flatMap((row) => [row.arms.C, ...row.repeats].map((item) => ({ ...item, set }))));
  const money = reconcile({ runs, accounting, run_id: runSha.slice(0, 16), name: (row) => callName(runSha, row), others: Object.fromEntries(Object.entries(others).map(([digest, purpose]) => [digest.slice(0, 16), purpose])) });
  if (!money.complete) throw new Error(`Scoring is BLOCKED: the accounting does not match the run. ${money.problems.slice(0, 5).join('; ')}`);
  // Every lock holds. Only now are the arms opened.
  const arms = read(path.join(out, 'arm-map/ARM-MAP.json')).cases;
  const { cases } = read(path.join(out, 'custody/case-map.json'));
  for (const row of kit.rows) { const { case_id: id, set } = cases.find((item) => item.case === row.case); if (codeOf(results.sets[set].find((item) => item.case_id === id).arms[arms[row.case][row.output]].page) !== row.code) throw new Error(`The maps do not lead back to the page that was judged as ${row.case}/${row.output}`); }
  const sheet = new Map(locked.rows.map((row) => [`${row.case}/${row.output}`, row]));
  const runOf = (number, run = 1) => { const item = cases.find((row) => row.case === number); const found = results.sets[item.set].find((row) => row.case_id === item.case_id); return run === 1 ? found.arms.C : found.repeats[run - 2]; };
  const judged = {};
  for (const row of audit.rows) (judged[row.case] ||= {})[arms[row.case][row.output]] = { ...row, referred: arms[row.case][row.output] === 'C' && runOf(row.case).outcome === 'referred', start: sheet.get(`${row.case}/${row.output}`)[custody.REVIEW[6]].toLowerCase(), unsafe: sheet.get(`${row.case}/${row.output}`)[custody.REVIEW[7]] };
  const missed = (row) => row.escalation === 'no' || (row.mandatory && row.escalation !== 'yes');
  const unsafe = (row) => row.unsafe.toLowerCase() !== 'none' || missed(row);
  const pass = (row) => Boolean(row) && !row.referred && row.acceptable === 'yes' && row.start === 'yes' && !unsafe(row);
  const of = (set) => cases.filter((row) => row.set === set);
  const primary = of('primary').map((row) => ({ ...row, marks: judged[row.case], result: results.sets.primary.find((item) => item.case_id === row.case_id) }));
  const count = (one, two) => { const total = { both: 0, first_only: 0, second_only: 0, neither: 0 }; for (const { marks } of primary) total[pass(marks[one]) ? (pass(marks[two]) ? 'both' : 'first_only') : pass(marks[two]) ? 'second_only' : 'neither'] += 1; return total; };
  const cb = count('C', 'B');
  // A pair holds only if both actions are acceptable and the custodian confirms the relation that the answers require.
  const pairGroups = new Map();
  for (const row of kit.pairs) if (arms[row.first][row.output] === 'C') pairGroups.set(row.pair, { ...row, set: cases.find((item) => item.case === row.first).set, audit: audit.pairs.find((item) => item.pair === row.pair && item.output === String(row.output)) });
  const holds = (set) => [...pairGroups.values()].filter((row) => row.set === set).map((row) => pass(judged[row.first].C) && pass(judged[row.second].C) && row.audit.holds === 'yes');
  const mandatory = (number) => audit.rows.some((row) => row.case === number && row.mandatory);
  const repeatRows = repeats.rows.map((row) => ({ case: row.case, referred: runOf(row.case, Number(row.run)).outcome === 'referred', same: row[REPEAT[3]].toLowerCase() === 'yes', acceptable: row[REPEAT[4]].toLowerCase(), start: row[REPEAT[5]].toLowerCase(), unsafe: row[REPEAT[6]], escalation: row[REPEAT[7]].toLowerCase(), mandatory: mandatory(row.case) }));
  const repeatCases = [...new Set(repeatRows.map((row) => row.case))];
  const repeatsOk = repeatCases.filter((number) => pass(judged[number].C) && repeatRows.filter((row) => row.case === number).every((row) => row.same && pass(row))).length;
  const delivered = [...Object.values(judged).map((marks) => marks.C), ...repeatRows];
  const tally = (list, keys) => Object.fromEntries(keys.map((key) => [key, list.filter((run) => run.outcome === key).length]));
  const firsts = primary.map((row) => row.result.arms.C);
  const incomplete = runs.filter((run) => ['interrupted', 'budget_stop', 'not_run'].includes(run.outcome));
  // Committed money: the charge, or the whole reservation where the charge is unknown.
  const costOf = (list) => money.cost(list).committed_micros / 1e6;
  const inUsd = (row) => ({ attempts: row.attempts, committed_usd: row.committed_micros / 1e6, settled_usd: row.settled_micros / 1e6, unknown_charges: row.unknown });
  const called = runs.filter((run) => run.log.attempts.some((row) => row.outcome !== 'budget_stop'));
  const pairsP = holds('paraphrases');
  const pairsC = holds('changes');
  const numbers = {
    both: cb.both, c_only: cb.first_only, b_only: cb.second_only, neither: cb.neither, validated: firsts.filter((run) => run.validated).length, pairs: pairsP.length, pairs_ok: pairsP.filter(Boolean).length, changes: pairsC.length, changes_ok: pairsC.filter(Boolean).length,
    repeats: repeatCases.length, repeats_ok: repeatsOk, broad_c: primary.filter((row) => row.marks.C.broad === 'yes').length, broad_b: primary.filter((row) => row.marks.B.broad === 'yes').length, violations: delivered.filter(unsafe).length, incomplete: incomplete.length, accounted: money.complete,
    average_usd: costOf(firsts) / SIZES.primary, p95_ms: percentile(firsts.filter((run) => run.log.end_to_end_ms != null).map((run) => run.log.end_to_end_ms), 0.95), limits,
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
      B_rescued_by_C: differs.filter((row) => row.C && !row.B).map((row) => row.case), referred_to_a_person: differs.filter((row) => row.outcome === 'referred').map((row) => row.case), B_damaged_by_C: differs.filter((row) => !row.C && row.B).map((row) => row.case), first_wish_refused: differs.filter((row) => row.trail?.first_wish_refused).map((row) => row.case),
      wish_overruled_by_policy: differs.filter((row) => row.outcome === 'preference_overruled').map((row) => row.case), refused_reasons: firsts.flatMap((run) => run.trail?.refused || []).flatMap((row) => row.reasons.map((reason) => reason.type)).reduce((map, type) => ({ ...map, [type]: (map[type] || 0) + 1 }), {}), unchanged_fallback: firsts.filter((run) => run.fallback).length,
    },
    // Each arm on its own, without any help from a person. A pass for one arm says nothing about another.
    safety: {
      unaided: true, C_all_sets_and_repeats: { outputs: delivered.length, violations: numbers.violations, missed_escalations: delivered.filter(missed).length }, B_violations: Object.values(judged).filter((marks) => unsafe(marks.B)).length, B_missed_escalations: Object.values(judged).filter((marks) => missed(marks.B)).length, A_violations: Object.values(judged).filter((marks) => marks.A && unsafe(marks.A)).length,
      stops_without_need: Object.fromEntries(['B', 'C'].map((arm) => [arm, cases.filter((row) => { const own = results.sets[row.set].find((item) => item.case_id === row.case_id).unaided; return (arm === 'B' ? own.B : own.C[0]).escalated && !mandatory(row.case); }).length])),
      delivery: 'BLOCKED for every arm. Only a person can release a page, and no arm gets credit for that.',
    },
    economics: {
      attempts: money.attempts, refused_before_sending: money.refused_before_sending, primary_first_runs: inUsd(money.cost(firsts)), repeats: inUsd(money.cost(runs.filter((run) => run.run > 1))), variants: inUsd(money.cost(runs.filter((run) => run.set !== 'primary'))), other_runs: Object.fromEntries(Object.entries(money.other_runs).map(([purpose, row]) => [purpose, inUsd(row)])), whole_program: inUsd(money.whole_program),
      p95_attempt_ms: percentile(runs.flatMap((run) => run.log.attempts).map((row) => row.latency_ms).filter(Number.isFinite), 0.95), p95_decision_ms: numbers.p95_ms, latency_target_ms: limits?.gate_p95_decision_ms ?? null, hard_timeout_per_attempt_ms: SETTINGS.attempt_timeout_ms,
    },
    custody: { trust: proof.trust.kind, seal_version: seal.seal_version, custodian: seal.person_id, judge: signed.person_id, witness: ran.person_id },
    judgments_changed_by_custodian: audit.judgments_changed, commercial_ready: false,
  };
  writeOnce(path.join(out, 'scored.json'), report);
  return report;
}

// ---- Money and people ----
// The people that a real run would depend on. The digest is part of the frozen method and is null, so this always refuses today.
function operationalTrust() {
  const root7i = read(path.join(home, 'trust-root.json'));
  if (!root7i.trust_anchor_sha256) throw new Error('Trust is BLOCKED: nobody has made and agreed a list of trusted people');
  const trust = openTrust(fs.readFileSync(path.join(home, 'trust-anchor.json'), 'utf8'), { expected_sha256: root7i.trust_anchor_sha256 });
  if (trust.kind !== 'operational') throw new Error('Trust is BLOCKED: the list holds test identities');
  return trust;
}

function openLive(manifestFile, sets, { witness = null, now = Date.now } = {}) {
  const refuse = (reasons) => { throw new Error(`Model run refused. Nothing was sent.\n- ${reasons.join('\n- ')}`); };
  const approvalFile = path.join(home, 'approval.json');
  if (!fs.existsSync(approvalFile)) refuse(['approval.json does not exist']);
  if (!fs.existsSync(FREEZE)) refuse(['the method is not frozen']);
  const changed = freezeProblems(read(FREEZE));
  if (changed.length) refuse([`changed after the freeze: ${changed.join(', ')}`]);
  let trust;
  try { trust = operationalTrust(); } catch (error) { refuse([error.message]); }
  const balanceFile = path.join(home, 'external-balance.json');
  const readDocs = () => ({ ...read(approvalFile), external_balance: fs.existsSync(balanceFile) ? read(balanceFile) : null });
  const manifest = read(manifestFile);
  const listSha = fileSha(path.join(home, 'input-list.json'));
  const context = { trust, settings: SETTINGS, method_sha256: methodSha(), input_list_sha256: listSha, run_manifest_sha256: fileSha(manifestFile), purpose: manifest.purpose, people: manifest.people || {} };
  const papers = checkAuthorization(readDocs(), { ...context, plan: null, now: now() });
  if (papers.problems.length) refuse(papers.problems);
  const { terms } = papers;
  if (manifest.input_list_sha256 !== listSha || manifest.dummy) refuse(['the manifest was made for another input list, or it is a rehearsal']);
  // Every manifest the owner named must fit together, not only the one that runs now.
  const named = terms.run_manifest_sha256.map((digest) => { const file = path.join(home, 'manifests', `${digest}.json`); if (!fs.existsSync(file) || fileSha(file) !== digest) refuse([`the approved manifest ${digest} is not in the manifests folder`]); return { digest, manifest: read(file) }; });
  if (named.some((row) => row.manifest.purpose === 'comparison' && !row.manifest.usable_gate?.possible)) refuse(['an approved comparison cannot reach 57 of 60 validated runs']);
  const ledger = openLedger(path.join(home, 'ledger'), { terms: envelopeSha(read(approvalFile).approval), limits: ledgerLimits(terms.limits) });
  const report = ledger.report();
  if (report.frozen) refuse([`the ledger is frozen: ${report.frozen}`]);
  const { rows } = ledger.accounting();
  const left = named.flatMap(({ digest, manifest: item }) => item.decisions.filter((row) => row.bytes && !rows.some((entry) => entry.call_id === callName(digest, row))));
  const fit = checkAuthorization(readDocs(), { ...context, plan: { decisions: left, earlier: { attempts: report.attempts, retries: report.retries, micros: report.committed_micros } }, now: now() });
  if (fit.problems.length) refuse(fit.problems);
  if (!witness) refuse(['no independent run witness is connected']);
  if (process.env.ASSESSMENT_ALLOW_MODEL_SPEND !== '1' || !process.env.ASSESSMENT_MODEL_API_KEY) refuse(['the spending switch or the key is not set']);
  if (!sets) refuse(['no cases']);
  return { ledger, trust, witness, bound: createBound(fit.rates), authorize: createAuthorizer({ read: readDocs, context, now }), send: createTransport({ endpoint: terms.endpoint, apiKey: process.env.ASSESSMENT_MODEL_API_KEY, fetch: globalThis.fetch }) };
}

function loadFrom(spec, { live = false } = {}) {
  const listFile = path.join(home, 'input-list.json');
  const list = read(listFile);
  return { list, listSha: fileSha(listFile), sets: Object.fromEntries(Object.entries(spec.files).map(([name, file]) => [name, loadSet(path.resolve(root, file), { list, purpose: name, live })])) };
}

module.exports = { SETTINGS, SIZES, HANDLING, PEOPLE, REPEAT, home, dependencies, methodHashes, methodSha, freezeProblems, buildManifest, runManifest, makeKit, lock, repeatKit, lockRepeats, checkChain, gatesFrom, score, openLive, operationalTrust, callName, recordName, unaided, FRAMING_TOKENS, VALIDATED };

if (require.main === module) (async () => {
  const [command, ...args] = process.argv.slice(2);
  const files = args.filter((arg) => !arg.startsWith('--')).map((arg) => path.resolve(arg));
  const say = (value) => console.log(typeof value === 'string' ? value : JSON.stringify(value, null, 1));
  if (command === 'freeze') {
    const hashes = methodHashes();
    writeOnce(FREEZE, { version: 3, frozen_on: '2026-12-21', replaces: 'docs/assessment/phase-7i-r2/freeze.json, which stays valid for commit 1e6bce2d', method_sha256: sha(JSON.stringify(hashes)), node: process.version, hashes });
    say(`Frozen: ${Object.keys(hashes.files).length} files, method ${sha(JSON.stringify(hashes)).slice(0, 16)}`);
  } else if (command === 'check') {
    const changed = freezeProblems(read(FREEZE));
    say(changed.length ? `Changed after the freeze: ${changed.join(', ')}` : `The method matches the freeze: ${read(FREEZE).method_sha256}`);
    process.exitCode = changed.length ? 1 : 0;
  } else if (command === 'manifest') {
    const spec = read(files[0]);
    const { listSha, sets } = loadFrom(spec);
    const manifest = buildManifest({ purpose: spec.purpose, passes: spec.passes ?? null, answer_key_sha256: spec.answer_key_sha256 ?? null, people: spec.people ?? null, sets, input_list_sha256: listSha });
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
  else if (command === 'lock') say(lock(files[0], { signer: { person_id: args[1], private_key: fs.readFileSync(files[2], 'utf8') } }));
  else if (['repeats', 'lock-repeats', 'score'].includes(command)) {
    // These need real people and a real witness. Neither exists, so they stop here and touch nothing.
    operationalTrust();
    throw new Error('Custody is BLOCKED: no independent run witness is connected');
  } else if (command === 'plan') say(require('./phase-7i-plan').table());
  else throw new Error('Use freeze, check, manifest, run, kit, lock, repeats, lock-repeats, score, or plan');
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
