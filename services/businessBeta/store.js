'use strict';

// Every state change of a beta request. Nothing here sends anything: export writes a file for the founder to send by hand.
//
//   received -> accepted | held | declined          screening, a deliberate decision by the reviewer
//   held     -> accepted | declined                 manual handling
//   accepted -> approved                             only the latest founder version, for the stored recipient, with no open concern
//   approved -> accepted                             any edit, a recipient change, or a new concern withdraws the approval
//   approved -> delivered                            after an export, once the founder confirms the send
//   received, accepted, held, approved -> closed    the founder ends a request without delivery (no export may be open)
//
// Every change runs in one write transaction (db.transaction), so its checks and its writes see the same state.
// While an exported note waits for its outcome, nothing it was built from can change.
const crypto = require('crypto');
const { run, get, all, applyBusinessBetaSchema, transaction } = require('./db');
const { intakeSheet, draftProblems, saveProblems, renderNote, changedFields, sha, isBlueprintIntake } = require('./draft');
const { defaultMaxOpen } = require('./flags');
const { deletedTotals } = require('./retention');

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
// A Blueprint order waiting for payment holds a place until its reservation ends, so a paid order always has a reviewer.
const RESERVED_SQL = "(SELECT COUNT(*) FROM business_blueprint_orders WHERE state = 'awaiting_payment' AND reserved_until > ?)";
async function reservedCount(db, now) {
  if (!(await get(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'business_blueprint_orders'"))) return 0;
  return (await get(db, `SELECT ${RESERVED_SQL} AS n`, [nowIso(now)])).n;
}
async function intakeState(db, env = process.env, now) {
  await applyBusinessBetaSchema(db);
  const paused = (await setting(db, 'paused')) === '1';
  const stored = await setting(db, 'max_open');
  const maxOpen = stored == null ? defaultMaxOpen(env) : Number(stored);
  const open = (await get(db, `SELECT COUNT(*) AS n FROM business_beta_requests WHERE status IN (${OPEN.map(() => '?').join(',')})`, OPEN)).n;
  const reserved = await reservedCount(db, now);
  // Blueprints that are delivered automatically take nobody's time, so places do not limit them. The number of places is
  // then a stop for when delivery breaks: no more are sold once that many paid orders have waited over an hour.
  const ai = require('./blueprint/aiSwitch');
  if (ai.automatic(env)) {
    const late = (await get(db, `SELECT COUNT(*) AS n FROM business_blueprint_orders o JOIN business_beta_requests r ON r.id = o.request_id
      WHERE r.status IN (${OPEN.map(() => '?').join(',')}) AND o.payment_state = 'paid' AND o.paid_at < ? AND o.intake_json LIKE ?`, [...OPEN, new Date(Date.parse(nowIso(now)) - 3600000).toISOString(), `%"ai_notice":"${ai.AUTO_NOTICE}"%`])).n;
    return { paused, maxOpen, open, reserved, automatic: true, late, accepting: !paused && late < maxOpen };
  }
  return { paused, maxOpen, open, reserved, accepting: !paused && open + reserved < maxOpen };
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
        AND (SELECT COUNT(*) FROM business_beta_requests WHERE status IN (${OPEN.map(() => '?').join(',')})) + ${RESERVED_SQL} < ?`,
    [ref, idempotencyKey, nowIso(now), JSON.stringify(intake), email, followup ? 1 : 0, ...OPEN, nowIso(now), maxOpen]);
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

// ---------- Guards shared by every change ----------
// An exported note waits for the founder to record what happened to it. Until then nothing it was built from may change,
// so the file in the outbox always matches the approval it came from.
async function refuseWhileExported(db, row, doing) {
  const live = await get(db, "SELECT id, state FROM business_beta_deliveries WHERE request_id = ? AND state IN ('prepared', 'uncertain') ORDER BY id DESC LIMIT 1", [row.id]);
  if (live) throw fail('delivery_open', `Delivery ${live.id} is ${live.state}, so ${doing} now would make the exported note stale. Nothing was changed. Record what happened to it first: delivered ${row.reference} confirmed|not_sent${live.state === 'prepared' ? ' (or uncertain until you know)' : ''}`);
}
const openConcerns = (row) => row.concerns.filter((item) => !item.resolved);
// Everything an approval is bound to: the review status, the exact latest version and its content, the recipient, and no open concern.
async function approvalProblems(db, row) {
  const found = [];
  if (row.status !== 'approved') found.push(`the request is ${row.status}, not approved`);
  const latest = await latestFounder(db, row.id);
  if (!latest || latest.version !== row.approved_version || latest.sha256 !== row.approved_sha256) found.push('the approved version is no longer the latest draft');
  else if (sha(latest.content_json) !== latest.sha256) found.push('the approved content changed after it was saved');
  if (row.approved_recipient !== row.email) found.push('the recipient changed after the approval');
  const open = openConcerns(row);
  if (open.length) found.push(`${open.length} concern(s) are open`);
  return { found, latest };
}

// ---------- Screening, before anything is drafted ----------
async function screen(db, ref, decision, { note = '', by, now, onlyFrom = null } = {}) {
  if (!['accept', 'hold', 'decline'].includes(decision)) throw fail('bad_decision', 'Screening is accept, hold or decline');
  if (!by) throw fail('no_reviewer', 'A screening decision needs the reviewer\'s name');
  return transaction(db, async () => {
    const row = await byReference(db, ref);
    // A hold or a decline can stop a request at any point before delivery. An approval is withdrawn with it.
    const allowed = { received: ['accept', 'hold', 'decline'], held: ['accept', 'decline'], accepted: ['hold', 'decline'], approved: ['hold', 'decline'] }[row.status] || [];
    if (!allowed.includes(decision) || (onlyFrom && row.status !== onlyFrom)) throw fail('bad_state', `A ${row.status} request cannot be screened to ${decision}`);
    await refuseWhileExported(db, row, decision === 'hold' ? 'holding the request' : 'declining the request');
    const status = { accept: 'accepted', hold: 'held', decline: 'declined' }[decision];
    const done = await run(db, 'UPDATE business_beta_requests SET status = ?, screening_note = ?, screened_at = ?, approved_version = NULL, approved_sha256 = NULL, approved_recipient = NULL, approved_at = NULL, approved_by = NULL WHERE id = ? AND status = ?', [status, note, nowIso(now), row.id, row.status]);
    if (!done.changes) throw fail('bad_state', 'The request changed at the same moment');
    await event(db, row.id, `screened_${decision}`, { by, note }, now);
    if (status === 'accepted' && !(await versionsOf(db, row.id)).length) {
      const content = JSON.stringify(intakeSheet(row.intake));
      await run(db, 'INSERT INTO business_beta_versions (request_id, version, provenance, author, content_json, sha256, created_at) VALUES (?, 1, ?, ?, ?, ?, ?)', [row.id, 'influzer_intake_sheet', 'influzer', content, sha(content), nowIso(now)]);
    }
    return status;
  });
}

// Ends a request without a delivery, so it no longer holds a capacity slot. History is kept.
// The recovery for a request that cannot go forward, including one left with a stale delivery by the earlier defect.
async function closeRequest(db, ref, { by, note = '', now } = {}) {
  if (!by) throw fail('no_reviewer', 'Closing a request needs the reviewer\'s name');
  if (!String(note).trim()) throw fail('empty', 'Say why the request is closed');
  return transaction(db, async () => {
    const row = await byReference(db, ref);
    if (!OPEN.includes(row.status)) throw fail('bad_state', `A ${row.status} request is not open, so there is nothing to close`);
    await refuseWhileExported(db, row, 'closing the request');
    const done = await run(db, "UPDATE business_beta_requests SET status = 'closed', approved_version = NULL, approved_sha256 = NULL, approved_recipient = NULL, approved_at = NULL, approved_by = NULL WHERE id = ? AND status = ?", [row.id, row.status]);
    if (!done.changes) throw fail('bad_state', 'The request changed at the same moment');
    await event(db, row.id, 'closed', { by, from: row.status, note: String(note).slice(0, 400) }, now);
    return 'closed';
  });
}

// ---------- Concerns ----------
async function addConcern(db, ref, text, { by, now } = {}) {
  if (!String(text || '').trim()) throw fail('empty', 'A concern needs words');
  return transaction(db, async () => {
    const row = await byReference(db, ref);
    await refuseWhileExported(db, row, 'adding a concern');
    const id = row.concerns.reduce((most, item) => Math.max(most, item.id), 0) + 1;
    const concerns = [...row.concerns, { id, text: String(text).slice(0, 600), by, at: nowIso(now), resolved: false }];
    await run(db, 'UPDATE business_beta_requests SET concerns_json = ? WHERE id = ?', [JSON.stringify(concerns), row.id]);
    await withdrawApproval(db, row, 'a concern was added', now);
    await event(db, row.id, 'concern_added', { by, id }, now);
    return id;
  });
}
async function resolveConcern(db, ref, id, { by, how, now } = {}) {
  if (!String(how || '').trim()) throw fail('empty', 'Say how the concern was resolved');
  return transaction(db, async () => {
    const row = await byReference(db, ref);
    if (!row.concerns.some((item) => item.id === Number(id))) throw fail('not_found', `No concern ${id}`);
    const concerns = row.concerns.map((item) => (item.id === Number(id) ? { ...item, resolved: true, resolved_by: by, how: String(how || '').slice(0, 600), resolved_at: nowIso(now) } : item));
    await run(db, 'UPDATE business_beta_requests SET concerns_json = ? WHERE id = ?', [JSON.stringify(concerns), row.id]);
    await event(db, row.id, 'concern_resolved', { by, id: Number(id) }, now);
  });
}

// ---------- Drafts ----------
async function withdrawApproval(db, row, why, now) {
  if (row.status !== 'approved') return;
  await run(db, "UPDATE business_beta_requests SET status = 'accepted', approved_version = NULL, approved_sha256 = NULL, approved_recipient = NULL, approved_at = NULL, approved_by = NULL WHERE id = ? AND status = 'approved'", [row.id]);
  await event(db, row.id, 'approval_withdrawn', { why }, now);
}
// `basedOn` is the founder version the edited file started from, or null for the blank template.
// A save from anything but the latest version is refused, so newer edits are never overwritten.
async function saveDraft(db, ref, draft, { by, basedOn, now } = {}) {
  return transaction(db, async () => {
    const row = await byReference(db, ref);
    if (!['accepted', 'approved'].includes(row.status)) throw fail('bad_state', `A ${row.status} request cannot be drafted. Screen it first`);
    if (!by) throw fail('no_reviewer', 'A draft needs its author');
    if (basedOn === undefined) throw fail('no_base', `A draft must say which version it is based on. Nothing was saved. Make a fresh file with: draft ${row.reference} --out <file>`);
    const problems = saveProblems(draft);
    if (problems.length) throw fail('bad_draft', `The draft is not complete: ${problems.join('; ')}`);
    await refuseWhileExported(db, row, 'saving a new version');
    const previous = await latestFounder(db, row.id);
    const latestVersion = previous ? previous.version : null;
    if ((basedOn ?? null) !== latestVersion) {
      throw fail('stale_draft', `Version ${latestVersion} was saved after this file was made from ${basedOn == null ? 'the blank template' : `version ${basedOn}`}. Nothing was saved, and version ${latestVersion} is unchanged. To keep both sets of edits, run: draft ${row.reference} --out <new file>, copy your changes into it, and save that file.`);
    }
    const content = JSON.stringify(draft);
    if (previous && previous.sha256 === sha(content)) return { version: previous.version, unchanged: true };
    const version = ((await get(db, 'SELECT MAX(version) AS v FROM business_beta_versions WHERE request_id = ?', [row.id])).v || 0) + 1;
    await run(db, 'INSERT INTO business_beta_versions (request_id, version, provenance, author, content_json, sha256, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [row.id, version, 'founder', by, content, sha(content), nowIso(now)]);
    await withdrawApproval(db, row, `version ${version} was saved`, now);
    const changed = previous ? changedFields(JSON.parse(previous.content_json), draft) : null;
    await event(db, row.id, 'draft_saved', { by, version, based_on: basedOn ?? null, changed_fields: changed }, now);
    return { version, unchanged: false, changed_fields: changed };
  });
}
async function setRecipient(db, ref, email, { by, now } = {}) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '')) || String(email).length > 200) throw fail('bad_email', 'That is not an email address');
  return transaction(db, async () => {
    const row = await byReference(db, ref);
    if (['delivered', 'closed', 'declined'].includes(row.status)) throw fail('bad_state', `A ${row.status} request cannot change its recipient`);
    await refuseWhileExported(db, row, 'changing the recipient');
    await run(db, 'UPDATE business_beta_requests SET email = ? WHERE id = ?', [String(email).toLowerCase(), row.id]);
    await withdrawApproval(db, row, 'the recipient changed', now);
    await event(db, row.id, 'recipient_changed', { by }, now);
  });
}

// A Blueprint is released only for an order whose payment is verified and has not been refunded or disputed.
// Requests made under the earlier free offer have no order row and are never asked to pay.
async function requirePaid(db, row) {
  if (!isBlueprintIntake(row.intake)) return;
  const order = await get(db, 'SELECT payment_state FROM business_blueprint_orders WHERE request_id = ?', [row.id]);
  if (!order || order.payment_state !== 'paid') throw fail('not_paid', `This Blueprint order's payment is ${order ? order.payment_state : 'not recorded'}, so it cannot be approved or released`);
}

// ---------- Approval: bound to one exact version, its content, one recipient, and no open concern ----------
async function approve(db, ref, { version, recipient, by, now, readAll = false, automatic = false } = {}) {
  if (!by) throw fail('no_reviewer', 'An approval needs the reviewer\'s name');
  return transaction(db, async () => {
    const row = await byReference(db, ref);
    if (row.status !== 'accepted') throw fail('bad_state', `A ${row.status} request cannot be approved`);
    await refuseWhileExported(db, row, 'approving again');
    const latest = await latestFounder(db, row.id);
    if (!latest) throw fail('no_draft', 'There is no founder-written draft to approve');
    if (Number(version) !== latest.version) throw fail('stale_version', `Version ${version} is not the latest draft, which is version ${latest.version}`);
    if (sha(latest.content_json) !== latest.sha256) throw fail('bad_draft', `Version ${latest.version} no longer matches what was saved`);
    if (String(recipient || '').toLowerCase() !== row.email) throw fail('wrong_recipient', 'The recipient does not match the request');
    const open = openConcerns(row);
    if (open.length) throw fail('open_concerns', `${open.length} concern(s) are not resolved`);
    const incomplete = draftProblems(JSON.parse(latest.content_json));
    if (incomplete.length) throw fail('bad_draft', `The draft is not complete: ${incomplete.join('; ')}`);
    await requirePaid(db, row);
    if (!readAll && !automatic && await get(db, "SELECT 1 FROM business_blueprint_ai_drafts WHERE reference = ? AND state = 'complete'", [row.reference])) throw fail('unread', 'An AI wrote the first draft. Confirm that you have read and checked every section: tick the box, or add --read-all on the command line. Nothing was changed.');
    const done = await run(db, "UPDATE business_beta_requests SET status = 'approved', approved_version = ?, approved_sha256 = ?, approved_recipient = ?, approved_at = ?, approved_by = ? WHERE id = ? AND status = 'accepted'", [latest.version, latest.sha256, row.email, nowIso(now), by, row.id]);
    if (!done.changes) throw fail('bad_state', 'The request changed while it was being approved');
    await event(db, row.id, 'approved', { by, version: latest.version, ...(automatic ? { automatic: true } : {}) }, now);
    return { version: latest.version, sha256: latest.sha256, recipient: row.email };
  });
}

// ---------- Delivery: one prepared export, then a recorded outcome ----------
// Checks everything the approval is bound to again, so nothing stale can be prepared.
async function prepareDelivery(db, ref, { now } = {}) {
  return transaction(db, async () => {
    const row = await byReference(db, ref);
    if (row.status !== 'approved') throw fail('not_approved', `A ${row.status} request cannot be delivered`);
    const { found, latest } = await approvalProblems(db, row);
    if (found.length) throw fail('stale_approval', `The approval no longer holds: ${found.join('; ')}. Nothing was prepared`);
    await requirePaid(db, row);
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
    return { delivery_id: inserted.lastID, recipient: row.email, subject: draft.kind === 'blueprint' ? require('./blueprint/document').SUBJECT : 'Your business assessment from Influzer', body: renderNote(draft, { followup: Boolean(row.followup_ok) }), version: latest.version, reference: row.reference };
  });
}
// A confirmation is accepted only while the approval still holds and matches the exported note exactly.
async function recordDelivery(db, ref, outcome, { by, note = '', now } = {}) {
  if (!by) throw fail('no_reviewer', 'A delivery record needs a name');
  return transaction(db, async () => {
    const row = await byReference(db, ref);
    const current = await get(db, 'SELECT * FROM business_beta_deliveries WHERE request_id = ? ORDER BY id DESC LIMIT 1', [row.id]);
    const moves = { prepared: ['confirmed', 'uncertain', 'not_sent'], uncertain: ['confirmed', 'not_sent'] };
    if (!current || !(moves[current.state] || []).includes(outcome)) throw fail('bad_state', `A delivery that is ${current ? current.state : 'not prepared'} cannot be recorded as ${outcome}`);
    if (outcome === 'confirmed') {
      const { found } = await approvalProblems(db, row);
      if (current.version !== row.approved_version || current.sha256 !== row.approved_sha256) found.push(`the exported note is version ${current.version}, and the approval is for ${row.approved_version == null ? 'nothing' : `version ${row.approved_version}`}`);
      if (current.recipient !== row.email) found.push('the exported note is addressed to a different recipient');
      if (found.length) throw fail('stale_delivery', `Delivery ${current.id} cannot be recorded as confirmed: ${[...new Set(found)].join('; ')}. Nothing was changed. If it was not sent, record not_sent, then correct and approve the request again. If it was sent, record uncertain with a note, tell the owner that a stale note went out, and close the request.`);
    }
    const done = await run(db, 'UPDATE business_beta_deliveries SET state = ?, resolved_at = ?, note = ? WHERE id = ? AND state = ?', [outcome, nowIso(now), String(note).slice(0, 400), current.id, current.state]);
    if (!done.changes) throw fail('bad_state', 'The delivery changed at the same moment');
    if (outcome === 'confirmed') {
      const delivered = await run(db, "UPDATE business_beta_requests SET status = 'delivered' WHERE id = ? AND status = 'approved'", [row.id]);
      if (!delivered.changes) throw fail('bad_state', 'The request changed at the same moment');
    }
    await event(db, row.id, `delivery_${outcome}`, { by, from: current.state, delivery: current.id }, now);
    return outcome;
  });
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

// The operator command records every file it writes for a request, so the retention process can find and remove it.
async function recordFile(db, ref, kind, file, { now } = {}) {
  const row = await byReference(db, ref);
  await event(db, row.id, 'file_written', { kind, file: require('path').resolve(file) }, now);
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
  // Requests deleted under the retention process leave plain counts behind, so the learning numbers do not shrink.
  const gone = await deletedTotals(db);
  const deliveredTotal = delivered.size + gone.delivered;
  return {
    page_views_counted_here: { form_shown: counts.form_shown || 0, full_or_paused_shown: (counts.full_shown || 0) + (counts.paused_shown || 0) },
    cta_exposure: 'not counted here: use the existing first-party page_views for the home page while BUSINESS_BETA_CTA is on',
    starts: 'not observable without client-side tracking, which this beta does not add',
    submissions: counts.submitted || 0, refused: { full: counts.refused_full || 0, paused: counts.refused_paused || 0, invalid: counts.invalid || 0, spam: counts.spam || 0 },
    statuses, deleted_under_retention: gone.requests ? gone.by_status : {},
    approvals: new Set(of('approved').map((row) => row.request_id)).size + gone.approved,
    deliveries_confirmed: deliveredTotal, deliveries_uncertain: of('delivery_uncertain').length + gone.uncertain,
    responses: responded.size + gone.responded, delivered_without_response: [...delivered].filter((id) => !responded.has(id)).length + gone.delivered_without_response,
    founder_minutes: minutes + gone.founder_minutes, revisions_after_first_draft: edits.length + gone.revisions, significant_edits: edits.filter((list) => list.length >= 2).length + gone.significant_edits,
    learning_checkpoint: deliveredTotal >= 5 ? 'Five deliveries reached: review timing and value before widening the queue.' : `${deliveredTotal} of 5 deliveries before the learning checkpoint`,
  };
}

module.exports = {
  OPEN, RESERVED_SQL, intakeState, pause, resume, setCapacity, submitRequest, count, byReference, versionsOf, latestFounder, listQueue,
  screen, closeRequest, addConcern, resolveConcern, saveDraft, setRecipient, approve, prepareDelivery, recordDelivery, recordResponse, logEffort, recordFile, summary,
};
