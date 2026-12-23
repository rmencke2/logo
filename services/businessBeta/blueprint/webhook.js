'use strict';

// Blueprint payment events on the shared webhook endpoint (/api/v1/billing/webhook). Returns true when it answered the
// request, false to leave it to the existing commercial handler. Raw body, signature verification and idempotency are the
// same as for every other event: orders.applyEvent verifies the signature before it reads anything else.

async function databaseFor(deps) {
  if (deps.blueprintDb) return deps.blueprintDb();
  const { getDatabase } = require('../../../database');
  const { applyBusinessBetaSchema } = require('../db');
  const database = await getDatabase();
  await applyBusinessBetaSchema(database.db);
  return database.db;
}

async function handle(req, res, deps = {}) {
  const env = deps.env || process.env;
  // Deliberately not gated by BUSINESS_BLUEPRINT: that switch stops new sales, but a checkout opened before it was turned
  // off can still be paid, and refunds and disputes still arrive.
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
  let event;
  try { event = JSON.parse(raw.toString('utf8')); } catch { return false; }
  // Decide from the event alone first, so a Blueprint database problem never blocks other billing events.
  const object = event?.data?.object || {};
  const tagged = object.metadata && object.metadata.product === require('./offer').OFFER.product_tag;
  if (!tagged && !(/^charge\./.test(String(event?.type || '')) && object.payment_intent)) return false;
  try {
    const orders = require('./orders');
    const db = await databaseFor(deps);
    if (!(await orders.isBlueprintEvent(db, event))) return false;
    const result = await orders.applyEvent(db, event, { env, header: req.get('stripe-signature'), raw, now: deps.now });
    res.status(result.status).json({ outcome: result.outcome });
    if (result.status === 200) await require('./routes').afterPaymentEvent(db, result, { ...deps, env });
    return true;
  } catch {
    console.error('blueprint webhook failed');
    if (res.headersSent) return true;
    if (!tagged) return false; // a refund or dispute we could not look up: leave it to the other handler
    res.status(500).json({ error: 'internal_error' }); // the provider retries
    return true;
  }
}

module.exports = { handle };
