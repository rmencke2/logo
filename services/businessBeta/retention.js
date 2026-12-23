'use strict';

// The 90-day retention process of the public business-assessment beta. Operator only: nothing here is reachable from the web.
//
// When the clock starts, per status (all deadlines are exact: due when now >= start + period):
//   delivered   the confirmed delivery (the founder's reply)          + 90 days
//   declined    the screening decision (the founder's "we can't help") + 90 days
//   closed      the close (withdrawn, duplicate, no reply possible)     + 90 days
//   open        received, held, accepted or approved, never replied:
//               flagged as overdue after 14 days, and deleted 120 days after it arrived, so nothing stays because it was never answered
//   any status  a customer's request to delete, or a withdrawal: deleted at once with delete-request
//
// A deletion removes every row of the request in every beta table (request, versions, deliveries, events), in one transaction,
// with SQLite's secure_delete on, so the freed space is overwritten. Before that, it removes the files the operator command wrote
// for the request (exports and draft files) if they still hold its reference. A file that cannot be removed stops the deletion
// before the database is touched, so a retry always starts from a whole request. What stays: one deletion-log row with the random
// reference, the date, the reason, and plain counts for the learning checkpoint. No email, text, note or feedback.
const fs = require('fs');
const path = require('path');
const { run, get, all, transaction, applyRetentionSchema } = require('./db');

const DAY = 86400000;
const RETENTION_DAYS = 90;
const STALE_OPEN_DAYS = 14;
const ABANDONED_DAYS = 120;
// The backup rotation the runbook sets. Code cannot enforce it: it only says when backups made before a deletion expire.
const BACKUP_DAYS = 30;
const OPEN = Object.freeze(['received', 'accepted', 'held', 'approved']);
const REASONS = Object.freeze(['retention_expired', 'abandoned', 'customer_request', 'withdrawn']);
const MANUAL_STEPS = Object.freeze({
  mailbox: 'Delete the request\'s email threads (the sent assessment, replies, the deletion request once answered) from the mailbox, including Sent and Trash',
  copies: 'Delete any other copy outside the files listed here: downloads, notes, printouts, other devices',
});

const fail = (code, message) => Object.assign(new Error(message), { code });
const nowMs = (now) => (now ? now() : Date.now());
const iso = (ms) => new Date(ms).toISOString();
const ms = (value) => (value ? Date.parse(value) : NaN);

// ---------- The plan: when each request is due ----------
const PLAN_SQL = `SELECT r.id, r.reference, r.status, r.created_at, r.screened_at,
    (SELECT MAX(d.resolved_at) FROM business_beta_deliveries d WHERE d.request_id = r.id AND d.state = 'confirmed') AS delivered_at,
    (SELECT MAX(e.at) FROM business_beta_events e WHERE e.request_id = r.id AND e.type = 'closed') AS closed_at,
    (SELECT MAX(d.prepared_at) FROM business_beta_deliveries d WHERE d.request_id = r.id AND d.state IN ('prepared', 'uncertain')) AS exported_at
  FROM business_beta_requests r`;

function planFor(row, now) {
  const at = nowMs(now);
  const created = ms(row.created_at);
  // A missing timestamp falls back to the arrival time, which can only make the request due sooner, never later.
  const pick = (value) => (Number.isFinite(ms(value)) ? ms(value) : created);
  let basis; let from; let period; let reason;
  if (row.status === 'delivered') { basis = 'reply delivered'; from = pick(row.delivered_at); period = RETENTION_DAYS; reason = 'retention_expired'; }
  else if (row.status === 'declined') { basis = 'declined'; from = pick(row.screened_at); period = RETENTION_DAYS; reason = 'retention_expired'; }
  else if (row.status === 'closed') { basis = 'closed'; from = pick(row.closed_at); period = RETENTION_DAYS; reason = 'retention_expired'; }
  // An exported note whose outcome is not recorded may already be with the person, so its 90 days run from the export.
  else if (row.exported_at) { basis = 'exported, delivery outcome not recorded'; from = pick(row.exported_at); period = RETENTION_DAYS; reason = 'retention_expired'; }
  else { basis = 'open, never replied: arrived'; from = created; period = ABANDONED_DAYS; reason = 'abandoned'; }
  const dueMs = from + period * DAY;
  const open = OPEN.includes(row.status);
  return {
    id: row.id, reference: row.reference, status: row.status, basis, from: iso(from), due_at: iso(dueMs),
    days_left: Math.ceil((dueMs - at) / DAY), due: at >= dueMs, reason,
    overdue_reply: open && at - created >= STALE_OPEN_DAYS * DAY,
  };
}

async function retentionPlan(db, { now } = {}) {
  await applyRetentionSchema(db);
  const rows = await all(db, `${PLAN_SQL} ORDER BY r.created_at`);
  return rows.map((row) => planFor(row, now)).sort((a, b) => a.due_at.localeCompare(b.due_at));
}

async function retentionStatus(db, { now } = {}) {
  const plan = await retentionPlan(db, { now });
  const deletions = await all(db, 'SELECT reference, deleted_at, reason, final_status, mailbox_done_at, copies_done_at FROM business_beta_deletions ORDER BY id');
  return {
    now: iso(nowMs(now)),
    rules: `Delivered, declined and closed requests are deleted ${RETENTION_DAYS} days after the reply or close. An open request is overdue after ${STALE_OPEN_DAYS} days and deleted ${ABANDONED_DAYS} days after it arrived.`,
    due_now: plan.filter((item) => item.due).map(({ id, ...item }) => item),
    overdue_replies: plan.filter((item) => item.overdue_reply && !item.due).map((item) => ({ reference: item.reference, status: item.status, since: item.from, action: item.basis.startsWith('exported') ? 'Record what happened to the export: delivered <ref> confirmed|not_sent.' : 'Reply now: deliver, decline, or close it with a note. That starts its 90-day clock.' })),
    not_due: plan.filter((item) => !item.due).map(({ id, overdue_reply, ...item }) => item),
    deleted: deletions.length,
    manual_steps_outstanding: deletions.filter((row) => !row.mailbox_done_at || !row.copies_done_at).map((row) => ({
      reference: row.reference, deleted_at: row.deleted_at, reason: row.reason,
      missing: [!row.mailbox_done_at && 'mailbox', !row.copies_done_at && 'copies'].filter(Boolean),
    })),
  };
}

// ---------- What one request holds ----------
async function holdings(db, row) {
  const n = async (table) => (await get(db, `SELECT COUNT(*) AS n FROM ${table} WHERE request_id = ?`, [row.id])).n;
  const events = await all(db, 'SELECT type, detail_json FROM business_beta_events WHERE request_id = ?', [row.id]);
  const files = [...new Set(events.filter((item) => item.type === 'file_written').map((item) => { try { return JSON.parse(item.detail_json).file; } catch { return null; } }).filter(Boolean))];
  return { rows: { requests: 1, versions: await n('business_beta_versions'), deliveries: await n('business_beta_deliveries'), events: events.length }, files, events };
}

// Plain counts that keep summary() and the learning checkpoint true after the request is gone. No identifiers, no text.
function metricsOf(events) {
  const of = (type) => events.filter((item) => item.type === type);
  const detail = (item) => { try { return JSON.parse(item.detail_json); } catch { return {}; } };
  const edits = of('draft_saved').map((item) => detail(item).changed_fields).filter(Array.isArray);
  const delivered = of('delivery_confirmed').length > 0;
  const responded = events.some((item) => item.type.startsWith('response_') && item.type !== 'response_no_response');
  return {
    approved: of('approved').length > 0 ? 1 : 0,
    delivered: delivered ? 1 : 0,
    uncertain: of('delivery_uncertain').length,
    responded: responded ? 1 : 0,
    delivered_without_response: delivered && !responded ? 1 : 0,
    founder_minutes: of('effort').reduce((sum, item) => sum + (Number(detail(item).minutes) || 0), 0),
    revisions: edits.length,
    significant_edits: edits.filter((list) => list.length >= 2).length,
  };
}

// A recorded file is removed only if it still holds this request's reference, so a reused path (say, drafts/current.json
// now holding another request) is never removed by mistake. A file that cannot be removed stops everything.
function removeFiles(files, reference, { dryRun, fsImpl = fs }) {
  return files.map((file) => {
    let stat;
    try { stat = fsImpl.statSync(file); } catch (err) { if (err.code === 'ENOENT') return { file, result: 'already absent' }; throw fail('file_failed', `Could not check ${file}: ${err.code || err.message}. Nothing was deleted from the database. Fix it and run the same command again.`); }
    if (!stat.isFile()) return { file, result: 'not a file: left alone' };
    const holdsRef = stat.size <= 4 * 1024 * 1024 && fsImpl.readFileSync(file, 'utf8').includes(reference);
    if (!holdsRef && !path.basename(file).includes(reference)) return { file, result: 'now holds something else: left alone' };
    if (dryRun) return { file, result: 'would be removed' };
    try { fsImpl.unlinkSync(file); } catch (err) { throw fail('file_failed', `Could not remove ${file}: ${err.code || err.message}. Nothing was deleted from the database. Fix it (for example the folder's permissions) and run the same command again.`); }
    return { file, result: 'removed' };
  });
}

// The log keeps a file's path only when its name is the reference (as export and the founder guide name them),
// because a path the founder typed could name the business. Other paths are withheld.
const loggable = (files, reference) => files.map((item) => (path.basename(item.file).includes(reference) ? item : { file: '(path withheld: its name is not the reference)', result: item.result }));

// Requests that hold an email address, for matching a deletion request to its reference. Operator only.
async function findByEmail(db, email) {
  const address = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(address)) throw fail('bad_email', 'find needs --email <address>');
  const found = await all(db, `SELECT r.reference, r.status, r.created_at FROM business_beta_requests r WHERE lower(r.email) = ?
    OR EXISTS (SELECT 1 FROM business_beta_deliveries d WHERE d.request_id = r.id AND lower(d.recipient) = ?) ORDER BY r.created_at`, [address, address]);
  if (!(await hasOrders(db))) return found;
  const unpaid = await all(db, "SELECT reference, 'unpaid order' AS status, created_at FROM business_blueprint_orders WHERE request_id IS NULL AND lower(email) = ?", [address]);
  return [...found, ...unpaid];
}

// ---------- AI Business Blueprint orders ----------
// An order's answers, address, access link and engine draft are customer content and are cleared with the request (or,
// for an order never paid, ABANDONED_DAYS after it was started). The payment fields stay: amount, currency, dates and the
// provider's payment id, which carry no answers. How long those must be kept (tax, chargebacks) is the owner's decision.
// An unpaid order is also canceled, so it can never be paid into: a later payment is recorded and the founder refunds it.
const ORDER_SCRUB = `UPDATE business_blueprint_orders SET intake_json = NULL, email = NULL, access_hash = NULL, engine_json = NULL,
  engine_sha256 = NULL, engine_error = NULL, followup_ok = 0, reserved_until = NULL,
  state = CASE WHEN state = 'awaiting_payment' THEN 'canceled' ELSE state END, content_deleted_at = ? WHERE reference = ? AND content_deleted_at IS NULL`;
async function hasOrders(db) {
  return Boolean(await get(db, "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'business_blueprint_orders'"));
}
async function hasAiDrafts(db) {
  return Boolean(await get(db, "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'business_blueprint_ai_drafts'"));
}
async function scrubOrder(db, reference, now) {
  if (!(await hasOrders(db))) return 0;
  const changed = (await run(db, ORDER_SCRUB, [iso(nowMs(now)), reference])).changes;
  await run(db, 'DELETE FROM business_beta_notifications WHERE reference = ?', [reference]);
  if (await hasAiDrafts(db)) await run(db, 'DELETE FROM business_blueprint_ai_drafts WHERE reference = ?', [reference]);
  return changed;
}
// Unpaid orders older than ABANDONED_DAYS: content cleared. Never touches an order that became a request.
async function purgeUnpaidOrders(db, { now, dryRun = false } = {}) {
  if (!(await hasOrders(db))) return { due: 0, done: [] };
  const cutoff = iso(nowMs(now) - ABANDONED_DAYS * DAY);
  const due = await all(db, 'SELECT reference FROM business_blueprint_orders WHERE request_id IS NULL AND content_deleted_at IS NULL AND created_at <= ?', [cutoff]);
  if (dryRun) return { due: due.length, done: [] };
  await run(db, 'PRAGMA secure_delete = ON');
  const done = [];
  for (const item of due) if (await scrubOrder(db, item.reference, now)) done.push(item.reference);
  return { due: due.length, done };
}

// ---------- Deleting one request ----------
// `requireDue` is set by purge: inside the transaction, the request must still be due. A customer's request or a withdrawal
// deletes at any status. `hooks.beforeCommit` exists only so the tests can interrupt a deletion halfway.
async function deleteRequest(db, ref, { reason, by, now, dryRun = false, requireDue = false, hooks = {}, fsImpl } = {}) {
  if (!REASONS.includes(reason)) throw fail('bad_reason', `The reason is one of ${REASONS.join(', ')}`);
  if (!by) throw fail('no_reviewer', 'A deletion needs the operator\'s name (--by)');
  await applyRetentionSchema(db);
  const reference = String(ref || '').trim().toUpperCase();
  const row = await get(db, 'SELECT id, reference, status, created_at, screened_at FROM business_beta_requests WHERE reference = ?', [reference]);
  if (!row) {
    const done = await get(db, 'SELECT deleted_at, reason FROM business_beta_deletions WHERE reference = ? ORDER BY id DESC LIMIT 1', [reference]);
    if (done) return { reference, already: true, deleted_at: done.deleted_at, reason: done.reason };
    if (['customer_request', 'withdrawn'].includes(reason) && await hasOrders(db) && await get(db, 'SELECT 1 FROM business_blueprint_orders WHERE reference = ? AND request_id IS NULL', [reference])) {
      if (dryRun) return { reference, dry_run: true, status: 'unpaid order', reason };
      await run(db, 'PRAGMA secure_delete = ON');
      await transaction(db, async () => {
        await scrubOrder(db, reference, now);
        await run(db, 'INSERT INTO business_beta_deletions (reference, deleted_at, reason, final_status, deleted_by, metrics_json, files_json) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [reference, iso(nowMs(now)), reason, 'unpaid_order', String(by).slice(0, 80), '{}', '[]']);
      });
      return { reference, deleted: true, status: 'unpaid order', reason, removed: { business_blueprint_orders_content: 1 }, files: [] };
    }
    throw fail('not_found', `No request ${reference}, and no record of deleting one. Nothing was changed. Check the reference with queue --all or retention-status.`);
  }
  if (requireDue) {
    const plan = planFor((await get(db, `${PLAN_SQL} WHERE r.id = ?`, [row.id])), now);
    if (!plan.due) throw fail('not_due', `${reference} is not due until ${plan.due_at}. Nothing was changed.`);
  }
  const held = await holdings(db, row);
  if (dryRun) return { reference, dry_run: true, status: row.status, reason, rows: held.rows, files: removeFiles(held.files, reference, { dryRun: true, fsImpl }) };

  const files = removeFiles(held.files, reference, { dryRun: false, fsImpl });
  const metrics = metricsOf(held.events);
  // secure_delete overwrites the freed space, so the deleted text does not linger in the database file. This connection only.
  await run(db, 'PRAGMA secure_delete = ON');
  const result = await transaction(db, async () => {
    const current = await get(db, `${PLAN_SQL} WHERE r.reference = ?`, [reference]);
    if (!current) return null; // deleted at the same moment by another command
    if (requireDue && !planFor(current, now).due) throw fail('not_due', `${reference} is no longer due. Nothing was changed.`);
    const removed = {};
    for (const table of ['business_beta_events', 'business_beta_versions', 'business_beta_deliveries']) removed[table] = (await run(db, `DELETE FROM ${table} WHERE request_id = ?`, [current.id])).changes;
    removed.business_beta_requests = (await run(db, 'DELETE FROM business_beta_requests WHERE id = ?', [current.id])).changes;
    removed.business_blueprint_orders_content = await scrubOrder(db, reference, now);
    await run(db, 'INSERT INTO business_beta_deletions (reference, deleted_at, reason, final_status, deleted_by, metrics_json, files_json) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [reference, iso(nowMs(now)), reason, current.status, String(by).slice(0, 80), JSON.stringify(metrics), JSON.stringify(loggable(files, reference))]);
    if (hooks.beforeCommit) await hooks.beforeCommit();
    return removed;
  });
  if (!result) {
    const done = await get(db, 'SELECT deleted_at, reason FROM business_beta_deletions WHERE reference = ? ORDER BY id DESC LIMIT 1', [reference]);
    return { reference, already: true, deleted_at: done?.deleted_at, reason: done?.reason };
  }
  const left = await remaining(db, reference, row.id);
  if (left.length) throw fail('incomplete', `${reference}: rows remain after deletion (${left.join(', ')}). Run verify-deletion ${reference}.`);
  return { reference, deleted: true, status: row.status, reason, removed: result, files };
}

async function remaining(db, reference, id) {
  const left = [];
  if (await get(db, 'SELECT 1 FROM business_beta_requests WHERE reference = ?', [reference])) left.push('business_beta_requests');
  if (await hasOrders(db) && await get(db, 'SELECT 1 FROM business_blueprint_orders WHERE reference = ? AND (intake_json IS NOT NULL OR email IS NOT NULL OR engine_json IS NOT NULL OR access_hash IS NOT NULL)', [reference])) left.push('business_blueprint_orders (content)');
  if (await hasAiDrafts(db) && await get(db, 'SELECT 1 FROM business_blueprint_ai_drafts WHERE reference = ?', [reference])) left.push('business_blueprint_ai_drafts');
  if (id != null) {
    for (const table of ['business_beta_versions', 'business_beta_deliveries', 'business_beta_events']) {
      if (await get(db, `SELECT 1 FROM ${table} WHERE request_id = ?`, [id])) left.push(table);
    }
  }
  return left;
}

// Every due request, each in its own transaction, re-checked inside it. One failure is reported and the rest go on;
// running purge again finishes the job.
async function purge(db, { by = 'retention purge', now, dryRun = false, hooks, fsImpl } = {}) {
  const due = (await retentionPlan(db, { now })).filter((item) => item.due);
  const done = []; const failed = [];
  for (const item of due) {
    try { done.push(await deleteRequest(db, item.reference, { reason: item.reason, by, now, dryRun, requireDue: true, hooks, fsImpl })); }
    catch (err) { failed.push({ reference: item.reference, error: err.message }); }
  }
  const orders = await purgeUnpaidOrders(db, { now, dryRun });
  return { dry_run: dryRun, due: due.length, done, failed, unpaid_orders: orders };
}

// ---------- Checking that a deletion happened ----------
function scanFile(file, needle) {
  try { return fs.readFileSync(file).toString('latin1').toLowerCase().includes(needle.toLowerCase()); } catch { return false; }
}
async function verifyDeletion(db, ref, { email, dbFile, now } = {}) {
  await applyRetentionSchema(db);
  const reference = String(ref || '').trim().toUpperCase();
  const problems = []; const notes = [];
  const live = await get(db, 'SELECT id, status FROM business_beta_requests WHERE reference = ?', [reference]);
  if (live) problems.push(`${reference} is still in the database (status ${live.status})`);
  if (await hasOrders(db) && await get(db, 'SELECT 1 FROM business_blueprint_orders WHERE reference = ? AND (intake_json IS NOT NULL OR email IS NOT NULL OR engine_json IS NOT NULL OR access_hash IS NOT NULL)', [reference])) problems.push(`the Blueprint order ${reference} still holds the customer's answers or address`);
  if (await hasAiDrafts(db) && await get(db, 'SELECT 1 FROM business_blueprint_ai_drafts WHERE reference = ?', [reference])) problems.push(`the AI draft for ${reference} is still in the database`);
  for (const table of ['business_beta_versions', 'business_beta_deliveries', 'business_beta_events']) {
    const orphans = (await get(db, `SELECT COUNT(*) AS n FROM ${table} t WHERE t.request_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM business_beta_requests r WHERE r.id = t.request_id)`)).n;
    if (orphans) problems.push(`${orphans} row(s) in ${table} belong to no request`);
  }
  const log = await get(db, 'SELECT * FROM business_beta_deletions WHERE reference = ? ORDER BY id DESC LIMIT 1', [reference]);
  if (!log && !live) problems.push(`there is no record of deleting ${reference}. Check the reference`);
  const files = log ? JSON.parse(log.files_json) : [];
  for (const item of files) if (path.isAbsolute(item.file) && fs.existsSync(item.file) && (path.basename(item.file).includes(reference) || scanFile(item.file, reference))) problems.push(`${item.file} still holds ${reference}`);
  if (email) {
    const address = String(email).trim().toLowerCase();
    const like = `%${address}%`;
    const others = await all(db, `SELECT DISTINCT r.reference FROM business_beta_requests r WHERE lower(r.email) = ?
      OR EXISTS (SELECT 1 FROM business_beta_deliveries d WHERE d.request_id = r.id AND lower(d.recipient) = ?)
      OR EXISTS (SELECT 1 FROM business_beta_events e WHERE e.request_id = r.id AND lower(e.detail_json) LIKE ?)
      OR EXISTS (SELECT 1 FROM business_beta_versions v WHERE v.request_id = r.id AND lower(v.content_json) LIKE ?)
      OR lower(r.intake_json) LIKE ? OR lower(r.concerns_json) LIKE ? OR lower(COALESCE(r.screening_note, '')) LIKE ?`, [address, address, like, like, like, like, like]);
    if (await hasOrders(db)) for (const item of await all(db, 'SELECT reference FROM business_blueprint_orders WHERE lower(email) = ? OR lower(intake_json) LIKE ?', [address, like])) if (!others.some((o) => o.reference === item.reference)) others.push(item);
    if (others.length) problems.push(`the address is still held by other request(s): ${others.map((item) => item.reference).join(', ')}. Delete those too if the person asked for everything`);
    else if (dbFile) {
      const found = [dbFile, `${dbFile}-wal`, `${dbFile}-journal`].filter((file) => scanFile(file, address));
      if (found.length) problems.push(`the address is still readable in the bytes of ${found.join(', ')} (outside the beta tables, or left before secure deletion). Tell the owner`);
      else notes.push('The address does not appear anywhere in the database file bytes');
    }
  }
  const manual = log ? Object.keys(MANUAL_STEPS).filter((step) => !log[`${step}_done_at`]) : Object.keys(MANUAL_STEPS);
  const backupsClear = log ? iso(ms(log.deleted_at) + BACKUP_DAYS * DAY) : null;
  let verdict; let code;
  if (problems.length) { verdict = 'NOT DELETED: data remains. Do not tell the person it is deleted.'; code = 1; }
  else if (manual.length) { verdict = `DATABASE AND RECORDED FILES DELETED. Manual steps outstanding: ${manual.join(', ')}. Do not tell the person it is deleted yet.`; code = 3; }
  else { verdict = `DELETED from the live database, recorded files and mailbox. Backups made before ${log.deleted_at.slice(0, 10)} still hold it until they expire by ${backupsClear.slice(0, 10)}.`; code = 0; }
  if (log && nowMs(now) < ms(backupsClear)) notes.push(`Backups made before the deletion expire by ${backupsClear.slice(0, 10)}. Never restore one without re-applying this deletion.`);
  return { code, verdict, reference, deleted_at: log?.deleted_at || null, reason: log?.reason || null, files, manual_outstanding: manual.map((step) => `${step}: ${MANUAL_STEPS[step]}`), problems, notes };
}

async function confirmManual(db, ref, step, { by, now } = {}) {
  if (!Object.keys(MANUAL_STEPS).includes(step)) throw fail('bad_step', `The step is ${Object.keys(MANUAL_STEPS).join(' or ')}`);
  if (!by) throw fail('no_reviewer', 'A confirmation needs the operator\'s name (--by)');
  await applyRetentionSchema(db);
  const reference = String(ref || '').trim().toUpperCase();
  const log = await get(db, 'SELECT id FROM business_beta_deletions WHERE reference = ? ORDER BY id DESC LIMIT 1', [reference]);
  if (!log) throw fail('not_found', `${reference} has not been deleted from the database yet. Run delete-request or purge first.`);
  await run(db, `UPDATE business_beta_deletions SET ${step}_done_at = ?, ${step}_done_by = ? WHERE id = ?`, [iso(nowMs(now)), String(by).slice(0, 80), log.id]);
}

// Totals of the deleted requests, so summary() still counts what was observed before deletion.
async function deletedTotals(db) {
  await applyRetentionSchema(db);
  const rows = await all(db, 'SELECT final_status, metrics_json FROM business_beta_deletions');
  const totals = { requests: rows.length, by_status: {}, approved: 0, delivered: 0, uncertain: 0, responded: 0, delivered_without_response: 0, founder_minutes: 0, revisions: 0, significant_edits: 0 };
  for (const row of rows) {
    totals.by_status[row.final_status] = (totals.by_status[row.final_status] || 0) + 1;
    const metrics = JSON.parse(row.metrics_json || '{}');
    for (const key of ['approved', 'delivered', 'uncertain', 'responded', 'delivered_without_response', 'founder_minutes', 'revisions', 'significant_edits']) totals[key] += Number(metrics[key]) || 0;
  }
  return totals;
}

module.exports = {
  purgeUnpaidOrders, scrubOrder,
  RETENTION_DAYS, STALE_OPEN_DAYS, ABANDONED_DAYS, BACKUP_DAYS, REASONS, MANUAL_STEPS,
  planFor, retentionPlan, retentionStatus, deleteRequest, purge, verifyDeletion, confirmManual, deletedTotals, findByEmail,
};
