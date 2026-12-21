'use strict';

// Matches every attempt in the decision records with exactly one entry in the ledger. If anything does not match, there is no cost, and nothing may be scored.
// A missing entry is never read as "free". A charge that the provider did not report keeps its whole reservation and is listed.
const NO_CALL = Object.freeze(['policy_only', 'not_run']);
const whole = (value) => Number.isSafeInteger(value) && value >= 0;

// `runs` are the decision records. `name` gives the call id of a record. `others` maps the start of other approved run ids to their purpose.
function reconcile({ runs, accounting, run_id: runId, name, others = {} }) {
  const problems = [];
  const bad = (text) => problems.push(text);
  if (!accounting || !Array.isArray(accounting.rows)) return { complete: false, problems: ['there is no accounting for this run'], cost: () => null };
  if (accounting.frozen) bad(`the ledger is frozen: ${accounting.frozen}`);
  const ledger = new Map();
  for (const row of accounting.rows) {
    if (ledger.has(row.id)) bad(`${row.id} is in the ledger twice`);
    if (row.id !== `${row.call_id}#${row.attempt}` || !whole(row.reserved_micros) || row.reserved_micros === 0 || !(row.charged_micros === null || whole(row.charged_micros)) || typeof row.settled !== 'boolean' || (!row.settled && row.charged_micros !== null)) bad(`${row.id} is not a valid entry`);
    ledger.set(row.id, row);
  }
  const used = new Set();
  let refusedBeforeSending = 0;
  for (const run of runs) {
    const call = name(run);
    const sent = run.log.attempts.filter((row) => row.outcome !== 'budget_stop');
    refusedBeforeSending += run.log.attempts.length - sent.length;
    if (NO_CALL.includes(run.outcome) ? run.log.attempts.length : run.outcome !== 'budget_stop' && !sent.length) bad(`${call}: the outcome ${run.outcome} does not fit its attempts`);
    sent.forEach((row, index) => {
      const id = `${call}#${row.attempt}`;
      const entry = ledger.get(id);
      if (row.attempt !== index + 1) bad(`${id} is out of order`);
      if (used.has(id)) bad(`${id} was used by two records`);
      used.add(id);
      if (!entry) { bad(`${id} was sent and has no reservation`); return; }
      const open = row.outcome === 'interrupted';
      if (!open && !entry.settled) bad(`${id} was never settled`);
      if (row.reserved_micros !== entry.reserved_micros || (!open && (row.charge_micros ?? null) !== entry.charged_micros)) bad(`${id} has another amount in the ledger`);
      if (!open && !Number.isFinite(row.latency_ms)) bad(`${id} has no time`);
    });
  }
  const start = (row) => row.id.slice(0, 17);
  for (const row of ledger.values()) if (!used.has(row.id)) { if (start(row) === `${runId}/`) bad(`${row.id} is in the ledger and in no record`); else if (!(row.id.slice(0, 16) in others)) bad(`${row.id} belongs to a run that nobody named`); }
  const complete = !problems.length;
  const sum = (rows) => ({ attempts: rows.length, committed_micros: rows.reduce((total, row) => total + (row.charged_micros ?? row.reserved_micros), 0), settled_micros: rows.reduce((total, row) => total + (row.charged_micros || 0), 0), unknown: rows.filter((row) => row.charged_micros === null).map((row) => row.id) });
  const rowsOf = (list) => { const calls = new Set(list.map(name)); return [...ledger.values()].filter((row) => calls.has(row.call_id)); };
  return {
    complete, problems, attempts: used.size, refused_before_sending: refusedBeforeSending, cost: (list) => (complete ? sum(rowsOf(list)) : null),
    other_runs: complete ? Object.fromEntries(Object.entries(others).map(([id, purpose]) => [purpose, sum([...ledger.values()].filter((row) => row.id.startsWith(`${id}/`)))])) : null, whole_program: complete ? sum([...ledger.values()]) : null,
  };
}

module.exports = { reconcile };
