'use strict';

// The run witness keeps its own copy of what happened, on a machine that the implementer does not control: every attempt before it is sent, every decision record, and every signed step.
// Local files can be rewritten together with their digests. The witness's copy cannot, so an edit shows as a difference.
// This is a reference version for rehearsals. No independent witness is connected in this repository, so real custody is BLOCKED.
const { openJournal } = require('./journal');
const { sign, envelopeSha, canonical, sha } = require('./trust');

// The steps after a run, the statement each one needs, and who signs it.
const STEPS = Object.freeze({ judge_lock: 'judge', custodian_seal: 'custodian', repeat_lock: 'judge' });

function createWitness({ dir, trust, signer }) {
  const locked = openJournal(dir, { name: 'witness' });
  const of = (events, run) => events.filter((row) => row.run === run);
  const latest = (events, run, kind) => of(events, run).filter((row) => row.type === 'step' && row.kind === kind).at(-1) || null;
  const refuse = (text) => { throw new Error(`The witness refuses: ${text}`); };
  return {
    // Called after money is reserved and before anything is sent.
    attempt: (run, { id, micros, head }) => locked((events, append) => { if (of(events, run).some((row) => row.type === 'attempt' && row.id === id)) refuse(`${id} was seen before`); append({ type: 'attempt', run, id, micros, head }); }),
    decision: (run, { name, record_sha256: record, head }) => locked((events, append) => {
      const seen = of(events, run).find((row) => row.type === 'decision' && row.name === name);
      if (seen && seen.record_sha256 !== record) refuse(`${name} already has another record`);
      if (!seen) append({ type: 'decision', run, name, record_sha256: record, head });
    }),
    view: (run) => locked((events) => ({
      attempts: of(events, run).filter((row) => row.type === 'attempt').map(({ id, micros, head }) => ({ id, micros, head })), decisions: of(events, run).filter((row) => row.type === 'decision').map(({ name, record_sha256, head }) => ({ name, record_sha256, head })),
      finished: of(events, run).find((row) => row.type === 'finish')?.receipt || null, steps: Object.fromEntries([...Object.keys(STEPS), 'repeat_kit'].map((kind) => { const row = latest(events, run, kind); return [kind, row && { sha256: row.sha256, version: row.version }]; })),
    })),
    // Signs the results only if they contain exactly what was seen while the run was going on.
    finish: (run, { results_sha256: results, accounting, method_sha256: method, records }) => locked((events, append) => {
      const about = { type: 'run_receipt', manifest_sha256: run, method_sha256: method, results_sha256: results, accounting_sha256: sha(canonical(accounting)) };
      const before = of(events, run).find((row) => row.type === 'finish');
      if (before) { if (Object.entries(about).some(([key, value]) => before.receipt.payload[key] !== value)) refuse('the run was already finished with other results'); return before.receipt; }
      const list = (rows) => JSON.stringify([...rows].sort());
      if (list(records.map((row) => `${row.name} ${row.record_sha256}`)) !== list(of(events, run).filter((row) => row.type === 'decision').map((row) => `${row.name} ${row.record_sha256}`))) refuse('the records are not the ones it saw');
      const ours = accounting.rows.filter((row) => row.call_id.startsWith(`${run.slice(0, 16)}/`));
      if (list(ours.map((row) => `${row.id} ${row.reserved_micros}`)) !== list(of(events, run).filter((row) => row.type === 'attempt').map((row) => `${row.id} ${row.micros}`))) refuse('the ledger does not show the attempts it saw');
      const receipt = sign({ ...about, decisions: records.length, attempts: ours.length }, signer);
      append({ type: 'finish', run, receipt });
      return receipt;
    }),
    // Records a signed step once. Only the custodian may correct a seal, with the next version, and only before the repeats are handed out.
    step: (run, kind, envelope) => locked((events, append) => {
      const statement = trust.verify(envelope, { type: kind, role: STEPS[kind] });
      if (statement.manifest_sha256 !== run) refuse('the statement belongs to another run');
      const last = latest(events, run, kind);
      const version = kind === 'custodian_seal' ? statement.seal_version : 1;
      if (version !== (last?.version || 0) + 1) refuse(`${kind} version ${version} is not the next one`);
      if (kind === 'custodian_seal' && latest(events, run, 'repeat_kit')) refuse('the repeats were already handed out');
      append({ type: 'step', run, kind, version, sha256: envelopeSha(envelope) });
    }),
    repeatKit: (run, { sha256: digest, seal_sha256: seal }) => locked((events, append) => {
      if (latest(events, run, 'repeat_kit')) refuse('there is already a repeat kit');
      if (latest(events, run, 'custodian_seal')?.sha256 !== seal) refuse('the repeat kit does not follow the current seal');
      append({ type: 'step', run, kind: 'repeat_kit', version: 1, sha256: digest });
    }),
  };
}

module.exports = { createWitness, STEPS };
