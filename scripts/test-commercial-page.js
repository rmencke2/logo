'use strict';

const assert = require('node:assert/strict');
const ejs = require('ejs');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const express = require('express');
const { openDatabase, closeDatabase, applyCommercialSchema } = require('../services/commercialDb');
const { seedCommercialCatalog } = require('../services/commercialCatalog');
const { registerCommercialApi } = require('../services/commercialRoutes');
const { createCheckoutIntent, applyWebhookEvent, signPayload } = require('../services/commercialBilling');
const { createOrg } = require('../services/commercialAssessment');
const { get } = require('../services/commercialDb');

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
    assert.match(form.body, /<label for="budget">Budget<\/label>/);
    assert.match(form.body, /name="_csrf"/);
    assert.equal(form.body.includes('Free preview'), false);
    assert.equal(form.body.includes('Saved assessments'), false);
    assert.equal(form.body.includes('for="org_id"'), false);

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
    assert.match(created.body, /Showing 3 of 5 catalog matches\. The full report includes the rest\./);
    assert.equal(created.body.includes('Ranked 5 catalog matches'), false);
    assert.match(created.body, /Assumptions/);
    assert.match(created.body, /Company size was given as 10-49 and was not verified/);
    assert.match(created.body, /No region was provided/);
    assert.match(created.body, /Industry was not provided/);
    assert.match(created.body, /Existing software was not provided/);
    assert.match(created.body, /Budget was not provided/);
    assert.equal(created.body.includes('>Sources<'), false);
    assert.match(created.body, /href="https:\/\/a\.example\/docs"/);
    assert.match(created.body, /aria-label="Evidence for a"/);
    assert.equal(created.body.includes('Evidence for e'), false);
    assert.match(created.body, /href="https:\/\/b\.example\/docs"/);
    assert.match(created.body, /href="https:\/\/c\.example\/docs"/);
    assert.equal(created.body.includes('d.example/docs'), false);
    assert.equal(created.body.includes('e.example/docs'), false);
    assert.equal((created.body.match(/task term\(s\) matched catalog text/g) || []).length, 0);
    assert.equal((created.body.match(/Matched terms: reconcile, inbound, invoices\./g) || []).length, 3);
    assert.equal(created.body.includes('Unmatched terms:'), false);
    assert.equal((created.body.match(/The stored use case does not include the matched terms, so fit scores half its weight, rounded to 13 of 25\./g) || []).length, 3);
    assert.equal((created.body.match(/Relevance \d+ of 40/g) || []).length, 3);
    assert.match(created.body, /Score parts under each match add up to its ranking score\. They are not prices or probabilities\./);
    assert.equal((created.body.match(/Fit \d+ of 25/g) || []).length, 3);
    assert.equal((created.body.match(/Evidence \d+ of 15/g) || []).length, 3);
    assert.equal((created.body.match(/The evidence link is vendor-claimed, so evidence scores half its weight, rounded to 8 of 15\./g) || []).length, 3);
    assert.equal((created.body.match(/Pricing \d+ of 10/g) || []).length, 3);
    assert.equal((created.body.match(/Compatibility \d+ of 10/g) || []).length, 3);
    assert.equal((created.body.match(/for this listing/g) || []).length, 0);
    assert.equal((created.body.match(/Price is unknown, so pricing scores 0 of 10\./g) || []).length, 3);
    assert.equal((created.body.match(/3 of 3 task terms matched catalog text, so relevance scores its full weight, 40 of 40\./g) || []).length, 3);
    assert.equal((created.body.match(/The ranking score 0\.65 is 65 of 100 points\./g) || []).length, 3);
    assert.equal(created.body.includes('Price is unknown for this listing.'), false);
    assert.equal((created.body.match(/Compatibility is vendor-claimed, so it scores 4 of 10 instead of the full weight\./g) || []).length, 3);
    assert.equal(created.body.includes('Compatibility is vendor-claimed for this listing.'), false);
    assert.match(created.body, /<h3>Next steps<\/h3>/);
    assert.match(created.body, /Read each evidence link before treating that match as a fit\./);
    assert.match(created.body, /An unknown price means the ranking score is not a cost comparison\./);
    assert.match(created.body, /Vendor-claimed compatibility is not a verified pass\./);
    assert.match(created.body, /The full report includes the other 2 catalog matches from this same ranking\./);
    const partial = await follow(server, await request(server, {
      method: 'POST',
      urlPath: '/assessments',
      headers: { 'x-user': '11' },
      body: '_csrf=tok&idempotency_key=page-key-partial&goal=reconcile+inbound+invoices+for+acme-fixture',
    }), { 'x-user': '11' });
    assert.equal(partial.status, 200);
    assert.equal((partial.body.match(/Matched terms: reconcile, inbound, invoices\./g) || []).length, 3);
    assert.equal((partial.body.match(/Unmatched terms: acme, fixture\./g) || []).length, 3);
    assert.equal((partial.body.match(/Relevance 24 of 40/g) || []).length, 3);
    assert.equal((partial.body.match(/3 of 5 task terms matched catalog text, so relevance scores 24 of 40\./g) || []).length, 3);
    assert.equal((partial.body.match(/The ranking score 0\.49 is 49 of 100 points\./g) || []).length, 3);
    assert.equal(partial.body.includes('>e<'), false);
    const regionPage = await follow(server, await request(server, {
      method: 'POST',
      urlPath: '/assessments',
      headers: { 'x-user': '11' },
      body: '_csrf=tok&idempotency_key=page-key-region&goal=reconcile+inbound+invoices&region=US',
    }), { 'x-user': '11' });
    assert.equal(regionPage.status, 200);
    assert.match(regionPage.body, /Region constraint US excludes only providers with a conflicting stored region\./);
    assert.equal((regionPage.body.match(/The requested region is not stored for this listing, so the ranking score is unchanged\./g) || []).length, 3);
    assert.equal(regionPage.body.includes('Region is not stored for this listing.'), false);
    assert.equal((regionPage.body.match(/Ranking score 0\.65/g) || []).length, 3);
    assert.equal(created.body.includes('requested region is not stored'), false);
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
    assert.equal(list.body.includes('for="org_id"'), false);

    const stated = await follow(server, await request(server, {
      method: 'POST',
      urlPath: '/assessments',
      headers: { 'x-user': '11' },
      body: '_csrf=tok&idempotency_key=page-key-0004&goal=reconcile+inbound+invoices&industry=Retail+%26+Co&existing_software=Xero%2C+Slack&budget=under+%2410k',
    }), { 'x-user': '11' });
    assert.equal(stated.status, 200);
    assert.match(stated.body, /Industry was given as Retail &amp; Co and was not verified/);
    assert.match(stated.body, /Existing software was given as Xero; Slack and was not checked for compatibility/);
    assert.match(stated.body, /name="industry"[^>]*value="Retail &amp; Co"/);
    assert.match(stated.body, /name="existing_software"[^>]*value="Xero, Slack"/);
    assert.match(stated.body, /Budget was given as under \$10k and was not used to rank or price matches/);
    assert.match(stated.body, /name="budget"[^>]*value="under \$10k"/);
    assert.equal((stated.body.match(/task term\(s\) matched catalog text/g) || []).length, 0);
    assert.equal((stated.body.match(/3 of 3 task terms matched catalog text, so relevance scores its full weight, 40 of 40\./g) || []).length, 3);

    const empty = await follow(server, await request(server, {
      method: 'POST',
      urlPath: '/assessments',
      headers: { 'x-user': '11' },
      body: '_csrf=tok&idempotency_key=page-key-0003&goal=underwater+basket+weaving+mainframe',
    }), { 'x-user': '11' });
    assert.match(empty.body, /No catalog match/);
    assert.equal(empty.body.includes('task term(s) matched catalog text'), false);
    assert.equal(empty.body.includes('Matched terms:'), false);
    assert.equal(empty.body.includes('Unmatched terms:'), false);
    assert.equal(empty.body.includes('evidence scores half its weight'), false);
    assert.equal(empty.body.includes('instead of the full weight'), false);
    assert.equal(empty.body.includes('stored use case'), false);
    assert.equal(empty.body.includes('Relevance '), false);
    assert.equal(empty.body.includes('Score parts under each match'), false);
    assert.match(empty.body, /<h3>Next steps<\/h3>/);
    assert.match(empty.body, /Change the goal and run the preview again\. No provider was added to fill the empty list\./);
    assert.equal(empty.body.includes('Read each evidence link'), false);
    assert.equal(empty.body.includes('not a cost comparison'), false);
    assert.equal(empty.body.includes('Vendor-claimed compatibility is not a verified pass'), false);
    assert.equal(empty.body.includes('for this listing'), false);
    assert.equal(empty.body.includes('pricing scores'), false);
    assert.equal(empty.body.includes('of 100 points'), false);
    assert.equal(empty.body.includes('task terms matched'), false);
    assert.equal(empty.body.includes('.example/docs'), false);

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
    assert.match(fullPage.body, /Ranked 5 catalog matches for the stated goal/);
    assert.equal(fullPage.body.includes('Showing 3 of 5'), false);
    assert.match(fullPage.body, /Assumptions/);
    assert.match(fullPage.body, /Industry was not provided/);
    assert.match(fullPage.body, /Existing software was not provided/);
    assert.match(fullPage.body, /Budget was not provided/);
    assert.match(fullPage.body, />Sources</);
    assert.match(fullPage.body, /href="https:\/\/a\.example\/docs"/);
    assert.match(fullPage.body, /href="https:\/\/e\.example\/docs"/);
    assert.match(fullPage.body, /aria-label="Evidence for e"/);
    assert.equal((fullPage.body.match(/task term\(s\) matched catalog text/g) || []).length, 0);
    assert.equal((fullPage.body.match(/Matched terms: reconcile, inbound, invoices\./g) || []).length, 5);
    assert.equal(fullPage.body.includes('Unmatched terms:'), false);
    assert.equal((fullPage.body.match(/The stored use case does not include the matched terms, so fit scores half its weight, rounded to 13 of 25\./g) || []).length, 5);
    assert.equal((fullPage.body.match(/Relevance \d+ of 40/g) || []).length, 5);
    assert.equal((fullPage.body.match(/The evidence link is vendor-claimed, so evidence scores half its weight, rounded to 8 of 15\./g) || []).length, 5);
    assert.equal((fullPage.body.match(/for this listing/g) || []).length, 0);
    assert.equal((fullPage.body.match(/Price is unknown, so pricing scores 0 of 10\./g) || []).length, 5);
    assert.equal((fullPage.body.match(/3 of 3 task terms matched catalog text, so relevance scores its full weight, 40 of 40\./g) || []).length, 5);
    assert.equal((fullPage.body.match(/The ranking score 0\.65 is 65 of 100 points\./g) || []).length, 5);
    assert.equal(fullPage.body.includes('Price is unknown for this listing.'), false);
    assert.equal((fullPage.body.match(/Compatibility is vendor-claimed, so it scores 4 of 10 instead of the full weight\./g) || []).length, 5);
    assert.equal(fullPage.body.includes('Compatibility is vendor-claimed for this listing.'), false);
    assert.match(fullPage.body, /<h3>Next steps<\/h3>/);
    assert.match(fullPage.body, /Read each evidence link before treating that match as a fit\./);
    assert.match(fullPage.body, /An unknown price means the ranking score is not a cost comparison\./);
    assert.match(fullPage.body, /Vendor-claimed compatibility is not a verified pass\./);
    assert.equal(fullPage.body.includes('the other 2 catalog matches'), false);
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
    assert.match(revised.body, /Change the goal and run the preview again\. No provider was added to fill the empty list\./);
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

    const north = await createOrg(db, { name: 'North ledger', userId: 77 });
    const south = await createOrg(db, { name: 'South ledger', userId: 77 });
    const foreign = await createOrg(db, { name: 'Foreign books', userId: 88 });
    const chooser = await request(server, {
      method: 'GET',
      urlPath: '/assessments',
      headers: { 'x-user': '77' },
    });
    assert.equal(chooser.status, 200);
    assert.match(chooser.body, /<label for="org_id">Organization<\/label>/);
    assert.match(chooser.body, /North ledger/);
    assert.match(chooser.body, /South ledger/);
    assert.equal(chooser.body.includes('Foreign books'), false);

    const missingOrg = await request(server, {
      method: 'POST',
      urlPath: '/assessments',
      headers: { 'x-user': '77' },
      body: '_csrf=tok&idempotency_key=page-key-org-0001&goal=reconcile+inbound+invoices',
    });
    assert.equal(missingOrg.status, 200);
    assert.match(missingOrg.body, /Choose an organization/);
    assert.match(missingOrg.body, /id="org-error"/);
    const noneForChooser = await get(
      db,
      `SELECT COUNT(*) AS n FROM commercial_assessments a
       JOIN commercial_memberships m ON m.org_id = a.org_id
       WHERE m.user_id = ?`,
      [77],
    );
    assert.equal(noneForChooser.n, 0);

    const stolen = await request(server, {
      method: 'POST',
      urlPath: '/assessments',
      headers: { 'x-user': '77' },
      body: `_csrf=tok&idempotency_key=page-key-org-0002&org_id=${foreign}&goal=reconcile+inbound+invoices`,
    });
    assert.equal(stolen.status, 200);
    assert.match(stolen.body, /Choose an organization/);
    const foreignRows = await get(
      db,
      'SELECT COUNT(*) AS n FROM commercial_assessments WHERE org_id = ?',
      [foreign],
    );
    assert.equal(foreignRows.n, 0);

    const outsider = await request(server, {
      method: 'POST',
      urlPath: '/assessments',
      headers: { 'x-user': '66' },
      body: `_csrf=tok&idempotency_key=page-key-org-0003&org_id=${foreign}&goal=reconcile+inbound+invoices`,
    });
    assert.equal(outsider.status, 200);
    assert.match(outsider.body, /Choose an organization/);
    const outsiderMembership = await get(
      db,
      'SELECT COUNT(*) AS n FROM commercial_memberships WHERE user_id = ?',
      [66],
    );
    assert.equal(outsiderMembership.n, 0);

    const chosen = await follow(server, await request(server, {
      method: 'POST',
      urlPath: '/assessments',
      headers: { 'x-user': '77' },
      body: `_csrf=tok&idempotency_key=page-key-org-0004&org_id=${north}&goal=reconcile+inbound+invoices`,
    }), { 'x-user': '77' });
    assert.equal(chosen.status, 200);
    const chosenId = chosen.body.match(/action="\/assessments\/(\d+)\/checkout"/);
    assert.ok(chosenId);
    const stored = await get(db, 'SELECT org_id FROM commercial_assessments WHERE id = ?', [Number(chosenId[1])]);
    assert.equal(stored.org_id, north);
    assert.match(chosen.body, /North ledger/);

    const otherOrg = await follow(server, await request(server, {
      method: 'POST',
      urlPath: '/assessments',
      headers: { 'x-user': '77' },
      body: `_csrf=tok&idempotency_key=page-key-org-0005&org_id=${south}&goal=underwater+basket+weaving+mainframe`,
    }), { 'x-user': '77' });
    const otherId = otherOrg.body.match(/action="\/assessments\/(\d+)\/checkout"/);
    assert.ok(otherId);
    const storedSouth = await get(db, 'SELECT org_id FROM commercial_assessments WHERE id = ?', [Number(otherId[1])]);
    assert.equal(storedSouth.org_id, south);
    assert.notEqual(Number(chosenId[1]), Number(otherId[1]));

    const pageLocals = {
      title: 'Assessment',
      cspNonce: '',
      csrfToken: 'tok',
      idempotencyKey: 'page-key-score',
      sizes: [],
      values: {},
      errors: {},
      pageError: '',
      assessmentId: '1',
      orgId: '1',
      checkout: null,
      versions: [],
      shownVersion: '',
      currentVersion: '',
      saved: [],
      orgs: [],
    };
    const matchedScore = await ejs.renderFile(path.join(__dirname, '../views/assessment.ejs'), {
      ...pageLocals,
      report: {
        kind: 'preview',
        summary: 'One match.',
        weights: { relevance: 40, fit: 25, evidence: 15, pricing: 10, compatibility: 10 },
        limitations: [],
        assumptions: [],
        recommendations: [{
          provider_id: 'a',
          capability_id: 'finance--list-invoices',
          score: 0.65,
          pricing_status: 'unknown',
          compatibility_status: 'vendor_claimed',
          components: { relevance: 40, fit: 13, evidence: 8, pricing: 0, compatibility: 4 },
          matched_terms: [],
          limitations: [],
          evidence: [],
        }],
      },
    });
    assert.match(matchedScore, /The ranking score 0\.65 is 65 of 100 points\./);
    const mismatchedScore = await ejs.renderFile(path.join(__dirname, '../views/assessment.ejs'), {
      ...pageLocals,
      report: {
        kind: 'preview',
        summary: 'One match.',
        weights: { relevance: 40, fit: 25, evidence: 15, pricing: 10, compatibility: 10 },
        limitations: [],
        assumptions: [],
        recommendations: [{
          provider_id: 'a',
          capability_id: 'finance--list-invoices',
          score: 0.99,
          pricing_status: 'unknown',
          compatibility_status: 'vendor_claimed',
          components: { relevance: 40, fit: 13, evidence: 8, pricing: 0, compatibility: 4 },
          matched_terms: [],
          limitations: [],
          evidence: [],
        }],
      },
    });
    assert.match(mismatchedScore, /Ranking score 0\.99/);
    assert.equal(mismatchedScore.includes('of 100 points'), false);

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
