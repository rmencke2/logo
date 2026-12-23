'use strict';

// Which checkout may run for the Blueprint, and the check that the configured provider price is exactly this offer.
//
//   BUSINESS_BLUEPRINT_SIMULATED_PAYMENTS  local testing only: a clearly labelled simulated checkout that signs its own
//                                          provider-shaped event and sends it through the verified webhook handler.
//                                          Refused when NODE_ENV is production or LIVE_BILLING is on.
//   LIVE_BILLING + STRIPE_SECRET_KEY + STRIPE_BLUEPRINT_PRICE_ID + STRIPE_BLUEPRINT_PRODUCT_ID + COMMERCIAL_WEBHOOK_SECRET
//                                          a hosted Stripe checkout, only after the configured price is verified to be
//                                          exactly 4900 USD, one-time, on that product. Needs a live key.
//   BUSINESS_BLUEPRINT_STRIPE_TEST         the same hosted checkout with a Stripe TEST key, to rehearse a purchase with a
//                                          test card. Refused when NODE_ENV is production or LIVE_BILLING is on, so a
//                                          test card can never buy a real Blueprint.
const { OFFER, enabled } = require('./offer');

const liveBilling = (env = process.env) => enabled('LIVE_BILLING', env);
function simulatedPayments(env = process.env) {
  if (!enabled('BUSINESS_BLUEPRINT_SIMULATED_PAYMENTS', env)) return false;
  if (String(env.NODE_ENV || '').toLowerCase() === 'production' || liveBilling(env)) return false;
  return true;
}
function stripeTestPayments(env = process.env) {
  if (!enabled('BUSINESS_BLUEPRINT_STRIPE_TEST', env)) return false;
  return String(env.NODE_ENV || '').toLowerCase() !== 'production' && !liveBilling(env);
}
const webhookSecret = (env = process.env) => String(env.COMMERCIAL_WEBHOOK_SECRET || '').trim();

// Which checkout may run. Fails closed: anything missing or inconsistent means no checkout and no charge.
function checkoutMode(env = process.env) {
  if (simulatedPayments(env)) return webhookSecret(env) ? { mode: 'simulated' } : { mode: 'unavailable', why: 'the simulated checkout needs COMMERCIAL_WEBHOOK_SECRET to sign its event' };
  const testing = stripeTestPayments(env);
  if (!liveBilling(env) && !testing) return { mode: 'unavailable', why: 'live billing is off' };
  // BASE_URL too: the return links and the private order link must never be built from a request's Host header.
  for (const name of ['STRIPE_SECRET_KEY', 'STRIPE_BLUEPRINT_PRICE_ID', 'STRIPE_BLUEPRINT_PRODUCT_ID', 'COMMERCIAL_WEBHOOK_SECRET', 'BASE_URL']) {
    if (!String(env[name] || '').trim()) return { mode: 'unavailable', why: `${name} is not set` };
  }
  // The key must match the mode: applyEvent refuses test events under live billing, and live events without it, so a
  // mismatched key would take a payment that could never be confirmed.
  if (!(testing ? /^(sk|rk)_test_/ : /^(sk|rk)_live_/).test(String(env.STRIPE_SECRET_KEY).trim())) return { mode: 'unavailable', why: `STRIPE_SECRET_KEY is not a ${testing ? 'test' : 'live'} key` };
  return { mode: 'stripe' };
}

// The configured Stripe price must be exactly this offer. `price` is the object Stripe returns for GET /v1/prices/:id.
function priceProblems(price, env = process.env) {
  const found = [];
  if (!price || typeof price !== 'object') return ['the price could not be read'];
  if (price.id !== String(env.STRIPE_BLUEPRINT_PRICE_ID || '').trim()) found.push('it is not the configured price');
  if (price.unit_amount !== OFFER.amount_cents) found.push(`its amount is ${price.unit_amount}, not ${OFFER.amount_cents}`);
  if (String(price.currency || '').toLowerCase() !== OFFER.currency) found.push(`its currency is ${price.currency}, not ${OFFER.currency}`);
  if (price.type !== 'one_time' || price.recurring) found.push('it is not a one-time price');
  const product = typeof price.product === 'object' && price.product ? price.product.id : price.product;
  if (product !== String(env.STRIPE_BLUEPRINT_PRODUCT_ID || '').trim()) found.push('it belongs to a different product');
  if (price.active === false) found.push('it is not active');
  return found;
}

module.exports = { liveBilling, simulatedPayments, stripeTestPayments, webhookSecret, checkoutMode, priceProblems };
