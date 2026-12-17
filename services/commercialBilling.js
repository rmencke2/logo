'use strict';

const crypto = require('crypto');
const { run, get } = require('./commercialDb');
const { recordEvent } = require('./commercialEvents');
const { getPublicSiteOrigin } = require('../utils/siteUrl');

const FEATURE = 'assessment_report';
const DEFAULT_AMOUNT_CENTS = 49900;
const DEFAULT_CURRENCY = 'usd';

function amountCents() {
  const raw = process.env.COMMERCIAL_ASSESSMENT_AMOUNT_CENTS;
  if (raw == null || raw === '') return DEFAULT_AMOUNT_CENTS;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error('COMMERCIAL_ASSESSMENT_AMOUNT_CENTS must be a positive integer');
  }
  return value;
}

function currency() {
  return String(process.env.COMMERCIAL_ASSESSMENT_CURRENCY || DEFAULT_CURRENCY).toLowerCase();
}

function webhookSecret() {
  return process.env.COMMERCIAL_WEBHOOK_SECRET || '';
}

function signPayload(secret, timestamp, raw) {
  return crypto.createHmac('sha256', secret).update(`${timestamp}.${raw}`, 'utf8').digest('hex');
}

function verifyStripeSignature(secret, header, rawBuffer, now = Date.now()) {
  if (!secret || !header || !Buffer.isBuffer(rawBuffer)) return false;
  let timestamp = null;
  const signatures = [];
  for (const part of String(header).split(',')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key === 't') timestamp = value;
    if (key === 'v1' && value) signatures.push(value);
  }
  if (!timestamp || !signatures.length) return false;
  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds)) return false;
  if (Math.abs(now - seconds * 1000) > 5 * 60 * 1000) return false;
  const expected = signPayload(secret, timestamp, rawBuffer.toString('utf8'));
  const expectedBuf = Buffer.from(expected, 'utf8');
  return signatures.some((signature) => {
    const got = Buffer.from(signature, 'utf8');
    return got.length === expectedBuf.length && crypto.timingSafeEqual(got, expectedBuf);
  });
}

async function postStripeCheckout({ secret, priceId, intentId, assessmentId }) {
  const origin = getPublicSiteOrigin();
  const returnPath = assessmentId ? `/assessments/${assessmentId}` : '/assessments';
  const params = new URLSearchParams();
  params.set('mode', 'payment');
  params.set('success_url', `${origin}${returnPath}?paid=1`);
  params.set('cancel_url', `${origin}${returnPath}?canceled=1`);
  params.set('line_items[0][price]', priceId);
  params.set('line_items[0][quantity]', '1');
  params.set('metadata[intent_id]', intentId);
  params.set('metadata[product]', 'assessment');
  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.url || !/^https:\/\/checkout\.stripe\.com\//.test(json.url)) {
    const err = new Error('Stripe checkout failed');
    err.status = 502;
    throw err;
  }
  return { id: json.id, url: json.url };
}

async function createCheckoutIntent(db, { userId, orgId, assessmentId, createSession } = {}) {
  const { membership } = require('./commercialAssessment');
  const member = await membership(db, orgId, userId);
  if (!member) {
    const err = new Error('Not a member of that organization');
    err.status = 404;
    err.code = 'not_found';
    throw err;
  }
  const id = crypto.randomBytes(16).toString('hex');
  const cents = amountCents();
  const unit = currency();
  await run(
    db,
    `INSERT INTO commercial_checkout_intents
      (id, org_id, assessment_id, amount_cents, currency, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'open', ?)`,
    [id, orgId, assessmentId || null, cents, unit, new Date().toISOString()],
  );
  await recordEvent(db, {
    type: 'checkout_started',
    orgId,
    actorId: userId,
    dedupeKey: `checkout_started:${id}`,
    properties: { amount_cents: cents, currency: unit },
  });
  const { liveBillingEnabled } = require('./commercialFlags');
  const secret = process.env.STRIPE_SECRET_KEY;
  const priceId = String(process.env.STRIPE_ASSESSMENT_PRICE_ID || '').trim();
  let session = null;
  if (liveBillingEnabled() && secret && priceId) {
    const open = createSession || postStripeCheckout;
    session = await open({ secret, priceId, intentId: id, assessmentId });
  }
  if (!session) {
    return {
      intent_id: id,
      amount_cents: cents,
      currency: unit,
      checkout_url: null,
      delivery: 'not_sent',
      note: 'Hosted Stripe checkout is not called. Live billing stays off until the owner approves it.',
    };
  }
  return {
    intent_id: id,
    amount_cents: cents,
    currency: unit,
    checkout_url: session.url,
    delivery: 'stripe',
    note: 'Stripe Checkout is ready. No card has been charged yet.',
  };
}

async function grantReport(db, orgId, eventId) {
  await run(
    db,
    `INSERT INTO commercial_entitlements (org_id, feature, expires_at, source_event_id, created_at)
     VALUES (?, ?, NULL, ?, ?)
     ON CONFLICT(org_id, feature) DO UPDATE SET
       source_event_id = excluded.source_event_id`,
    [orgId, FEATURE, eventId, new Date().toISOString()],
  );
}

async function applyWebhookEvent(db, event, { secret, header, raw, now } = {}) {
  const payload = Buffer.isBuffer(raw) ? raw : Buffer.from(String(raw || ''), 'utf8');
  if (!verifyStripeSignature(secret || webhookSecret(), header, payload, now)) {
    const err = new Error('Invalid signature');
    err.status = 400;
    return { status: 400, outcome: 'invalid_signature', granted: false, error: err };
  }
  if (!event || typeof event !== 'object' || !event.id || !event.type) {
    return { status: 400, outcome: 'invalid_event', granted: false };
  }
  if (event.livemode === true) {
    const { liveBillingEnabled } = require('./commercialFlags');
    if (!liveBillingEnabled()) {
      await remember(db, event, 'live_rejected');
      return { status: 409, outcome: 'live_rejected', granted: false };
    }
  }

  const existing = await get(
    db,
    `SELECT external_event_id, outcome FROM commercial_payment_events WHERE external_event_id = ?`,
    [event.id],
  );
  if (existing) return { status: 200, outcome: 'duplicate', granted: false };

  const session = event.data && event.data.object ? event.data.object : {};
  const intentId = session.metadata && session.metadata.intent_id;
  const intent = intentId
    ? await get(db, `SELECT * FROM commercial_checkout_intents WHERE id = ?`, [intentId])
    : null;

  const paid = event.type === 'checkout.session.completed' && session.payment_status === 'paid';
  const amountOk = intent && Number(session.amount_total) === Number(intent.amount_cents);
  const currencyOk = intent && String(session.currency || '').toLowerCase() === String(intent.currency);
  const productOk = session.metadata && session.metadata.product === 'assessment';

  if (paid && intent && intent.status === 'open' && amountOk && currencyOk && productOk) {
    await grantReport(db, intent.org_id, event.id);
    await run(db, `UPDATE commercial_checkout_intents SET status = 'paid' WHERE id = ?`, [intent.id]);
    await remember(db, event, 'granted');
    await recordEvent(db, {
      type: 'payment_confirmed',
      orgId: intent.org_id,
      actorId: null,
      dedupeKey: `payment_confirmed:${event.id}`,
      properties: { amount_cents: intent.amount_cents, currency: intent.currency },
    });
    return { status: 200, outcome: 'granted', granted: true };
  }

  await remember(db, event, 'ignored');
  return { status: 200, outcome: 'ignored', granted: false };
}

async function remember(db, event, outcome) {
  await run(
    db,
    `INSERT INTO commercial_payment_events (external_event_id, event_type, outcome, processed_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(external_event_id) DO NOTHING`,
    [event.id, event.type, outcome, new Date().toISOString()],
  );
}

module.exports = {
  FEATURE,
  DEFAULT_AMOUNT_CENTS,
  signPayload,
  verifyStripeSignature,
  createCheckoutIntent,
  applyWebhookEvent,
};
