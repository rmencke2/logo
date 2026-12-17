'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const express = require('express');
const { openDatabase, closeDatabase, applyCommercialSchema, get, all } = require('../services/commercialDb');
const { seedCommercialCatalog } = require('../services/commercialCatalog');
const { createOrg, createAssessment, summaryFor, nextStepsFor } = require('../services/commercialAssessment');
const { signPayload } = require('../services/commercialBilling');
const { registerCommercialApi, registerCommercialWebhook } = require('../services/commercialRoutes');

function cleanup(file) {
  for (const suffix of ['', '-wal', '-shm']) {
    const target = `${file}${suffix}`;
    if (fs.existsSync(target)) fs.unlinkSync(target);
  }
}

function listen(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function request(server, { method, path: urlPath, headers = {}, body = null }) {
  const payload = body == null ? null : Buffer.isBuffer(body) ? body : Buffer.from(body);
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: server.address().port,
        path: urlPath,
        method,
        headers: {
          ...(payload ? { 'content-type': 'application/json', 'content-length': String(payload.length) } : {}),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = raw ? JSON.parse(raw) : null;
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode, json, raw });
        });
      },
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function close(server) {
  return new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

async function main() {
  const previous = process.env.COMMERCIAL_ASSESSMENTS;
  const previousStripe = process.env.STRIPE_SECRET_KEY;
  const file = path.join(os.tmpdir(), `commercial-assess-${process.pid}.db`);
  const db = await openDatabase(file);
  await applyCommercialSchema(db);
  try {
    const items = ['a', 'b', 'c', 'd', 'e'].map((slug) => ({
      slug,
      status: 'listed',
      service: slug,
      category: 'Finance & accounting',
      docs_url: `https://${slug}.example/docs`,
      official: 'official_ga',
      readiness: 'production',
    }));
    await seedCommercialCatalog(db, items, async (slug) => ({
      name: slug.toUpperCase(),
      website: `https://${slug}.example`,
      tools: [{ name: 'list_invoices', description: 'Reconcile inbound invoices for the ledger' }],
    }));

    const orgA = await createOrg(db, { name: 'A', userId: 11 });
    const orgB = await createOrg(db, { name: 'B', userId: 22 });
    const goal = 'reconcile inbound invoices for acme-fixture';

    const created = await createAssessment(db, {
      userId: 11,
      orgId: orgA,
      idempotencyKey: 'assess-key-001',
      input: {
        goal,
        company_size: '50-199',
        region: 'EU',
        industry: 'secret-industry-fixture',
        existing_software: ['Xero'],
        budget: 'secret-budget-fixture',
      },
    });
    assert.equal(created.entitled, false);
    assert.equal(created.report.kind, 'preview');
    assert.equal(created.report.recommendations.length, 3);
    const shownParts = created.report.recommendations[0].components;
    const shownSum = shownParts.relevance + shownParts.fit + shownParts.evidence + shownParts.pricing + shownParts.compatibility;
    assert.equal(Math.round((shownSum / 100) * 1000) / 1000, created.report.recommendations[0].score);
    assert.deepEqual(created.report.weights, { relevance: 40, fit: 25, evidence: 15, pricing: 10, compatibility: 10 });
    assert.equal(created.report.summary, summaryFor(5, 3));
    assert.equal(summaryFor(0, 0), 'No catalog match for the stated goal.');
    assert.equal(summaryFor(1, 1), 'Ranked 1 catalog match for the stated goal. Unmatched prices and compatibility stay unknown or vendor-claimed.');
    assert.equal(summaryFor(3, 3), 'Ranked 3 catalog matches for the stated goal. Unmatched prices and compatibility stay unknown or vendor-claimed.');
    assert.deepEqual(nextStepsFor([], 0), [
      'Change the goal and run the preview again. No provider was added to fill the empty list.',
    ]);
    assert.deepEqual(nextStepsFor([
      { evidence: [{ url: 'https://a.example/docs' }], pricing_status: 'unknown', compatibility_status: 'vendor_claimed' },
    ], 2), [
      'Read each evidence link before treating that match as a fit.',
      'An unknown price means the ranking score is not a cost comparison.',
      'Vendor-claimed compatibility is not a verified pass.',
      'The full report includes the other 1 catalog match from this same ranking.',
    ]);
    assert.deepEqual(nextStepsFor([
      { evidence: [], pricing_status: 'known', compatibility_status: 'unknown' },
    ], 1), []);
    assert.deepEqual(created.report.assumptions, [
      'Company size was given as 50-199 and was not verified.',
      'Region constraint EU excludes only providers with a conflicting stored region.',
      'Industry was given as secret-industry-fixture and was not verified.',
      'Existing software was given as Xero and was not checked for compatibility.',
      'Budget was given as secret-budget-fixture and was not used to rank or price matches.',
    ]);
    const plain = await createAssessment(db, {
      userId: 11,
      orgId: orgA,
      idempotencyKey: 'assess-key-plain',
      input: { goal, company_size: '50-199', region: 'EU' },
    });
    const rankLine = (item) => [item.provider_id, item.score, item.pricing_status, item.compatibility_status, item.components, item.matched_terms, item.unmatched_terms, item.use_case_terms, item.evidence_confidence];
    const fullFor = async (id) => JSON.parse((await get(
      db,
      'SELECT full_json FROM commercial_reports WHERE assessment_id = ?',
      [id],
    )).full_json);
    const createdFull = await fullFor(created.id);
    const plainFull = await fullFor(plain.id);
    assert.equal(createdFull.summary, summaryFor(5, 5));
    assert.equal(createdFull.recommendations.length, 5);
    assert.deepEqual(plainFull.recommendations.map(rankLine), createdFull.recommendations.map(rankLine));
    assert.deepEqual(created.report.next_steps, [
      'Read each evidence link before treating that match as a fit.',
      'An unknown price means the ranking score is not a cost comparison.',
      'Vendor-claimed compatibility is not a verified pass.',
      'The full report includes the other 2 catalog matches from this same ranking.',
    ]);
    assert.deepEqual(createdFull.next_steps, created.report.next_steps.slice(0, 3));
    assert.deepEqual(plainFull.next_steps, createdFull.next_steps);
    assert.equal(JSON.stringify(created.report.next_steps).includes('secret-'), false);
    assert.equal(JSON.stringify(created.report.next_steps).includes(goal), false);
    assert.equal(JSON.stringify(created.report.next_steps).includes('Xero'), false);
    assert.deepEqual(created.report.recommendations[0].matched_terms, ['reconcile', 'inbound', 'invoices']);
    assert.deepEqual(created.report.recommendations[0].unmatched_terms, ['acme', 'fixture']);
    assert.equal(created.report.recommendations[0].components.relevance, 24);
    assert.equal(created.report.recommendations[0].evidence_confidence, 'claimed');
    assert.equal(created.report.recommendations[0].components.evidence, 8);
    assert.deepEqual(created.report.recommendations[0].use_case_terms, []);
    assert.equal(created.report.recommendations[0].matched_terms.includes('acme'), false);
    assert.deepEqual(plain.report.assumptions, [
      'Company size was given as 50-199 and was not verified.',
      'Region constraint EU excludes only providers with a conflicting stored region.',
      'Industry was not provided.',
      'Existing software was not provided.',
      'Budget was not provided.',
    ]);
    const again = await createAssessment(db, {
      userId: 11,
      orgId: orgA,
      idempotencyKey: 'assess-key-001',
      input: { goal },
    });
    assert.equal(again.id, created.id);
    assert.equal(again.version, 1);
    const count = await get(db, 'SELECT COUNT(*) AS n FROM commercial_assessments');
    assert.equal(count.n, 2);

    await assert.rejects(
      () => createAssessment(db, { userId: 11, orgId: orgB, idempotencyKey: 'assess-key-002', input: { goal } }),
      (err) => err.status === 403,
    );
    await assert.rejects(
      () => createAssessment(db, { userId: 22, orgId: orgA, idempotencyKey: 'assess-key-003', input: { goal } }),
      (err) => err.status === 403,
    );

    const events = await all(db, 'SELECT properties_json FROM commercial_events');
    for (const event of events) {
      assert.equal(event.properties_json.includes('acme-fixture'), false);
      assert.equal(event.properties_json.includes(goal), false);
      assert.equal(event.properties_json.includes('secret-industry-fixture'), false);
      assert.equal(event.properties_json.includes('Xero'), false);
      assert.equal(event.properties_json.includes('secret-budget-fixture'), false);
      assert.equal(event.properties_json.includes('reconcile'), false);
      assert.equal(event.properties_json.includes('acme'), false);
      assert.equal(event.properties_json.includes('fixture'), false);
    }

    process.env.COMMERCIAL_ASSESSMENTS = 'true';
    delete process.env.LIVE_BILLING;
    process.env.STRIPE_SECRET_KEY = 'sk_test_should_not_be_sent';
    const app = express();
    app.use((req, _res, next) => {
      req.session = { csrfToken: 'tok' };
      const user = req.get('x-user');
      if (user) req.user = { id: Number(user) };
      next();
    });
    app.use(express.json());
    let dbCalls = 0;
    const gated = express();
    registerCommercialApi(gated, {
      getDb() {
        dbCalls += 1;
        return db;
      },
      requireAuth(_req, res) {
        res.status(401).json({ error: 'nope' });
      },
    });
    process.env.COMMERCIAL_ASSESSMENTS = 'false';
    const gatedServer = await listen(gated);
    const hidden = await request(gatedServer, {
      method: 'POST',
      path: '/api/v1/assessments',
      headers: { 'x-user': '11', 'idempotency-key': 'assess-key-004' },
      body: JSON.stringify({ goal }),
    });
    assert.equal(hidden.status, 404);
    assert.equal(dbCalls, 0);
    await close(gatedServer);

    process.env.COMMERCIAL_ASSESSMENTS = 'true';
    registerCommercialApi(app, {
      getDb: async () => db,
      requireAuth(req, res, next) {
        if (!req.user) return res.status(401).json({ error: 'Authentication required' });
        return next();
      },
    });
    const server = await listen(app);
    const paidIntent = await request(server, {
      method: 'POST',
      path: '/api/v1/billing/checkout',
      headers: { 'x-user': '11', 'x-csrf-token': 'tok' },
      body: JSON.stringify({ org_id: orgA, assessment_id: created.id }),
    });
    assert.equal(paidIntent.status, 200);
    assert.equal(paidIntent.json.checkout_url, null);
    assert.equal(paidIntent.json.delivery, 'not_sent');

    const view = await request(server, {
      method: 'GET',
      path: `/api/v1/assessments/${created.id}`,
      headers: { 'x-user': '11' },
    });
    assert.equal(view.status, 200);
    assert.equal(view.json.report.recommendations.length, 3);
    const outsider = await request(server, {
      method: 'GET',
      path: `/api/v1/assessments/${created.id}`,
      headers: { 'x-user': '22' },
    });
    assert.equal(outsider.status, 404);
    const missing = await request(server, {
      method: 'GET',
      path: '/api/v1/assessments/99999',
      headers: { 'x-user': '11' },
    });
    assert.equal(missing.status, 404);

    const now = Date.now();
    const intent = paidIntent.json.intent_id;
    const event = {
      id: 'evt_assess_1',
      type: 'checkout.session.completed',
      livemode: false,
      data: {
        object: {
          payment_status: 'paid',
          amount_total: paidIntent.json.amount_cents,
          currency: paidIntent.json.currency,
          metadata: { intent_id: intent, product: 'assessment' },
        },
      },
    };
    const raw = Buffer.from(JSON.stringify(event));
    const stamp = String(Math.floor(now / 1000));
    const signature = signPayload('whsec_test_local', stamp, raw.toString('utf8'));
    process.env.COMMERCIAL_WEBHOOK_SECRET = 'whsec_test_local';
    const hookApp = express();
    registerCommercialWebhook(hookApp, { getDb: async () => db, now: () => now });
    const hookServer = await listen(hookApp);
    const granted = await request(hookServer, {
      method: 'POST',
      path: '/api/v1/billing/webhook',
      headers: { 'stripe-signature': `t=${stamp},v1=${signature}` },
      body: raw,
    });
    assert.equal(granted.status, 200);
    assert.equal(granted.json.granted, true);
    const replay = await request(hookServer, {
      method: 'POST',
      path: '/api/v1/billing/webhook',
      headers: { 'stripe-signature': `t=${stamp},v1=${signature}` },
      body: raw,
    });
    assert.equal(replay.status, 200);
    assert.equal(replay.json.outcome, 'duplicate');
    const entitlements = await get(db, `SELECT COUNT(*) AS n FROM commercial_entitlements`);
    assert.equal(entitlements.n, 1);

    const unlocked = await request(server, {
      method: 'GET',
      path: `/api/v1/assessments/${created.id}`,
      headers: { 'x-user': '11' },
    });
    assert.equal(unlocked.json.entitled, true);
    assert.equal(unlocked.json.report.kind, 'full');
    assert.equal(unlocked.json.report.recommendations.length, 5);
    assert.equal(outsider.json.report == null || outsider.status === 404, true);

    await close(server);
    await close(hookServer);
    console.log('commercial assessment ok');
  } finally {
    if (previous == null) delete process.env.COMMERCIAL_ASSESSMENTS;
    else process.env.COMMERCIAL_ASSESSMENTS = previous;
    if (previousStripe == null) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousStripe;
    delete process.env.COMMERCIAL_WEBHOOK_SECRET;
    await closeDatabase(db);
    cleanup(file);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
