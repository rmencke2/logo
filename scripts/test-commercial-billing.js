'use strict';

const assert = require('node:assert/strict');
const ejs = require('ejs');
const express = require('express');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { openDatabase, closeDatabase, applyCommercialSchema, get } = require('../services/commercialDb');
const { createOrg } = require('../services/commercialAssessment');
const { registerCommercialApi } = require('../services/commercialRoutes');
const {
  signPayload,
  verifyStripeSignature,
  createCheckoutIntent,
  applyWebhookEvent,
  DEFAULT_AMOUNT_CENTS,
} = require('../services/commercialBilling');

function cleanup(file) {
  for (const suffix of ['', '-wal', '-shm']) {
    const target = `${file}${suffix}`;
    if (fs.existsSync(target)) fs.unlinkSync(target);
  }
}

function signed(secret, event, now) {
  const raw = Buffer.from(JSON.stringify(event));
  const stamp = String(Math.floor(now / 1000));
  const signature = signPayload(secret, stamp, raw.toString('utf8'));
  return { raw, header: `t=${stamp},v1=${signature}` };
}

async function main() {
  const secret = 'whsec_test_local';
  const now = Date.now();
  const raw = Buffer.from('{"id":"evt_x"}');
  const stamp = String(Math.floor(now / 1000));
  const header = `t=${stamp},v1=${signPayload(secret, stamp, raw.toString('utf8'))}`;
  assert.equal(verifyStripeSignature(secret, header, raw, now), true);
  assert.equal(verifyStripeSignature(secret, header, raw, now + 10 * 60 * 1000), false);
  assert.equal(verifyStripeSignature(secret, 't=1,v1=nope', raw, now), false);

  const file = path.join(os.tmpdir(), `commercial-bill-${process.pid}.db`);
  const db = await openDatabase(file);
  await applyCommercialSchema(db);
  const previousLive = process.env.LIVE_BILLING;
  delete process.env.LIVE_BILLING;
  try {
    const orgId = await createOrg(db, { name: 'Buyer', userId: 7 });
    const intent = await createCheckoutIntent(db, { userId: 7, orgId });
    assert.equal(intent.delivery, 'not_sent');
    assert.equal(intent.checkout_url, null);
    assert.equal(intent.amount_cents, DEFAULT_AMOUNT_CENTS);

    const previousKey = process.env.STRIPE_SECRET_KEY;
    const previousPrice = process.env.STRIPE_ASSESSMENT_PRICE_ID;
    const previousFetch = global.fetch;
    const calls = [];
    global.fetch = async (url, options) => {
      calls.push({ url, body: String(options.body), auth: options.headers.Authorization });
      return {
        ok: true,
        json: async () => ({ id: 'cs_test', url: 'https://checkout.stripe.com/c/pay/cs_test' }),
      };
    };
    try {
      process.env.STRIPE_SECRET_KEY = 'sk_test_should_not_leak';
      process.env.STRIPE_ASSESSMENT_PRICE_ID = 'price_test_assessment';
      process.env.STRIPE_PROMOTE_PRICE_ID = 'price_promote_other';
      process.env.LIVE_BILLING = '1';
      const sent = await createCheckoutIntent(db, { userId: 7, orgId, assessmentId: 4 });
      assert.equal(sent.delivery, 'stripe');
      assert.equal(sent.checkout_url, 'https://checkout.stripe.com/c/pay/cs_test');
      assert.equal(JSON.stringify(sent).includes('sk_test'), false);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, 'https://api.stripe.com/v1/checkout/sessions');
      assert.equal(calls[0].auth, 'Bearer sk_test_should_not_leak');
      assert.match(calls[0].body, /mode=payment/);
      assert.match(calls[0].body, /line_items%5B0%5D%5Bprice%5D=price_test_assessment/);
      assert.equal(calls[0].body.includes('price_promote_other'), false);
      assert.match(calls[0].body, /metadata%5Bproduct%5D=assessment/);
      assert.match(calls[0].body, new RegExp(`metadata%5Bintent_id%5D=${sent.intent_id}`));
      assert.match(calls[0].body, /assessments%2F4%3Fpaid%3D1/);
      assert.equal(calls[0].body.includes('sk_test'), false);

      delete process.env.LIVE_BILLING;
      calls.length = 0;
      const quiet = await createCheckoutIntent(db, { userId: 7, orgId, assessmentId: 4 });
      assert.equal(quiet.delivery, 'not_sent');
      assert.equal(quiet.checkout_url, null);
      assert.equal(calls.length, 0);

      process.env.LIVE_BILLING = '1';
      delete process.env.STRIPE_ASSESSMENT_PRICE_ID;
      const missingPrice = await createCheckoutIntent(db, { userId: 7, orgId });
      assert.equal(missingPrice.delivery, 'not_sent');
      assert.equal(calls.length, 0);

      process.env.STRIPE_ASSESSMENT_PRICE_ID = 'price_test_assessment';
      global.fetch = async (url, options) => {
        if (String(url).startsWith('http://127.0.0.1')) return previousFetch(url, options);
        return {
          ok: true,
          json: async () => ({ id: 'cs_bad', url: 'https://evil.example/pay' }),
        };
      };
      await assert.rejects(
        () => createCheckoutIntent(db, { userId: 7, orgId }),
        (err) => err.status === 502,
      );

      const previousCommercial = process.env.COMMERCIAL_ASSESSMENTS;
      process.env.COMMERCIAL_ASSESSMENTS = 'true';
      const app = express();
      app.use((req, _res, next) => {
        req.session = { csrfToken: 'tok' };
        req.user = { id: 7 };
        next();
      });
      app.use(express.json());
      registerCommercialApi(app, {
        getDb: async () => db,
        requireAuth(_req, _res, next) { return next(); },
      });
      const server = http.createServer(app);
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      try {
        const bad = await previousFetch(`http://127.0.0.1:${server.address().port}/api/v1/billing/checkout`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-csrf-token': 'tok' },
          body: JSON.stringify({ org_id: orgId }),
        });
        const badJson = await bad.json();
        assert.equal(bad.status, 502);
        assert.equal(badJson.error, 'checkout_unavailable');
        assert.equal(JSON.stringify(badJson).includes('sk_test'), false);
      } finally {
        if (previousCommercial == null) delete process.env.COMMERCIAL_ASSESSMENTS;
        else process.env.COMMERCIAL_ASSESSMENTS = previousCommercial;
        await new Promise((resolve) => server.close(resolve));
      }
    } finally {
      global.fetch = previousFetch;
      if (previousKey == null) delete process.env.STRIPE_SECRET_KEY;
      else process.env.STRIPE_SECRET_KEY = previousKey;
      if (previousPrice == null) delete process.env.STRIPE_ASSESSMENT_PRICE_ID;
      else process.env.STRIPE_ASSESSMENT_PRICE_ID = previousPrice;
      delete process.env.STRIPE_PROMOTE_PRICE_ID;
      delete process.env.LIVE_BILLING;
    }

    const banner = await ejs.renderFile(path.join(__dirname, '../views/assessment.ejs'), {
      title: 'Assessment',
      cspNonce: '',
      csrfToken: 'tok',
      idempotencyKey: 'page-key-0001',
      sizes: [],
      values: {},
      errors: {},
      pageError: '',
      report: null,
      assessmentId: '4',
      orgId: '1',
      checkout: { checkout_url: 'https://checkout.stripe.com/c/pay/cs_test_fixture' },
      versions: [],
      shownVersion: '',
      currentVersion: '',
      saved: [],
      orgs: [],
    });
    assert.match(banner, /Stripe Checkout is ready\. No card has been charged yet\./);
    assert.match(banner, /href="https:\/\/checkout\.stripe\.com\/c\/pay\/cs_test_fixture"/);
    assert.equal(banner.includes('Checkout was not sent'), false);

    const base = {
      livemode: false,
      data: {
        object: {
          payment_status: 'paid',
          amount_total: intent.amount_cents,
          currency: intent.currency,
          metadata: { intent_id: intent.intent_id, product: 'assessment' },
        },
      },
    };

    const unpaid = signed(secret, { ...base, id: 'evt_unpaid', type: 'checkout.session.completed', data: { object: { ...base.data.object, payment_status: 'unpaid' } } }, now);
    const unpaidResult = await applyWebhookEvent(db, JSON.parse(unpaid.raw.toString('utf8')), {
      secret,
      header: unpaid.header,
      raw: unpaid.raw,
      now,
    });
    assert.equal(unpaidResult.outcome, 'ignored');
    assert.equal((await get(db, 'SELECT COUNT(*) AS n FROM commercial_entitlements')).n, 0);

    const mismatch = signed(secret, { ...base, id: 'evt_mismatch', type: 'checkout.session.completed', data: { object: { ...base.data.object, amount_total: 1 } } }, now);
    const mismatchResult = await applyWebhookEvent(db, JSON.parse(mismatch.raw.toString('utf8')), {
      secret,
      header: mismatch.header,
      raw: mismatch.raw,
      now,
    });
    assert.equal(mismatchResult.granted, false);

    const bad = await applyWebhookEvent(db, { id: 'evt_bad', type: 'checkout.session.completed' }, {
      secret,
      header: 't=1,v1=deadbeef',
      raw: Buffer.from('{}'),
      now,
    });
    assert.equal(bad.status, 400);

    const liveEvent = { ...base, id: 'evt_live', type: 'checkout.session.completed', livemode: true };
    const live = signed(secret, liveEvent, now);
    const liveResult = await applyWebhookEvent(db, liveEvent, { secret, header: live.header, raw: live.raw, now });
    assert.equal(liveResult.status, 409);
    assert.equal((await get(db, 'SELECT COUNT(*) AS n FROM commercial_entitlements')).n, 0);

    const goodEvent = { ...base, id: 'evt_good', type: 'checkout.session.completed' };
    const good = signed(secret, goodEvent, now);
    const first = await applyWebhookEvent(db, goodEvent, { secret, header: good.header, raw: good.raw, now });
    const second = await applyWebhookEvent(db, goodEvent, { secret, header: good.header, raw: good.raw, now });
    assert.equal(first.outcome, 'granted');
    assert.equal(second.outcome, 'duplicate');
    assert.equal((await get(db, 'SELECT COUNT(*) AS n FROM commercial_entitlements')).n, 1);
    const props = await get(db, `SELECT properties_json FROM commercial_events WHERE event_type = 'payment_confirmed'`);
    assert.equal(props.properties_json.includes('sk_'), false);

    console.log('commercial billing ok');
  } finally {
    if (previousLive == null) delete process.env.LIVE_BILLING;
    else process.env.LIVE_BILLING = previousLive;
    await closeDatabase(db);
    cleanup(file);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
