'use strict';

// Founder alerts for Blueprint orders, by email through the site's existing transactional mail (services/businessBeta/notify.js
// picks the address and transport). Each order gets at most one alert of each kind: a retry after a sent alert does nothing,
// and a failed alert is recorded for the founder page, where it can be sent again.
// No alert carries the customer's answers or address: only the reference, what happened, and a link that needs sign-in.
const { run, get } = require('../db');

const KINDS = Object.freeze({
  blueprint_submitted: { subject: (ref) => `Blueprint order ${ref} submitted (awaiting payment)`, line: 'A Blueprint order was submitted and is waiting for payment. There is nothing to do until it is paid.' },
  blueprint_paid: { subject: (ref) => `Blueprint order ${ref} is PAID and ready for review`, line: 'A Blueprint order is paid ($49) and ready for your review.' },
  // Automatic delivery (autoDeliver.js): the sale, and the two cases that need a person.
  blueprint_sold: { subject: (ref) => `Blueprint order ${ref} is PAID, nothing to do`, line: 'A Blueprint order is paid ($49). It is being written, checked and sent to the customer automatically. You do not need to do anything.' },
  blueprint_auto_failed: { subject: (ref) => `ACTION NEEDED: Blueprint order ${ref} could not be delivered automatically`, line: 'A paid Blueprint could not be written or checked automatically after several tries. The customer has been told it is taking longer. Open the order to try again or finish it yourself, or refund it in the payment provider\'s dashboard.' },
  blueprint_auto_off: { subject: (ref) => `ACTION NEEDED: Blueprint order ${ref} waits for you`, line: 'This Blueprint was sold with automatic delivery, but automatic delivery is switched off on the server or a setting it needs is missing. The customer has been told it is taking longer. Switch it on again, or finish the order yourself.' },
  blueprint_email_failed: { subject: (ref) => `Blueprint order ${ref}: the email to the customer failed`, line: 'The Blueprint is ready on the customer\'s order page, but the email with it could not be sent. Open the order to send it again.' },
  // One kind per problem, so a later problem on the same order (a refund after a mismatch) is never swallowed by the dedupe.
  payment_mismatch: { subject: (ref) => `Payment problem on Blueprint order ${ref}`, line: 'A payment did not match the order, so no place was granted.' },
  payment_paid_twice: { subject: (ref) => `Payment problem on Blueprint order ${ref}`, line: 'The customer paid twice. Refund the second payment by hand in the payment provider\'s dashboard.' },
  payment_refunded: { subject: (ref) => `Payment problem on Blueprint order ${ref}: refunded`, line: 'The payment was refunded in full. The Blueprint can no longer be approved, sent or downloaded. Close the request on your page.' },
  payment_partial_refund: { subject: (ref) => `Partial refund on Blueprint order ${ref}`, line: 'Part of the payment was refunded. The order stays paid and can still be delivered.' },
  payment_after_cancel: { subject: (ref) => `Payment problem on Blueprint order ${ref}: paid after cancellation`, line: 'The customer paid for an order that had been canceled or deleted. Nothing was created. Refund the payment by hand in the payment provider\'s dashboard.' },
  payment_disputed: { subject: (ref) => `Payment problem on Blueprint order ${ref}: disputed`, line: 'The customer disputed the payment. Delivery is held. Respond to the dispute in the payment provider\'s dashboard.' },
});

function message(kind, reference, extra, env) {
  const base = String(env.BASE_URL || 'https://www.influzer.ai').replace(/\/+$/, '');
  const link = `${base}/admin/assessments/${encodeURIComponent(reference)}`;
  const info = KINDS[kind];
  const detail = kind === 'payment_mismatch' ? `What differed: ${String(extra || '').replace(/[^a-z0-9 ,]/gi, '')}.` : kind.startsWith('payment_') ? '' : extra;
  const text = [info.line, detail || '', '', `Open the order: ${link}`, '', 'The answers are not included in this email. Open the link and sign in to read them.'].filter((line, i, list) => line !== '' || list[i - 1] !== '').join('\n');
  const html = `<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;line-height:1.5;color:#222;"><p>${info.line}</p>${detail ? `<p>${String(detail).replace(/[<>&]/g, '')}</p>` : ''}<p><a href="${link}">Open the order ${reference}</a></p><p style="color:#666;font-size:13px;">The answers are not included in this email. Open the link and sign in to read them.</p></body></html>`;
  return { subject: info.subject(reference), text, html };
}

// Sends one alert unless the same kind was already sent for this order. Never throws.
// Alerts being sent right now, so two overlapping calls (a retry while the first send is in flight) send once.
const inFlight = new Set();

async function sendAlert(db, { reference, kind, extra = '' }, opts = {}) {
  if (!KINDS[kind] || !/^BA-[0-9A-F]{8}$/.test(String(reference))) return { sent: false, reason: 'bad_alert' };
  const key = `${reference}:${kind}`;
  if (inFlight.has(key)) return { sent: false, reason: 'in_flight' };
  inFlight.add(key);
  try { return await send(db, { reference, kind, extra }, opts); } finally { inFlight.delete(key); }
}

async function send(db, { reference, kind, extra }, { env = process.env, mailer, now } = {}) {
  const at = new Date(now ? now() : Date.now()).toISOString();
  try {
    await run(db, "INSERT INTO business_beta_notifications (reference, kind, state, attempts, detail) VALUES (?, ?, 'pending', 0, ?) ON CONFLICT(reference, kind) DO NOTHING", [reference, kind, String(extra).slice(0, 60)]);
    const row = await get(db, 'SELECT * FROM business_beta_notifications WHERE reference = ? AND kind = ?', [reference, kind]);
    if (row.state === 'sent') return { sent: false, reason: 'already_sent' };
    let outcome;
    try {
      const mail = mailer || require('../../../emailService');
      if (!mail.isEmailConfigured()) outcome = { sent: false, reason: 'not_configured' };
      else {
        const { recipient } = require('../notify');
        const body = message(kind, reference, row.detail || extra, env);
        await mail.deliverEmail({ from: mail.getFromAddress(), to: recipient(env), subject: body.subject, text: body.text, html: body.html });
        outcome = { sent: true };
      }
    } catch { outcome = { sent: false, reason: 'failed' }; }
    await run(db, 'UPDATE business_beta_notifications SET state = ?, attempts = attempts + 1, last_attempt_at = ? WHERE id = ?', [outcome.sent ? 'sent' : 'failed', at, row.id]);
    if (!outcome.sent) console.error(`blueprint alert not sent: ${outcome.reason}`);
    return outcome;
  } catch {
    console.error('blueprint alert could not be recorded');
    return { sent: false, reason: 'failed' };
  }
}

module.exports = { KINDS, sendAlert, message };
