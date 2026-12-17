'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { openDatabase, closeDatabase, applyCommercialSchema, get } = require('../services/commercialDb');
const { createOrg } = require('../services/commercialAssessment');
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
