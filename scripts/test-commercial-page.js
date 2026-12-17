'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const express = require('express');
const { openDatabase, closeDatabase, applyCommercialSchema } = require('../services/commercialDb');
const { seedCommercialCatalog } = require('../services/commercialCatalog');
const { registerCommercialApi } = require('../services/commercialRoutes');
const { createCheckoutIntent, applyWebhookEvent, signPayload } = require('../services/commercialBilling');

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

function close(server) {
  return new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
}

function follow(server, response, headers) {
  if (response.status >= 300 && response.status < 400 && response.location) {
    return request(server, { method: 'GET', urlPath: response.location, headers });
  }
  return response;
}

function request(server, { method, urlPath, headers = {}, body = null }) {
  const payload = body == null ? null : Buffer.from(body);
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: server.address().port,
        path: urlPath,
        method,
        headers: {
          ...(payload
            ? { 'content-type': 'application/x-www-form-urlencoded', 'content-length': String(payload.length) }
            : {}),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            location: res.headers.location || '',
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function appWith(db) {
  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  app.use(express.urlencoded({ extended: false }));
  app.use((req, _res, next) => {
    req.session = { csrfToken: 'tok', assessmentKey: 'page-key-0001' };
    if (req.get('x-user')) req.user = { id: Number(req.get('x-user')) };
    next();
  });
  registerCommercialApi(app, {
    getDb: async () => db,
    requirePageAuth(req, res, next) {
      if (!req.user) return res.redirect('/login');
      return next();
    },
    requireCsrf(req, res, next) {
      if (req.body?._csrf !== 'tok') return res.status(403).type('text/plain').send('csrf');
      return next();
    },
  });
  return app;
}

async function main() {
  const previous = process.env.COMMERCIAL_ASSESSMENTS;
  const file = path.join(os.tmpdir(), `commercial-page-${process.pid}.db`);
  const db = await openDatabase(file);
  await applyCommercialSchema(db);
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
  try {
    process.env.COMMERCIAL_ASSESSMENTS = 'false';
    const hidden = appWith(db);
    const hiddenServer = await listen(hidden);
    const missing = await request(hiddenServer, { method: 'GET', urlPath: '/assessments' });
    assert.equal(missing.status, 404);
    assert.equal(missing.body.includes('Goal'), false);
    await close(hiddenServer);

    process.env.COMMERCIAL_ASSESSMENTS = 'true';
    const app = appWith(db);
    const server = await listen(app);
    const loggedOut = await request(server, { method: 'GET', urlPath: '/assessments' });
    assert.equal(loggedOut.status, 302);
    assert.equal(loggedOut.location, '/login');

    const form = await request(server, {
      method: 'GET',
      urlPath: '/assessments',
      headers: { 'x-user': '11' },
    });
    assert.equal(form.status, 200);
    assert.match(form.body, /<label for="goal">Goal<\/label>/);
    assert.match(form.body, /name="_csrf"/);
    assert.equal(form.body.includes('Free preview'), false);
    assert.equal(form.body.includes('Saved assessments'), false);

    const invalid = await request(server, {
      method: 'POST',
      urlPath: '/assessments',
      headers: { 'x-user': '11' },
      body: '_csrf=tok&idempotency_key=page-key-0001&goal=',
    });
    assert.equal(invalid.status, 200);
    assert.match(invalid.body, /id="goal-error"/);
    assert.match(invalid.body, /aria-invalid="true"/);
    assert.match(invalid.body, /aria-describedby="goal-error"/);

    const created = await follow(server, await request(server, {
      method: 'POST',
      urlPath: '/assessments',
      headers: { 'x-user': '11' },
      body: '_csrf=tok&idempotency_key=page-key-0002&goal=reconcile+inbound+invoices&company_size=10-49',
    }), { 'x-user': '11' });
    assert.equal(created.status, 200);
    assert.match(created.body, /Free preview/);
    assert.match(created.body, /browser print command/);
    const printCss = fs.readFileSync(path.join(__dirname, '..', 'public', 'css', 'assessment.css'), 'utf8');
    assert.match(printCss, /@media print/);
    assert.match(printCss, /\.assessment-submit/);
    assert.match(printCss, /\.site-header/);
    assert.equal((created.body.match(/<li>/g) || []).length >= 3, true);
    assert.equal(created.body.includes('>e<'), false);
    const idMatch = created.body.match(/action="\/assessments\/(\d+)\/checkout"/);
    assert.ok(idMatch);
    const list = await request(server, {
      method: 'GET',
      urlPath: '/assessments',
      headers: { 'x-user': '11' },
    });
    assert.equal(list.status, 200);
    assert.match(list.body, /Saved assessments/);
    assert.match(list.body, new RegExp(`href="/assessments/${idMatch[1]}"`));
    assert.match(list.body, /reconcile inbound invoices/);
    const otherList = await request(server, {
      method: 'GET',
      urlPath: '/assessments',
      headers: { 'x-user': '99' },
    });
    assert.equal(otherList.body.includes('reconcile inbound invoices'), false);

    const empty = await follow(server, await request(server, {
      method: 'POST',
      urlPath: '/assessments',
      headers: { 'x-user': '11' },
      body: '_csrf=tok&idempotency_key=page-key-0003&goal=underwater+basket+weaving+mainframe',
    }), { 'x-user': '11' });
    assert.match(empty.body, /No catalog match/);

    const checkout = await request(server, {
      method: 'POST',
      urlPath: `/assessments/${idMatch[1]}/checkout`,
      headers: { 'x-user': '11' },
      body: '_csrf=tok',
    });
    assert.equal(checkout.status, 200);
    assert.match(checkout.body, /Checkout was not sent/);
    assert.match(checkout.body, /reconcile inbound invoices/);
    assert.equal(checkout.body.includes('not_sent'), false);
    assert.equal(checkout.body.includes('vendor_claimed'), false);
    assert.equal(empty.body.includes('no_catalog_match'), false);
    assert.equal(checkout.body.includes('api.stripe.com'), false);
    assert.equal(checkout.body.includes('checkout.stripe.com'), false);
    assert.match(checkout.body, /Open this assessment/);

    const previewPage = await request(server, {
      method: 'GET',
      urlPath: `/assessments/${idMatch[1]}`,
      headers: { 'x-user': '11' },
    });
    assert.equal(previewPage.status, 200);
    assert.match(previewPage.body, /Free preview/);
    assert.equal(previewPage.body.includes('>e<'), false);

    const orgMatch = created.body.match(/name="org_id" value="(\d+)"/);
    assert.ok(orgMatch);
    const intent = await createCheckoutIntent(db, {
      userId: 11,
      orgId: Number(orgMatch[1]),
      assessmentId: Number(idMatch[1]),
    });
    const now = Date.now();
    const secret = 'whsec_page_local';
    const event = {
      id: 'evt_page_grant',
      type: 'checkout.session.completed',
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
    const raw = Buffer.from(JSON.stringify(event));
    const stamp = String(Math.floor(now / 1000));
    const header = `t=${stamp},v1=${signPayload(secret, stamp, raw.toString('utf8'))}`;
    const granted = await applyWebhookEvent(db, event, { secret, header, raw, now });
    assert.equal(granted.outcome, 'granted');

    const fullPage = await request(server, {
      method: 'GET',
      urlPath: `/assessments/${idMatch[1]}`,
      headers: { 'x-user': '11' },
    });
    assert.equal(fullPage.status, 200);
    assert.match(fullPage.body, /Full report/);
    assert.match(fullPage.body, /<strong>e<\/strong>/);
    assert.equal(fullPage.body.includes('Request full report'), false);
    assert.match(fullPage.body, /reconcile inbound invoices/);

    const stranger = await request(server, {
      method: 'GET',
      urlPath: `/assessments/${idMatch[1]}`,
      headers: { 'x-user': '99' },
    });
    assert.equal(stranger.status, 404);
    assert.equal(stranger.body, 'Not found');

    process.env.COMMERCIAL_ASSESSMENTS = 'false';
    const hiddenReport = await request(server, {
      method: 'GET',
      urlPath: `/assessments/${idMatch[1]}`,
      headers: { 'x-user': '11' },
    });
    assert.equal(hiddenReport.status, 404);
    assert.equal(hiddenReport.body.includes('Full report'), false);
    process.env.COMMERCIAL_ASSESSMENTS = 'true';

    const revised = await follow(server, await request(server, {
      method: 'POST',
      urlPath: `/assessments/${idMatch[1]}/revise`,
      headers: { 'x-user': '11' },
      body: '_csrf=tok&idempotency_key=page-key-revise-1&goal=underwater+basket+weaving+mainframe',
    }), { 'x-user': '11' });
    assert.equal(revised.status, 200);
    assert.match(revised.body, /Version 2/);
    assert.match(revised.body, /No catalog match/);
    assert.match(revised.body, /Update ranking/);

    const prior = await request(server, {
      method: 'GET',
      urlPath: `/assessments/${idMatch[1]}?version=1`,
      headers: { 'x-user': '11' },
    });
    assert.equal(prior.status, 200);
    assert.match(prior.body, /Showing version 1 of 2/);
    assert.match(prior.body, /reconcile inbound invoices/);
    assert.match(prior.body, /<strong>a<\/strong>/);

    const replay = await follow(server, await request(server, {
      method: 'POST',
      urlPath: `/assessments/${idMatch[1]}/revise`,
      headers: { 'x-user': '11' },
      body: '_csrf=tok&idempotency_key=page-key-revise-1&goal=reconcile+inbound+invoices',
    }), { 'x-user': '11' });
    assert.equal(replay.body.includes('Version 3'), false);
    assert.match(replay.body, /No catalog match/);

    const hiddenRevise = await request(server, {
      method: 'POST',
      urlPath: `/assessments/${idMatch[1]}/revise`,
      headers: { 'x-user': '99' },
      body: '_csrf=tok&idempotency_key=page-key-revise-2&goal=reconcile+inbound+invoices',
    });
    assert.equal(hiddenRevise.status, 404);
    assert.equal(hiddenRevise.body, 'Not found');

    await close(server);
    console.log('commercial page ok');
  } finally {
    if (previous == null) delete process.env.COMMERCIAL_ASSESSMENTS;
    else process.env.COMMERCIAL_ASSESSMENTS = previous;
    await closeDatabase(db);
    cleanup(file);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
