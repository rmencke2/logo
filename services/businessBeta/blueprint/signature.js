'use strict';

// The payment provider's webhook signature (Stripe's scheme: header "t=<unix seconds>,v1=<hex HMAC-SHA256 of `${t}.${raw}`>",
// five-minute tolerance). The same scheme as services/commercialBilling.js verifyStripeSignature, kept here so the Blueprint
// and the founder page do not load the commercial-assessment code. scripts/test-business-blueprint.js checks the two agree.
const crypto = require('crypto');

const TOLERANCE_MS = 5 * 60 * 1000;
const signPayload = (secret, timestamp, raw) => crypto.createHmac('sha256', secret).update(`${timestamp}.${raw}`, 'utf8').digest('hex');

function verifySignature(secret, header, rawBuffer, now = Date.now()) {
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
  if (!timestamp || !signatures.length || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(now - Number(timestamp) * 1000) > TOLERANCE_MS) return false;
  const expected = Buffer.from(signPayload(secret, timestamp, rawBuffer.toString('utf8')), 'utf8');
  return signatures.some((signature) => { const got = Buffer.from(signature, 'utf8'); return got.length === expected.length && crypto.timingSafeEqual(got, expected); });
}

module.exports = { signPayload, verifySignature, TOLERANCE_MS };
