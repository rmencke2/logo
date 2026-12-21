'use strict';

// Throwaway cases and stub replies for the Phase 7I tests. Nothing here is evidence, and no name or answer comes from an independent set.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { describeSet, loadSet } = require('../services/advisor/inputs');
const { createBound } = require('../services/advisor/authorization');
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
  return {
    rows, reserve: ({ call_id: call, attempt, micros }) => { if (!micros) return { ok: false, reason: 'no_safe_bound' }; if (rows.reduce((sum, row) => sum + (row.charged ?? row.micros), 0) + micros > limit) return { ok: false, reason: 'total_limit' }; rows.push({ id: `${call}#${attempt}`, micros, charged: null }); return { ok: true, id: `${call}#${attempt}`, micros }; },
    settle: ({ id, micros }) => { rows.find((row) => row.id === id).charged = micros; }, charges: () => new Map(rows.map((row) => [row.id, { reserved: row.micros, charged: row.charged }])),
  };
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
  return { calls, send, ledger: memoryLedger(), settings: SETTINGS, bound: createBound(RATES) };
}

module.exports = { fixture, scratch, scratchSet, proposal, reply, engine, memoryLedger, RATES, USAGE };
