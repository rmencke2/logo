'use strict';

// One durable spending record that every process shares. Money is counted in whole micro-dollars.
//   estimate     what a call may cost on average. It is never recorded here
//   reservation  the most a call may cost. It counts against the limit until the call is settled
//   charge       computed from the usage the provider reported, at the approved rates. It is not an invoice
// The file only grows. Each line holds the digest of the line before it, and a second file holds the last digest.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const sha = (text) => crypto.createHash('sha256').update(text).digest('hex');
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const whole = (value) => Number.isSafeInteger(value) && value >= 0;
const LIMITS = Object.freeze(['total_micros', 'per_decision_micros', 'attempts', 'retries']);

function syncDir(dir) { const handle = fs.openSync(dir, 'r'); try { fs.fsyncSync(handle); } finally { fs.closeSync(handle); } }

function openLedger(dir, { terms, limits, wait_ms: waitMs = 5000 }) {
  if (!/^[0-9a-f]{64}$/.test(terms || '')) throw new Error('A ledger needs the digest of the approved terms');
  for (const name of LIMITS) if (!whole(limits?.[name])) throw new Error(`A ledger needs a whole number for ${name}`);
  const file = path.join(dir, 'ledger.jsonl');
  const head = path.join(dir, 'head.json');
  const lock = path.join(dir, 'ledger.lock');
  fs.mkdirSync(dir, { recursive: true });

  // A lock left by a crash is never broken automatically. That needs a person, because money may be in flight.
  function locked(work) {
    const until = Date.now() + waitMs;
    let handle = null;
    while (handle == null) {
      try { handle = fs.openSync(lock, 'wx'); } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        if (Date.now() > until) throw new Error('The ledger is locked. Another process is using it, or one stopped while writing. A person must check before anything else is spent.');
        pause(5);
      }
    }
    try { fs.writeSync(handle, String(process.pid)); return work(); } finally { fs.closeSync(handle); fs.unlinkSync(lock); }
  }

  function readAll() {
    const exists = fs.existsSync(file);
    if (exists !== fs.existsSync(head) && !(exists && !fs.existsSync(head) && fs.readFileSync(file, 'utf8').split('\n').length === 2)) throw new Error('The ledger is damaged: one of its two files is missing');
    if (!exists) return [];
    const text = fs.readFileSync(file, 'utf8');
    if (text && !text.endsWith('\n')) throw new Error('The ledger is damaged: the last line is cut off');
    let last = '';
    const events = text.split('\n').filter(Boolean).map((line, index) => {
      let row;
      try { row = JSON.parse(line); } catch { throw new Error(`The ledger is damaged at line ${index + 1}`); }
      const { digest, ...rest } = row;
      if (rest.seq !== index + 1 || rest.previous !== last || digest !== sha(JSON.stringify(rest))) throw new Error(`The ledger is damaged at line ${index + 1}`);
      last = digest;
      return row;
    });
    if (fs.existsSync(head)) {
      const saved = JSON.parse(fs.readFileSync(head, 'utf8'));
      // The line is written before the head, so a crash can leave the head exactly one line behind. Anything else means lines were lost.
      const at = events[saved.seq - 1];
      if (!at || at.digest !== saved.digest || events.length - saved.seq > 1) throw new Error('The ledger is damaged: lines are missing');
    }
    return events;
  }

  function append(events, body) {
    const rest = { seq: events.length + 1, at: new Date().toISOString(), previous: events.at(-1)?.digest || '', ...body };
    const row = { ...rest, digest: sha(JSON.stringify(rest)) };
    const handle = fs.openSync(file, 'a');
    try { fs.writeSync(handle, `${JSON.stringify(row)}\n`); fs.fsyncSync(handle); } finally { fs.closeSync(handle); }
    const next = `${head}.${process.pid}`;
    const other = fs.openSync(next, 'w');
    try { fs.writeSync(other, JSON.stringify({ seq: row.seq, digest: row.digest })); fs.fsyncSync(other); } finally { fs.closeSync(other); }
    fs.renameSync(next, head);
    syncDir(dir);
    events.push(row);
    return row;
  }

  function stateOf(events) {
    const calls = new Map();
    let frozen = null;
    for (const row of events) {
      if (row.type === 'reserve') calls.set(row.id, { ...row, charged: null, settled: false });
      if (row.type === 'settle') Object.assign(calls.get(row.id), { charged: row.micros, settled: true, usage: row.usage });
      if (row.type === 'freeze') frozen = row.reason;
      if (row.type === 'reconcile') frozen = null;
    }
    const rows = [...calls.values()];
    // An unknown charge counts as its whole reservation, for ever.
    const cost = (list) => list.reduce((sum, row) => sum + (row.charged ?? row.micros), 0);
    return { calls, rows, frozen, committed: cost(rows), cost, charged: rows.reduce((sum, row) => sum + (row.charged || 0), 0), unknown: rows.filter((row) => row.charged == null) };
  }

  function begin(events) {
    if (!events.length) append(events, { type: 'open', terms, limits });
    const [first] = events;
    if (first.type !== 'open' || first.terms !== terms || JSON.stringify(first.limits) !== JSON.stringify(limits)) throw new Error('The ledger belongs to other approved terms');
  }

  locked(() => begin(readAll()));
  return {
    reserve({ call_id: callId, attempt, micros }) {
      if (typeof callId !== 'string' || !callId || !Number.isInteger(attempt) || attempt < 1 || !whole(micros) || micros === 0) return { ok: false, reason: 'no_safe_bound' };
      return locked(() => {
        const events = readAll();
        begin(events);
        const state = stateOf(events);
        const id = `${callId}#${attempt}`;
        const same = state.rows.filter((row) => row.call_id === callId);
        const no = (reason) => ({ ok: false, reason });
        if (state.frozen) return no(`ledger_frozen: ${state.frozen}`);
        if (state.calls.has(id)) return no('already_used');
        if (attempt !== same.length + 1) return no('attempt_out_of_order');
        if (state.rows.length + 1 > limits.attempts) return no('attempt_limit');
        if (attempt > 1 && state.rows.filter((row) => row.attempt > 1).length + 1 > limits.retries) return no('retry_limit');
        if (state.cost(same) + micros > limits.per_decision_micros) return no('decision_limit');
        if (state.committed + micros > limits.total_micros) return no('total_limit');
        append(events, { type: 'reserve', id, call_id: callId, attempt, micros });
        return { ok: true, id, micros };
      });
    },
    // `micros` null means the charge is not known. The reservation then stays.
    settle({ id, micros, usage = null, note = null }) {
      return locked(() => {
        const events = readAll();
        const call = stateOf(events).calls.get(id);
        if (!call) throw new Error(`No reservation ${id}`);
        if (call.settled) throw new Error(`${id} is already settled`);
        if (micros !== null && !whole(micros)) throw new Error('A charge must be a whole number of micro-dollars, or null');
        append(events, { type: 'settle', id, micros, usage, note });
        const after = stateOf(events);
        if (micros !== null && micros > call.micros) append(events, { type: 'freeze', reason: `${id} cost ${micros}, more than the ${call.micros} reserved` });
        else if (after.committed > limits.total_micros) append(events, { type: 'freeze', reason: 'the total limit was passed' });
      });
    },
    // Only a person can lift a freeze. The overrun itself stays in the record.
    reconcile({ by, reason }) {
      if (!by || !reason) throw new Error('A reconciliation needs a name and a reason');
      return locked(() => { const events = readAll(); if (!stateOf(events).frozen) throw new Error('The ledger is not frozen'); append(events, { type: 'reconcile', by, reason }); });
    },
    report() {
      return locked(() => {
        const { rows, frozen, committed, charged, unknown } = stateOf(readAll());
        const retries = rows.filter((row) => row.attempt > 1).length;
        return { attempts: rows.length, retries, committed_micros: committed, charged_micros: charged, unknown_charges: unknown.map((row) => ({ id: row.id, reserved_micros: row.micros, outstanding: !row.settled })), overruns: rows.filter((row) => row.charged > row.micros).map((row) => ({ id: row.id, reserved_micros: row.micros, charged_micros: row.charged })), frozen, left_micros: Math.max(0, limits.total_micros - committed) };
      });
    },
    charges: () => locked(() => new Map(stateOf(readAll()).rows.map((row) => [row.id, { reserved: row.micros, charged: row.charged }]))),
  };
}

module.exports = { openLedger, LIMITS };
