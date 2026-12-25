'use strict';

// Automatic delivery of a paid Blueprint: engine draft, AI draft, AI check, code checks, order page, email. No person is
// involved unless it fails. On only while aiDraft.automatic(env) is true (BUSINESS_BLUEPRINT_AUTO=1).
//
// Each step is recorded by the same store functions a founder's delivery uses, under the name BY, so the version, its hash,
// the payment and the recipient are checked the same way. deliver() can be called any number of times: it reads where the
// order stands and does what is left. The payment event calls it once, and sweep() calls it again for anything unfinished
// (a restart, a provider that was down, a mail failure).
//
// It never delivers an order that was sold with a personal review, one the founder put on hold, declined or closed, one the
// founder has started to write, or one whose payment was refunded or disputed.
const { get, all, run, transaction } = require('../db');
const store = require('../store');
const ai = require('./aiDraft');
const { SUBJECT } = require('./document');
const { renderNote } = require('../draft');
const { approvedVersion, deliveredVersion, build } = require('./package');
const { sendAlert } = require('./alerts');

const BY = 'Influzer automatic delivery';
const EMAIL = 'blueprint_delivered'; // the customer's email, kept in business_beta_notifications with the founder's alerts
const FAILED = 'blueprint_auto_failed';
const WAIT_AFTER_FAILURE_MS = Object.freeze([0, 0, 30000, 2 * 60000, 10 * 60000, 30 * 60000]); // by attempts already made
const OFF = 'blueprint_auto_off';
const MAX_EMAIL_ATTEMPTS = 5;
const CLAIM_MS = 5 * 60000;
const SUPPORT = 'support@influzer.ai';
const clock = (now) => (now ? now() : Date.now());
const waitFor = (attempts) => WAIT_AFTER_FAILURE_MS[Math.min(attempts, WAIT_AFTER_FAILURE_MS.length - 1)];

const orderOf = (db, reference) => get(db, 'SELECT * FROM business_blueprint_orders WHERE reference = ?', [reference]);
const requestOf = (db, order) => get(db, 'SELECT * FROM business_beta_requests WHERE id = ?', [order.request_id]);
const noted = (db, reference, kind) => get(db, 'SELECT * FROM business_beta_notifications WHERE reference = ? AND kind = ?', [reference, kind]);

const running = new Set();
// Returns { status } for logs and tests: delivered, waiting, stopped, failed, busy or off. Never throws.
async function deliver(db, reference, deps = {}) {
  if (running.has(reference)) return { status: 'busy' };
  running.add(reference);
  try { return await step(db, reference, { ...deps, env: deps.env || process.env }); } catch (err) {
    console.error(`blueprint automatic delivery failed (${err && err.code ? err.code : 'error'})`);
    // Someone stepped in, or the payment changed, between two steps. That is not a failure to report.
    if (['not_paid', 'bad_state', 'open_concerns', 'delivery_open', 'stale_approval', 'stale_draft', 'not_found'].includes(err?.code)) return { status: 'stopped' };
    // Anything else (a locked database, a file that would not build) is tried again by sweep() for an hour first.
    const order = await orderOf(db, reference).catch(() => null);
    if (order && clock(deps.now) - Date.parse(order.paid_at) < 3600000) return { status: 'waiting' };
    await giveUp(db, reference, deps);
    return { status: 'failed' };
  } finally { running.delete(reference); }
}

async function step(db, reference, deps) {
  const { env, now, manual = false } = deps; // manual: the founder pressed "Try the AI draft again"
  const order = await orderOf(db, reference);
  if (!order || order.state !== 'paid' || order.payment_state !== 'paid' || !order.request_id || !ai.isAutomatic(order, env)) return { status: 'off' };
  let request = await requestOf(db, order);
  if (!request) return { status: 'off' };
  if (request.status === 'delivered') { await sendEmail(db, reference, deps); return { status: 'delivered' }; }
  if (!['received', 'accepted', 'approved'].includes(request.status)) return { status: 'stopped' };
  const mine = await store.latestFounder(db, request.id);
  if ((mine && mine.author !== BY) || (request.status === 'approved' && request.approved_by !== BY)) return { status: 'stopped' };

  if (!mine) {
    if ((await require('./generate').generateDraft(db, reference, { now, runner: deps.engineRunner })).status !== 'complete') { await giveUp(db, reference, deps); return { status: 'failed' }; }
    let draft = await ai.status(db, await orderOf(db, reference), { env, now, manual });
    if (draft.state === 'running') return { status: 'waiting' };
    if (draft.state !== 'complete') {
      if (!manual && draft.attempts_left && clock(now) - Date.parse(draft.finished_at || 0) < waitFor(draft.attempts)) return { status: 'waiting' };
      if (draft.can_start) await ai.writeDraft(db, reference, { env, now, fetchImpl: deps.aiFetch, manual });
      draft = await ai.status(db, await orderOf(db, reference), { env, now });
    }
    if (draft.state !== 'complete') {
      if (draft.state === 'running' || draft.attempts_left) return { status: 'waiting' };
      await giveUp(db, reference, deps);
      return { status: 'failed' };
    }
    const left = ai.automaticProblems(draft.draft, JSON.parse(order.intake_json));
    if (left.length) { await giveUp(db, reference, deps); return { status: 'failed' }; }
    // Writing takes minutes. The founder may have put the order on hold, declined it or taken it over meanwhile.
    request = await requestOf(db, order);
    if (!request || !['received', 'accepted'].includes(request.status) || await store.latestFounder(db, request.id)) return { status: 'stopped' };
    if (request.status === 'received') await store.screen(db, reference, 'accept', { onlyFrom: 'received', by: BY, note: 'Accepted automatically: in scope and paid', now });
    await store.saveDraft(db, reference, draft.draft, { by: BY, basedOn: null, now });
  }
  const saved = await store.latestFounder(db, request.id);
  if ((await requestOf(db, order)).status === 'accepted') await store.approve(db, reference, { version: saved.version, recipient: request.email, by: BY, automatic: true, now });
  const open = await get(db, "SELECT state FROM business_beta_deliveries WHERE request_id = ? AND state IN ('prepared', 'uncertain')", [request.id]);
  if (!open) await store.prepareDelivery(db, reference, { now });
  // Both files must build before the customer is told anything is ready.
  const pack = await approvedVersion(db, request.id);
  if (!pack || !['pdf', 'zip'].every((kind) => build(pack, kind).body.length > 0)) throw Object.assign(new Error('the files could not be built'), { code: 'files' });
  await store.recordDelivery(db, reference, 'confirmed', { by: BY, note: 'Published on the order page', now });
  await sendEmail(db, reference, deps);
  return { status: 'delivered' };
}

// One alert to the founder. The customer's page changes to say it is taking longer.
const giveUp = (db, reference, { env, mailer, now } = {}) => sendAlert(db, { reference, kind: FAILED }, { env: env || process.env, mailer, now });

const escapeHtml = (value) => String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Emails the delivered files, once. It goes only to the address the delivery was approved for. A failure is recorded and
// tried again by sweep(); the order page works meanwhile. `force` is the founder's "Send again".
async function sendEmail(db, reference, { env = process.env, mailer, now, force = false } = {}) {
  const order = await orderOf(db, reference);
  if (!order || order.payment_state !== 'paid' || !order.request_id) return { sent: false, reason: 'not_paid' };
  const pack = await deliveredVersion(db, order.request_id);
  if (!pack) return { sent: false, reason: 'not_delivered' };
  const version = await get(db, 'SELECT author FROM business_beta_versions WHERE request_id = ? AND version = ?', [order.request_id, pack.version]);
  if (!version || version.author !== BY) return { sent: false, reason: 'not_automatic' }; // the founder sent that one
  await run(db, "INSERT INTO business_beta_notifications (reference, kind, state, attempts) VALUES (?, ?, 'pending', 0) ON CONFLICT(reference, kind) DO NOTHING", [reference, EMAIL]);
  // Claimed before sending and finished after, each in a transaction of its own, so two callers never both send and another
  // caller's rollback on this shared connection cannot undo "sent". A claim cut off by a restart is free again after CLAIM_MS.
  const row = await transaction(db, async () => {
    const current = await noted(db, reference, EMAIL);
    const since = clock(now) - Date.parse(current.last_attempt_at || 0);
    if (current.state === 'sent' || (current.state === 'pending' && since < CLAIM_MS)) return null;
    if (!force && (current.attempts >= MAX_EMAIL_ATTEMPTS || since < waitFor(current.attempts))) return null;
    await run(db, "UPDATE business_beta_notifications SET state = 'pending', attempts = attempts + 1, last_attempt_at = ? WHERE id = ?", [new Date(clock(now)).toISOString(), current.id]);
    return current;
  });
  if (!row) return { sent: false, reason: 'not_due' };
  let sent = false;
  try {
    const mail = mailer || require('../../../emailService');
    if (mail.isEmailConfigured()) {
      const request = await requestOf(db, order);
      const text = renderNote(pack.draft, { followup: Boolean(request.followup_ok) });
      const attachments = ['pdf', 'zip'].map((kind) => { const file = build(pack, kind); return { filename: file.filename, content: file.body, contentType: file.type }; });
      await mail.deliverEmail({ from: mail.getFromAddress(), to: pack.delivery.recipient, replyTo: SUPPORT, subject: SUBJECT, text, attachments,
        html: `<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;line-height:1.5;color:#222;">${text.trim().split(/\n{2,}/).map((part) => `<p>${escapeHtml(part).replace(/\n/g, '<br>')}</p>`).join('')}</body></html>` });
      sent = true;
    }
  } catch { sent = false; }
  await transaction(db, () => run(db, 'UPDATE business_beta_notifications SET state = ? WHERE id = ?', [sent ? 'sent' : 'failed', row.id]));
  if (!sent) {
    console.error('blueprint delivery email not sent');
    if (row.attempts + 1 >= MAX_EMAIL_ATTEMPTS) await sendAlert(db, { reference, kind: 'blueprint_email_failed' }, { env, mailer, now });
  }
  return { sent };
}

// The founder's alerts about an order that needs them. One that could not be sent, usually because mail was down, is sent later.
async function retryAlerts(db, deps) {
  const unsent = await all(db, `SELECT reference, kind, attempts, last_attempt_at FROM business_beta_notifications WHERE kind IN ('${FAILED}', '${OFF}', 'blueprint_email_failed') AND state != 'sent'`);
  for (const item of unsent) if (clock(deps.now) - Date.parse(item.last_attempt_at || 0) >= waitFor(item.attempts)) await sendAlert(db, item, deps);
}

// Orders still to be delivered automatically: sold that way, paid, and not held, taken over or questioned by the founder.
const OPEN_SQL = `r.status IN ('received', 'accepted', 'approved') AND COALESCE(r.approved_by, '${BY}') = '${BY}' AND r.concerns_json NOT LIKE '%"resolved":false%'
  AND NOT EXISTS (SELECT 1 FROM business_beta_versions v WHERE v.request_id = r.id AND v.provenance = 'founder' AND v.author != '${BY}')`;

// Everything unfinished. An order that already failed for good waits for a person, unless its draft has since been written.
// While automatic delivery is off, nothing is written, but emails of finished Blueprints still go out, and the founder is
// told once about each order that was sold as automatic and now waits for them.
async function sweep(db, deps = {}) {
  const env = deps.env || process.env;
  const on = ai.automatic(env);
  const rows = await all(db, `SELECT o.reference, r.status FROM business_blueprint_orders o JOIN business_beta_requests r ON r.id = o.request_id
      LEFT JOIN business_beta_notifications f ON f.reference = o.reference AND f.kind = '${FAILED}'
      LEFT JOIN business_beta_notifications e ON e.reference = o.reference AND e.kind = '${EMAIL}'
      LEFT JOIN business_beta_notifications x ON x.reference = o.reference AND x.kind = '${OFF}'
      LEFT JOIN business_blueprint_ai_drafts d ON d.reference = o.reference
    WHERE o.payment_state = 'paid' AND o.intake_json LIKE ?
      AND ((${OPEN_SQL} AND (f.id IS NULL OR d.state = 'complete') ${on ? '' : 'AND x.id IS NULL'})
        OR (r.status = 'delivered' AND r.approved_by = '${BY}' AND COALESCE(e.state, '') != 'sent' AND COALESCE(e.attempts, 0) < ${MAX_EMAIL_ATTEMPTS}))
    ORDER BY o.paid_at LIMIT 50`, [`%"ai_notice":"${ai.AUTO_NOTICE}"%`]);
  const done = await Promise.all(rows.map(async (row) => {
    if (row.status === 'delivered') await sendEmail(db, row.reference, { ...deps, env });
    else if (on) return { reference: row.reference, ...(await deliver(db, row.reference, { ...deps, env })) };
    else await sendAlert(db, { reference: row.reference, kind: OFF }, { env, mailer: deps.mailer, now: deps.now });
    return { reference: row.reference, status: row.status };
  }));
  await retryAlerts(db, { env, mailer: deps.mailer, now: deps.now });
  return done;
}

// Started once by the server, also while automatic delivery is off (see sweep).
function start({ databaseFor, env = process.env, everyMs = 20000, ...deps }) {
  if (!require('./offer').businessBlueprintEnabled(env)) return null;
  const tick = () => databaseFor().then((db) => sweep(db, { ...deps, env })).catch(() => console.error('blueprint delivery sweep failed'));
  const timer = setInterval(tick, everyMs);
  timer.unref();
  tick();
  return timer;
}

// What the customer's order page shows: '' for an order that is not automatic, else working, delayed or ready.
async function progress(db, order, { env = process.env } = {}) {
  if (!order || order.state !== 'paid' || !order.intake_json || !ai.soldAsAutomatic(JSON.parse(order.intake_json))) return { state: '', emailed: false };
  const request = order.request_id ? await requestOf(db, order) : null;
  // One the founder finished and sent has no email record here.
  if (request && request.status === 'delivered') return { state: 'ready', emailed: request.approved_by !== BY || (await noted(db, order.reference, EMAIL))?.state === 'sent' };
  const mine = request ? await get(db, `SELECT 1 FROM business_beta_requests r WHERE r.id = ? AND ${OPEN_SQL}`, [request.id]) : null;
  return { state: ai.automatic(env) && mine && !(await noted(db, order.reference, FAILED)) ? 'working' : 'delayed', emailed: false };
}

module.exports = { BY, EMAIL, FAILED, MAX_EMAIL_ATTEMPTS, deliver, sendEmail, sweep, start, progress };
