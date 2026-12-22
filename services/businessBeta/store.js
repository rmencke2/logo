'use strict';

// Every state change of a beta request. Nothing here sends anything: export writes a file for the founder to send by hand.
//
//   received -> accepted | held | declined          screening, a deliberate decision by the reviewer
//   held     -> accepted | declined                 manual handling
//   accepted -> approved                             only the latest founder version, for the stored recipient, with no open concern
//   approved -> accepted                             any edit, a recipient change, or a new concern withdraws the approval
//   approved -> delivered                            after an export, once the founder confirms the send
//   delivered, declined -> closed
const crypto = require('crypto');
const { run, get, all, applyBusinessBetaSchema } = require('./db');
const { intakeSheet, draftProblems, renderNote, changedFields, sha } = require('./draft');
const { defaultMaxOpen } = require('./flags');

const OPEN = Object.freeze(['received', 'accepted', 'held', 'approved']);
const fail = (code, message) => Object.assign(new Error(message), { code });
const nowIso = (now) => new Date(now ? now() : Date.now()).toISOString();
const reference = () => `BA-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

async function event(db, requestId, type, detail = {}, now) {
  await run(db, 'INSERT INTO business_beta_events (request_id, type, at, detail_json) VALUES (?, ?, ?, ?)', [requestId, type, nowIso(now), JSON.stringify(detail)]);
}
async function count(db, name, now) {
  await run(db, `INSERT INTO business_beta_counts (day, name, count) VALUES (?, ?, 1)
    ON CONFLICT(day, name) DO UPDATE SET count = count + 1`, [nowIso(now).slice(0, 10), name]);
}

// ---------- Settings: pause and capacity ----------
async function setting(db, key) { return (await get(db, 'SELECT value FROM business_beta_settings WHERE key = ?', [key]))?.value ?? null; }
async function setSetting(db, key, value, now) {
  await run(db, `INSERT INTO business_beta_settings (key, value, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`, [key, String(value), nowIso(now)]);
}
async function intakeState(db, env = process.env) {
  await applyBusinessBetaSchema(db);
  const paused = (await setting(db, 'paused')) === '1';
  const stored = await setting(db, 'max_open');
  const maxOpen = stored == null ? defaultMaxOpen(env) : Number(stored);
  const open = (await get(db, `SELECT COUNT(*) AS n FROM business_beta_requests WHERE status IN (${OPEN.map(() => '?').join(',')})`, OPEN)).n;
  return { paused, maxOpen, open, accepting: !paused && open < maxOpen };
}
const pause = (db, now) => setSetting(db, 'paused', '1', now);
const resume = (db, now) => setSetting(db, 'paused', '0', now);
async function setCapacity(db, maxOpen, now) {
  if (!Number.isInteger(maxOpen) || maxOpen < 0 || maxOpen > 100) throw fail('bad_capacity', 'Capacity must be a whole number from 0 to 100');
  await setSetting(db, 'max_open', maxOpen, now);
}

// ---------- Intake ----------
// Stores a request only if intake is open and a slot is free, in one statement, so two last-slot requests cannot both get in.
// The same idempotency key always returns the first stored request, so a double click or a retry stores nothing new.
async function submitRequest(db, { idempotencyKey, intake, email, followup }, { env = process.env, now } = {}) {
  await applyBusinessBetaSchema(db);
  if (!/^[A-Za-z0-9_-]{16,80}$/.test(idempotencyKey || '')) throw fail('bad_key', 'The form key is missing');
  const existing = await get(db, 'SELECT id, reference FROM business_beta_requests WHERE idempotency_key = ?', [idempotencyKey]);
  if (existing) return { stored: true, duplicate: true, id: existing.id, reference: existing.reference };
  const stored = await setting(db, 'max_open');
  const maxOpen = stored == null ? defaultMaxOpen(env) : Number(stored);
  const ref = reference();
  let result;
  try {
    result = await run(db, `INSERT INTO business_beta_requests (reference, idempotency_key, created_at, status, intake_json, email, followup_ok)
      SELECT ?, ?, ?, 'received', ?, ?, ?
      WHERE COALESCE((SELECT value FROM business_beta_settings WHERE key = 'paused'), '0') != '1'
        AND (SELECT COUNT(*) FROM business_beta_requests WHERE status IN (${OPEN.map(() => '?').join(',')})) < ?`,
    [ref, idempotencyKey, nowIso(now), JSON.stringify(intake), email, followup ? 1 : 0, ...OPEN, maxOpen]);
  } catch (err) {
    if (/UNIQUE/.test(err.message)) {
      const same = await get(db, 'SELECT id, reference FROM business_beta_requests WHERE idempotency_key = ?', [idempotencyKey]);
      if (same) return { stored: true, duplicate: true, id: same.id, reference: same.reference };
    }
    throw err;
  }
  if (!result.changes) {
    const state = await intakeState(db, env);
    await count(db, state.paused ? 'refused_paused' : 'refused_full', now);
    return { stored: false, reason: state.paused ? 'paused' : 'full' };
  }
  await event(db, result.lastID, 'received', { followup_ok: Boolean(followup) }, now);
  await count(db, 'submitted', now);
  return { stored: true, duplicate: false, id: result.lastID, reference: ref };
}

// ---------- Reading ----------
async function byReference(db, ref) {
  await applyBusinessBetaSchema(db);
  const row = await get(db, 'SELECT * FROM business_beta_requests WHERE reference = ?', [String(ref || '').toUpperCase()]);
  if (!row) throw fail('not_found', `No request ${ref}`);
  return { ...row, intake: JSON.parse(row.intake_json), concerns: JSON.parse(row.concerns_json) };
}
const versionsOf = (db, id) => all(db, 'SELECT * FROM business_beta_versions WHERE request_id = ? ORDER BY version', [id]);
async function latestFounder(db, id) { return get(db, "SELECT * FROM business_beta_versions WHERE request_id = ? AND provenance = 'founder' ORDER BY version DESC LIMIT 1", [id]); }
async function listQueue(db, { all: everything = false } = {}) {
  await applyBusinessBetaSchema(db);
  const rows = await all(db, `SELECT r.reference, r.created_at, r.status, r.screened_at, r.concerns_json, r.approved_version,
      (SELECT MAX(version) FROM business_beta_versions v WHERE v.request_id = r.id) AS versions,
      (SELECT state FROM business_beta_deliveries d WHERE d.request_id = r.id ORDER BY d.id DESC LIMIT 1) AS delivery
    FROM business_beta_requests r ${everything ? '' : `WHERE r.status IN (${OPEN.map(() => '?').join(',')})`} ORDER BY r.created_at`, everything ? [] : OPEN);
  return rows.map((row) => ({ ...row, open_concerns: JSON.parse(row.concerns_json).filter((item) => !item.resolved).length, concerns_json: undefined }));
}

// ---------- Screening, before anything is drafted ----------
async function screen(db, ref, decision, { note = '', by, now } = {}) {
  const row = await byReference(db, ref);
  if (!['accept', 'hold', 'decline'].includes(decision)) throw fail('bad_decision', 'Screening is accept, hold or decline');
  if (!by) throw fail('no_reviewer', 'A screening decision needs the reviewer\'s name');
  // A hold or a decline can stop a request at any point before delivery. An approval is withdrawn with it.
  const allowed = { received: ['accept', 'hold', 'decline'], held: ['accept', 'decline'], accepted: ['hold', 'decline'], approved: ['hold', 'decline'] }[row.status] || [];
  if (!allowed.includes(decision)) throw fail('bad_state', `A ${row.status} request cannot be screened to ${decision}`);
  const live = await get(db, "SELECT state FROM business_beta_deliveries WHERE request_id = ? AND state IN ('prepared', 'uncertain')", [row.id]);
  if (live) throw fail('delivery_open', `A delivery is ${live.state}. Record whether it was sent before holding or declining`);
  const status = { accept: 'accepted', hold: 'held', decline: 'declined' }[decision];
  const done = await run(db, 'UPDATE business_beta_requests SET status = ?, screening_note = ?, screened_at = ?, approved_version = NULL, approved_sha256 = NULL, approved_recipient = NULL, approved_at = NULL, approved_by = NULL WHERE id = ? AND status = ?', [status, note, nowIso(now), row.id, row.status]);
  if (!done.changes) throw fail('bad_state', 'The request changed at the same moment');
  await event(db, row.id, `screened_${decision}`, { by, note }, now);
  if (status === 'accepted' && !(await versionsOf(db, row.id)).length) {
    const content = JSON.stringify(intakeSheet(row.intake));
    await run(db, 'INSERT INTO business_beta_versions (request_id, version, provenance, author, content_json, sha256, created_at) VALUES (?, 1, ?, ?, ?, ?, ?)', [row.id, 'influzer_intake_sheet', 'influzer', content, sha(content), nowIso(now)]);
  }
  return status;
}

// ---------- Concerns ----------
async function addConcern(db, ref, text, { by, now } = {}) {
  const row = await byReference(db, ref);
  if (!String(text || '').trim()) throw fail('empty', 'A concern needs words');
  const concerns = [...row.concerns, { id: row.concerns.length + 1, text: String(text).slice(0, 600), by, at: nowIso(now), resolved: false }];
  await run(db, 'UPDATE business_beta_requests SET concerns_json = ? WHERE id = ?', [JSON.stringify(concerns), row.id]);
  await withdrawApproval(db, row, 'a concern was added', now);
  await event(db, row.id, 'concern_added', { by }, now);
}
async function resolveConcern(db, ref, id, { by, how, now } = {}) {
  const row = await byReference(db, ref);
  const concerns = row.concerns.map((item) => (item.id === Number(id) ? { ...item, resolved: true, resolved_by: by, how: String(how || '').slice(0, 600), resolved_at: nowIso(now) } : item));
  if (!row.concerns.some((item) => item.id === Number(id))) throw fail('not_found', `No concern ${id}`);
  if (!String(how || '').trim()) throw fail('empty', 'Say how the concern was resolved');
  await run(db, 'UPDATE business_beta_requests SET concerns_json = ? WHERE id = ?', [JSON.stringify(concerns), row.id]);
  await event(db, row.id, 'concern_resolved', { by, id: Number(id) }, now);
}

// ---------- Drafts ----------
async function withdrawApproval(db, row, why, now) {
  if (row.status !== 'approved') return;
  await run(db, "UPDATE business_beta_requests SET status = 'accepted', approved_version = NULL, approved_sha256 = NULL, approved_recipient = NULL, approved_at = NULL, approved_by = NULL WHERE id = ? AND status = 'approved'", [row.id]);
  await event(db, row.id, 'approval_withdrawn', { why }, now);
}
async function saveDraft(db, ref, draft, { by, now } = {}) {
  const row = await byReference(db, ref);
  if (!['accepted', 'approved'].includes(row.status)) throw fail('bad_state', `A ${row.status} request cannot be drafted. Screen it first`);
  if (!by) throw fail('no_reviewer', 'A draft needs its author');
  const problems = draftProblems(draft);
  if (problems.length) throw fail('bad_draft', `The draft is not complete: ${problems.join('; ')}`);
  const content = JSON.stringify(draft);
  const previous = await latestFounder(db, row.id);
  if (previous && previous.sha256 === sha(content)) return { version: previous.version, unchanged: true };
  const version = ((await get(db, 'SELECT MAX(version) AS v FROM business_beta_versions WHERE request_id = ?', [row.id])).v || 0) + 1;
  await run(db, 'INSERT INTO business_beta_versions (request_id, version, provenance, author, content_json, sha256, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [row.id, version, 'founder', by, content, sha(content), nowIso(now)]);
  await withdrawApproval(db, row, `version ${version} was saved`, now);
  const changed = previous ? changedFields(JSON.parse(previous.content_json), draft) : null;
  await event(db, row.id, 'draft_saved', { by, version, changed_fields: changed }, now);
  return { version, unchanged: false, changed_fields: changed };
}
async function setRecipient(db, ref, email, { by, now } = {}) {
  const row = await byReference(db, ref);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '')) || String(email).length > 200) throw fail('bad_email', 'That is not an email address');
  if (['delivered', 'closed', 'declined'].includes(row.status)) throw fail('bad_state', `A ${row.status} request cannot change its recipient`);
  await run(db, 'UPDATE business_beta_requests SET email = ? WHERE id = ?', [String(email).toLowerCase(), row.id]);
  await withdrawApproval(db, row, 'the recipient changed', now);
  await event(db, row.id, 'recipient_changed', { by }, now);
}

// ---------- Approval: bound to one exact version and one recipient ----------
async function approve(db, ref, { version, recipient, by, now } = {}) {
  const row = await byReference(db, ref);
  if (row.status !== 'accepted') throw fail('bad_state', `A ${row.status} request cannot be approved`);
  if (!by) throw fail('no_reviewer', 'An approval needs the reviewer\'s name');
  const latest = await latestFounder(db, row.id);
  if (!latest) throw fail('no_draft', 'There is no founder-written draft to approve');
  if (Number(version) !== latest.version) throw fail('stale_version', `Version ${version} is not the latest draft, which is version ${latest.version}`);
  if (String(recipient || '').toLowerCase() !== row.email) throw fail('wrong_recipient', 'The recipient does not match the request');
  const open = row.concerns.filter((item) => !item.resolved);
  if (open.length) throw fail('open_concerns', `${open.length} concern(s) are not resolved`);
  if (draftProblems(JSON.parse(latest.content_json)).length) throw fail('bad_draft', 'The latest draft is not complete');
  const done = await run(db, "UPDATE business_beta_requests SET status = 'approved', approved_version = ?, approved_sha256 = ?, approved_recipient = ?, approved_at = ?, approved_by = ? WHERE id = ? AND status = 'accepted'", [latest.version, latest.sha256, row.email, nowIso(now), by, row.id]);
  if (!done.changes) throw fail('bad_state', 'The request changed while it was being approved');
  await event(db, row.id, 'approved', { by, version: latest.version }, now);
  return { version: latest.version, sha256: latest.sha256, recipient: row.email };
}

// ---------- Delivery: one prepared export, then a recorded outcome ----------
// Checks the approval against the current version and recipient again, so nothing stale can be prepared.
async function prepareDelivery(db, ref, { now } = {}) {
  const row = await byReference(db, ref);
  if (row.status !== 'approved') throw fail('not_approved', `A ${row.status} request cannot be delivered`);
  const latest = await latestFounder(db, row.id);
  if (!latest || latest.version !== row.approved_version || latest.sha256 !== row.approved_sha256) throw fail('stale_approval', 'The approved version is no longer the latest draft');
  if (row.approved_recipient !== row.email) throw fail('stale_approval', 'The recipient changed after the approval');
  const live = await get(db, "SELECT state FROM business_beta_deliveries WHERE request_id = ? AND state IN ('prepared', 'confirmed', 'uncertain')", [row.id]);
  if (live) throw fail('already_released', `A delivery is already ${live.state}. ${live.state === 'uncertain' ? 'Reconcile it before preparing another' : 'It cannot be prepared twice'}`);
  let inserted;
  try {
    inserted = await run(db, "INSERT INTO business_beta_deliveries (request_id, version, sha256, recipient, state, prepared_at) VALUES (?, ?, ?, ?, 'prepared', ?)", [row.id, latest.version, latest.sha256, row.email, nowIso(now)]);
  } catch (err) {
    if (/UNIQUE/.test(err.message)) throw fail('already_released', 'Another delivery was prepared at the same moment');
    throw err;
  }
  await event(db, row.id, 'delivery_prepared', { version: latest.version }, now);
  const draft = JSON.parse(latest.content_json);
  return { delivery_id: inserted.lastID, recipient: row.email, subject: 'Your business assessment from Influzer', body: renderNote(draft, { followup: Boolean(row.followup_ok) }), version: latest.version, reference: row.reference };
}
async function recordDelivery(db, ref, outcome, { by, note = '', now } = {}) {
  const row = await byReference(db, ref);
  const current = await get(db, 'SELECT * FROM business_beta_deliveries WHERE request_id = ? ORDER BY id DESC LIMIT 1', [row.id]);
  const moves = { prepared: ['confirmed', 'uncertain', 'not_sent'], uncertain: ['confirmed', 'not_sent'] };
  if (!current || !(moves[current.state] || []).includes(outcome)) throw fail('bad_state', `A delivery that is ${current ? current.state : 'not prepared'} cannot be recorded as ${outcome}`);
  if (!by) throw fail('no_reviewer', 'A delivery record needs a name');
  const done = await run(db, 'UPDATE business_beta_deliveries SET state = ?, resolved_at = ?, note = ? WHERE id = ? AND state = ?', [outcome, nowIso(now), String(note).slice(0, 400), current.id, current.state]);
  if (!done.changes) throw fail('bad_state', 'The delivery changed at the same moment');
  if (outcome === 'confirmed') await run(db, "UPDATE business_beta_requests SET status = 'delivered' WHERE id = ? AND status = 'approved'", [row.id]);
  await event(db, row.id, `delivery_${outcome}`, { by, from: current.state }, now);
  return outcome;
}

// ---------- After delivery ----------
async function recordResponse(db, ref, kind, text, { by, now } = {}) {
  const row = await byReference(db, ref);
  if (!['feedback', 'followup', 'conversation', 'no_response'].includes(kind)) throw fail('bad_kind', 'kind is feedback, followup, conversation or no_response');
  if (kind === 'followup' && !row.followup_ok) throw fail('no_permission', 'This visitor did not agree to a follow-up');
  if (row.status !== 'delivered' && row.status !== 'closed') throw fail('bad_state', 'Responses are recorded after delivery');
  await event(db, row.id, `response_${kind}`, { by, text: String(text || '').slice(0, 1000) }, now);
}
async function logEffort(db, ref, minutes, { by, now } = {}) {
  const row = await byReference(db, ref);
  if (!Number.isInteger(minutes) || minutes <= 0 || minutes > 600) throw fail('bad_minutes', 'Minutes must be a whole number from 1 to 600');
  await event(db, row.id, 'effort', { by, minutes }, now);
}

// Counts only what is actually recorded. Opens and unrecorded replies are not observable here.
async function summary(db) {
  await applyBusinessBetaSchema(db);
  const counts = Object.fromEntries((await all(db, 'SELECT name, SUM(count) AS n FROM business_beta_counts GROUP BY name')).map((row) => [row.name, row.n]));
  const statuses = Object.fromEntries((await all(db, 'SELECT status, COUNT(*) AS n FROM business_beta_requests GROUP BY status')).map((row) => [row.status, row.n]));
  const events = await all(db, 'SELECT request_id, type, detail_json FROM business_beta_events');
  const of = (type) => events.filter((row) => row.type === type);
  const delivered = new Set(of('delivery_confirmed').map((row) => row.request_id));
  const responded = new Set(events.filter((row) => row.type.startsWith('response_') && row.type !== 'response_no_response').map((row) => row.request_id));
  const minutes = of('effort').reduce((sum, row) => sum + JSON.parse(row.detail_json).minutes, 0);
  const edits = of('draft_saved').map((row) => JSON.parse(row.detail_json).changed_fields).filter(Array.isArray);
  return {
    page_views_counted_here: { form_shown: counts.form_shown || 0, full_or_paused_shown: (counts.full_shown || 0) + (counts.paused_shown || 0) },
    cta_exposure: 'not counted here: use the existing first-party page_views for the home page while BUSINESS_BETA_CTA is on',
    starts: 'not observable without client-side tracking, which this beta does not add',
    submissions: counts.submitted || 0, refused: { full: counts.refused_full || 0, paused: counts.refused_paused || 0, invalid: counts.invalid || 0, spam: counts.spam || 0 },
    statuses, approvals: new Set(of('approved').map((row) => row.request_id)).size,
    deliveries_confirmed: delivered.size, deliveries_uncertain: of('delivery_uncertain').length,
    responses: responded.size, delivered_without_response: [...delivered].filter((id) => !responded.has(id)).length,
    founder_minutes: minutes, revisions_after_first_draft: edits.length, significant_edits: edits.filter((list) => list.length >= 2).length,
    learning_checkpoint: delivered.size >= 5 ? 'Five deliveries reached: review timing and value before widening the queue.' : `${delivered.size} of 5 deliveries before the learning checkpoint`,
  };
}

module.exports = {
  OPEN, intakeState, pause, resume, setCapacity, submitRequest, count, byReference, versionsOf, latestFounder, listQueue,
  screen, addConcern, resolveConcern, saveDraft, setRecipient, approve, prepareDelivery, recordDelivery, recordResponse, logEffort, summary,
};
