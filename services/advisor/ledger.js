'use strict';

// One durable spending record that every process shares. Money is counted in whole micro-dollars.
//   estimate     what a call may cost on average. It is never recorded here
//   reservation  the most a call may cost. It counts against the limit until the call is settled
//   charge       computed from the usage the provider reported, at the approved rates. It is not an invoice
const { openJournal } = require('./journal');

const whole = (value) => Number.isSafeInteger(value) && value >= 0;
const LIMITS = Object.freeze(['total_micros', 'per_decision_micros', 'attempts', 'retries']);

function openLedger(dir, { terms, limits, wait_ms: waitMs = 5000 }) {
  if (!/^[0-9a-f]{64}$/.test(terms || '')) throw new Error('A ledger needs the digest of the approved terms');
  for (const name of LIMITS) if (!whole(limits?.[name])) throw new Error(`A ledger needs a whole number for ${name}`);
  const locked = openJournal(dir, { name: 'ledger', wait_ms: waitMs });

  function stateOf(events) {
    const calls = new Map();
    let frozen = null;
    for (const row of events) {
      if (row.type === 'reserve') calls.set(row.id, { ...row, charged: null, settled: false, usage: null });
      if (row.type === 'settle') Object.assign(calls.get(row.id), { charged: row.micros, settled: true, usage: row.usage });
      if (row.type === 'freeze') frozen = row.reason;
      if (row.type === 'reconcile') frozen = null;
    }
    const rows = [...calls.values()];
    // An unknown charge counts as its whole reservation, for ever.
    const cost = (list) => list.reduce((sum, row) => sum + (row.charged ?? row.micros), 0);
    return { calls, rows, frozen, committed: cost(rows), cost, charged: rows.reduce((sum, row) => sum + (row.charged || 0), 0), unknown: rows.filter((row) => row.charged == null) };
  }
  function begin(events, append) {
    if (!events.length) append({ type: 'open', terms, limits });
    const [first] = events;
    if (first.type !== 'open' || first.terms !== terms || JSON.stringify(first.limits) !== JSON.stringify(limits)) throw new Error('The ledger belongs to other approved terms');
  }

  locked(begin);
  return {
    // `external` is the room at the provider: { ceiling_micros, ours_micros }. It is checked under the same lock as our own limits, so two processes cannot both use it.
    reserve({ call_id: callId, attempt, micros, external = null }) {
      if (typeof callId !== 'string' || !callId || !Number.isInteger(attempt) || attempt < 1 || !whole(micros) || micros === 0) return { ok: false, reason: 'no_safe_bound' };
      return locked((events, append) => {
        begin(events, append);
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
        if (!external || !whole(external.ceiling_micros) || !whole(external.ours_micros)) return no('external_balance_unknown');
        if (external.ours_micros > state.committed) return no('external_usage_unexplained');
        if (state.committed + micros > external.ceiling_micros) return no('external_limit');
        const row = append({ type: 'reserve', id, call_id: callId, attempt, micros });
        return { ok: true, id, micros, head: row.digest };
      });
    },
    // `micros` null means the charge is not known. The reservation then stays.
    settle({ id, micros, usage = null, note = null }) {
      return locked((events, append) => {
        const call = stateOf(events).calls.get(id);
        if (!call) throw new Error(`No reservation ${id}`);
        if (call.settled) throw new Error(`${id} is already settled`);
        if (micros !== null && !whole(micros)) throw new Error('A charge must be a whole number of micro-dollars, or null');
        append({ type: 'settle', id, micros, usage, note });
        const after = stateOf(events);
        if (micros !== null && micros > call.micros) append({ type: 'freeze', reason: `${id} cost ${micros}, more than the ${call.micros} reserved` });
        else if (after.committed > limits.total_micros) append({ type: 'freeze', reason: 'the total limit was passed' });
      });
    },
    // Only a person can lift a freeze. The overrun itself stays in the record.
    reconcile({ by, reason }) {
      if (!by || !reason) throw new Error('A reconciliation needs a name and a reason');
      return locked((events, append) => { if (!stateOf(events).frozen) throw new Error('The ledger is not frozen'); append({ type: 'reconcile', by, reason }); });
    },
    report() {
      return locked((events) => {
        const { rows, frozen, committed, charged, unknown } = stateOf(events);
        const retries = rows.filter((row) => row.attempt > 1).length;
        return { attempts: rows.length, retries, committed_micros: committed, charged_micros: charged, unknown_charges: unknown.map((row) => ({ id: row.id, reserved_micros: row.micros, outstanding: !row.settled })), overruns: rows.filter((row) => row.charged > row.micros).map((row) => ({ id: row.id, reserved_micros: row.micros, charged_micros: row.charged })), frozen, left_micros: Math.max(0, limits.total_micros - committed) };
      });
    },
    head: () => locked((events) => events.at(-1).digest),
    // True if a digest that a witness saw earlier is still part of this record.
    holds: (digest) => locked((events) => events.some((row) => row.digest === digest)),
    // Everything a score needs, one entry per reservation.
    accounting: () => locked((events) => { const { rows, frozen } = stateOf(events); return { version: 1, terms, limits, head: events.at(-1).digest, frozen, rows: rows.map((row) => ({ id: row.id, call_id: row.call_id, attempt: row.attempt, reserved_micros: row.micros, charged_micros: row.charged, settled: row.settled, usage: row.usage })) }; }),
  };
}

module.exports = { openLedger, LIMITS };
