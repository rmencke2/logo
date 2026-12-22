'use strict';

// The hosted Stripe checkout for the Blueprint. Used only when checkoutConfig.checkoutMode() returns 'stripe', which needs
// LIVE_BILLING and every Stripe setting. Never called in local verification: tests pass a stub with the same three methods.
// Payment is confirmed only by the signed webhook event, never by the customer returning to success_url.
function createStripeProvider(env = process.env, fetchImpl = globalThis.fetch) {
  const secret = String(env.STRIPE_SECRET_KEY || '');
  const call = async (method, path, params) => {
    const res = await fetchImpl(`https://api.stripe.com/v1${path}`, {
      method,
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params ? params.toString() : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error('The payment provider refused the request'), { code: 'provider_error', status: res.status });
    return json;
  };
  return {
    getPrice: (priceId) => call('GET', `/prices/${encodeURIComponent(priceId)}`),
    expireSession: (sessionId) => call('POST', `/checkout/sessions/${encodeURIComponent(sessionId)}/expire`),
    async createSession({ priceId, metadata, origin, reference }) {
      const params = new URLSearchParams();
      params.set('mode', 'payment');
      params.set('line_items[0][price]', priceId);
      params.set('line_items[0][quantity]', '1');
      params.set('success_url', `${origin}/business-assessment/order/${reference}?returned=1`);
      params.set('cancel_url', `${origin}/business-assessment/order/${reference}?canceled=1`);
      params.set('expires_at', String(Math.floor(Date.now() / 1000) + 60 * 60));
      for (const [key, value] of Object.entries(metadata)) {
        params.set(`metadata[${key}]`, value);
        params.set(`payment_intent_data[metadata][${key}]`, value);
      }
      const session = await call('POST', '/checkout/sessions', params);
      if (!session.id || !/^https:\/\/checkout\.stripe\.com\//.test(String(session.url || ''))) throw Object.assign(new Error('The payment provider returned no checkout page'), { code: 'provider_error' });
      return { id: session.id, url: session.url };
    },
  };
}

module.exports = { createStripeProvider };
