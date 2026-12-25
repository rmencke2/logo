'use strict';

// Blueprint orders and payments.
//
//   createOrder      stores the answers as an order awaiting payment, and reserves one review place for an hour
//   openCheckout     opens one hosted (or, locally, simulated) checkout for the order; an older open one is superseded
//   applyEvent       the only way an order becomes paid: a provider event whose signature verifies, matched exactly to the
//                    order, offer, amount (4900), currency (usd) and checkout. A browser redirect proves nothing.
//
// A verified payment turns the order into a request in the founder's queue (business_beta_requests, same reference).
// Payment confirmation and release are separate: a paid order still needs an approval of the exact version,
// by the founder or, for an order sold that way, by the automatic checks (autoDeliver.js).
const crypto = require('crypto');
const { run, get, all, transaction, applyBusinessBetaSchema } = require('../db');
const { OFFER } = require('./offer');
const { checkoutMode, priceProblems, webhookSecret } = require('./checkoutConfig');

const fail = (code, message) => Object.assign(new Error(message), { code });
const nowMs = (now) => (now ? now() : Date.now());
const iso = (ms) => new Date(ms).toISOString();
// An unpaid order holds a place for an hour at a time, and for at most RESERVATION_LIFETIME_HOURS in all.
const MAX_UNPAID_PER_EMAIL = 2;
const RESERVATION_LIFETIME_HOURS = 3;
const hash = (token) => crypto.createHash('sha256').update(String(token || '')).digest('hex');

async function newReference(db) {
  for (;;) {
    const ref = `BA-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const taken = await get(db, 'SELECT 1 FROM business_beta_requests WHERE reference = ? UNION SELECT 1 FROM business_blueprint_orders WHERE reference = ?', [ref, ref]);
    if (!taken) return ref;
  }
}

async function capacity(db, env, now) {
  const { intakeState } = require('../store');
  return intakeState(db, env, () => nowMs(now));
}

// Stores the order and reserves a place, in one transaction, so two last-place orders cannot both get in.
// The same form key always returns the first order: a double click or a retry creates nothing new.
async function createOrder(db, { idempotencyKey, intake, email, followup }, { env = process.env, now } = {}) {
  await applyBusinessBetaSchema(db);
  if (!/^[A-Za-z0-9_-]{16,80}$/.test(idempotencyKey || '')) throw fail('bad_key', 'The form key is missing');
  return transaction(db, async () => {
    const existing = await get(db, 'SELECT reference, state FROM business_blueprint_orders WHERE idempotency_key = ?', [idempotencyKey]);
    if (existing) return { stored: true, duplicate: true, reference: existing.reference, state: existing.state };
    const state = await capacity(db, env, now);
    if (!state.accepting) return { stored: false, reason: state.paused ? 'paused' : 'full' };
    // One address may hold at most MAX_UNPAID_PER_EMAIL places while unpaid, so one visitor cannot fill the queue.
    const holding = (await get(db, "SELECT COUNT(*) AS n FROM business_blueprint_orders WHERE email = ? AND state = 'awaiting_payment' AND reserved_until > ?", [email, iso(nowMs(now))])).n;
    if (holding >= MAX_UNPAID_PER_EMAIL) return { stored: false, reason: 'unpaid_limit' };
    const reference = await newReference(db);
    const token = crypto.randomBytes(24).toString('base64url');
    const at = nowMs(now);
    await run(db, `INSERT INTO business_blueprint_orders (reference, idempotency_key, offer, intake_version, created_at, state, reserved_until,
        amount_cents, currency, intake_json, email, followup_ok, access_hash) VALUES (?, ?, ?, ?, ?, 'awaiting_payment', ?, ?, ?, ?, ?, ?, ?)`,
    [reference, idempotencyKey, OFFER.id, OFFER.intake_version, iso(at), iso(at + OFFER.reservation_minutes * 60000),
      OFFER.amount_cents, OFFER.currency, JSON.stringify(intake), email, followup ? 1 : 0, hash(token)]);
    await bump(db, 'blueprint_ordered', at);
    return { stored: true, duplicate: false, reference, token };
  });
}

async function bump(db, name, at) {
  await run(db, `INSERT INTO business_beta_counts (day, name, count) VALUES (?, ?, 1) ON CONFLICT(day, name) DO UPDATE SET count = count + 1`, [iso(at).slice(0, 10), name]);
}

async function orderByReference(db, reference) {
  await applyBusinessBetaSchema(db);
  return get(db, 'SELECT * FROM business_blueprint_orders WHERE reference = ?', [String(reference || '').toUpperCase()]);
}

// Constant-time check of the customer's private access token against the stored hash.
function hasAccess(order, token) {
  if (!order || !order.access_hash || !token) return false;
  const a = Buffer.from(order.access_hash, 'hex');
  const b = Buffer.from(hash(token), 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Closes every earlier hosted checkout of an order before another may open. The provider refuses to expire a checkout that
// was already paid; its event may simply not have arrived yet, so that must stop a new checkout, or the customer pays twice.
async function closeEarlierCheckouts(db, reference, provider) {
  const earlier = await all(db, "SELECT checkout_id, provider_session_id FROM business_blueprint_checkouts WHERE reference = ? AND provider_session_id IS NOT NULL AND state IN ('open', 'superseded')", [reference]);
  for (const item of earlier) {
    try { await provider.expireSession(item.provider_session_id); } catch {
      const { status } = await provider.getSession(item.provider_session_id);
      if (status === 'complete') throw fail('payment_confirming', 'This order was already paid; its confirmation has not arrived yet');
      if (status !== 'expired') throw fail('checkout_unavailable', 'An earlier checkout could not be closed');
    }
    await run(db, "UPDATE business_blueprint_checkouts SET state = 'expired' WHERE checkout_id = ? AND state IN ('open', 'superseded')", [item.checkout_id]);
  }
}

// Opens a checkout for an unpaid order. If its reservation has run out, a place must be free again first.
// `provider` is the hosted checkout (see stripeProvider.js); the simulated mode needs none.
async function openCheckout(db, reference, { env = process.env, now, provider, origin = '' } = {}) {
  const mode = checkoutMode(env);
  if (mode.mode === 'unavailable') throw fail('checkout_unavailable', `Checkout is not available: ${mode.why}`);
  const checkoutId = `co_${crypto.randomBytes(12).toString('hex')}`;
  if (mode.mode === 'stripe' && provider) {
    // Before the capacity check, so a customer who already paid is never told the queue is full.
    const order = await orderByReference(db, reference);
    if (order && order.state === 'awaiting_payment') await closeEarlierCheckouts(db, reference, provider);
  }
  await transaction(db, async () => {
    const order = await get(db, 'SELECT * FROM business_blueprint_orders WHERE reference = ?', [reference]);
    if (!order) throw fail('not_found', 'No such order');
    if (order.state !== 'awaiting_payment') throw fail('not_payable', `This order is ${order.state === 'paid' ? 'already paid' : order.state}`);
    const at = nowMs(now);
    if (!(order.reserved_until > iso(at))) {
      const state = await capacity(db, env, now);
      if (!state.accepting) throw fail('full', 'There is no review place free right now');
    }
    // Renewing never holds a place past the order's total reservation lifetime; after that, payment still works if a
    // place is free (checked above), but the order stops counting against capacity.
    const cap = Date.parse(order.created_at) + RESERVATION_LIFETIME_HOURS * 3600000;
    const until = Math.min(at + OFFER.reservation_minutes * 60000, cap);
    await run(db, 'UPDATE business_blueprint_orders SET reserved_until = ? WHERE id = ?', [iso(Math.max(until, at)), order.id]);
    await run(db, "UPDATE business_blueprint_checkouts SET state = 'superseded' WHERE reference = ? AND state = 'open'", [reference]);
    await run(db, "INSERT INTO business_blueprint_checkouts (checkout_id, reference, created_at, state, provider) VALUES (?, ?, ?, 'open', ?)", [checkoutId, reference, iso(at), mode.mode]);
  });
  const metadata = { product: OFFER.product_tag, offer: OFFER.id, order_ref: reference, checkout_id: checkoutId };
  if (mode.mode === 'simulated') return { url: `/business-assessment/checkout/simulated/${checkoutId}`, checkout_id: checkoutId, mode: 'simulated' };
  // Hosted checkout: verify the configured price is exactly this offer before a customer can be sent to pay it.
  if (!provider) throw fail('checkout_unavailable', 'No payment provider is configured');
  try {
    const problems = priceProblems(await provider.getPrice(env.STRIPE_BLUEPRINT_PRICE_ID), env);
    if (problems.length) throw fail('price_mismatch', `The configured price does not match the Blueprint offer: ${problems.join('; ')}`);
    await closeEarlierCheckouts(db, reference, provider); // again: another tab may have opened one meanwhile
    const session = await provider.createSession({ priceId: env.STRIPE_BLUEPRINT_PRICE_ID, metadata, origin, reference });
    await run(db, 'UPDATE business_blueprint_checkouts SET provider_session_id = ? WHERE checkout_id = ?', [session.id, checkoutId]);
    // Another tab may have replaced this checkout, or the order been paid, while the provider was creating it. Then this
    // one is closed and never shown. (A replacement that starts after this check sees the saved session id and closes it.)
    if ((await get(db, 'SELECT state FROM business_blueprint_checkouts WHERE checkout_id = ?', [checkoutId])).state !== 'open') {
      await provider.expireSession(session.id).catch(() => {});
      throw fail('superseded', 'A newer checkout replaced this one');
    }
    return { url: session.url, checkout_id: checkoutId, mode: 'stripe' };
  } catch (err) {
    await run(db, "UPDATE business_blueprint_checkouts SET state = 'failed' WHERE checkout_id = ?", [checkoutId]);
    throw err.code ? err : fail('checkout_unavailable', 'The payment provider could not open a checkout');
  }
}

// ---------- Payment events ----------
function verifySignature(header, raw, { env = process.env, now } = {}) {
  const payload = Buffer.isBuffer(raw) ? raw : Buffer.from(String(raw || ''), 'utf8');
  return require('./signature').verifySignature(webhookSecret(env), header, payload, nowMs(now));
}

// Is this event about a Blueprint order? By its metadata, or, for refunds and disputes, by a payment we recorded.
async function isBlueprintEvent(db, event) {
  const object = event?.data?.object || {};
  if (object.metadata && object.metadata.product === OFFER.product_tag) return true;
  if (/^charge\./.test(String(event?.type || '')) && object.payment_intent) {
    await applyBusinessBetaSchema(db);
    return Boolean(await get(db, 'SELECT 1 FROM business_blueprint_orders WHERE payment_intent = ?', [object.payment_intent]));
  }
  return false;
}

// Returns { status, outcome, reference, alert } where alert is a founder alert kind to send after the commit, or null.
async function applyEvent(db, event, { env = process.env, header, raw, now } = {}) {
  if (!verifySignature(header, raw, { env, now })) return { status: 400, outcome: 'invalid_signature', reference: null, alert: null };
  if (!event || typeof event !== 'object' || !event.id || !event.type) return { status: 400, outcome: 'invalid_event', reference: null, alert: null };
  // Live events only with live billing on; test-mode events only with it off.
  const live = require('./checkoutConfig').liveBilling(env);
  if (event.livemode === true && !live) return { status: 409, outcome: 'live_rejected', reference: null, alert: null };
  if (event.livemode !== true && live) return { status: 409, outcome: 'test_rejected', reference: null, alert: null };
  await applyBusinessBetaSchema(db);
  const at = nowMs(now);
  return transaction(db, async () => {
    const seen = await get(db, 'SELECT outcome, reference FROM business_blueprint_payment_events WHERE external_event_id = ?', [event.id]);
    if (seen) return { status: 200, outcome: 'duplicate', reference: seen.reference, alert: null };
    const result = await decide(db, event, at);
    await run(db, 'INSERT INTO business_blueprint_payment_events (external_event_id, event_type, reference, outcome, detail, processed_at) VALUES (?, ?, ?, ?, ?, ?)',
      [event.id, event.type, result.reference, result.outcome, result.detail || null, iso(at)]);
    return { status: 200, ...result };
  });
}

async function decide(db, event, at) {
  const object = event.data && event.data.object ? event.data.object : {};
  const md = object.metadata || {};
  const type = event.type;

  if (['charge.refunded', 'charge.dispute.created', 'charge.dispute.closed'].includes(type)) {
    const order = await get(db, 'SELECT * FROM business_blueprint_orders WHERE payment_intent = ?', [object.payment_intent]);
    if (!order) return { outcome: 'ignored', reference: null, alert: null };
    if (type === 'charge.refunded') {
      // A partial refund (a goodwill gesture) keeps the order paid; the founder is told either way.
      if (Number(object.amount_refunded) < Number(object.amount)) return { outcome: 'partially_refunded', reference: order.reference, alert: 'payment_partial_refund', detail: `${object.amount_refunded} of ${object.amount}` };
      await run(db, "UPDATE business_blueprint_orders SET payment_state = 'refunded' WHERE id = ?", [order.id]);
      return { outcome: 'refunded', reference: order.reference, alert: 'payment_refunded', detail: 'refunded' };
    }
    if (type === 'charge.dispute.created') {
      if (order.payment_state === 'paid') await run(db, "UPDATE business_blueprint_orders SET payment_state = 'disputed' WHERE id = ?", [order.id]);
      return { outcome: 'disputed', reference: order.reference, alert: 'payment_disputed', detail: 'disputed' };
    }
    // A dispute closed in our favour, or an inquiry that never became one, restores the order; a lost one leaves it withheld.
    if (['won', 'warning_closed'].includes(object.status) && order.payment_state === 'disputed') {
      await run(db, "UPDATE business_blueprint_orders SET payment_state = 'paid' WHERE id = ?", [order.id]);
      return { outcome: 'dispute_won', reference: order.reference, alert: null };
    }
    return { outcome: `dispute_${object.status || 'closed'}`, reference: order.reference, alert: null };
  }

  const order = md.order_ref ? await get(db, 'SELECT * FROM business_blueprint_orders WHERE reference = ?', [String(md.order_ref)]) : null;
  if (!order) return { outcome: 'unknown_order', reference: null, alert: null };
  const checkout = await get(db, 'SELECT * FROM business_blueprint_checkouts WHERE checkout_id = ? AND reference = ?', [String(md.checkout_id || ''), order.reference]);

  if (type === 'checkout.session.expired' || type === 'checkout.session.async_payment_failed') {
    if (checkout && checkout.state === 'open') await run(db, 'UPDATE business_blueprint_checkouts SET state = ? WHERE checkout_id = ?', [type.endsWith('expired') ? 'expired' : 'failed', checkout.checkout_id]);
    if (type.endsWith('failed') && order.payment_state === 'pending') await run(db, "UPDATE business_blueprint_orders SET payment_state = 'failed' WHERE id = ?", [order.id]);
    return { outcome: type.endsWith('expired') ? 'checkout_expired' : 'payment_failed', reference: order.reference, alert: null };
  }

  const succeeded = (type === 'checkout.session.completed' && object.payment_status === 'paid') || type === 'checkout.session.async_payment_succeeded';
  if (type === 'checkout.session.completed' && !succeeded) return { outcome: 'awaiting_async_payment', reference: order.reference, alert: null };
  if (!succeeded) return { outcome: 'ignored', reference: order.reference, alert: null };

  // Everything the payment is bound to. Any difference: nothing is granted, and the founder is told.
  const problems = [];
  if (md.product !== OFFER.product_tag || md.offer !== OFFER.id || order.offer !== OFFER.id) problems.push('offer');
  if (Number(object.amount_total) !== OFFER.amount_cents || Number(order.amount_cents) !== OFFER.amount_cents) problems.push(`amount ${object.amount_total}`);
  if (String(object.currency || '').toLowerCase() !== OFFER.currency) problems.push(`currency ${object.currency}`);
  if (object.mode && object.mode !== 'payment') problems.push(`mode ${object.mode}`);
  if (!checkout) problems.push('checkout');
  else if (checkout.provider_session_id && object.id !== checkout.provider_session_id) problems.push('checkout session');
  if (problems.length) return { outcome: 'mismatch', reference: order.reference, alert: 'payment_mismatch', detail: problems.join(', ') };

  // Paid after the order was canceled or its answers deleted (a checkout left open in another tab): record it and tell the
  // founder to refund. Nothing is created from an order whose content is gone.
  if (order.state === 'canceled' || order.content_deleted_at) return { outcome: 'paid_after_cancel', reference: order.reference, alert: 'payment_after_cancel', detail: 'paid after cancel' };
  if (order.state === 'paid') {
    // A second payment for an order that is already paid: never a second order. The founder refunds it by hand.
    if (object.payment_intent && object.payment_intent !== order.payment_intent) return { outcome: 'paid_twice', reference: order.reference, alert: 'payment_paid_twice', detail: 'paid twice' };
    return { outcome: 'already_paid', reference: order.reference, alert: null };
  }
  if (checkout.state === 'superseded' || checkout.state === 'failed') {
    // Paid on an older checkout after a newer one was opened. Accepted once (the customer paid), and the newer one is closed.
    await run(db, "UPDATE business_blueprint_checkouts SET state = 'superseded' WHERE reference = ? AND state = 'open'", [order.reference]);
  }

  const late = !(order.reserved_until > iso(at));
  const created = await run(db, `INSERT INTO business_beta_requests (reference, idempotency_key, created_at, status, intake_json, email, followup_ok)
    VALUES (?, ?, ?, 'received', ?, ?, ?)`, [order.reference, `order:${order.idempotency_key}`, iso(at), order.intake_json, order.email, order.followup_ok]);
  await run(db, 'INSERT INTO business_beta_events (request_id, type, at, detail_json) VALUES (?, ?, ?, ?)', [created.lastID, 'received', iso(at), JSON.stringify({ followup_ok: Boolean(order.followup_ok), offer: OFFER.id, paid: true, late })]);
  await run(db, `UPDATE business_blueprint_orders SET state = 'paid', payment_state = 'paid', paid_at = ?, paid_late = ?, payment_intent = ?, provider_session_id = ?,
      request_id = ?, reserved_until = NULL WHERE id = ?`, [iso(at), late ? 1 : 0, object.payment_intent || null, object.id || null, created.lastID, order.id]);
  await run(db, "UPDATE business_blueprint_checkouts SET state = 'paid' WHERE checkout_id = ?", [checkout.checkout_id]);
  await bump(db, 'blueprint_paid', at);
  return { outcome: late ? 'paid_late' : 'paid', reference: order.reference, alert: 'blueprint_paid' };
}

// The locally simulated payment: a provider-shaped event, signed with the webhook secret, through the same applyEvent.
// Labelled simulated everywhere it appears. Refused unless the simulated mode is on (never in production or live billing).
function simulatedEvent(order, checkoutId, { outcome = 'paid', overrides = {}, env = process.env, now } = {}) {
  const { signPayload } = require('./signature');
  const session = {
    id: `cs_simulated_${crypto.randomBytes(8).toString('hex')}`,
    object: 'checkout.session',
    mode: 'payment',
    payment_status: outcome === 'paid' ? 'paid' : 'unpaid',
    amount_total: OFFER.amount_cents,
    currency: OFFER.currency,
    payment_intent: `pi_simulated_${crypto.randomBytes(8).toString('hex')}`,
    metadata: { product: OFFER.product_tag, offer: OFFER.id, order_ref: order.reference, checkout_id: checkoutId },
    ...overrides,
  };
  const event = { id: `evt_simulated_${crypto.randomBytes(8).toString('hex')}`, type: outcome === 'paid' ? 'checkout.session.completed' : 'checkout.session.expired', livemode: false, data: { object: session } };
  const raw = JSON.stringify(event);
  const t = Math.floor(nowMs(now) / 1000);
  return { event, raw, header: `t=${t},v1=${signPayload(webhookSecret(env), t, raw)}` };
}

// Orders that never became paid requests, for the founder page.
async function unpaidOrders(db, { now } = {}) {
  await applyBusinessBetaSchema(db);
  const at = iso(nowMs(now));
  return (await all(db, "SELECT reference, created_at, state, payment_state, reserved_until FROM business_blueprint_orders WHERE request_id IS NULL ORDER BY created_at DESC LIMIT 50"))
    .map((row) => ({ ...row, holding_place: row.state === 'awaiting_payment' && row.reserved_until > at }));
}

module.exports = { createOrder, orderByReference, hasAccess, openCheckout, isBlueprintEvent, applyEvent, simulatedEvent, unpaidOrders, verifySignature, hash };
