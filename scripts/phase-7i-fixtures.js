'use strict';

// Throwaway cases and stub replies for the Phase 7I tests. Nothing here is evidence, and no name or answer comes from an independent set.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { describeSet, loadSet } = require('../services/advisor/inputs');
const { createBound } = require('../services/advisor/authorization');
const { openTrust, sign, envelopeSha, canonical, sha } = require('../services/advisor/trust');
const { createWitness } = require('../services/advisor/witness');
const { SETTINGS } = require('./phase-7i-run');

function fixture(id, notes, { stack = [], forbidden = [], family = 'stub', customer_replies = false, name = `Throwaway ${id}`, pair, ...workflow } = {}) {
  const own = { customer_id: id, assessment_id: `t-${id}`, assessment_version: 1 };
  return {
    case_id: id, family, customer_replies, ...(pair ? { pair } : {}), statements: notes.map((text) => ({ ...own, text, source: 'office note' })), observations: [],
    profile: { id, assessment: { id: `t-${id}`, version: 1 }, synthetic: true, company_name: name, industry: 'stub trade', people: 12, region: 'US', stack: stack.map((item) => ({ name: item, slug: null })), forbidden, goals: [], workflows: [{ id: 'work', function: 'office work', statement: 'Two people spend 12 hours a week on this work.', people: 2, hours_per_week: 12, hours_are_total: true, hourly_rate_usd: null, volume: 'about 80 jobs a month', ...workflow }] },
  };
}

// Writes the cases to a scratch file and loads them the way a real run does.
function scratchSet(cases, { purpose = 'trial', ...extra } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'throwaway-'));
  try {
    const file = path.join(dir, 'set.json');
    fs.writeFileSync(file, JSON.stringify({ kind: 'development', cases, ...extra }));
    return loadSet(file, { list: { reviewed_by: 'stub', reviewed_on: '2026-12-21', entries: [describeSet(file, { purposes: [purpose], version: 1 })] }, purpose, live: true });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const scratch = (cases) => scratchSet(cases).cases;

const proposal = (change = {}) => ({
  cause: 'record_is_wrong', verb: 'trace', words: { id: 'S1', text: 'colours on screen and on paper disagree' }, other: null, sample: 5, agree_at: 3, look_for: 'which_record_was_right', change: null, capability: null, product: null,
  owner: 'the person responsible for office work', approval: 'nothing_to_approve', permission: 'look_only', if_true: 'keep_one_master', alternatives: ['correct_the_record'], uncertainty: 'nobody_has_counted', supports: ['S1'], against: [], ...change,
});
const reply = (request, change = {}) => ({ request_id: request.request_id, proposals: [], ranking: ['R1'], concerns: [], abstain: null, ...change });

const RATES = Object.freeze({ input_usd_per_million_tokens: 2, cache_write_usd_per_million_tokens: 2.5, output_usd_per_million_tokens: 10 });
const USAGE = Object.freeze({ prompt_tokens: 2500, completion_tokens: 900, total_tokens: 3400 });
// A ledger in memory for tests that are not about the ledger.
function memoryLedger(limit = 5e6) {
  const rows = [];
  const heads = ['start'];
  const step = () => { heads.push(`step-${heads.length}`); return heads.at(-1); };
  return {
    rows, reserve: ({ call_id: call, attempt, micros }) => { if (!micros) return { ok: false, reason: 'no_safe_bound' }; if (rows.reduce((sum, row) => sum + (row.charged ?? row.micros), 0) + micros > limit) return { ok: false, reason: 'total_limit' }; rows.push({ id: `${call}#${attempt}`, call_id: call, attempt, micros, charged: null, settled: false }); return { ok: true, id: `${call}#${attempt}`, micros, head: step() }; },
    settle: ({ id, micros }) => { Object.assign(rows.find((row) => row.id === id), { charged: micros, settled: true }); step(); }, head: () => heads.at(-1), holds: (digest) => heads.includes(digest),
    accounting: () => ({ version: 1, frozen: null, head: heads.at(-1), rows: rows.map((row) => ({ id: row.id, call_id: row.call_id, attempt: row.attempt, reserved_micros: row.micros, charged_micros: row.charged, settled: row.settled, usage: null })) }),
  };
}

// Throwaway people with throwaway keys. They exist only while a test runs and prove nothing about any real person.
const CAST = Object.freeze({ owner: 'Stub Owner', implementer: 'Stub Implementer', judge: 'Stub Judge', custodian: 'Stub Custodian', independent_reviewer: 'Stub Reviewer', run_witness: 'Stub Witness', billing_verifier: 'Stub Billing', risk_reviewer: 'Stub Risk Reviewer', responsible_person: 'Stub Safety Lead' });
const idOf = (role) => `stub-${role.replace(/_/g, '-')}`;
function cast({ kind = 'test', extra = [], change = (row) => row } = {}) {
  const keys = {};
  const rows = [...Object.entries(CAST).map(([role, name]) => ({ person_id: idOf(role), name, roles: [role] })), ...extra].map((row) => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    keys[row.person_id] = privateKey.export({ type: 'pkcs8', format: 'pem' });
    return change({ ...row, public_key: publicKey.export({ type: 'spki', format: 'pem' }), valid_from: '2026-01-01T00:00:00Z', valid_until: '2027-12-31T00:00:00Z' });
  });
  const text = JSON.stringify({ kind, people: rows });
  const signer = (role) => { const id = keys[role] ? role : idOf(role); return { person_id: id, private_key: keys[id] }; };
  return { rows, text, digest: sha(text), trust: openTrust(text, { expected_sha256: sha(text) }), signer, people: Object.fromEntries(['implementer', 'judge', 'custodian', 'run_witness'].map((role) => [role, idOf(role)])) };
}
const witnessFor = (who, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'witness-'))) => createWitness({ dir, trust: who.trust, signer: who.signer('run_witness') });

// The four signed papers of a stub approval. `change` may edit any of them before it is signed.
const HEX = (letter) => letter.repeat(64);
function papers(who, change = () => {}, { now = Date.now() } = {}) {
  const at = (ago) => new Date(now - ago).toISOString();
  const date = (offset) => new Date(now + offset * 86400000).toISOString().slice(0, 10);
  const by = { approval: 'owner', independent_review: 'independent_reviewer', cost_basis: 'billing_verifier', external_balance: 'billing_verifier' };
  const same = { provider: SETTINGS.provider, endpoint: SETTINGS.endpoint, model: SETTINGS.model };
  const row = {
    approval: { type: 'run_approval', signed_at: at(3600000), approved_on: date(0), expires_on: date(7), purposes: ['comparison'], ...same, method_sha256: HEX('1'), input_list_sha256: HEX('2'), run_manifest_sha256: [HEX('3')], people: { ...who.people }, data_boundary: 'synthetic cases only', external_scope: { kind: 'dedicated', id: 'stub-project', usd: 30 },
      limits: { hard_total_usd: 30, hard_per_decision_usd: 0.2, hard_total_attempts: 240, max_total_retries: 120, attempt_timeout_ms: SETTINGS.attempt_timeout_ms, gate_average_usd_per_primary_case: 0.1, gate_p95_decision_ms: 60000 } },
    independent_review: { type: 'independent_review', signed_at: at(3600000), verdict: 'approved to run', method_sha256: HEX('1'), run_manifest_sha256: [HEX('3')] },
    cost_basis: { type: 'cost_basis', signed_at: at(7200000), ...same, ...RATES, pricing_tier: 'stub tier', long_context_from_tokens: 272000, framing_tokens_max: 2000, token_is_at_least_one_byte: true, output_limit_includes_reasoning: true, sources: { rates: 'stub', tokenizer: 'stub', framing: 'stub', output: 'stub', tier: 'stub' } },
    external_balance: { type: 'external_balance', signed_at: at(60000), provider: SETTINGS.provider, scope_kind: 'dedicated', scope_id: 'stub-project', hard_stop: true, hard_stop_evidence: 'stub', limit_micros: 30e6, used_micros: 0, ours_micros: 0, others_may_spend_micros: 0 },
  };
  change(row, by);
  const cost = sign(row.cost_basis, who.signer(by.cost_basis));
  const signed = { cost_basis: cost, approval: sign({ cost_basis_sha256: envelopeSha(cost), ...row.approval }, who.signer(by.approval)) };
  for (const name of ['independent_review', 'external_balance']) signed[name] = sign(row[name], who.signer(by[name]));
  return signed;
}

// Each step is an error to throw, a raw reply, or a function from the request to the reply object.
function engine(...steps) {
  const calls = [];
  const send = async ({ body }) => {
    const sent = JSON.parse(body.toString('utf8'));
    const request = JSON.parse(sent.messages[1].content);
    const step = steps[Math.min(calls.length, steps.length - 1)];
    calls.push(request);
    if (step instanceof Error) throw step;
    const made = typeof step === 'function' ? { text: JSON.stringify(step(request)) } : step;
    return { usage: USAGE, provider_id: 'stub', model: sent.model, ...made };
  };
  return { calls, send, ledger: memoryLedger(), authorize: () => ({ ok: true, external: { ceiling_micros: 1e9, ours_micros: 0 } }), settings: SETTINGS, bound: createBound(RATES) };
}

module.exports = { fixture, scratch, scratchSet, proposal, reply, engine, memoryLedger, cast, idOf, witnessFor, papers, HEX, canonical, sha, sign, envelopeSha, RATES, USAGE };
