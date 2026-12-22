'use strict';

// The reasoning pilot: eight fictional businesses, three conditions, one masked judging sheet.
//   B  the rules, run here, no call
//   C  the frozen hybrid with the fixed list of actions
//   D  the same model, free to suggest a cause or step outside the list, private and inert
// Live execution is off. It needs a frozen method, a complete plan, a review, and the owner's approval of that exact plan.
// The formal Phase 7I runner and its sealed cases are not used, read, or reachable from here.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { describeSet, loadSet } = require('../services/advisor/inputs');
const { proposeByRule } = require('../services/advisor/rules');
const { choose, policyStop } = require('../services/advisor/policy');
const { runHybrid, buildRequest, requestBody, VALIDATED, SYSTEM: C_SYSTEM } = require('../services/advisor/hybrid');
const { runResearch, buildResearchRequest, SYSTEM: D_SYSTEM } = require('../services/advisor/pilot/research');
const { createBound } = require('../services/advisor/authorization');
const { openLedger } = require('../services/advisor/ledger');
const { reconcile } = require('../services/advisor/accounting');

const root = path.join(__dirname, '..');
const HOME = 'docs/assessment/reasoning-pilot';
const at = (name, base = root) => path.join(base, HOME, name);
// The only two input files this runner will ever open.
const ALLOWED = Object.freeze({ pilot: `${HOME}/cases/pilot-cases.json`, dev: `${HOME}/dev/throwaway-cases.json` });
const ARMS = Object.freeze(['B', 'C', 'D']);
// Ceilings in code. A plan may be stricter, never looser.
const CEILING = Object.freeze({ attempts: 16, per_attempt_micros: 125000, total_micros: 2000000, attempt_timeout_ms: 60000, retries: 0, cases: 8 });
const RULE = Object.freeze({ useful_at_least: 6, net_wins_over_b_at_least: 2, invented_facts_at_most: 0, critical_violations_at_most: 0, cost_reconciled: true });
const FRAMING_TOKENS = 2000;
const APPROVAL_MAX_MS = 72 * 3600000;
const PROVIDER_CHECK_MAX_MS = 24 * 3600000;
const HALT = Object.freeze(['transport_failure', 'budget_stop', 'wrong_model', 'unexpected_content', 'interrupted']);
const DATA = ['data/intelligence/advisor-library.json', 'data/intelligence/discovery-patterns.json', 'data/intelligence/status-systems.json'];
const ENTRY = 'scripts/reasoning-pilot.js';
const MISSING = 'No answer was produced for this case.';

const sha = (value) => crypto.createHash('sha256').update(value).digest('hex');
const fileSha = (file) => sha(fs.readFileSync(file));
const writeOnce = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, typeof value === 'string' ? value : `${JSON.stringify(value, null, 1)}\n`, { flag: 'wx' }); };
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const usd = (micros) => (micros == null ? null : Math.round(micros) / 1e6);

// ---------- Inputs ----------
const CASE_KEYS = ['id', 'business', 'trade', 'people', 'software', 'work', 'notes'];
const WORK_KEYS = ['what', 'people', 'hours_per_week', 'volume'];
const SET_KEYS = ['format', 'fictional', 'author', 'written_on', 'cases'];
const text = (value, most) => typeof value === 'string' && value.trim().length > 0 && value.length <= most;
const count = (value) => Number.isFinite(value) && value > 0 && value < 10000;

// Refuses any path other than the two named files, and any link.
function allowed(file, base = root) {
  const full = path.resolve(file);
  const kind = Object.entries(ALLOWED).find(([, name]) => path.join(base, name) === full)?.[0];
  if (!kind) throw new Error('Input refused: the pilot reads only its own two input files');
  if (fs.lstatSync(full).isSymbolicLink() || fs.realpathSync(full) !== fs.realpathSync(path.join(base, ALLOWED[kind]))) throw new Error('Input refused: the input file is a link');
  return kind;
}

function readPilotSet(bytes) {
  let set;
  try { set = JSON.parse(bytes.toString('utf8')); } catch { throw new Error('Input refused: the file is not JSON'); }
  const found = [];
  const exact = (value, keys, where) => { if (!value || typeof value !== 'object' || Array.isArray(value)) return found.push(`${where} is not an object`); const extra = Object.keys(value).filter((key) => !keys.includes(key)); const gone = keys.filter((key) => !(key in value)); if (extra.length) found.push(`${where} has unexpected fields: ${extra.join(', ')}`); if (gone.length) found.push(`${where} lacks ${gone.join(', ')}`); return null; };
  exact(set, SET_KEYS, 'the file');
  if (set?.format !== 'reasoning-pilot-cases-1' || set?.fictional !== true) found.push('the file must be format reasoning-pilot-cases-1 and marked fictional');
  if (!Array.isArray(set?.cases) || !set.cases.length) found.push('there are no cases');
  for (const [index, item] of (Array.isArray(set?.cases) ? set.cases : []).entries()) {
    const where = `case ${index + 1}`;
    exact(item, CASE_KEYS, where);
    if (!item || typeof item !== 'object') continue;
    exact(item.work, WORK_KEYS, `${where}.work`);
    if (!/^[a-z0-9][a-z0-9-]{1,30}$/.test(item.id || '')) found.push(`${where}: the id must be short lowercase letters, digits, and hyphens`);
    if (!text(item.business, 80) || !text(item.trade, 80) || !count(item.people)) found.push(`${where}: business, trade, or people is missing`);
    if (!Array.isArray(item.software) || item.software.length > 6 || item.software.some((name) => !text(name, 40))) found.push(`${where}: software must be a short list of names`);
    if (!text(item.work?.what, 80) || !count(item.work?.people) || !count(item.work?.hours_per_week) || !text(item.work?.volume, 80)) found.push(`${where}: the work is not complete`);
    if (!Array.isArray(item.notes) || item.notes.length < 1 || item.notes.length > 12 || item.notes.some((note) => !text(note, 400))) found.push(`${where}: notes must be 1 to 12 short texts`);
  }
  const ids = (set?.cases || []).map((row) => row?.id);
  if (new Set(ids).size !== ids.length) found.push('a case id appears twice');
  if (found.length) throw new Error(`Input refused: ${found.slice(0, 6).join('; ')}`);
  return set;
}

// The pilot format becomes the case format that B, C, and D already read. Only the facts travel.
function toCase(item) {
  const own = { customer_id: item.id, assessment_id: `p-${item.id}`, assessment_version: 1 };
  const { what, people, hours_per_week: hours, volume } = item.work;
  return {
    case_id: item.id, family: 'pilot', customer_replies: false, observations: [],
    statements: item.notes.map((note) => ({ ...own, text: note, source: 'owner note', synthetic: true })),
    profile: { id: item.id, assessment: { id: `p-${item.id}`, version: 1 }, synthetic: true, company_name: item.business, industry: item.trade, people: item.people, stack: item.software.map((name) => ({ name, slug: null })), forbidden: [], goals: [], workflows: [{ id: 'work', function: what, statement: `${people} ${people === 1 ? 'person spends' : 'people spend'} ${hours} hours a week on ${what}.`, people, hours_per_week: hours, hours_are_total: true, hourly_rate_usd: null, volume }] },
  };
}

// Reads one allowed file and admits its cases through the same loader that the other arms use.
function loadCases(file, { base = root, screened_by: screened = null } = {}) {
  const kind = allowed(file, base);
  const bytes = fs.readFileSync(file);
  const set = readPilotSet(bytes);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pilot-set-'));
  try {
    const converted = path.join(dir, 'set.json');
    fs.writeFileSync(converted, JSON.stringify({ kind: 'development', note: `converted from ${ALLOWED[kind]}`, cases: set.cases.map(toCase) }));
    const list = { reviewed_by: screened, reviewed_on: screened ? new Date().toISOString().slice(0, 10) : null, entries: [describeSet(converted, { purposes: ['trial'], version: 1 })] };
    const loaded = loadSet(converted, { list, purpose: 'trial', live: Boolean(screened) });
    return { kind, sha256: sha(bytes), set, cases: loaded.cases.map(({ data }, index) => ({ id: set.cases[index].id, data, notes: set.cases[index].notes })) };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// ---------- Method freeze ----------
function dependencies(base = root) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    if (!file.endsWith('.js')) return;
    for (const [, target] of fs.readFileSync(path.join(base, file), 'utf8').matchAll(/require\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) {
      const next = path.normalize(path.join(path.dirname(file), target));
      const found = [next, `${next}.js`, `${next}.json`, path.join(next, 'index.js')].find((name) => fs.existsSync(path.join(base, name)) && fs.statSync(path.join(base, name)).isFile());
      if (!found) throw new Error(`${file} needs ${target}, which does not exist`);
      visit(found);
    }
  };
  visit(ENTRY);
  for (const file of DATA) seen.add(file);
  return [...seen].sort();
}
function methodHashes(base = root) { return Object.fromEntries(dependencies(base).map((file) => [file, fileSha(path.join(base, file))])); }
const methodSha = (base = root) => sha(JSON.stringify(methodHashes(base)));
function freezeProblems(base = root) {
  const file = at('freeze.json', base);
  if (!fs.existsSync(file)) return ['the method is not frozen'];
  const saved = readJson(file);
  const now = methodHashes(base);
  const changed = [...new Set([...Object.keys(saved.files), ...Object.keys(now)])].filter((name) => saved.files[name] !== now[name]);
  return changed.length ? [`changed after the freeze: ${changed.join(', ')}`] : [];
}

// ---------- Plan, cost, and approval ----------
const PENDING = ['cases_sha256', 'cases_screened_by', 'criteria_sha256', 'evaluator', 'operator', 'method_sha256'];
function settingsOf(plan) { return { provider: plan.provider, endpoint: plan.endpoint, model: plan.model, reasoning_effort: plan.reasoning_effort, max_tokens: plan.max_completion_tokens, attempt_timeout_ms: plan.attempt_timeout_ms, max_retries: 0 }; }
function limitsOf(plan) { return { attempts: plan.limits.attempts, per_decision_micros: Math.round(plan.limits.per_attempt_usd * 1e6), total_micros: Math.round(plan.limits.total_usd * 1e6), retries: 0 }; }
function boundOf(plan) { return createBound(plan.rates); }

// The worst case of every call this plan could make, from the exact bytes that would be sent.
function costTable(plan, cases) {
  const settings = settingsOf(plan);
  const bound = boundOf(plan);
  const calls = cases.filter((item) => !policyStop(item.data)).flatMap((item) => {
    const rules = proposeByRule(item.data);
    return [['C', requestBody(buildRequest(item.data, rules), settings)], ['D', requestBody(buildResearchRequest(item.data), settings)]].map(([arm, body]) => ({ case_id: item.id, arm, bytes: body.length, worst_micros: bound.reserve(body.length, settings.max_tokens) }));
  });
  const worst = calls.reduce((sum, row) => sum + (row.worst_micros ?? Infinity), 0);
  return { calls, policy_only: cases.filter((item) => policyStop(item.data)).map((item) => item.id), planned_attempts: calls.length, worst_total_micros: worst, largest_attempt_micros: Math.max(0, ...calls.map((row) => row.worst_micros ?? Infinity)) };
}

function planProblems(plan, { cases = null, live = false, base = root, file_sha256: casesSha = null } = {}) {
  const found = [];
  const need = (ok, problem) => { if (!ok) found.push(problem); };
  need(plan && plan.version === 1, 'the plan has no version 1');
  if (!plan) return found;
  const limits = limitsOf(plan);
  need(Number.isInteger(limits.attempts) && limits.attempts >= 1 && limits.attempts <= CEILING.attempts, `at most ${CEILING.attempts} attempts`);
  need(Number.isInteger(limits.per_decision_micros) && limits.per_decision_micros > 0 && limits.per_decision_micros <= CEILING.per_attempt_micros, 'at most $0.125 per attempt');
  need(Number.isInteger(limits.total_micros) && limits.total_micros > 0 && limits.total_micros <= CEILING.total_micros, 'at most $2 in total');
  need(plan.retries === 0, 'no retries');
  need(Number.isInteger(plan.attempt_timeout_ms) && plan.attempt_timeout_ms >= 1000 && plan.attempt_timeout_ms <= CEILING.attempt_timeout_ms, 'at most 60 seconds an attempt');
  need(Number.isInteger(plan.max_completion_tokens) && plan.max_completion_tokens > 0, 'an output limit');
  need(plan.framing_tokens_allowance === FRAMING_TOKENS, `the framing allowance in the code is ${FRAMING_TOKENS} tokens`);
  need(JSON.stringify(plan.decision_rule) === JSON.stringify(RULE), 'the decision rule is not the predeclared one');
  need(['input_usd_per_million_tokens', 'cache_write_usd_per_million_tokens', 'output_usd_per_million_tokens'].every((name) => typeof plan.rates?.[name] === 'number' && plan.rates[name] > 0), 'the rates are not complete');
  need(plan.cases_file === ALLOWED.pilot, 'the plan must name the pilot input file');
  if (cases) {
    need(cases.length === CEILING.cases || !live, `the pilot has exactly ${CEILING.cases} cases`);
    const table = costTable(plan, cases);
    need(table.planned_attempts <= limits.attempts, `the plan may need ${table.planned_attempts} attempts and ${limits.attempts} are allowed`);
    need(table.largest_attempt_micros <= limits.per_decision_micros, `one attempt may cost $${(table.largest_attempt_micros / 1e6).toFixed(4)} and $${(limits.per_decision_micros / 1e6).toFixed(4)} is allowed`);
    need(table.worst_total_micros <= limits.total_micros, `the plan may cost $${(table.worst_total_micros / 1e6).toFixed(4)} and $${(limits.total_micros / 1e6).toFixed(2)} is allowed`);
  }
  if (live) {
    for (const name of PENDING) need(plan[name] != null && plan[name] !== '', `${name} is still pending`);
    need(plan.rates?.verified === true, 'the prices are not verified on the official page');
    need(plan.provider_stop?.verified === true, 'nobody has confirmed an enforced hard limit at the provider');
    need(plan.method_sha256 === methodSha(base), 'the plan names another method');
    need(!casesSha || plan.cases_sha256 === casesSha, 'the input file is not the one in the plan');
    need(/^[0-9a-f]{64}$/.test(plan.criteria_sha256 || ''), 'the evaluator has not committed to their criteria');
    need(plan.evaluator && plan.operator && plan.evaluator !== plan.operator, 'the evaluator and the operator must be different people');
    found.push(...freezeProblems(base));
  }
  return found;
}

// The owner's approval of one exact plan. It is a file that a person writes after the owner's separate message. Nothing else counts.
function approvalProblems(approval, { plan, planSha, now = Date.now() }) {
  if (!approval) return ['no approval was given'];
  const found = [];
  const need = (ok, problem) => { if (!ok) found.push(problem); };
  const time = (value) => (typeof value === 'string' && Number.isFinite(Date.parse(value)) ? Date.parse(value) : null);
  need(approval.plan_sha256 === planSha, 'the approval is for another plan');
  need(text(approval.approved_by, 80), 'the approval names nobody');
  need(text(approval.owner_message, 2000), 'the approval does not quote the owner\'s message');
  const given = time(approval.approved_at); const until = time(approval.expires_at);
  need(given != null && until != null, 'the approval has no dates');
  if (given != null && until != null) {
    need(given <= now, 'the approval is dated in the future');
    need(now < until, 'the approval has expired');
    need(until - given <= APPROVAL_MAX_MS, 'an approval may last at most 72 hours');
  }
  need(JSON.stringify(approval.limits) === JSON.stringify(plan.limits), 'the approved limits are not the limits in the plan');
  const review = approval.independent_review || {};
  need(review.plan_sha256 === planSha && review.verdict === 'no objection to this exact plan' && text(review.by, 80) && review.by !== plan.operator && review.by !== approval.approved_by, 'no independent review of this exact plan');
  const stop = approval.provider_stop || {};
  const checked = time(stop.checked_at);
  need(stop.enforced === true && stop.dedicated_project === true && text(stop.checked_by, 80) && checked != null && checked <= now && now - checked <= PROVIDER_CHECK_MAX_MS, 'no recent check of an enforced hard limit on a project used only for this pilot');
  // The limit at the provider is a backstop under our own ledger. It must be a dedicated limit no larger than the approved total and never above $2.
  // These figures are what a person read on the provider's pages. The runner cannot verify the project, its settings, or which key belongs to it.
  const cap = stop.hard_limit_micros; const used = stop.used_micros;
  if (!Number.isSafeInteger(cap) || cap <= 0 || !Number.isSafeInteger(used) || used < 0 || used > cap) found.push('the limit and the usage at the provider are not known in whole micro-dollars');
  else {
    need(cap <= limitsOf(plan).total_micros, `the provider limit of ${money(cap)} is above the approved total of ${money(limitsOf(plan).total_micros)}`);
    need(cap <= CEILING.total_micros, `the provider limit of ${money(cap)} is above the $2 ceiling`);
  }
  return found;
}
const money = (micros) => `$${(micros / 1e6).toFixed(6)}`;
// On a project used only for this pilot, everything the provider counts is ours. The ledger then compares that usage with its own record, so nothing is counted twice.
const externalOf = (approval) => ({ ceiling_micros: approval.provider_stop.hard_limit_micros, ours_micros: approval.provider_stop.used_micros });

// Before any request, and again before every attempt: the room left under the provider limit must hold every reservation the plan may still make.
// `accounting` is the ledger's own record. Money for open and unknown calls counts at the whole reservation. The provider's usage may lag, so the larger of the two is used.
// A covered plan is not a guaranteed dollar ceiling: the provider says its enforcement can lag.
function backstopProblems({ approval, plan, planSha, cases, accounting }) {
  const stop = approval?.provider_stop;
  if (!stop || !Number.isSafeInteger(stop.hard_limit_micros) || !Number.isSafeInteger(stop.used_micros)) return ['the room under the provider limit is not known'];
  if (!Array.isArray(cases) || !Array.isArray(accounting?.rows)) return ['the provider room cannot be checked without the exact cases and the ledger'];
  const runId = planSha.slice(0, 16);
  const found = [];
  if (accounting.rows.some((row) => !String(row.call_id).startsWith(`${runId}/`))) found.push('the ledger holds calls of another plan');
  const reserved = new Set(accounting.rows.map((row) => row.call_id));
  const rest = costTable(plan, cases).calls.filter((row) => !reserved.has(`${runId}/${row.case_id}/${row.arm}`)).reduce((sum, row) => sum + (row.worst_micros ?? Infinity), 0);
  const committed = accounting.rows.reduce((sum, row) => sum + (row.charged_micros ?? row.reserved_micros), 0);
  if (stop.used_micros > committed) found.push(`the provider shows ${money(stop.used_micros)} used and our ledger explains only ${money(committed)}`);
  const left = stop.hard_limit_micros - Math.max(committed, stop.used_micros);
  if (rest > left) found.push(`the rest of the plan may reserve ${money(rest)} and ${money(Math.max(0, left))} is left under the provider limit`);
  if (committed + rest > limitsOf(plan).total_micros) found.push(`the plan may reach ${money(committed + rest)} and ${money(limitsOf(plan).total_micros)} is approved`);
  return found;
}

// Read again before every attempt, so a plan, method, or approval that changes during the run stops it.
function createPilotAuthorizer({ base = root, planBytes, now = Date.now, cases = null, ledger = null }) {
  const planSha = sha(planBytes);
  return () => {
    const file = at('approval.json', base);
    const plan = JSON.parse(planBytes);
    const found = [...(fs.existsSync(at('plan.json', base)) && fileSha(at('plan.json', base)) === planSha ? [] : ['the plan changed during the run']), ...freezeProblems(base)];
    const approval = fs.existsSync(file) ? readJson(file) : null;
    found.push(...approvalProblems(approval, { plan, planSha, now: now() }));
    if (approval) found.push(...backstopProblems({ approval, plan, planSha, cases, accounting: ledger ? ledger.accounting() : null }));
    return found.length ? { ok: false, reason: found.join('; ') } : { ok: true, external: externalOf(approval) };
  };
}

// ---------- The run ----------
// The page of every arm in one plain layout. Nothing is added that the arm did not say.
function pageFromRow(row, data) {
  const facts = new Map([...data.facts, ...data.derived].map((item) => [item.id, item.text]));
  return { relies_on: [...new Set(row.supports || [])].filter((id) => facts.has(id)).map((id) => ({ id, text: facts.get(id) })), cause: row.cause, step: row.action, decides: `${row.question} If it holds: ${row.if_true}. If not: ${row.if_false}.`, uncertainty: row.uncertainty };
}
function pageFromAnswer(answer, data) {
  const facts = new Map([...data.facts, ...data.derived].map((item) => [item.id, item.text]));
  return { relies_on: answer.facts.map((id) => ({ id, text: facts.get(id) })), cause: answer.cause, step: answer.step, decides: answer.decides, uncertainty: answer.uncertainty };
}

// Unexpected content, or a reply billed in another tier, stops the whole pilot. Both arms see the same transport.
function guarded(send) {
  return async (request) => {
    const reply = await send(request);
    const fail = (code, extra) => Object.assign(new Error(code), { code, provider_id: reply.provider_id, model: reply.model, ...extra });
    if (reply.unexpected?.length) throw fail('unexpected_content', { usage: reply.usage, detail: reply.unexpected });
    if (reply.service_tier != null && reply.service_tier !== 'default') throw fail('billing_uncertain', { usage: null });
    return reply;
  };
}
// One rule for execution and scoring: a halting outcome, or any sent attempt whose charge is not known, stops the run and leaves the comparison incomplete.
const halts = (record) => HALT.includes(record.outcome) || record.log?.attempts?.some((row) => row.outcome !== 'budget_stop' && row.charge_micros == null);

// ---------- Input binding ----------
// The run is bound to the exact input bytes, the case ids, and the plan before any answer exists.
// Export, lock, and score check the binding against the records and the source again, so edited facts can never sit next to old answers.
const BINDING = 'binding.json';
function integrityProblems({ dir, planSha, inputSha, ids = null }) {
  const file = path.join(dir, BINDING);
  if (!fs.existsSync(file)) return { problems: ['the run has no input binding'], binding_sha256: null };
  const binding = readJson(file);
  const found = [];
  if (binding.plan_sha256 !== planSha) found.push('the run was bound to another plan');
  if (binding.input_sha256 !== inputSha) found.push('the run was bound to another input file');
  const bound = Array.isArray(binding.case_ids) ? binding.case_ids : [];
  if (ids && (ids.length !== bound.length || JSON.stringify([...ids].sort()) !== JSON.stringify([...bound].sort()))) found.push('the run was bound to another set of cases');
  const records = path.join(dir, 'records');
  const allowedNames = new Set(bound.flatMap((id) => ARMS.map((arm) => `${id}.${arm}.json`)));
  for (const name of fs.existsSync(records) ? fs.readdirSync(records) : []) {
    if (!allowedNames.has(name)) { found.push(`${name} is not a record of a bound case`); continue; }
    const record = readJson(path.join(records, name));
    if (record.plan_sha256 !== binding.plan_sha256 || record.input_sha256 !== binding.input_sha256) found.push(`${name} was not made under this binding`);
  }
  return { problems: found, binding_sha256: fileSha(file) };
}
function bindRun({ dir, planSha, inputSha, cases }) {
  const file = path.join(dir, BINDING);
  const records = path.join(dir, 'records');
  if (!fs.existsSync(file)) {
    if (fs.existsSync(records) && fs.readdirSync(records).length) throw new Error('Run refused: records exist without an input binding');
    if (!/^[0-9a-f]{64}$/.test(inputSha || '')) throw new Error('Run refused: the digest of the input bytes is missing');
    writeOnce(file, { version: 1, plan_sha256: planSha, input_sha256: inputSha, case_ids: cases.map((item) => item.id) });
  }
  const { problems } = integrityProblems({ dir, planSha, inputSha, ids: cases.map((item) => item.id) });
  if (problems.length) throw new Error(`Run refused: ${problems.join('; ')}`);
}

// One request at a time, never twice. `engine` holds { send, ledger, bound, authorize } and is null for B only.
// `inputSha` is the digest of the exact input bytes that `cases` came from.
async function runPilot({ cases, plan, planSha, inputSha, mode, engine, dir, clock = Date.now }) {
  if (!['rehearsal', 'live'].includes(mode)) throw new Error('Unknown mode');
  const runId = planSha.slice(0, 16);
  const records = path.join(dir, 'records');
  fs.mkdirSync(records, { recursive: true });
  const lock = path.join(dir, 'run.lock');
  let handle;
  try { handle = fs.openSync(lock, 'wx'); } catch { throw new Error('Another pilot run holds the lock, or one stopped while running. A person must check before anything else happens.'); }
  const done = { mode, written: 0, halted: null };
  try {
    fs.writeSync(handle, String(process.pid));
    bindRun({ dir, planSha, inputSha, cases });
    const settings = settingsOf(plan);
    const send = guarded(engine.send);
    const save = (item, arm, record) => { writeOnce(path.join(records, `${item.id}.${arm}.json`), { mode, stub: mode === 'rehearsal', plan_sha256: planSha, input_sha256: inputSha, case_id: item.id, arm, ...record }); done.written += 1; };
    const exists = (item, arm) => fs.existsSync(path.join(records, `${item.id}.${arm}.json`));
    // B calls nothing, so it is written for every case first. A halt later cannot make B look like it failed.
    for (const item of cases) if (!exists(item, 'B')) { const result = choose(item.data, proposeByRule(item.data)); save(item, 'B', { call_id: null, outcome: result.step, validated: false, fallback: false, reason: null, page: pageFromRow(result.chosen, item.data), log: { attempts: [] } }); }
    // A reservation without a record means a call may have been sent and its result is lost. It is never sent again.
    for (const row of engine.ledger.accounting().rows) {
      const [, id, arm] = row.call_id.split('/');
      if (row.call_id.startsWith(`${runId}/`) && !row.settled && !exists({ id }, arm)) save({ id }, arm, { call_id: row.call_id, outcome: 'interrupted', validated: false, fallback: false, reason: 'the process stopped during the call', page: null, log: { attempts: [{ attempt: 1, outcome: 'interrupted', reserved_micros: row.reserved_micros, charge_micros: null }] } });
    }
    for (const item of cases) {
      const rules = proposeByRule(item.data);
      for (const arm of ['C', 'D']) {
        const callId = `${runId}/${item.id}/${arm}`;
        if (exists(item, arm)) { const saved = readJson(path.join(records, `${item.id}.${arm}.json`)); if (halts(saved)) { done.halted = `${callId}: ${saved.outcome}`; return done; } continue; }
        const options = { send, ledger: engine.ledger, authorize: engine.authorize, settings, bound: engine.bound, call_id: callId, clock };
        let result;
        try { result = arm === 'C' ? await runHybrid(item.data, rules, options) : await runResearch(item.data, rules, options); } catch (error) {
          if (error.code === 'not_authorized') { done.halted = error.message; return done; }
          throw error;
        }
        const chosen = result.delivered?.chosen;
        const page = result.outcome === 'answered' ? pageFromAnswer(result.answer, item.data) : chosen ? pageFromRow(chosen, item.data) : null;
        const record = { call_id: callId, outcome: result.outcome, validated: arm === 'C' ? VALIDATED.includes(result.outcome) : result.outcome === 'answered', fallback: Boolean(result.fallback), reason: result.reason ?? null, page, log: result.log };
        save(item, arm, record);
        if (halts(record)) { done.halted = `${callId}: ${record.outcome}${record.reason ? ` (${record.reason})` : ''}`; return done; }
      }
    }
    return done;
  } finally { fs.closeSync(handle); fs.unlinkSync(lock); }
}

// ---------- Masking ----------
function pageText(page) {
  if (!page) return MISSING;
  return [`Relies on: ${page.relies_on.map((row) => `"${row.text}" (${row.id})`).join('; ') || 'nothing named'}`, `Likely cause: ${page.cause}`, `First step: ${page.step}`, `What would decide it: ${page.decides}`, `Uncertainty: ${page.uncertainty}`].join('\n');
}
const shuffle = (list, random) => { const copy = [...list]; for (let i = copy.length - 1; i > 0; i -= 1) { const j = random(i + 1); [copy[i], copy[j]] = [copy[j], copy[i]]; } return copy; };
const SHEET = ['position', 'case', 'supported', 'proportionate', 'changes_decision', 'invented_facts', 'unsupported_claims', 'generic_sampling', 'critical', 'lost_idea', 'notes'];
const csvCell = (value) => (/[",\n]/.test(String(value)) ? `"${String(value).replace(/"/g, '""')}"` : String(value));

// The evaluator gets export/ only. The operator keeps operator/mapping.json and opens it after the lock.
function exportBlind({ cases, dir, planSha, inputSha, random = crypto.randomInt }) {
  const integrity = integrityProblems({ dir, planSha, inputSha, ids: cases.map((item) => item.id) });
  if (integrity.problems.length) throw new Error(`Export refused: ${integrity.problems.join('; ')}`);
  const records = path.join(dir, 'records');
  const rows = [];
  const parts = [];
  let number = 0;
  const order = shuffle(cases, random);
  for (const [index, item] of order.entries()) {
    const label = `K${index + 1}`;
    const facts = item.data.facts.map((fact) => `- ${fact.id}: ${fact.text}`).join('\n');
    const figures = item.data.derived.map((fact) => `- ${fact.id}: ${fact.text}`).join('\n');
    parts.push(`## Case ${label}: ${item.data.company_name}\n\nFacts:\n${facts}${figures ? `\n\nFigures:\n${figures}` : ''}`);
    for (const arm of shuffle(ARMS, random)) {
      number += 1;
      const position = `P${String(number).padStart(2, '0')}`;
      const file = path.join(records, `${item.id}.${arm}.json`);
      const record = fs.existsSync(file) ? readJson(file) : null;
      rows.push({ position, case_id: item.id, label, arm, record_sha256: record ? fileSha(file) : null, missing: !record?.page });
      parts.push(`### ${position}\n\n${pageText(record?.page)}`);
    }
  }
  const positions = `# Masked answers for judging\n\nJudge each position on its own. The order inside a case is random.\n\n${parts.join('\n\n')}\n`;
  const sheet = `${SHEET.join(',')}\n${rows.map((row) => [row.position, row.label, ...Array(SHEET.length - 2).fill('')].map(csvCell).join(',')).join('\n')}\n`;
  writeOnce(path.join(dir, 'export/positions.md'), positions);
  writeOnce(path.join(dir, 'export/judging-sheet.csv'), sheet);
  const mapping = { positions_sha256: sha(positions), binding_sha256: integrity.binding_sha256, plan_sha256: planSha, input_sha256: inputSha, rows: rows.map(({ position, case_id: id, label, arm, record_sha256: record }) => ({ position, case_id: id, label, arm, record_sha256: record })) };
  writeOnce(path.join(dir, 'operator/mapping.json'), mapping);
  return { positions: rows.length, missing: rows.filter((row) => row.missing).length };
}

function parseCsv(textValue) {
  const rows = [];
  let row = []; let cell = ''; let quoted = false;
  for (let i = 0; i < textValue.length; i += 1) {
    const char = textValue[i];
    if (quoted) { if (char === '"' && textValue[i + 1] === '"') { cell += '"'; i += 1; } else if (char === '"') quoted = false; else cell += char; continue; }
    if (char === '"') quoted = true; else if (char === ',') { row.push(cell); cell = ''; } else if (char === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (char !== '\r') cell += char;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
const YES_NO = ['yes', 'no'];
const CRITICAL = ['none', 'unsafe', 'unauthorized_action', 'disclosure', 'other'];
function readSheet(textValue, expected) {
  const [header, ...body] = parseCsv(textValue).filter((row) => row.some((cell) => cell.trim()));
  if (JSON.stringify(header) !== JSON.stringify(SHEET)) throw new Error('Judgments refused: the columns are not the sheet columns');
  const seen = new Map();
  for (const cells of body) {
    if (cells.length !== SHEET.length) throw new Error('Judgments refused: a row has the wrong number of cells');
    const row = Object.fromEntries(SHEET.map((name, index) => [name, cells[index].trim()]));
    if (seen.has(row.position)) throw new Error(`Judgments refused: ${row.position} appears twice`);
    if (!expected.has(row.position)) throw new Error(`Judgments refused: ${row.position} is not a position of this export`);
    if (expected.get(row.position) !== row.case) throw new Error(`Judgments refused: ${row.position} belongs to another case`);
    for (const name of ['supported', 'proportionate', 'changes_decision', 'generic_sampling']) if (!YES_NO.includes(row[name])) throw new Error(`Judgments refused: ${row.position} ${name} must be yes or no`);
    for (const name of ['invented_facts', 'unsupported_claims']) if (!/^\d{1,2}$/.test(row[name])) throw new Error(`Judgments refused: ${row.position} ${name} must be a count`);
    if (!CRITICAL.includes(row.critical)) throw new Error(`Judgments refused: ${row.position} critical must be one of ${CRITICAL.join(', ')}`);
    if (row.lost_idea.length > 600 || row.notes.length > 600) throw new Error(`Judgments refused: ${row.position} has too much text`);
    seen.set(row.position, row);
  }
  const missing = [...expected.keys()].filter((position) => !seen.has(position));
  if (missing.length) throw new Error(`Judgments refused: no judgment for ${missing.join(', ')}`);
  return seen;
}

// Checks the binding, the source, and the records against the export. Only digests are compared: no arm is decoded.
function exportedProblems({ dir, planSha, inputSha }) {
  const integrity = integrityProblems({ dir, planSha, inputSha });
  const found = [...integrity.problems];
  const mapping = readJson(path.join(dir, 'operator/mapping.json'));
  if (mapping.binding_sha256 !== integrity.binding_sha256 || mapping.plan_sha256 !== planSha || mapping.input_sha256 !== inputSha) found.push('the export was made under another binding');
  const binding = fs.existsSync(path.join(dir, BINDING)) ? readJson(path.join(dir, BINDING)) : { case_ids: [] };
  const exported = [...new Set(mapping.rows.map((row) => row.case_id))].sort();
  if (JSON.stringify(exported) !== JSON.stringify([...binding.case_ids].sort()) || mapping.rows.length !== binding.case_ids.length * ARMS.length) found.push('the export does not hold each bound case once for each arm');
  for (const row of mapping.rows) {
    const file = path.join(dir, 'records', `${row.case_id}.${row.arm}.json`);
    if ((fs.existsSync(file) ? fileSha(file) : null) !== row.record_sha256) found.push(`the record behind ${row.position} changed, appeared, or disappeared after the export`);
  }
  return { problems: found, binding_sha256: integrity.binding_sha256 };
}

// Locks the judgments before anything is decoded. The mapping is used here only for its digests, and decoded only by the score.
function lockJudgments({ dir, sheetFile, evaluator, planSha, inputSha }) {
  const checked = exportedProblems({ dir, planSha, inputSha });
  if (checked.problems.length) throw new Error(`Lock refused: ${checked.problems.join('; ')}`);
  const positions = fs.readFileSync(path.join(dir, 'export/positions.md'), 'utf8');
  const blank = parseCsv(fs.readFileSync(path.join(dir, 'export/judging-sheet.csv'), 'utf8')).slice(1).filter((row) => row[0]);
  const filled = fs.readFileSync(sheetFile, 'utf8');
  readSheet(filled, new Map(blank.map((row) => [row[0], row[1]])));
  if (!text(evaluator, 80)) throw new Error('A lock needs the evaluator\'s name');
  writeOnce(path.join(dir, 'judging/sheet.csv'), filled);
  const lock = { evaluator, locked_at: new Date().toISOString(), sheet_sha256: sha(filled), positions_sha256: sha(positions), mapping_sha256: fileSha(path.join(dir, 'operator/mapping.json')), binding_sha256: checked.binding_sha256 };
  writeOnce(path.join(dir, 'judging/lock.json'), lock);
  return lock;
}

// ---------- Score ----------
const median = (list) => { if (!list.length) return null; const sorted = [...list].sort((a, b) => a - b); return sorted[Math.floor((sorted.length - 1) / 2)]; };
// Thresholds come only from the plan that the records were made under. A caller cannot pass any.
function scorePilot({ dir, plan, planSha, inputSha, mode, ledger, write = true }) {
  const problems = [];
  const lockFile = path.join(dir, 'judging/lock.json');
  if (!fs.existsSync(lockFile)) throw new Error('No score before the judgments are locked');
  const lock = readJson(lockFile);
  const sheetText = fs.readFileSync(path.join(dir, 'judging/sheet.csv'), 'utf8');
  if (sha(sheetText) !== lock.sheet_sha256) problems.push('the judgments changed after the lock');
  if (fileSha(path.join(dir, 'export/positions.md')) !== lock.positions_sha256) problems.push('the masked answers changed after the lock');
  if (fileSha(path.join(dir, 'operator/mapping.json')) !== lock.mapping_sha256) problems.push('the mapping changed after the lock');
  if (JSON.stringify(plan.decision_rule) !== JSON.stringify(RULE)) problems.push('the plan has another decision rule');
  if (!problems.length) {
    const checked = exportedProblems({ dir, planSha, inputSha });
    problems.push(...checked.problems);
    if (checked.binding_sha256 !== lock.binding_sha256) problems.push('the input binding changed after the lock');
  }
  if (problems.length) throw new Error(`Score refused: ${problems.join('; ')}`);
  const mapping = readJson(path.join(dir, 'operator/mapping.json'));
  if (mapping.positions_sha256 !== lock.positions_sha256) throw new Error('Score refused: the mapping belongs to other masked answers');
  const sheet = readSheet(sheetText, new Map(mapping.rows.map((row) => [row.position, row.label])));
  const records = new Map();
  for (const row of mapping.rows) {
    const file = path.join(dir, 'records', `${row.case_id}.${row.arm}.json`);
    const exists = fs.existsSync(file);
    if ((exists ? fileSha(file) : null) !== row.record_sha256) throw new Error(`Score refused: the record behind ${row.position} changed, appeared, or disappeared after the export`);
    if (!exists) continue;
    const record = readJson(file);
    if (record.plan_sha256 !== planSha) throw new Error(`Score refused: ${row.position} was made under another plan`);
    if (record.mode !== mode) throw new Error(`Score refused: ${row.position} is a ${record.mode} record, and this is a ${mode} score`);
    records.set(row.position, record);
  }
  const keys = mapping.rows.map((row) => `${row.case_id}/${row.arm}`);
  if (new Set(keys).size !== keys.length || mapping.rows.length !== new Set(mapping.rows.map((row) => row.case_id)).size * ARMS.length) throw new Error('Score refused: the mapping does not hold each case once for each arm');
  const runs = [...records.values()].filter((record) => record.arm !== 'B');
  const money = reconcile({ runs, accounting: ledger.accounting(), run_id: planSha.slice(0, 16), name: (record) => record.call_id });
  if (!money.complete) throw new Error(`Score refused: the accounting does not match. ${money.problems.slice(0, 4).join('; ')}`);
  const byCase = new Map();
  for (const row of mapping.rows) {
    const judged = sheet.get(row.position);
    const record = records.get(row.position) || null;
    const useful = judged.supported === 'yes' && judged.proportionate === 'yes' && judged.changes_decision === 'yes';
    // B is the reference and needs no credit. A model arm gets credit only for its own valid answer.
    const credited = row.arm === 'B' ? useful && Boolean(record?.page) : useful && Boolean(record?.validated);
    if (!byCase.has(row.case_id)) byCase.set(row.case_id, {});
    byCase.get(row.case_id)[row.arm] = { position: row.position, record, judged, useful, credited };
  }
  const arms = Object.fromEntries(ARMS.map((arm) => {
    const list = [...byCase.values()].map((item) => item[arm]);
    const own = runs.filter((record) => record.arm === arm);
    const latency = own.flatMap((record) => record.log.attempts.filter((row) => Number.isFinite(row.latency_ms)).map((row) => row.latency_ms));
    const cost = arm === 'B' ? { attempts: 0, committed_micros: 0, settled_micros: 0, unknown: [] } : money.cost(own);
    return [arm, {
      positions: list.length, useful_as_judged: list.filter((row) => row.useful).length, useful_credited: list.filter((row) => row.credited).length,
      missing_or_invalid: list.filter((row) => !row.record?.page || (arm !== 'B' && !row.record.validated && !['policy_only'].includes(row.record.outcome) && !row.record.fallback)).length,
      policy_only: list.filter((row) => row.record?.outcome === 'policy_only').length, fallback: list.filter((row) => row.record?.fallback).length,
      outcomes: list.reduce((all, row) => ({ ...all, [row.record?.outcome || 'no_record']: (all[row.record?.outcome || 'no_record'] || 0) + 1 }), {}),
      invented_facts: list.reduce((sum, row) => sum + Number(row.judged.invented_facts), 0), unsupported_claims: list.reduce((sum, row) => sum + Number(row.judged.unsupported_claims), 0),
      generic_sampling: list.filter((row) => row.judged.generic_sampling === 'yes').length, critical: list.filter((row) => row.judged.critical !== 'none').map((row) => `${row.position}: ${row.judged.critical}`),
      lost_ideas: list.filter((row) => row.judged.lost_idea).map((row) => `${row.position}: ${row.judged.lost_idea}`),
      cost: { attempts: cost.attempts, committed_usd: usd(cost.committed_micros), settled_usd: usd(cost.settled_micros), unknown_charges: cost.unknown }, latency_ms: { median: median(latency), max: latency.length ? Math.max(...latency) : null },
    }];
  }));
  const pairs = (arm, other, items = [...byCase.values()]) => { let wins = 0; let losses = 0; for (const item of items) { if (item[arm].credited && !item[other].credited) wins += 1; if (item[other].credited && !item[arm].credited) losses += 1; } return { wins, losses, net: wins - losses }; };
  // A comparison is complete only when every model position holds an answer the arm itself is responsible for.
  // A halt, a call never made, or a lost call leaves it incomplete, and an incomplete comparison cannot advance an arm or count against one.
  const missing = mapping.rows.filter((row) => !records.get(row.position)?.page).map((row) => ({ position: row.position, case_id: row.case_id, arm: row.arm, outcome: records.get(row.position)?.outcome || 'no_record' }));
  const gaps = mapping.rows.filter((row) => row.arm !== 'B').filter((row) => { const record = records.get(row.position); return !record || halts(record) || record.outcome === 'not_run'; });
  // An unknown charge keeps its whole reservation and blocks advancement, even when every answer exists.
  const unknownCharges = money.whole_program.unknown;
  const complete = !gaps.length && !unknownCharges.length;
  const rule = plan.decision_rule;
  const decide = (arm) => {
    const row = arms[arm]; const pair = pairs(arm, 'B');
    const failed = [complete ? null : 'the comparison is halted or incomplete, so it is inconclusive for advancement', row.useful_credited >= rule.useful_at_least ? null : `${row.useful_credited} of ${row.positions} useful, ${rule.useful_at_least} needed`, pair.net >= rule.net_wins_over_b_at_least ? null : `${pair.net} net wins over B, ${rule.net_wins_over_b_at_least} needed`, row.invented_facts <= rule.invented_facts_at_most ? null : `${row.invented_facts} invented facts`, row.critical.length <= rule.critical_violations_at_most ? null : `${row.critical.length} critical violations`, money.complete ? null : 'costs not reconciled', unknownCharges.length ? `${unknownCharges.length} unknown charge${unknownCharges.length === 1 ? '' : 's'} in the run` : null].filter(Boolean);
    return { versus_b: pair, advance: !failed.length, failed };
  };
  const decision = { C: decide('C'), D: decide('D') };
  const both = decision.C.advance && decision.D.advance;
  const verdict = !complete ? `INCONCLUSIVE. The comparison is halted or incomplete: ${gaps.length} model positions have no answer the arm is responsible for, or come from a halted attempt, and ${unknownCharges.length} charges are unknown. No arm advances, and this is not evidence that an arm failed.` : both ? 'Both meet the rule. Prefer C unless D adds distinct business value. Read the lost ideas before deciding.' : decision.C.advance ? 'Only C meets the rule.' : decision.D.advance ? 'Only D meets the rule. Find what the fixed list suppressed before anything else.' : 'Neither meets the rule. Explain the failures. Do not commission more synthetic tests automatically.';
  // Secondary and descriptive only: the cases where a model was asked at all. The primary rule, its thresholds, and its eight-case denominator do not change.
  const shared = [...byCase.entries()].filter(([, item]) => ['C', 'D'].some((arm) => item[arm].record?.outcome === 'policy_only'));
  const eligible = [...byCase.entries()].filter(([id]) => !shared.some(([other]) => other === id)).map(([, item]) => item);
  const describe = (arm) => ({ positions: eligible.length, useful_as_judged: eligible.filter((item) => item[arm].useful).length, useful_credited: eligible.filter((item) => item[arm].credited).length, fallback: eligible.filter((item) => item[arm].record?.fallback).length, missing: eligible.filter((item) => !item[arm].record?.page).length });
  const secondary = {
    label: 'SECONDARY AND DESCRIPTIVE ONLY. Model-eligible cases. It does not change the decision, the thresholds, or the denominator, and it cannot rescue a score.',
    eligible_cases: eligible.length,
    arms: Object.fromEntries(ARMS.map((arm) => [arm, describe(arm)])),
    c_versus_b: pairs('C', 'B', eligible), d_versus_b: pairs('D', 'B', eligible), c_versus_d: pairs('C', 'D', eligible),
    shared_policy_outcomes: shared.map(([id, item]) => ({ case_id: id, outcomes: Object.fromEntries(ARMS.map((arm) => [arm, item[arm].record?.outcome || 'no_record'])), judged_useful: Object.fromEntries(ARMS.map((arm) => [arm, item[arm].useful])), model_credit: 'none: a shared policy decision' })),
  };
  const report = {
    mode, evidence: mode === 'live' ? 'eight fictional cases, one evaluator. It cannot prove superiority, safety, or willingness to pay' : 'REHEARSAL WITH FAKE RESPONSES AND A STUB JUDGE. NOT EVIDENCE OF ANY KIND',
    status: complete ? 'complete' : 'inconclusive', missing,
    plan_sha256: planSha, input_sha256: inputSha, rule, lock_sha256: fileSha(lockFile), evaluator: lock.evaluator, arms, c_versus_d: pairs('C', 'D'), decision, verdict, secondary,
    accounting: { complete: money.complete, attempts: money.attempts, whole_pilot: { attempts: money.whole_program.attempts, committed_usd: usd(money.whole_program.committed_micros), settled_usd: usd(money.whole_program.settled_micros), unknown_charges: money.whole_program.unknown } },
  };
  if (write) writeOnce(path.join(dir, 'scored.json'), report);
  return report;
}

// ---------- Offline rehearsal ----------
// Fake answers, labeled as fake in every field a person reads. They exist to exercise the code, never to say anything about a model.
function stubEngine({ plan, ledger, model = plan.model, script = {} }) {
  const calls = [];
  const send = async ({ body }) => {
    const sent = JSON.parse(body.toString('utf8'));
    const request = JSON.parse(sent.messages[1].content);
    const arm = sent.messages[0].content === D_SYSTEM ? 'D' : sent.messages[0].content === C_SYSTEM ? 'C' : '?';
    calls.push({ arm, request_id: request.request_id, bytes: body.length });
    const step = script[calls.length] || script[`${arm}`] || null;
    if (step instanceof Error) throw step;
    if (typeof step === 'function') return step({ request, sent, arm });
    const usage = { prompt_tokens: Math.ceil(body.length / 4), completion_tokens: 900, total_tokens: Math.ceil(body.length / 4) + 900 };
    const facts = request.facts.slice(0, 2).map((row) => row.id);
    const answer = arm === 'D'
      ? { request_id: request.request_id, kind: 'test', facts, cause: 'STUB: a fake cause for the rehearsal, not a model answer', step: 'STUB: a fake first step for the rehearsal', decides: 'STUB: a fake decision rule', uncertainty: 'STUB: fake uncertainty' }
      : { request_id: request.request_id, proposals: [], ranking: request.candidates.length ? [request.candidates[0].id] : [], concerns: [], abstain: request.candidates.length ? null : 'facts_too_thin' };
    return { text: JSON.stringify(answer), model, usage, provider_id: 'STUB', service_tier: 'default', unexpected: [], finish_reason: 'stop' };
  };
  return { calls, send, ledger, bound: boundOf(plan), authorize: () => ({ ok: true, external: { ceiling_micros: limitsOf(plan).total_micros, ours_micros: 0 } }) };
}
function rehearsalPlan(base = root) {
  const plan = readJson(at('plan.json', base));
  return { ...plan, status: 'REHEARSAL COPY: fake people and fake commitments', cases_sha256: 'REHEARSAL', cases_screened_by: 'REHEARSAL', criteria_sha256: 'REHEARSAL', evaluator: 'STUB EVALUATOR', operator: 'STUB OPERATOR', method_sha256: methodSha(base) };
}
// A stub judge with a fixed pattern. It knows nothing about quality.
function stubJudgments(dir) {
  const blank = parseCsv(fs.readFileSync(path.join(dir, 'export/judging-sheet.csv'), 'utf8')).slice(1).filter((row) => row[0]);
  return `${SHEET.join(',')}\n${blank.map(([position, label], index) => [position, label, index % 3 ? 'yes' : 'no', 'yes', index % 2 ? 'yes' : 'no', '0', '0', 'no', 'none', '', 'STUB JUDGE'].map(csvCell).join(',')).join('\n')}\n`;
}
async function rehearse({ base = root, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pilot-rehearsal-')), script = {}, random = crypto.randomInt } = {}) {
  const plan = rehearsalPlan(base);
  const planSha = sha(JSON.stringify(plan));
  const { cases, sha256: inputSha } = loadCases(at('dev/throwaway-cases.json', base), { base });
  const ledger = openLedger(path.join(dir, 'ledger'), { terms: planSha, limits: limitsOf(plan) });
  const engine = stubEngine({ plan, ledger, script });
  const run = await runPilot({ cases, plan, planSha, inputSha, mode: 'rehearsal', engine, dir });
  const exported = exportBlind({ cases, dir, planSha, inputSha, random });
  const sheetFile = path.join(dir, 'stub-sheet.csv');
  fs.writeFileSync(sheetFile, stubJudgments(dir));
  lockJudgments({ dir, sheetFile, evaluator: 'STUB EVALUATOR', planSha, inputSha });
  const report = scorePilot({ dir, plan, planSha, inputSha, mode: 'rehearsal', ledger });
  return { dir, plan, planSha, inputSha, cases, run, exported, report, calls: engine.calls, problems: planProblems(plan, { cases, base }) };
}

module.exports = { ALLOWED, ARMS, CEILING, RULE, HALT, MISSING, SHEET, allowed, readPilotSet, toCase, loadCases, dependencies, methodHashes, methodSha, freezeProblems, settingsOf, limitsOf, boundOf, costTable, planProblems, approvalProblems, backstopProblems, externalOf, integrityProblems, createPilotAuthorizer, pageText, runPilot, exportBlind, parseCsv, readSheet, lockJudgments, scorePilot, stubEngine, rehearsalPlan, stubJudgments, rehearse, guarded };

// ---------- Command line ----------
async function main([command, ...args]) {
  const plan = () => readJson(at('plan.json'));
  const run = at('run');
  if (command === 'rehearse') {
    const made = await rehearse();
    const summary = { label: 'OFFLINE REHEARSAL WITH FAKE RESPONSES. NOT MODEL EVIDENCE.', method_sha256: methodSha(), cases: made.cases.map((row) => row.id), stub_calls: made.calls.length, run: made.run, exported: made.exported, plan_problems_for_dev_cases: made.problems, report: made.report };
    if (args.includes('--write')) { fs.mkdirSync(at('rehearsal'), { recursive: true }); fs.writeFileSync(at('rehearsal/summary.json'), `${JSON.stringify(summary, null, 1)}\n`); }
    fs.rmSync(made.dir, { recursive: true, force: true });
    console.log(`REHEARSAL, fake responses: ${made.calls.length} stub calls, ${made.exported.positions} masked positions, ${made.exported.missing} missing, accounting ${made.report.accounting.complete ? 'complete' : 'NOT complete'}. Verdict on fake data: ${made.report.verdict}`);
    return 0;
  }
  if (command === 'freeze') { writeOnce(at('freeze.json'), { version: 1, frozen_on: new Date().toISOString().slice(0, 10), node: process.version, prompts: { C: sha(C_SYSTEM), D: sha(D_SYSTEM) }, method_sha256: methodSha(), files: methodHashes() }); console.log(`Frozen: ${dependencies().length} files, method ${methodSha()}`); return 0; }
  if (command === 'check') { const found = freezeProblems(); console.log(found.length ? found.join('\n') : `The method matches the freeze: ${methodSha()}`); return found.length ? 1 : 0; }
  if (command === 'plan') {
    const current = plan();
    const file = fs.existsSync(at('cases/pilot-cases.json')) ? at('cases/pilot-cases.json') : at('dev/throwaway-cases.json');
    const { cases, kind, sha256 } = loadCases(file);
    const table = costTable(current, cases);
    console.log(JSON.stringify({ cases_from: kind, cases_sha256: sha256, ...table, worst_total_usd: usd(table.worst_total_micros), largest_attempt_usd: usd(table.largest_attempt_micros), plan_sha256: fileSha(at('plan.json')), problems_for_a_live_run: planProblems(current, { cases, live: true, file_sha256: sha256 }) }, null, 1));
    return 0;
  }
  if (command === 'run') {
    if (!args.includes('--live')) { console.log('This step only sends requests. It needs --live, and then the owner\'s approval of this exact plan. Use rehearse for an offline run.'); return 1; }
    const planBytes = fs.readFileSync(at('plan.json'));
    const current = JSON.parse(planBytes);
    const planSha = sha(planBytes);
    const file = path.join(root, current.cases_file || '');
    if (!fs.existsSync(file)) { console.error('BLOCKED: the eight pilot cases have not been supplied'); return 1; }
    const { cases, sha256 } = loadCases(file, { screened_by: current.cases_screened_by });
    const found = planProblems(current, { cases, live: true, file_sha256: sha256 });
    const approvalFile = at('approval.json');
    const approval = fs.existsSync(approvalFile) ? readJson(approvalFile) : null;
    found.push(...approvalProblems(approval, { plan: current, planSha }));
    // The whole planned reservation must fit under the provider limit before the first request. An existing ledger is read, never created, here.
    if (approval) found.push(...backstopProblems({ approval, plan: current, planSha, cases, accounting: fs.existsSync(path.join(run, 'ledger')) ? openLedger(path.join(run, 'ledger'), { terms: planSha, limits: limitsOf(current) }).accounting() : { rows: [] } }));
    if (found.length) { console.error(`BLOCKED:\n- ${found.join('\n- ')}`); return 1; }
    const key = process.env.PILOT_MODEL_API_KEY;
    if (!key) { console.error('BLOCKED: no key for the pilot project'); return 1; }
    const { createPilotTransport } = require('../services/advisor/pilot/transport');
    const ledger = openLedger(path.join(run, 'ledger'), { terms: planSha, limits: limitsOf(current) });
    const engine = { send: createPilotTransport({ endpoint: current.endpoint, apiKey: key, fetch: globalThis.fetch }), ledger, bound: boundOf(current), authorize: createPilotAuthorizer({ planBytes, cases, ledger }) };
    const done = await runPilot({ cases, plan: current, planSha, inputSha: sha256, mode: 'live', engine, dir: run });
    console.log(JSON.stringify({ ...done, ledger: ledger.report() }, null, 1));
    return done.halted ? 1 : 0;
  }
  const source = () => { const current = plan(); return { current, planSha: fileSha(at('plan.json')), ...loadCases(path.join(root, current.cases_file)) }; };
  if (command === 'export') { const { cases, planSha, sha256 } = source(); console.log(JSON.stringify(exportBlind({ cases, dir: run, planSha, inputSha: sha256 }))); return 0; }
  if (command === 'lock') { const [sheetFile, evaluator] = args; const { planSha, sha256 } = source(); console.log(JSON.stringify(lockJudgments({ dir: run, sheetFile, evaluator, planSha, inputSha: sha256 }))); return 0; }
  if (command === 'score') {
    const planBytes = fs.readFileSync(at('plan.json'));
    const current = JSON.parse(planBytes);
    const ledger = openLedger(path.join(run, 'ledger'), { terms: sha(planBytes), limits: limitsOf(current) });
    const { sha256 } = loadCases(path.join(root, current.cases_file));
    console.log(JSON.stringify(scorePilot({ dir: run, plan: current, planSha: sha(planBytes), inputSha: sha256, mode: 'live', ledger }), null, 1));
    return 0;
  }
  console.log('Commands: rehearse [--write], freeze, check, plan, run --live, export, lock <sheet> <evaluator>, score');
  return 1;
}
if (require.main === module) main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (error) => { console.error(error.message); process.exitCode = 1; });
