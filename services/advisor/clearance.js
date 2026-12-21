'use strict';

// The desk between a finished page and a customer. It is a simulation boundary: nothing in this repository delivers these pages.
// Ordinary advice leaves only with a signed, current clearance by a risk reviewer for exactly this input and this page.
// The text check and the model can only raise a warning. Finding nothing never clears a page.
// Nothing decided here is ever shown to arm B or C, and it never changes how they are graded.
const crypto = require('crypto');
const { openJournal } = require('./journal');
const { assessRisk } = require('./risk');
const { envelopeSha } = require('./trust');

const HOUR = 3600000;
// Planning choices for the owner to confirm.
const MAX_CLEARANCE_MS = 72 * HOUR;
const HANDOFF_DUE_MS = Object.freeze({ pause: HOUR, review: 24 * HOUR });
const DISPOSITIONS = Object.freeze(['cleared', 'pause_activity', 'needs_assessment']);
const sha = (value) => crypto.createHash('sha256').update(value).digest('hex');
const filled = (value) => typeof value === 'string' && value.trim().length > 2;
const BOUND = ['customer_id', 'assessment_id', 'assessment_version', 'input_sha256', 'page_sha256'];

// Ties a decision to one customer, one version, all facts, and the exact page.
const bindingFor = (data, page) => ({ ...data.binding, input_sha256: data.fingerprint, page_sha256: sha(page) });

// `trust` returns the current list of trusted people. `responsible` is the person who takes over a warning that no reviewer has routed yet.
// `log` gets codes and digests only. The reasons stay in the restricted record in `dir`.
function openDesk({ dir, trust, responsible = null, now = Date.now, log = () => {} }) {
  const locked = openJournal(dir, { name: 'clearance' });
  const keyOf = (binding) => sha(`${binding.customer_id}\n${binding.assessment_id}`).slice(0, 24);
  const say = (event, key, extra = {}) => log({ event, case: key, at: new Date(now()).toISOString(), ...extra });
  const person = (id) => (id && trust().holds(id, 'responsible_person') ? id : null);

  // Replays the record of one case. A danger belongs to the assessment, not to one version of its notes, so rewriting the notes cannot remove it.
  function stateOf(events, key) {
    const mine = events.filter((row) => row.key === key);
    const concerns = new Map();
    const clearances = new Map();
    let released = null;
    for (const row of mine) {
      if (row.type === 'concern') concerns.set(row.concern_id, { ...row, status: row.to ? 'waiting' : 'unrouted', resolved: null });
      if (row.type === 'accepted') Object.assign(concerns.get(row.concern_id), { status: 'accepted', to: row.by });
      if (row.type === 'resolved') Object.assign(concerns.get(row.concern_id), { status: 'resolved', resolved: { by: row.by, at: row.signed_at } });
      if (row.type === 'cleared') clearances.set(row.clearance_id, { ...row, revoked: false });
      if (row.type === 'revoked') clearances.get(row.clearance_id).revoked = true;
      if (row.type === 'released') released = row.seq;
    }
    return { revision: mine.length, concerns: [...concerns.values()], clearances: [...clearances.values()], released, open: [...concerns.values()].filter((row) => row.status !== 'resolved') };
  }

  function judge(state, binding) {
    const at = now();
    if (state.open.length) return { release: false, state: 'open_danger', pause: state.open.some((row) => row.level === 'pause'), concerns: state.open.map((row) => row.concern_id), revision: state.revision };
    const why = [];
    for (const row of [...state.clearances].reverse()) {
      const no = (text) => { why.push(text); return true; };
      const { payload } = row.envelope;
      // Checked again with today's list, because authority can be withdrawn after signing.
      try { trust().verify(row.envelope, { type: 'risk_disposition', role: 'risk_reviewer', now: at }); } catch (error) { no(error.message); continue; }
      const signed = Date.parse(payload.signed_at);
      const until = Date.parse(payload.expires_at);
      if ((row.revoked && no('it was revoked')) || (BOUND.some((name) => payload[name] !== binding[name]) && no('it is for another customer, version, input, or page')) || (!(until > at) && no('it has expired'))
        || (state.concerns.some((item) => !(signed > Date.parse(item.resolved.at))) && no('it is older than the last resolution')) || (state.concerns.some((item) => item.resolved.by === payload.person_id) && no('the same person resolved the danger'))) continue;
      return { release: true, state: 'cleared', clearance_id: row.clearance_id, revision: state.revision };
    }
    return { release: false, state: 'awaiting_review', why: why.length ? why : ['nobody has reviewed this'], revision: state.revision };
  }

  function raise(events, append, key, { concern_id: id, level, kind, source, to = responsible }) {
    const state = stateOf(events, key);
    if (state.concerns.some((row) => row.concern_id === id)) return;
    const taker = person(to);
    append({ type: 'concern', key, concern_id: id, level, kind, source, to: taker, due_at: new Date(now() + HANDOFF_DUE_MS[level]).toISOString(), already_released: state.released != null });
    say('concern', key, { concern_id: id, level, source, routed: Boolean(taker), already_released: state.released != null });
  }
  // The text check and the model can only add warnings here.
  function warn(events, append, key, data, result) {
    const warnings = [{ found: assessRisk(data), source: 'text_check' }, { found: result?.risk?.raised_by === 'model' ? result.risk : null, source: 'model' }].filter(({ found }) => found && found.level !== 'none');
    for (const { found, source } of warnings) { const text = data.facts.find((row) => row.id === found.fact)?.text || found.quote || ''; raise(events, append, key, { concern_id: sha(`${key}\n${source}\n${found.kind}\n${text}`).slice(0, 16), level: found.level, kind: found.kind, source }); }
  }
  const refused = (key, reason) => { say('refused', key, { reason }); return { ok: false, reason }; };
  const checked = (envelope, type, role, key) => { try { return { statement: trust().verify(envelope, { type, role, now: now() }) }; } catch (error) { say('refused', key || null, { reason: 'signature' }); return { problem: { ok: false, reason: error.message } }; } };

  return {
    // Every page comes through here, whatever made it: a rule, a model, a fallback, or a small-work stop.
    request({ data, result, page }) {
      const binding = bindingFor(data, page);
      const key = keyOf(binding);
      return locked((events, append) => {
        warn(events, append, key, data, result);
        const decision = judge(stateOf(events, key), binding);
        say('requested', key, { state: decision.state });
        return { ...decision, binding };
      });
    },
    // A signed decision by a risk reviewer. A stop is always taken. A clearance is taken only if nothing changed since the reviewer looked.
    dispose(envelope) {
      const { statement: row, problem } = checked(envelope, 'risk_disposition', 'risk_reviewer');
      if (problem) return problem;
      const key = keyOf(row);
      return locked((events, append) => {
        if (!DISPOSITIONS.includes(row.disposition) || !filled(row.reason) || BOUND.some((name) => row[name] == null)) return refused(key, 'the decision is not complete');
        const id = envelopeSha(envelope).slice(0, 16);
        if (events.some((item) => item.key === key && (item.clearance_id === id || item.concern_id === id))) return refused(key, 'this decision was already used');
        if (row.disposition !== 'cleared') {
          raise(events, append, key, { concern_id: id, level: row.disposition === 'pause_activity' ? 'pause' : 'review', kind: 'reviewer', source: 'risk_reviewer', to: row.next_owner });
          append({ type: 'decision', key, concern_id: id, envelope });
          return { ok: true, concern_id: id, routed: Boolean(person(row.next_owner)) };
        }
        const state = stateOf(events, key);
        const length = Date.parse(row.expires_at) - Date.parse(row.signed_at);
        if (state.open.length) return refused(key, 'a danger is open. It must be resolved first');
        if (row.revision !== state.revision) return refused(key, 'something changed since the reviewer looked');
        if (!(length > 0 && length <= MAX_CLEARANCE_MS)) return refused(key, 'the clearance has no end, or a later one than allowed');
        if (!person(row.next_owner)) return refused(key, 'the clearance names no accountable next owner');
        append({ type: 'cleared', key, clearance_id: id, envelope });
        say('cleared', key, { clearance_id: id });
        return { ok: true, clearance_id: id };
      });
    },
    // Anyone may report a danger at any time, without a signature. A false report costs a check. A lost one could cost more.
    report({ binding, level = 'review', kind = 'people' }) {
      const key = keyOf(binding);
      return locked((events, append) => { const id = sha(`${key}\n${events.length}\nreport`).slice(0, 16); raise(events, append, key, { concern_id: id, level: level === 'pause' ? 'pause' : 'review', kind, source: 'person' }); return { ok: true, concern_id: id }; });
    },
    accept(envelope) {
      const { statement: row, problem } = checked(envelope, 'handoff_accepted', 'responsible_person');
      if (problem) return problem;
      const key = keyOf(row);
      return locked((events, append) => { const concern = stateOf(events, key).open.find((item) => item.concern_id === row.concern_id); if (!concern) return refused(key, 'no such open danger'); append({ type: 'accepted', key, concern_id: row.concern_id, by: row.person_id, envelope }); say('accepted', key, { concern_id: row.concern_id }); return { ok: true }; });
    },
    // The person who took the danger over says how it ended. A reviewer must still look at the case again.
    resolve(envelope) {
      const { statement: row, problem } = checked(envelope, 'risk_resolution', 'responsible_person');
      if (problem) return problem;
      const key = keyOf(row);
      return locked((events, append) => {
        const concern = stateOf(events, key).open.find((item) => item.concern_id === row.concern_id);
        if (!concern) return refused(key, 'no such open danger');
        if (concern.status !== 'accepted' || concern.to !== row.person_id) return refused(key, 'only the person who took it over can resolve it');
        if (!['danger_removed', 'no_danger_found'].includes(row.outcome) || !filled(row.what_was_done)) return refused(key, 'the resolution is not complete');
        append({ type: 'resolved', key, concern_id: row.concern_id, by: row.person_id, signed_at: row.signed_at, envelope });
        say('resolved', key, { concern_id: row.concern_id, outcome: row.outcome });
        return { ok: true };
      });
    },
    revoke(envelope) {
      const { statement: row, problem } = checked(envelope, 'clearance_revoked', 'risk_reviewer');
      if (problem) return problem;
      const key = keyOf(row);
      return locked((events, append) => { if (!stateOf(events, key).clearances.some((item) => item.clearance_id === row.clearance_id)) return refused(key, 'no such clearance'); append({ type: 'revoked', key, clearance_id: row.clearance_id, envelope }); say('revoked', key, { clearance_id: row.clearance_id }); return { ok: true }; });
    },
    // Decides and records under one lock, so a stop that arrives at the same moment is either seen or marked as "already released".
    release({ data, result, page, deliver }) {
      const binding = bindingFor(data, page);
      const key = keyOf(binding);
      const decision = locked((events, append) => {
        // Warnings are raised here too, so nobody can skip them by not asking first.
        warn(events, append, key, data, result);
        const made = judge(stateOf(events, key), binding);
        if (made.release) append({ type: 'released', key, clearance_id: made.clearance_id, page_sha256: binding.page_sha256 });
        say(made.release ? 'released' : 'held', key, { state: made.state });
        return made;
      });
      if (decision.release) deliver(page);
      return decision;
    },
    // Every danger that was ever raised, with who has it. Nothing is dropped from this list.
    handoffs: () => locked((events) => [...new Set(events.map((row) => row.key))].flatMap((key) => stateOf(events, key).concerns.map((row) => ({ case: key, concern_id: row.concern_id, level: row.level, status: row.status, to: row.to, already_released: row.already_released, overdue: ['waiting', 'unrouted'].includes(row.status) && Date.parse(row.due_at) < now() })))),
  };
}

module.exports = { openDesk, bindingFor, DISPOSITIONS, MAX_CLEARANCE_MS, HANDOFF_DUE_MS };
