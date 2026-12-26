'use strict';

// Offline tests of the $49 AI Business Blueprint, end to end: the offer page, the questionnaire, the free preview,
// orders and reservations, the simulated checkout, signed payment events through the shared webhook, the engine draft,
// founder alerts, the founder's review and approval, the PDF and toolkit, customer access and downloads, deletion,
// and the earlier free requests.
// Real Express routes over loopback HTTP, the real views and a real SQLite file. Mail goes to a recording stand-in, the
// payment provider is simulated, and no AI model is called. Fictional businesses and example.test addresses only.
// Anything outside loopback throws.
//   node scripts/test-business-blueprint.js [--samples <dir>]   (--samples also writes a sample PDF and toolkit)
const harness = require('./testing/business-beta-harness');
const attempts = harness.guardLoopback();
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const express = require('express');
const { registerBusinessBeta, PATH } = require('../services/businessBeta/routes');
const { registerBusinessAssessmentAdmin, BASE } = require('../services/businessBeta/admin');
const { registerBlueprintRoutes } = require('../services/businessBeta/blueprint/routes');
const { applyBusinessBetaSchema, all, get, run } = require('../services/businessBeta/db');
const store = require('../services/businessBeta/store');
const retention = require('../services/businessBeta/retention');
const orders = require('../services/businessBeta/blueprint/orders');
const { OFFER } = require('../services/businessBeta/blueprint/offer');
const { checkoutMode, priceProblems } = require('../services/businessBeta/blueprint/checkoutConfig');
const signature = require('../services/businessBeta/blueprint/signature');
const doc = require('../services/businessBeta/blueprint/document');
const { extractText } = require('../services/businessBeta/blueprint/pdf');
const { crc32 } = require('../services/businessBeta/blueprint/toolkit');

const root = path.join(__dirname, '..');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'ba-blueprint-'));
const view = harness.viewEngine();
const samplesAt = process.argv.includes('--samples') ? path.resolve(process.argv[process.argv.indexOf('--samples') + 1]) : null;
let passed = 0;
const test = async (name, body) => { try { await body(); passed += 1; } catch (error) { throw new Error(`${name}: ${error.stack || error.message}`); } };

const SECRET = `whsec_test_${crypto.randomBytes(8).toString('hex')}`; // generated per run, never a real secret
const ON = { BUSINESS_BETA: '1', BUSINESS_BLUEPRINT: '1', BUSINESS_BLUEPRINT_SIMULATED_PAYMENTS: '1', COMMERCIAL_WEBHOOK_SECRET: SECRET, BUSINESS_BETA_MAX_OPEN: '5', BASE_URL: 'http://founder.example.test' };

// ---------- Three fictional businesses ----------
const HARBOR = { company_name: 'Fictional Harbor Lane Goods', business: 'Sells homewares online from one warehouse', customers: 'Households in the EU', industry: 'ecommerce', people: '12', region: 'EU', goals: 'Answer order questions faster without hiring', technical: 'ops', tools: ['shopify', 'gmail', 'klaviyo'], forbidden: ['auto_refund'], w1_type: 'order-status', w1_description: 'Answering where-is-my-order emails', w1_example: 'On Monday 40 emails asked about delayed parcels; two people copied tracking links from Shopify into replies for most of the morning.', w1_frequency: 'daily', w1_people: '3', w1_hours: '10', w1_hours_basis: 'total', w1_hourly_cost: '28', budget: '300', software_spend: '450', email: 'owner.harbor@example.test', followup: 'yes' };
const PINECREST = { company_name: 'Fictional Pinecrest Bookkeeping', business: 'Bookkeeping for small firms', customers: 'Local trades and shops', industry: 'accounting', people: '6', region: 'US', goals: 'Spend less time keying supplier bills', technical: 'none', tools: ['quickbooks', 'gmail'], w1_type: 'supplier-bills', w1_description: 'Keying supplier bills from email into QuickBooks', w1_example: 'Last week a client sent 60 PDF bills; two of us keyed them in by hand and one was entered twice.', w1_frequency: 'weekly', w1_people: '2', w1_hours: '4', w1_hours_basis: 'per_person', w1_hourly_cost: '45', w2_type: 'client-email-draft', w2_description: 'Writing monthly status emails to clients', w2_frequency: 'monthly', w2_hours: '3', w2_hours_basis: 'total', email: 'owner.pinecrest@example.test' };
// Software would be wasteful here: a quarter of an hour a week and no budget.
const TWO_OAKS = { company_name: 'Fictional Two Oaks Pottery', business: 'Makes and sells pottery from a studio', customers: 'Walk-in visitors and two local shops', industry: 'other', people: '2', region: 'UK', goals: 'Know when to reorder clay', technical: 'none', w1_type: 'inventory-count', w1_description: 'Counting clay and glaze stock', w1_example: 'At the end of last month I counted the bags in the storeroom and wrote the totals in a notebook, about an hour.', w1_frequency: 'monthly', w1_hours: '0.25', w1_hours_basis: 'total', w1_hourly_cost: '20', budget: '0', email: 'owner.twooaks@example.test' };

// ---------- A tiny browser: a cookie jar, forms, redirects by hand ----------
function client(base, { user = '' } = {}) {
  const jar = new Map();
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  const send = (method, url, { body = null, raw = null, headers = {} } = {}) => {
    const payload = raw != null ? raw : body ? new URLSearchParams(Object.entries(body).flatMap(([k, v]) => [].concat(v).map((x) => [k, x]))).toString() : null;
    return new Promise((resolve, reject) => {
      const h = { cookie: cookie(), ...(user ? { 'x-test-user': user } : {}), ...(payload != null ? { 'content-type': raw != null ? 'application/json' : 'application/x-www-form-urlencoded', 'content-length': Buffer.byteLength(payload) } : {}), ...headers };
      const req = http.request(`${base}${url}`, { method, headers: h }, (res) => {
        const chunks = []; res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          for (const line of [].concat(res.headers['set-cookie'] || [])) { const [pair] = line.split(';'); const i = pair.indexOf('='); jar.set(pair.slice(0, i), pair.slice(i + 1)); }
          const buffer = Buffer.concat(chunks);
          resolve({ status: res.statusCode, headers: res.headers, buffer, text: buffer.toString('utf8') });
        });
      });
      req.on('error', reject); if (payload != null) req.write(payload); req.end();
    });
  };
  return { jar, get: (url) => send('GET', url), post: (url, body) => send('POST', url, { body }), send };
}
const field = (html, name) => new RegExp(`name="${name}" value="([^"]*)"`).exec(html)?.[1] || '';
const csrfOf = (html) => field(html, '_csrf');

function mailbox() {
  const box = { sent: [], fail: false };
  box.mailer = { isEmailConfigured: () => true, getFromAddress: () => 'alerts@example.test', deliverEmail: async (message) => { if (box.fail) throw new Error('mail down'); box.sent.push(message); } };
  return box;
}

function sessions() {
  const kept = new Map();
  return (req, res, next) => {
    const sid = /(?:^|;\s*)sid=([a-f0-9]{32})/.exec(req.headers.cookie || '')?.[1];
    const id = sid && kept.has(sid) ? sid : crypto.randomBytes(16).toString('hex');
    if (!kept.has(id)) kept.set(id, {});
    req.session = kept.get(id);
    res.setHeader('Set-Cookie', `sid=${id}; HttpOnly; SameSite=Lax; Path=/`);
    next();
  };
}
const USERS = { founder: { id: 1, is_admin: 1 }, member: { id: 2, is_admin: 0 } };

let commercialRoutes = null;
try { commercialRoutes = require('../services/commercialRoutes'); } catch { commercialRoutes = null; } // needs the real sqlite3 package

async function startApp({ db, env = ON, clock, box, engineRunner, provider, aiFetch }) {
  const app = express();
  app.engine('ejs', view.engine); app.set('view engine', 'ejs'); app.set('views', path.join(root, 'views'));
  app.use(sessions());
  const now = clock ? () => clock.at : undefined;
  const deps = { env, now, mailer: box && box.mailer, engineRunner, aiFetch };
  // The real webhook endpoint first, as in server.js (it reads the raw body). Without the sqlite3 package the same
  // Blueprint handler is mounted on the same path.
  if (commercialRoutes) commercialRoutes.registerCommercialWebhook(app, { ...deps, blueprintDb: async () => db });
  else app.post('/api/v1/billing/webhook', express.raw({ type: 'application/json' }), async (req, res) => { if (!(await require('../services/businessBeta/blueprint/webhook').handle(req, res, { ...deps, blueprintDb: async () => db }))) res.status(404).end(); });
  app.use((req, res, next) => (req.path === PATH ? next() : express.urlencoded({ extended: true })(req, res, next)));
  registerBlueprintRoutes(app, { ...deps, databaseFor: async () => db, limiter: (req, res, next) => next(), provider });
  registerBusinessBeta(app, { env, getDb: async () => db, limiter: (req, res, next) => next(), notify: async () => ({ sent: true }), now });
  registerBusinessAssessmentAdmin(app, { ...deps, getDb: async () => db, currentUser: async (req) => USERS[req.headers['x-test-user']] || null, mailConfigured: () => true });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((resolve) => server.close(resolve)) };
}

const legalLocals = { pageTitle: 't', metaDescription: 'm', canonicalUrl: 'https://example.test', assetVersion: '1', navPath: '/privacy', jsonLd: null, cspNonce: 'n' };
const opened = [];
let n = 0;
async function freshDb() { const db = await harness.openTestDatabase(path.join(scratch, `b-${n += 1}.db`)); opened.push(db); await applyBusinessBetaSchema(db); return db; }

// The customer's steps.
async function review(c, answers) {
  const page = await c.get(PATH);
  const key = field(page.text, 'idempotency_key');
  const res = await c.post(PATH, { _csrf: csrfOf(page.text), idempotency_key: key, action: 'review', ...answers });
  return { res, key, csrf: csrfOf(page.text) };
}
async function buy(c, answers) {
  const r = await review(c, answers);
  assert.equal(r.res.status, 200, r.res.text.slice(0, 400));
  const res = await c.post(PATH, { _csrf: r.csrf, idempotency_key: r.key, action: 'buy', ...answers });
  return { res, key: r.key, csrf: r.csrf };
}
async function payBySimulatedCheckout(c, location) {
  const page = await c.get(location);
  assert.equal(page.status, 200);
  assert.match(page.text, /SIMULATED PAYMENT/);
  return c.post(location, { _csrf: csrfOf(page.text), action: 'pay' });
}

// A provider event, signed with the test secret, as the provider would send it.
let appClock = null; // the clock the app under test runs on
function signed(event, { secret = SECRET, at = appClock ? appClock.at : Date.now() } = {}) {
  const raw = JSON.stringify(event);
  const t = Math.floor(at / 1000);
  return { raw, header: `t=${t},v1=${signature.signPayload(secret, t, raw)}` };
}
function sessionEvent(order, checkoutId, overrides = {}, { type = 'checkout.session.completed', id } = {}) {
  return { id: id || `evt_test_${crypto.randomBytes(6).toString('hex')}`, type, livemode: false, data: { object: { id: `cs_test_${crypto.randomBytes(6).toString('hex')}`, object: 'checkout.session', mode: 'payment', payment_status: 'paid', amount_total: 4900, currency: 'usd', payment_intent: `pi_test_${crypto.randomBytes(6).toString('hex')}`, metadata: { product: 'ai_blueprint', offer: OFFER.id, order_ref: order, checkout_id: checkoutId }, ...overrides } } };
}
const postEvent = (c, event, opts) => { const s = signed(event, opts); return c.send('POST', '/api/v1/billing/webhook', { raw: s.raw, headers: { 'stripe-signature': (opts && opts.header) || s.header } }); };
const openCheckoutId = async (db, ref) => (await get(db, "SELECT checkout_id FROM business_blueprint_checkouts WHERE reference = ? AND state = 'open' ORDER BY created_at DESC LIMIT 1", [ref]))?.checkout_id;

// Follow-up work (the engine draft, alerts) runs just after the webhook answers. Wait for it, up to two seconds.
async function waitFor(check) { for (let i = 0; i < 100; i += 1) { if (await check()) return true; await new Promise((resolve) => setTimeout(resolve, 20)); } return false; }

// Completes every section of a saved Blueprint, as the founder would.
function finished(draft, note) {
  const out = { ...draft };
  for (const [name] of doc.SECTIONS) out[name] = String(out[name]).replace(/\[\[FOUNDER:[^\]]*\]\]/g, `${note} (${name}).`);
  return out;
}

function unzip(buffer) {
  const files = {};
  let offset = 0;
  while (buffer.readUInt32LE(offset) === 0x04034b50) {
    const crc = buffer.readUInt32LE(offset + 14); const packed = buffer.readUInt32LE(offset + 18); const size = buffer.readUInt32LE(offset + 22);
    const nameLength = buffer.readUInt16LE(offset + 26); const extra = buffer.readUInt16LE(offset + 28);
    const name = buffer.slice(offset + 30, offset + 30 + nameLength).toString('utf8');
    const data = zlib.inflateRawSync(buffer.slice(offset + 30 + nameLength + extra, offset + 30 + nameLength + extra + packed));
    assert.equal(data.length, size, `${name} size`); assert.equal(crc32(data), crc, `${name} checksum`);
    files[name] = data; offset += 30 + nameLength + extra + packed;
  }
  assert.equal(buffer.readUInt32LE(buffer.length - 22), 0x06054b50, 'end of central directory');
  return files;
}
function pdfIsWellFormed(buffer) {
  const text = buffer.toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  const xref = Number(/startxref\n(\d+)/.exec(text)[1]);
  assert.equal(text.slice(xref, xref + 4), 'xref');
  for (const [, at] of text.matchAll(/(\d{10}) 00000 n /g)) assert.match(text.slice(Number(at), Number(at) + 12), /^\d+ 0 obj/);
}

(async () => {
  // =====================================================================================================================
  await test('the offer: $49 USD, one-time, is shown before the first question, and nothing claims it is free', async () => {
    const db = await freshDb();
    const app = await startApp({ db });
    const page = await client(app.base).get(PATH);
    assert.equal(page.status, 200);
    const html = page.text;
    assert.match(html, /Where could AI and automation create the most value in your business\?/);
    assert.match(html, /Start my assessment/);
    const price = html.indexOf('$49 USD · One-time payment');
    assert.ok(price > 0 && price < html.indexOf('<fieldset'), 'the price comes before the first question');
    assert.ok(!/free early access|early access|no payment|nothing to pay|\bbeta\b|pilot/i.test(html.replace(/<[^>]+>/g, ' ')), 'no free, beta or pilot claim about the product');
    assert.match(html, /Nothing is charged at this step/);
    // Every answer the server reads has a question on the page, and the page works as one form without its script.
    const task = ['description', 'type', 'example', 'frequency', 'people', 'hours', 'hours_basis', 'hourly_cost', 'handoffs', 'problems', 'system'];
    const names = ['company_name', 'business', 'customers', 'industry', 'people', 'region', 'goals', 'constraints', 'forbidden', 'technical', 'tools', 'other_tools', 'software_spend', 'budget', 'data', 'tried', 'email', 'followup', ...[1, 2, 3].flatMap((n) => task.map((name) => `w${n}_${name}`))];
    for (const name of names) assert.ok(html.includes(` name="${name}"`), `a question for ${name}`);
    assert.ok(!/<fieldset[^>]*data-bp-step[^>]*hidden/.test(html), 'no step is hidden before the script runs');
    assert.ok(!/<button[^>]*data-bp-submit[^>]*hidden/.test(html), 'the submit button shows without the script');
    assert.equal(page.headers['cache-control'], 'no-store');
    assert.ok(!page.headers['x-robots-tag'], 'the offer page may be indexed');
    for (const shown of [html, (await client(app.base).get(`${PATH}/examples`)).text]) assert.equal((shown.match(/<footer class="home-footer"/g) || []).length, 1, 'one site footer');
    await app.close();
  });

  await test('with the Blueprint switch off, the earlier free page is served and Blueprint routes do not exist', async () => {
    const db = await freshDb();
    const app = await startApp({ db, env: { ...ON, BUSINESS_BLUEPRINT: '' } });
    const c = client(app.base);
    const page = await c.get(PATH);
    assert.equal(page.status, 200);
    assert.ok(!/\$49/.test(page.text), 'no price on the free page');
    assert.match(page.text, /<footer class="home-footer"/, 'the free page has the site footer');
    assert.equal((await c.get(`${PATH}/order/BA-00000000`)).status, 404);
    assert.equal(checkoutMode({}).mode, 'unavailable', 'no checkout with no settings');
    assert.equal(checkoutMode({ ...ON, NODE_ENV: 'production' }).mode, 'unavailable', 'simulated payments refuse production');
    assert.equal(checkoutMode({ ...ON, LIVE_BILLING: '1' }).mode, 'unavailable', 'simulated payments refuse live billing, and live billing needs every Stripe setting');
    await app.close();
  });

  await test('the questionnaire: errors keep the answers, edit goes back, review shows a descriptive free preview, and nothing is stored', async () => {
    const db = await freshDb();
    const app = await startApp({ db });
    const c = client(app.base);
    const bad = await review(c, { ...HARBOR, people: 'many', w1_description: '' });
    assert.equal(bad.res.status, 422);
    assert.match(bad.res.text, /Please give a whole number|number/);
    assert.match(bad.res.text, /Sells homewares online/, 'answers kept');
    const ok = await review(c, HARBOR);
    assert.equal(ok.res.status, 200);
    assert.match(ok.res.text, /About <strong>10 hours a week<\/strong>/);
    assert.match(ok.res.text, /\$1,213 a month/, '10 h a week × 52 / 12 × $28');
    assert.match(ok.res.text, /time value, not cash/);
    assert.match(ok.res.text, /Buy my Blueprint — \$49/);
    const rule = ok.res.text.indexOf('the sale is final');
    assert.ok(rule > 0 && rule < ok.res.text.indexOf('Buy my Blueprint — $49'), 'the refund rule comes before the buy button');
    assert.match(ok.res.text, /href="\/terms#blueprint-refunds"/);
    const terms = fs.readFileSync(path.join(__dirname, '..', 'views', 'terms.ejs'), 'utf8');
    assert.match(terms, /id="blueprint-refunds"[\s\S]{0,400}the sale is final/, 'the terms say the same');
    assert.match(terms, /7-day refund below does not apply to the Blueprint/);
    assert.ok(!/configure existing|recommended path|\bvendor\b/i.test(ok.res.text.split('What the $49 Blueprint adds')[0]), 'the preview makes no recommendation');
    const edit = await c.post(PATH, { _csrf: ok.csrf, idempotency_key: ok.key, action: 'edit', ...HARBOR });
    assert.equal(edit.status, 200);
    assert.match(edit.text, /data-bp-form/);
    assert.match(edit.text, /Answering where-is-my-order emails/);
    assert.equal((await get(db, 'SELECT COUNT(*) AS n FROM business_blueprint_orders')).n, 0, 'reviewing stores nothing');
    const wrong = await c.post(PATH, { _csrf: 'forged', idempotency_key: ok.key, action: 'buy', ...HARBOR });
    assert.equal(wrong.status, 403);
    await app.close();
  });

  await test('before any charge: out-of-scope, too little to work with, no checkout and a full queue are refused, and nothing is stored', async () => {
    const db = await freshDb();
    const app = await startApp({ db });
    const c = client(app.base);
    const medical = await buy(c, { ...HARBOR, goals: 'Tell patients which medication dosage to take' });
    assert.match(medical.res.text, /can(&#39;|')t prepare a Blueprint for this request, because it asks for medical advice/);
    assert.match(medical.res.text, /not been charged/);
    const thin = await review(c, { ...HARBOR, w1_example: 'Yesterday, a lot.' });
    const thinBuy = await c.post(PATH, { _csrf: thin.csrf, idempotency_key: thin.key, action: 'buy', ...HARBOR, w1_example: 'Yesterday, a lot.' });
    assert.equal(thinBuy.status, 422);
    assert.match(thinBuy.text, /something real to work from/);
    assert.equal((await get(db, 'SELECT COUNT(*) AS n FROM business_blueprint_orders')).n, 0);
    await app.close();

    const noPay = await startApp({ db, env: { ...ON, BUSINESS_BLUEPRINT_SIMULATED_PAYMENTS: '' } });
    const d = client(noPay.base);
    const unavailable = await buy(d, HARBOR);
    assert.equal(unavailable.res.status, 503);
    assert.match(unavailable.res.text, /Payments are not available right now/);
    assert.ok(!/Buy my Blueprint/.test(unavailable.res.text), 'no buy button while checkout is unavailable');
    assert.equal((await get(db, 'SELECT COUNT(*) AS n FROM business_blueprint_orders')).n, 0);
    await noPay.close();

    const full = await startApp({ db, env: { ...ON, BUSINESS_BETA_MAX_OPEN: '1' } });
    const late = client(full.base);
    const opened = await review(late, PINECREST); // this customer opened the form while a place was still free
    const first = await buy(client(full.base), HARBOR);
    assert.equal(first.res.status, 303, 'the first order takes the one place');
    const second = await late.post(PATH, { _csrf: opened.csrf, idempotency_key: opened.key, action: 'buy', ...PINECREST });
    assert.match(second.text, /fully booked/);
    assert.match(second.text, /not been charged|Nothing was stored/);
    assert.equal((await get(db, 'SELECT COUNT(*) AS n FROM business_blueprint_orders')).n, 1, 'a reservation counts against capacity');
    assert.match((await client(full.base).get(PATH)).text, /fully booked/);
    await full.close();
  });

  // =====================================================================================================================
  const db = await freshDb();
  const box = mailbox();
  const clock = { at: Date.parse('2027-02-01T09:00:00Z') };
  appClock = clock;
  let app = await startApp({ db, clock, box });
  const harbor = client(app.base);
  let harborRef; let harborLocation;

  await test('buying stores one order, reserves a place, alerts the founder once, and opens the simulated checkout', async () => {
    const order = await buy(harbor, HARBOR);
    assert.equal(order.res.status, 303);
    harborLocation = order.res.headers.location;
    assert.match(harborLocation, /^\/business-assessment\/checkout\/simulated\/co_[0-9a-f]{24}$/);
    const row = await get(db, 'SELECT * FROM business_blueprint_orders');
    harborRef = row.reference;
    assert.equal(row.amount_cents, 4900);
    assert.equal(row.currency, 'usd');
    assert.equal(row.offer, 'blueprint_49_v1');
    assert.equal(row.state, 'awaiting_payment');
    assert.equal(row.reserved_until, new Date(clock.at + 60 * 60000).toISOString());
    assert.ok(!(await get(db, 'SELECT 1 FROM business_beta_requests WHERE reference = ?', [harborRef])), 'no founder request before payment');
    assert.ok(harbor.jar.has(`ba_order_${harborRef}`), 'the customer holds the private access cookie');
    assert.ok(!row.intake_json.includes('access'), 'the access token is not stored, only its hash');
    // The same form sent again (a double click, or a retry) does not make a second order.
    const again = await harbor.post(PATH, { _csrf: order.csrf, idempotency_key: order.key, action: 'buy', ...HARBOR });
    assert.equal(again.status, 303);
    assert.equal((await get(db, 'SELECT COUNT(*) AS n FROM business_blueprint_orders')).n, 1);
    await new Promise((resolve) => setTimeout(resolve, 50));
    const submitted = box.sent.filter((m) => /submitted/.test(m.subject));
    assert.equal(submitted.length, 1, 'one submitted alert');
    assert.equal(submitted[0].to, 'mencke@gmail.com');
    assert.ok(submitted[0].text.includes(`http://founder.example.test/admin/assessments/${harborRef}`), 'an authenticated deep link');
    assert.ok(!/homewares|owner\.harbor|where-is-my-order/i.test(JSON.stringify(submitted[0])), 'no customer content in the alert');
  });

  await test("another customer cannot see the order, its checkout or its downloads, and payment is not taken from a redirect", async () => {
    const stranger = client(app.base);
    assert.equal((await stranger.get(`${PATH}/order/${harborRef}`)).status, 404);
    assert.equal((await stranger.get(harborLocation)).status, 404);
    assert.equal((await stranger.get(`${PATH}/order/${harborRef}?access=wrong`)).status, 404);
    assert.equal((await stranger.get(`${PATH}/order/${harborRef}/blueprint.pdf`)).status, 404);
    const back = await harbor.get(`${PATH}/order/${harborRef}?returned=1`);
    assert.equal(back.status, 200);
    assert.match(back.text, /We(&#39;|')re confirming your payment/);
    assert.equal((await get(db, 'SELECT payment_state FROM business_blueprint_orders WHERE reference = ?', [harborRef])).payment_state, 'pending', 'returning from checkout pays nothing');
  });

  await test('the webhook refuses forged, stale and live-mode events, and mismatched payments grant nothing', async () => {
    const checkoutId = await openCheckoutId(db, harborRef);
    const ok = sessionEvent(harborRef, checkoutId);
    assert.equal((await postEvent(harbor, ok, { secret: 'whsec_wrong' })).status, 400, 'wrong secret');
    assert.equal((await postEvent(harbor, ok, { header: 't=1,v1=00' })).status, 400, 'garbage signature');
    assert.equal((await postEvent(harbor, ok, { at: clock.at - 10 * 60000 })).status, 400, 'a replay outside five minutes');
    assert.equal((await postEvent(harbor, { ...sessionEvent(harborRef, checkoutId), livemode: true })).status, 409, 'a live event while live billing is off');
    for (const [overrides, why] of [[{ amount_total: 49900 }, 'amount 49900'], [{ currency: 'eur' }, 'currency eur'], [{ metadata: { product: 'ai_blueprint', offer: 'premium_499', order_ref: harborRef, checkout_id: checkoutId } }, 'offer'], [{ metadata: { product: 'ai_blueprint', offer: OFFER.id, order_ref: harborRef, checkout_id: 'co_forged' } }, 'checkout'], [{ mode: 'subscription' }, 'mode subscription']]) {
      const res = await postEvent(harbor, sessionEvent(harborRef, checkoutId, overrides));
      assert.equal(res.status, 200); assert.equal(JSON.parse(res.text).outcome, 'mismatch', why);
    }
    assert.equal(JSON.parse((await postEvent(harbor, sessionEvent('BA-FFFFFFFF', checkoutId))).text).outcome, 'unknown_order');
    const row = await get(db, 'SELECT state, payment_state, request_id FROM business_blueprint_orders WHERE reference = ?', [harborRef]);
    assert.deepEqual([row.state, row.payment_state, row.request_id], ['awaiting_payment', 'pending', null], 'still unpaid');
    assert.ok(!(await get(db, 'SELECT 1 FROM business_beta_requests WHERE reference = ?', [harborRef])));
    await waitFor(() => box.sent.some((m) => /Payment problem/.test(m.subject)));
    const problem = box.sent.filter((m) => /Payment problem/.test(m.subject));
    assert.equal(problem.length, 1, 'one payment-problem alert for this order, not one per event');
    assert.match(problem[0].text, /amount 49900/);
    const unsigned = await harbor.send('POST', '/api/v1/billing/webhook', { raw: JSON.stringify(ok) });
    assert.equal(unsigned.status, 400, 'no signature header');
  });

  await test('a verified payment creates the founder request, runs the engine draft without a model, and alerts once; a replay changes nothing', async () => {
    const paid = await payBySimulatedCheckout(harbor, harborLocation);
    assert.equal(paid.status, 303);
    const row = await get(db, 'SELECT * FROM business_blueprint_orders WHERE reference = ?', [harborRef]);
    assert.deepEqual([row.state, row.payment_state, row.paid_late], ['paid', 'paid', 0]);
    assert.equal(row.reserved_until, null, 'the reservation became a place in the queue');
    const request = await get(db, 'SELECT * FROM business_beta_requests WHERE reference = ?', [harborRef]);
    assert.equal(request.status, 'received');
    assert.equal(request.id, row.request_id);
    assert.equal(row.engine_status, 'complete');
    const engine = JSON.parse(row.engine_json);
    assert.equal(engine.kind, 'blueprint');
    assert.match(engine.executive_summary, /Verified prices in this report: 0/);
    assert.match(engine.investment, /Recurring cost: unknown; no vendor price is verified/);
    assert.ok(doc.problems(engine).length > 0, 'the engine draft cannot be approved as it is');
    const paidAlerts = box.sent.filter((m) => /is PAID/.test(m.subject));
    assert.equal(paidAlerts.length, 1);
    assert.match(paidAlerts[0].text, /engine draft is ready/);
    // The same event again (a provider retry) is recorded once.
    const event = await get(db, "SELECT external_event_id FROM business_blueprint_payment_events WHERE outcome = 'paid'");
    const again = orders.simulatedEvent(row, (await get(db, "SELECT checkout_id FROM business_blueprint_checkouts WHERE state = 'paid'")).checkout_id, { env: ON });
    again.event.id = event.external_event_id;
    const raw = JSON.stringify(again.event); const t = Math.floor(clock.at / 1000);
    const replay = await harbor.send('POST', '/api/v1/billing/webhook', { raw, headers: { 'stripe-signature': `t=${t},v1=${signature.signPayload(SECRET, t, raw)}` } });
    assert.equal(JSON.parse(replay.text).outcome, 'duplicate');
    assert.equal((await get(db, 'SELECT COUNT(*) AS n FROM business_beta_requests')).n, 1);
    assert.equal(box.sent.filter((m) => /is PAID/.test(m.subject)).length, 1, 'no second paid alert');
    const page = await harbor.get(`${PATH}/order/${harborRef}`);
    assert.match(page.text, /Your payment is confirmed/);
    assert.ok(!/blueprint\.pdf|toolkit\.zip/.test(page.text), 'payment alone shows no Blueprint');
    assert.equal((await harbor.get(`${PATH}/order/${harborRef}/blueprint.pdf`)).status, 404, 'and serves none');
  });

  await test('a second payment for a paid order is never a second order: the founder is told to refund it', async () => {
    const order = await get(db, 'SELECT * FROM business_blueprint_orders WHERE reference = ?', [harborRef]);
    const paidCheckout = (await get(db, "SELECT checkout_id FROM business_blueprint_checkouts WHERE reference = ? AND state = 'paid'", [harborRef])).checkout_id;
    const res = await postEvent(harbor, sessionEvent(harborRef, paidCheckout, { payment_intent: 'pi_test_second' }));
    assert.equal(JSON.parse(res.text).outcome, 'paid_twice');
    assert.equal((await get(db, 'SELECT payment_intent FROM business_blueprint_orders WHERE id = ?', [order.id])).payment_intent, order.payment_intent);
    assert.equal((await get(db, 'SELECT COUNT(*) AS n FROM business_beta_requests')).n, 1);
  });

  await test('the filled-in examples pass the form, show its own labels and are linked from it', async () => {
    const q = require('../services/businessBeta/blueprint/questionnaire');
    const examples = require('../services/businessBeta/blueprint/formExamples');
    const site = await startApp({ db: await freshDb(), env: ON, box: mailbox() });
    const form = (await client(site.base).get(PATH)).text;
    const page = await client(site.base).get(`${PATH}/examples`);
    assert.equal(page.status, 200); assert.match(page.text, /All four businesses are made up/); assert.ok(!/noindex/.test(page.text));
    assert.match(form, /href="\/business-assessment\/examples" target="_blank" rel="noopener"/, 'a new tab, so no answer is lost');
    assert.equal(examples.length, 4);
    const plain = (text) => text.replace(/&#39;/g, "'");
    for (const example of examples) {
      const read = q.readQuestionnaire({ ...example.answers, email: 'example@example.test' });
      assert.deepEqual(read.errors, {}, example.id); assert.deepEqual(q.conflicts(read.intake), []);
      const check = q.readiness(read.intake); assert.ok(check.in_scope && check.sufficient, example.id);
      for (const row of example.parts.flatMap((part) => part.rows)) assert.ok(plain(form).includes(row.label), `the form asks: ${row.label}`);
    }
    const off = await startApp({ db: await freshDb(), env: { ...ON, BUSINESS_BLUEPRINT: '' }, box: mailbox() });
    assert.equal((await client(off.base).get(`${PATH}/examples`)).status, 404);
    await site.close(); await off.close();
  });

  await test('the home page promotion names the price and links to the form and the examples', async () => {
    const file = path.join(root, 'views/partials/business-assessment-cta.ejs');
    const app = express(); app.engine('ejs', view.engine);
    const html = await new Promise((resolve, reject) => app.render(file, { businessBlueprintCta: true }, (err, out) => (err ? reject(err) : resolve(out))));
    assert.match(html, /\$49 USD, one-time payment/); assert.match(html, /href="\/business-assessment"/); assert.match(html, /href="\/business-assessment\/examples"/);
    assert.ok(!/\bfree assessment\b/i.test(html));
  });

  await test('home page wording test: off by default, counts only totals, and never touches the order', async () => {
    const homeText = require('../services/businessBeta/blueprint/homeText');
    const file = path.join(root, 'views/partials/business-assessment-cta.ejs');
    const TEST = { ...ON, BUSINESS_BLUEPRINT_HOME_TEST: '1' };
    assert.equal(homeText.pick({}), null); assert.equal(homeText.pick(ON), null, 'off unless switched on');
    assert.equal(homeText.pick({ BUSINESS_BLUEPRINT_HOME_TEST: '1' }), null, 'never without the Blueprint');
    assert.deepEqual([0, 1, 2].map((i) => homeText.pick(TEST, () => i).id), ['current', 'a', 'b']);
    const ejs = express(); ejs.engine('ejs', view.engine);
    const draw = (locals) => new Promise((resolve, reject) => ejs.render(file, { businessBlueprintCta: true, ...locals }, (err, out) => (err ? reject(err) : resolve(out))));
    const plain = await draw({ homeText: null });
    assert.match(plain, /Where could AI and automation/); assert.ok(!/data-home-text|from=home/.test(plain), 'untouched while off');
    for (const version of homeText.VERSIONS) {
      const html = await draw({ homeText: homeText.pick(TEST, () => homeText.VERSIONS.indexOf(version)) });
      assert.match(html, new RegExp(`data-home-text="${version.id}"`)); assert.match(html, new RegExp(`href="/business-assessment\\?from=home-${version.id}"`));
      assert.match(html, /\$49 USD, one-time payment/); assert.match(html, /Reviewed by a person before delivery/);
      if (version.title) assert.ok(html.includes(version.title) && html.includes(version.button));
      assert.ok(!/\bMCP\b|instant|guarantee/i.test(html), 'claims nothing a Blueprint does not include');
    }

    const db = await freshDb(); const site = await startApp({ db, env: TEST, box: mailbox() }); const c = client(site.base);
    const hit = (query, headers) => c.send('POST', `${PATH}/home-text?${query}`, { headers });
    assert.equal((await hit('version=a&event=seen')).status, 204); assert.equal((await hit('version=a&event=seen')).status, 204); assert.equal((await hit('version=a&event=click')).status, 204);
    for (const bad of ['version=zzz&event=seen', 'version=a&event=order', 'version=a&event=paid', 'version=a&version=b&event=seen', '']) assert.equal((await hit(bad)).status, 400, bad);
    assert.equal((await hit('version=a&event=seen', { 'sec-fetch-site': 'cross-site' })).status, 400, 'other sites cannot count');

    const page = await c.get(`${PATH}?from=home-a`);
    assert.equal(field(page.text, 'home_text'), 'a'); assert.equal(page.text.replace(/<input type="hidden" name="home_text" value="a" \/>/, '').replace(/value="[^"]*"/g, ''), (await c.get(PATH)).text.replace(/value="[^"]*"/g, ''), 'the offer page itself is the same');
    assert.equal(field((await c.get(`${PATH}?from=home-%22%3E%3Cscript%3E`)).text, 'home_text'), '', 'an unknown version is ignored');
    const { res } = await buy(c, { ...HARBOR, home_text: 'a' });
    assert.equal(res.status, 303);
    const order = await get(db, 'SELECT * FROM business_blueprint_orders');
    assert.ok(!/home_text/.test(JSON.stringify(order)), 'the version is not stored with the order');
    const a = (await homeText.results(db, TEST)).versions.find((v) => v.id === 'a');
    assert.deepEqual([a.seen, a.click, a.order, a.rate], [2, 1, 1, '50.0%']);
    const admin = await client(site.base, { user: 'founder' }).get(BASE);
    assert.match(admin.text, /Home page wording test/); assert.match(admin.text, /Too early to pick a winner/);
    await site.close();

    const off = await startApp({ db: await freshDb(), box: mailbox() }); const o = client(off.base);
    assert.equal((await o.send('POST', `${PATH}/home-text?version=a&event=seen`)).status, 404);
    assert.equal(field((await o.get(`${PATH}?from=home-a`)).text, 'home_text'), '');
    assert.ok(!/Home page wording test/.test((await client(off.base, { user: 'founder' }).get(BASE)).text));
    await off.close();
  });

  await test('the draft covers only the work the customer described; engine guesses stay in the internal notes', async () => {
    const { runAssessment } = require('../services/assessmentEngine/pipeline');
    const { loadConfig } = require('../services/assessmentEngine/config');
    const q = require('../services/businessBeta/blueprint/questionnaire');
    const draftOf = (answers) => { const read = q.readQuestionnaire(answers); assert.deepEqual(read.errors, {}); return doc.fromEngine(runAssessment(q.engineInput(read.intake, 'BA-TEST'), { config: loadConfig({}) }), read.intake); };
    const own = { company_name: 'Fictional Civic Desk', business: 'IT services', customers: 'Public offices', industry: 'saas', people: '100', region: 'EU', goals: 'Accept work requests in one place', technical: 'engineering', w1_type: 'other', w1_description: 'An intake form for work requests', w1_example: 'Last week three requests arrived on paper and one was lost for two days.', w1_frequency: 'daily', w1_hours: '20', w1_hours_basis: 'total', w1_hourly_cost: '30', email: 'a@example.test' };
    const custom = draftOf(own);
    const customer = doc.SECTIONS.map(([name]) => custom[name]).join('\n');
    assert.ok(!/stripe|corpusiq|github|repository|wiki|saas business/i.test(customer), 'nothing the customer did not mention');
    assert.match(custom.opportunities, /1\. An intake form for work requests[\s\S]*Last week three requests[\s\S]*about 20 hours a week \(about 87 a month\)/);
    assert.match(custom.investment, /\$2,600 a month/, '20 h a week × $30 × 52 / 12');
    assert.match(custom.internal_notes, /left out: .*plan/i);
    assert.equal(doc.problems(custom).length, doc.SECTIONS.length, 'nothing the engine did not assess can be approved unwritten');
    // Two tasks of one kind: the engine reads the first, and the second still reaches the founder.
    const twice = draftOf({ ...PINECREST, w2_type: 'supplier-bills', w2_description: 'Chasing missing bills by phone' });
    assert.match(twice.opportunities, /1\. [\s\S]*2\. Chasing missing bills by phone/);
    // A task the engine knows keeps its analysis and its stored sources.
    const known = draftOf(PINECREST);
    assert.match(known.stack_and_tools, /\| Path \| Status \| Why \|/);
    assert.match(known.sources_and_unknowns, /https:/);
    // The customer reads their own words, never the engine's titles, ids or form-completeness scores.
    const titles = require('../services/assessmentEngine/data/taxonomy.json').opportunities.map((item) => item.title);
    assert.ok(q.WORKFLOW_TYPES.every(([, name]) => !titles.includes(name)), 'every task choice has a plain name');
    const pottery = draftOf({ ...TWO_OAKS, w1_hourly_cost: '' });
    for (const text of [known, pottery].map((draft) => doc.SECTIONS.map(([name]) => draft[name]).join('\n'))) assert.ok(!/inventory-count|supplier-bills|writing stock from an agent|let a person post them|\d of 3/.test(text));
    assert.match(pottery.investment, /none, so the first step must work without new spending[\s\S]*Task 1: Counting clay and glaze stock\n- Staff time today: about 1 hour a month[\s\S]*because you did not give the hourly cost/);
    assert.match(pottery.measurement, /three rounds the new way/); assert.ok(!/week/.test(pottery.measurement));
    assert.match(known.measurement, /four weeks \(for work that is not weekly, three rounds the new way\)/);
  });

  await test('the AI draft: off by default, sends no identity, keeps invented claims from approval, and never replaces the founder', async () => {
    const ai = require('../services/businessBeta/blueprint/aiDraft');
    const AI_ON = { ...ON, BUSINESS_BLUEPRINT_AI: ai.MODEL, ASSESSMENT_ALLOW_MODEL_SPEND: '1', OPENAI_API_KEY: 'test-only' };
    for (const env of [ON, { ...AI_ON, BUSINESS_BLUEPRINT_AI: '1' }, { ...AI_ON, ASSESSMENT_ALLOW_MODEL_SPEND: '' }, { ...AI_ON, OPENAI_API_KEY: '' }]) assert.equal(ai.enabled(env), false);
    const long = 'Task 1: put one shared form in front of every request, and have one person read it each morning.';
    const answer = { opportunities: `${long}\nThis saves 40% of the time.`, stack_and_tools: `${long}\nThe tool costs $12 a month, see https://vendor.example/pricing.`, roadmap: `Days 1–30\n- ${long}\nDays 31–60\n- Review it.\nDays 61–90\n- Decide.`, playbooks: `${long}\nIt takes 10 hours a week today, and would take 3 hours a week. [[FOUNDER: x]]`, decision: 'Start with one shared form for Task 1.\nIt is where requests get lost.\nDo not buy software yet.', readiness: long, setup_effort: `${long} About two days, a rough estimate.`, targets: `- ${long}` };
    const calls = []; let mode = 'ok'; let release = null;
    const aiFetch = async (url, options) => {
      calls.push({ url, body: options.body, headers: options.headers });
      if (mode === 'hold') await new Promise((resolve) => { release = resolve; });
      if (mode === 'down') return { ok: false, status: 503, json: async () => ({ error: { message: 'secret provider text' } }) };
      return { ok: true, status: 200, json: async () => ({ model: ai.MODEL, usage: { prompt_tokens: 1200, completion_tokens: 800 }, choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(answer) } }] }) };
    };
    const aiDb = await freshDb();
    const setup = await startApp({ db: aiDb, env: AI_ON, box: mailbox(), aiFetch });
    const order = async (answers) => {
      const c = client(setup.base);
      const page = await c.get(PATH);
      const notice = field(page.text, 'ai_notice');
      const { res } = await buy(c, { ...answers, ...(answers.ai_notice === '' ? {} : { ai_notice: notice }) });
      await payBySimulatedCheckout(c, res.headers.location);
      return { page, notice, ref: (await get(aiDb, 'SELECT reference FROM business_blueprint_orders ORDER BY id DESC LIMIT 1')).reference };
    };
    const rowOf = (ref) => get(aiDb, 'SELECT * FROM business_blueprint_ai_drafts WHERE reference = ?', [ref]);

    const first = await order(HARBOR);
    assert.equal(first.notice, ai.NOTICE);
    assert.match(first.page.text, /your answers go to OpenAI/);
    assert.ok(await waitFor(async () => (await rowOf(first.ref))?.state === 'complete'));
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.openai.com/v1/chat/completions');
    for (const secret of [HARBOR.email, HARBOR.company_name, first.ref, 'example.test']) assert.ok(!calls[0].body.includes(secret), `not sent: ${secret}`);
    assert.equal(JSON.parse(calls[0].body).store, false);

    const draft = JSON.parse((await rowOf(first.ref)).content_json);
    for (const [name, claim] of [['opportunities', 'saves 40%'], ['stack_and_tools', '$12 a month'], ['playbooks', '3 hours a week']]) assert.match(draft[name], new RegExp(`\\[\\[FOUNDER: the AI wrote something here that needs a source[^\\]]*${claim.replace('$', '\\$')}`), `${name}: flagged`);
    assert.match(draft.investment, /\$1,213/, 'the figures stay the engine\'s');
    assert.match(draft.executive_summary, /Do not buy software yet\.$/);
    assert.ok(!doc.MARKER.test(draft.executive_summary + draft.readiness + draft.investment + draft.roadmap), 'clean sections are complete');
    assert.match(draft.sources_and_unknowns, /\[\[FOUNDER: the AI looked nothing up/);
    assert.ok(!/https:|Sources used/.test(draft.sources_and_unknowns), 'no stored source stands behind advice that never used it');

    const boss = client(setup.base, { user: 'founder' });
    const url = `${BASE}/${first.ref}`;
    const page = await boss.get(url);
    assert.match(page.text, /ready for your review/);
    const csrf = csrfOf(page.text);
    await boss.post(url, { _csrf: csrf, do: 'accept' });
    assert.match((await boss.get(url)).text, /An AI wrote this first draft/);
    const send = (content) => ({ ...Object.fromEntries(doc.SECTIONS.map(([name]) => [name, content[name]])), internal_notes: '' });
    await boss.post(url, { _csrf: csrf, do: 'save', based_on: '', ...send(draft) });
    const v1 = field((await boss.get(url)).text, 'version');
    assert.match((await boss.post(url, { _csrf: csrf, do: 'approve', version: v1, read_all: 'yes' })).text, /Not ready to approve yet/);
    await boss.post(url, { _csrf: csrf, do: 'save', based_on: v1, ...send(finished(draft, 'Checked')) });
    const v2 = field((await boss.get(url)).text, 'version');
    const unread = await boss.post(url, { _csrf: csrf, do: 'approve', version: v2 });
    await assert.rejects(require('../services/businessBeta/store').approve(aiDb, first.ref, { version: Number(v2), recipient: HARBOR.email, by: 'Founder' }), /--read-all/, 'the command line asks too');
    assert.equal(unread.status, 409); assert.match(unread.text, /read and checked every section/);
    assert.equal((await boss.post(url, { _csrf: csrf, do: 'approve', version: v2, read_all: 'yes' })).status, 303);
    assert.equal((await boss.post(url, { _csrf: csrf, do: 'ai_draft' })).status, 409, 'a finished draft is not bought again');
    assert.equal(calls.length, 1);

    // An order from a page without the notice is never sent.
    const quiet = await order({ ...PINECREST, ai_notice: '' });
    assert.ok(await waitFor(async () => (await get(aiDb, 'SELECT engine_status FROM business_blueprint_orders WHERE reference = ?', [quiet.ref])).engine_status === 'complete'));
    assert.deepEqual(await ai.writeDraft(aiDb, quiet.ref, { env: AI_ON, fetchImpl: aiFetch }), { status: 'skipped' });
    assert.match((await boss.get(`${BASE}/${quiet.ref}`)).text, /before customers were told about AI drafts/);
    assert.equal(calls.length, 1);

    // A provider failure keeps the engine draft, says why without the provider's text, and stops after three tries.
    mode = 'down';
    const broken = await order(TWO_OAKS);
    assert.ok(await waitFor(async () => (await rowOf(broken.ref))?.state === 'failed'));
    const failed = await boss.get(`${BASE}/${broken.ref}`);
    assert.match(failed.text, /status 503/); assert.ok(!/secret provider text/.test(failed.text)); assert.match(failed.text, /Try the AI draft again/);
    for (let i = 0; i < 4; i += 1) await ai.writeDraft(aiDb, broken.ref, { env: AI_ON, fetchImpl: aiFetch });
    assert.equal((await rowOf(broken.ref)).attempts, ai.MAX_ATTEMPTS);
    assert.equal(calls.length, 1 + ai.MAX_ATTEMPTS);

    // The findings of the independent review.
    const flagged = (text) => /FOUNDER/.test(ai.checkLines(text, { week: [10, 8], month: [43] }));
    for (const text of ['It costs 30 €.', 'About 30$.', '20 CHF', '20 bucks', '15 percentage points', 'twenty percent', 'This cuts time by half.', 'See zapier.com/pricing.', '9 hours weekly', '9h a week', 'nine hours a week', '6 hours of work per week', '90 minutes a day', '10 hours a day', 'Every week it takes 6 hours.']) assert.ok(flagged(text), text);
    for (const text of ['You told us 10 hours a week.', '43 hours a month', 'Setup takes about 6 hours, a rough estimate.', 'Double-check the total each day.', 'Count open requests each week.', 'Days 1–30', 'Export orders.csv every week.']) assert.ok(!flagged(text), text);
    const claims = (text, said) => /FOUNDER/.test(ai.checkLines(text, { week: [], said }));
    assert.ok(!claims('A spreadsheet app you already use, if you already know one.', 'on paper'));
    assert.ok(!/FOUNDER/.test(ai.checkLines('You told us last month took about an hour.', { week: [0.25], month: [1] })), 'the customer said an hour a month');
    assert.ok(/FOUNDER/.test(ai.checkLines('This takes an hour a week.', { week: [10], month: [43] })));
    assert.equal(ai.modelOf({ BUSINESS_BLUEPRINT_AI: 'gpt-6.2-sol' }), 'gpt-6.2-sol'); assert.equal(ai.modelOf({ BUSINESS_BLUEPRINT_AI: 'gpt-6' }), null);
    assert.ok(claims('What they have: paper requests plus a shared spreadsheet.', 'requests arrive on paper'));
    assert.ok(!claims('You already use a shared spreadsheet.', 'done in a spreadsheet'), 'the customer said so');
    assert.ok(!claims('Check whether you already have a shared spreadsheet.', 'on paper') && !claims('Set up one shared spreadsheet.', 'on paper'), 'advice is not a claim');
    assert.equal(ai.checkLines('Form → list, ≤ two non\u2011urgent', { week: [] }), 'Form -> list, at most  two non-urgent');
    const intakeOf = (company, goals) => ai.modelInput({ company_name: company, goals, forbidden: [], tools: [], workflows: [] }).goal;
    assert.equal(intakeOf('Harbor Lane Goods Ltd', 'Harbor Lane Goods and harborlanegoods.com should grow'), 'the business and the business should grow');
    assert.equal(intakeOf('JB', 'JB needs jobs'), 'the business needs jobs');
    assert.equal(intakeOf('Ink', 'We think ink matters at Ink'), 'We think ink matters at the business');

    // A rolled-back transaction on the same connection undoes neither the claim nor the finished draft.
    const { transaction } = require('../services/businessBeta/db');
    const rollback = () => transaction(aiDb, async () => { await new Promise((resolve) => setTimeout(resolve, 15)); throw new Error('refused'); }).catch(() => {});
    mode = 'ok';
    const paidBefore = calls.length;
    await run(aiDb, 'DELETE FROM business_blueprint_ai_drafts WHERE reference = ?', [broken.ref]);
    const undone = rollback();
    const outcome = ai.writeDraft(aiDb, broken.ref, { env: AI_ON, fetchImpl: async (...args) => { const answered = await aiFetch(...args); rollback(); return answered; } });
    await undone; assert.deepEqual(await outcome, { status: 'complete' });
    assert.equal((await rowOf(broken.ref)).state, 'complete');
    assert.deepEqual(await ai.writeDraft(aiDb, broken.ref, { env: AI_ON, fetchImpl: aiFetch }), { status: 'skipped' });
    assert.equal(calls.length, paidBefore + 1);
    // Content removed just before the claim: the order is read again inside it, and nothing is sent.
    await run(aiDb, 'DELETE FROM business_blueprint_ai_drafts WHERE reference = ?', [broken.ref]);
    const kept = (await get(aiDb, 'SELECT intake_json FROM business_blueprint_orders WHERE reference = ?', [broken.ref])).intake_json;
    const removing = transaction(aiDb, () => run(aiDb, 'UPDATE business_blueprint_orders SET intake_json = NULL WHERE reference = ?', [broken.ref]));
    assert.deepEqual(await ai.writeDraft(aiDb, broken.ref, { env: AI_ON, fetchImpl: aiFetch }), { status: 'skipped' });
    await removing;
    assert.equal(await rowOf(broken.ref), null); assert.equal(calls.length, paidBefore + 1);
    await run(aiDb, 'UPDATE business_blueprint_orders SET intake_json = ? WHERE reference = ?', [kept, broken.ref]);

    // Two callers at once pay once, and an order deleted while the AI is writing keeps nothing.
    mode = 'hold';
    await run(aiDb, 'DELETE FROM business_blueprint_ai_drafts WHERE reference = ?', [broken.ref]);
    const before = calls.length;
    const both = [ai.writeDraft(aiDb, broken.ref, { env: AI_ON, fetchImpl: aiFetch }), ai.writeDraft(aiDb, broken.ref, { env: AI_ON, fetchImpl: aiFetch })];
    assert.ok(await waitFor(() => release)); await require('../services/businessBeta/retention').deleteRequest(aiDb, broken.ref, { reason: 'customer_request', by: 'test' });
    release(); await Promise.all(both);
    assert.equal(calls.length, before + 1);
    assert.equal(await rowOf(broken.ref), null);
    await setup.close();
  });

  await test('automatic delivery: a paid order is written, checked, published and emailed with no founder step, and stops safely when it cannot be', async () => {
    const ai = require('../services/businessBeta/blueprint/aiDraft');
    const auto = require('../services/businessBeta/blueprint/autoDeliver');
    const homeText = require('../services/businessBeta/blueprint/homeText');
    const AUTO = { ...ON, BUSINESS_BLUEPRINT_AI: ai.MODEL, ASSESSMENT_ALLOW_MODEL_SPEND: '1', OPENAI_API_KEY: 'test-only', BUSINESS_BLUEPRINT_AUTO: '1', BUSINESS_BETA_MAX_OPEN: '2' };
    assert.equal(ai.automatic({ ...ON, BUSINESS_BLUEPRINT_AUTO: '1' }), false, 'never without the AI switches');
    assert.equal(ai.automatic({ ...AUTO, BUSINESS_BLUEPRINT_AUTO: '' }), false, 'off unless switched on');

    const line = 'Task 1: put one shared form in front of every request, and have one person read it each morning.';
    const answer = { opportunities: `${line}\nWhere AI fits: not yet.`, stack_and_tools: `${line}\nThe tool costs $12 a month.\nReject it if it copies data twice.`, roadmap: `Days 1–30\n- ${line}\nDays 31–60\n- Review it.\nDays 61–90\n- Decide.`, playbooks: `${line}\n1. Read the form.`, decision: 'Start with one shared form for Task 1.\nIt is where requests get lost.\nDo not buy software yet.', readiness: line, setup_effort: `${line} About two days, a rough estimate.`, targets: `- ${line}` };
    const calls = []; let mode = 'ok';
    const aiFetch = async (url, options) => {
      const body = JSON.parse(options.body); const kind = body.response_format.json_schema.name;
      calls.push({ kind, body: options.body, user: JSON.parse(body.messages[1].content), system: body.messages[0].content });
      if (mode === 'down') return { ok: false, status: 503, json: async () => ({}) };
      const fixes = mode === 'unfixed' ? [] : mode === 'lost' ? [{ field: 'stack_and_tools', line: 99, replacement: 'x' }] : [{ field: 'stack_and_tools', line: 2, replacement: '2: Check the price on its own site first.' }];
      const content = kind === 'blueprint_draft' ? answer : { deliver: mode !== 'reject', reason: '', fixes };
      return { ok: true, status: 200, json: async () => ({ usage: { prompt_tokens: 100, completion_tokens: 50 }, choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(content) } }] }) };
    };
    const autoDb = await freshDb(); const box = mailbox(); const clock = { at: Date.now() };
    const app2 = await startApp({ db: autoDb, env: AUTO, box, aiFetch, clock });
    const deps = { env: AUTO, mailer: box.mailer, aiFetch, now: () => clock.at };
    const order = async (answers) => {
      const c = client(app2.base); const page = await c.get(PATH);
      const { res } = await buy(c, { ...answers, ai_notice: field(page.text, 'ai_notice') });
      await payBySimulatedCheckout(c, res.headers.location);
      return { c, page, ref: (await get(autoDb, 'SELECT reference FROM business_blueprint_orders ORDER BY id DESC LIMIT 1')).reference };
    };
    const statusOf = async (o) => JSON.parse((await o.c.get(`${PATH}/order/${o.ref}/status`)).text).state;
    const toCustomer = (email) => box.sent.filter((m) => m.to === email);
    const idle = async () => { for (let i = 0; i < 3; i += 1) { await new Promise((r) => setTimeout(r, 30)); await auto.sweep(autoDb, deps); } };

    // From payment to the customer's hands.
    const first = await order(HARBOR);
    assert.equal(field(first.page.text, 'ai_notice'), ai.AUTO_NOTICE);
    assert.match(first.page.text, /usually within 5 minutes of payment/); assert.match(first.page.text, /No person reviews the result/);
    assert.ok(!/five business days|reviewed by a person|a person has reviewed|A person at Influzer/i.test(first.page.text), 'no promise of a review');
    assert.ok(await waitFor(async () => (await statusOf(first)) === 'ready'));
    assert.ok(await waitFor(() => toCustomer(HARBOR.email).length === 1));
    assert.deepEqual(calls.map((call) => call.kind), ['blueprint_draft', 'blueprint_check']);
    assert.ok(!/reviewer checks/.test(calls[0].system)); assert.match(calls[0].system, /No person edits it/);
    assert.deepEqual(calls[1].user.must_fix.map((item) => [item.field, item.line]), [['stack_and_tools', 2]], 'the refused line is pointed out');
    for (const call of calls) for (const secret of [HARBOR.email, HARBOR.company_name, first.ref]) assert.ok(!call.body.includes(secret), `not sent: ${secret}`);
    const mail = toCustomer(HARBOR.email)[0];
    assert.deepEqual(mail.attachments.map((file) => file.contentType), ['application/pdf', 'application/zip']);
    assert.equal(mail.replyTo, 'support@influzer.ai'); assert.match(mail.text, /No person reviewed it/); assert.ok(!/A person at Influzer/.test(mail.text));
    const page = await first.c.get(`${PATH}/order/${first.ref}`);
    assert.match(page.text, /Your Blueprint is ready/); assert.match(page.text, /We emailed it to you/);
    // An hour later, so a file stamped with the time of the download would differ.
    const RealDate = Date;
    global.Date = class extends RealDate { constructor(...args) { if (args.length) super(...args); else super(RealDate.now() + 3600e3); } };
    let pdf; let toolkit;
    try {
      pdf = await first.c.get(`${PATH}/order/${first.ref}/blueprint.pdf`);
      toolkit = await first.c.get(`${PATH}/order/${first.ref}/toolkit.zip`);
    } finally { global.Date = RealDate; }
    assert.equal(pdf.status, 200); assert.ok(pdf.buffer.equals(mail.attachments[0].content), 'the same file');
    assert.equal(toolkit.status, 200); assert.ok(toolkit.buffer.equals(mail.attachments[1].content), 'the same toolkit');
    const words = [].concat(extractText(pdf.buffer)).flat().join(' ').replace(/\s+/g, ' ');
    assert.match(words, /When to stop: if you do not see the result/); assert.ok(!/Keep the change only if the time falls|Verified prices in this report/.test(words)); assert.match(words, /About two days, a rough estimate/);
    assert.match(words, /No person reviewed it/); assert.match(words, /Check the price on its own site first/); assert.ok(!/FOUNDER|\$12|\[\[/.test(words));
    assert.equal((await client(app2.base).get(`${PATH}/order/${first.ref}/status`)).status, 404, 'private');
    const kinds = async (ref) => (await all(autoDb, 'SELECT kind, state FROM business_beta_notifications WHERE reference = ? ORDER BY kind', [ref])).map((r) => `${r.kind}:${r.state}`);
    assert.ok((await kinds(first.ref)).includes('blueprint_sold:sent')); assert.ok(!(await kinds(first.ref)).some((k) => /blueprint_paid|failed/.test(k)));
    await idle(); assert.equal(calls.length, 2, 'nothing is written twice'); assert.equal(toCustomer(HARBOR.email).length, 1, 'or sent twice');

    // An order sold with a personal review still gets one.
    AUTO.BUSINESS_BLUEPRINT_AUTO = ''; const reviewed = await order(PINECREST); AUTO.BUSINESS_BLUEPRINT_AUTO = '1';
    assert.equal(field(reviewed.page.text, 'ai_notice'), ai.NOTICE);
    assert.ok(await waitFor(async () => (await get(autoDb, 'SELECT state FROM business_blueprint_ai_drafts WHERE reference = ?', [reviewed.ref]))?.state === 'complete'));
    await idle();
    assert.equal((await get(autoDb, 'SELECT status FROM business_beta_requests WHERE reference = ?', [reviewed.ref])).status, 'received');
    assert.match((await reviewed.c.get(`${PATH}/order/${reviewed.ref}`)).text, /a person will review every section/);
    assert.ok((await kinds(reviewed.ref)).includes('blueprint_paid:sent'));

    // A draft that stays wrong is never sent. It is tried five times, with waits, then the founder is told once.
    for (const bad of ['unfixed', 'lost', 'reject', 'down']) {
      mode = bad; const before = calls.filter((call) => call.kind === 'blueprint_draft').length;
      const email = `${bad}@example.test`; const stuck = await order({ ...TWO_OAKS, email });
      const row = () => get(autoDb, 'SELECT state, attempts, content_json FROM business_blueprint_ai_drafts WHERE reference = ?', [stuck.ref]);
      assert.ok(await waitFor(async () => (await row())?.state === 'failed'));
      assert.equal(await statusOf(stuck), 'working');
      assert.match((await stuck.c.get(`${PATH}/order/${stuck.ref}`)).text, /being written now[\s\S]*Keep this private link/);
      for (let i = 0; i < 8; i += 1) { clock.at += 31 * 60000; await idle(); }
      assert.equal((await row()).attempts, ai.AUTO_MAX_ATTEMPTS); assert.equal((await row()).content_json, null);
      assert.equal(calls.filter((call) => call.kind === 'blueprint_draft').length - before, ai.AUTO_MAX_ATTEMPTS);
      assert.equal(await statusOf(stuck), 'delayed'); assert.match((await stuck.c.get(`${PATH}/order/${stuck.ref}`)).text, /taking longer than usual[\s\S]*refund you in full/);
      assert.equal(toCustomer(email).length, 0); assert.equal((await stuck.c.get(`${PATH}/order/${stuck.ref}/blueprint.pdf`)).status, 404);
      assert.equal(box.sent.filter((m) => m.subject.includes(stuck.ref) && /ACTION NEEDED/.test(m.subject)).length, 1);
      if (bad === 'unfixed') assert.match((await client(app2.base, { user: 'founder' }).get(`${BASE}/${stuck.ref}`)).text, /Automatic delivery did not finish/);
      if (bad === 'lost') for (const [places, selling] of [['1', false], ['2', true]]) assert.equal((await store.intakeState(autoDb, { ...AUTO, BUSINESS_BETA_MAX_OPEN: places }, deps.now)).accepting, selling, 'too many stuck orders stop the sale');
      await store.closeRequest(autoDb, stuck.ref, { by: 'Founder', note: 'test' });
    }

    // Interrupted after the draft, and mail down: the next sweep finishes, and the email goes out once.
    mode = 'ok'; box.fail = true;
    const late = await order({ ...TWO_OAKS, email: 'late@example.test' });
    assert.ok(await waitFor(async () => (await statusOf(late)) === 'ready'));
    assert.ok(await waitFor(async () => (await kinds(late.ref)).includes('blueprint_delivered:failed')));
    assert.match((await late.c.get(`${PATH}/order/${late.ref}`)).text, /We are also sending it/);
    box.fail = false; clock.at += 3600000; await idle();
    assert.equal(toCustomer('late@example.test').length, 1);

    // A draft without the setup effort: the check is asked for it, and it is not sent while it is missing.
    const effort = answer.setup_effort; answer.setup_effort = line; const vague = await order({ ...TWO_OAKS, email: 'vague@example.test' });
    assert.ok(await waitFor(async () => (await get(autoDb, 'SELECT state FROM business_blueprint_ai_drafts WHERE reference = ?', [vague.ref]))?.state === 'failed'));
    assert.ok(calls[calls.length - 1].user.must_fix.some((item) => item.field === 'setup_effort')); assert.equal(toCustomer('vague@example.test').length, 0);
    answer.setup_effort = effort; clock.at += 3600000; await idle(); assert.equal(toCustomer('vague@example.test').length, 1);

    // Hold, refund and the founder's own version each stop it.
    for (const stop of ['hold', 'refund', 'own']) {
      mode = 'down'; const o = await order({ ...TWO_OAKS, email: `${stop}@example.test` });
      assert.ok(await waitFor(async () => (await get(autoDb, 'SELECT state FROM business_blueprint_ai_drafts WHERE reference = ?', [o.ref]))?.state === 'failed'));
      if (stop === 'hold') await store.screen(autoDb, o.ref, 'hold', { by: 'Founder' });
      if (stop === 'refund') await run(autoDb, "UPDATE business_blueprint_orders SET payment_state = 'refunded' WHERE reference = ?", [o.ref]);
      if (stop === 'own') { await store.screen(autoDb, o.ref, 'accept', { by: 'Founder' }); await store.saveDraft(autoDb, o.ref, doc.blank(), { by: 'Founder', basedOn: null }); }
      mode = 'ok'; clock.at += 3600000; const n0 = calls.length; await idle();
      assert.equal(calls.length, n0, stop); assert.equal(toCustomer(`${stop}@example.test`).length, 0, stop);
    }

    await store.setCapacity(autoDb, 50); // the orders stopped above are over an hour old by now
    // A hold while the AI is still writing wins, and an open concern is not shown as progress.
    let release = null; const held = aiFetch; mode = 'ok';
    const slow = async (...args) => { if (!release) await new Promise((r) => { release = r; }); return held(...args); };
    mode = 'down'; const h = await order({ ...TWO_OAKS, email: 'h@example.test' });
    assert.ok(await waitFor(async () => (await get(autoDb, 'SELECT state FROM business_blueprint_ai_drafts WHERE reference = ?', [h.ref]))?.state === 'failed'));
    mode = 'ok'; await new Promise((r) => setTimeout(r, 30)); const writing = auto.deliver(autoDb, h.ref, { ...deps, aiFetch: slow });
    assert.ok(await waitFor(() => release)); await store.screen(autoDb, h.ref, 'hold', { by: 'Founder' }); release();
    assert.deepEqual(await writing, { status: 'stopped' }); await idle();
    assert.equal((await get(autoDb, 'SELECT status FROM business_beta_requests WHERE reference = ?', [h.ref])).status, 'held'); assert.equal(toCustomer('h@example.test').length, 0);
    await store.screen(autoDb, h.ref, 'accept', { by: 'Founder' }); await store.addConcern(autoDb, h.ref, 'Check first', { by: 'Founder' });
    assert.equal(await statusOf(h), 'delayed'); await idle(); assert.equal(toCustomer('h@example.test').length, 0);

    // After the last failure the founder can try again, and an alert that mail could not carry goes out later.
    mode = 'down'; const again = await order({ ...TWO_OAKS, email: 'again@example.test' }); box.fail = true;
    for (let i = 0; i < 7; i += 1) { clock.at += 31 * 60000; await idle(); }
    const needed = () => box.sent.filter((m) => m.subject.includes(again.ref) && /ACTION NEEDED/.test(m.subject)).length;
    assert.equal(await statusOf(again), 'delayed'); assert.equal(needed(), 0);
    box.fail = false; clock.at += 31 * 60000; await idle(); await idle(); assert.equal(needed(), 1);
    mode = 'ok'; const owner = client(app2.base, { user: 'founder' }); const ownerPage = (await owner.get(`${BASE}/${again.ref}`)).text;
    assert.match(ownerPage, /Try the AI draft again<\/button>/);
    assert.equal((await owner.post(`${BASE}/${again.ref}`, { _csrf: csrfOf(ownerPage), do: 'ai_draft' })).status, 303);
    assert.ok(await waitFor(async () => (await statusOf(again)) === 'ready')); assert.ok(await waitFor(() => toCustomer('again@example.test').length === 1));

    // Switched off with an order in flight: the founder is told once, the customer is not told it is being written.
    mode = 'down'; const flight = await order({ ...TWO_OAKS, email: 'flight@example.test' });
    await waitFor(async () => (await get(autoDb, 'SELECT state FROM business_blueprint_ai_drafts WHERE reference = ?', [flight.ref]))?.state === 'failed');
    AUTO.BUSINESS_BLUEPRINT_AUTO = ''; const quietCalls = calls.length; clock.at += 3600000; await idle();
    assert.equal(calls.length, quietCalls); assert.equal(await statusOf(flight), 'delayed');
    assert.equal(box.sent.filter((m) => m.subject.includes(flight.ref) && /waits for you/.test(m.subject)).length, 1);
    AUTO.BUSINESS_BLUEPRINT_AUTO = '1'; mode = 'ok'; await idle(); assert.equal(await statusOf(flight), 'ready');

    // "Sent" survives another caller's rollback, and one the founder finished never gets our email.
    const { transaction } = require('../services/businessBeta/db');
    await run(autoDb, "UPDATE business_beta_notifications SET state = 'failed', attempts = 0, last_attempt_at = NULL WHERE reference = ? AND kind = 'blueprint_delivered'", [flight.ref]);
    const had = toCustomer('flight@example.test').length; let undone;
    const rollingBack = { ...box.mailer, deliverEmail: async (m) => { await box.mailer.deliverEmail(m); undone = transaction(autoDb, async () => { await new Promise((r) => setTimeout(r, 15)); throw new Error('refused'); }).catch(() => {}); } };
    await Promise.all([1, 2].map(() => auto.sendEmail(autoDb, flight.ref, { ...deps, mailer: rollingBack, force: true }))); await undone; await idle();
    assert.equal(toCustomer('flight@example.test').length, had + 1);
    await run(autoDb, "UPDATE business_beta_requests SET approved_by = 'Founder' WHERE reference = ?", [flight.ref]); await run(autoDb, "DELETE FROM business_beta_notifications WHERE reference = ? AND kind = 'blueprint_delivered'", [flight.ref]);
    assert.ok(!(await auto.sweep(autoDb, deps)).some((item) => item.reference === flight.ref)); assert.match((await flight.c.get(`${PATH}/order/${flight.ref}`)).text, /We emailed it to you/);

    // What is bought is what the last page described.
    const mixed = client(app2.base); const before = (await get(autoDb, 'SELECT COUNT(*) AS n FROM business_blueprint_orders')).n;
    const seen = await review(mixed, { ...HARBOR, ai_notice: ai.AUTO_NOTICE }); AUTO.BUSINESS_BLUEPRINT_AUTO = '';
    const shown = await mixed.post(PATH, { _csrf: seen.csrf, idempotency_key: seen.key, action: 'buy', ...HARBOR, ai_notice: ai.AUTO_NOTICE });
    assert.match(shown.text, /has changed since you opened this page/); assert.equal(field(shown.text, 'ai_notice'), ai.NOTICE);
    AUTO.BUSINESS_BLUEPRINT_AUTO = '1'; assert.match((await mixed.post(PATH, { _csrf: seen.csrf, idempotency_key: seen.key, action: 'buy', ...HARBOR })).text, /has changed since you opened this page/);
    assert.equal((await get(autoDb, 'SELECT COUNT(*) AS n FROM business_blueprint_orders')).n, before);

    // A restart between any two steps: a finished draft with nothing published yet.
    mode = 'down'; const cut = await order({ ...TWO_OAKS, email: 'cut@example.test' });
    assert.ok(await waitFor(async () => (await get(autoDb, 'SELECT state FROM business_blueprint_ai_drafts WHERE reference = ?', [cut.ref]))?.state === 'failed'));
    mode = 'ok'; await ai.writeDraft(autoDb, cut.ref, { env: AUTO, fetchImpl: aiFetch, now: deps.now });
    await Promise.all([auto.deliver(autoDb, cut.ref, deps), auto.deliver(autoDb, cut.ref, deps)]); await idle();
    assert.equal(await statusOf(cut), 'ready'); assert.equal(toCustomer('cut@example.test').length, 1);

    // The home page and the legal pages say what happens, and the two promises are counted apart.
    const TEST = { ...AUTO, BUSINESS_BLUEPRINT_HOME_TEST: '1' };
    assert.match(homeText.pick(TEST, () => 1).lead, /Usually ready within 5 minutes of payment\.$/); assert.match(homeText.pick({ ...TEST, BUSINESS_BLUEPRINT_AUTO: '' }, () => 1).lead, /Reviewed by a person before delivery\.$/);
    await homeText.record(autoDb, 'a', 'seen', { env: TEST }); await homeText.record(autoDb, 'a', 'seen', { env: { ...TEST, BUSINESS_BLUEPRINT_AUTO: '' } });
    for (const env of [TEST, { ...TEST, BUSINESS_BLUEPRINT_AUTO: '' }]) assert.equal((await homeText.results(autoDb, env)).versions.find((v) => v.id === 'a').seen, 1);
    for (const file of ['privacy', 'terms']) {
      const read = (blueprintAuto) => new Promise((resolve, reject) => view.engine(path.join(root, 'views', `${file}.ejs`), { ...legalLocals, businessBlueprint: true, blueprintAi: true, blueprintAuto }, (err, html) => (err ? reject(err) : resolve(html))));
      assert.match(await read(true), /no person reviews it/i); assert.ok(!/no person reviews it/i.test(await read(false)));
    }
    await app2.close();
  });

  let founder;
  let approvedText;
  let approvedVersion;
  await test('the founder sees the payment and the private engine draft, saves part-written versions, and cannot approve with markers left', async () => {
    founder = client(app.base, { user: 'founder' });
    const list = await founder.get(BASE);
    assert.equal(list.status, 200);
    assert.match(list.text, new RegExp(harborRef));
    assert.match(list.text, /Blueprint \$49 · payment paid/);
    assert.match(list.text, /paid twice: refund the second payment/);
    const page = await founder.get(`${BASE}/${harborRef}`);
    assert.match(page.text, /\$49\.00 USD/);
    assert.match(page.text, /The engine draft<\/strong> \(private, not reviewed/);
    assert.equal((await client(app.base, { user: 'member' }).get(`${BASE}/${harborRef}`)).status, 403);
    assert.equal((await client(app.base).get(`${BASE}/${harborRef}`)).status, 302);
    const csrf = csrfOf(page.text);
    assert.equal((await founder.post(`${BASE}/${harborRef}`, { _csrf: csrf, do: 'accept' })).status, 303);
    const editing = await founder.get(`${BASE}/${harborRef}`);
    assert.match(editing.text, /Not saved yet: this is the engine draft/);
    assert.match(editing.text, /Still to do before approval/);
    const engine = JSON.parse((await get(db, 'SELECT engine_json FROM business_blueprint_orders WHERE reference = ?', [harborRef])).engine_json);
    const fields = Object.fromEntries(doc.SECTIONS.map(([name]) => [name, engine[name]]));
    assert.equal((await founder.post(`${BASE}/${harborRef}`, { _csrf: csrf, do: 'save', based_on: '', ...fields, internal_notes: '' })).status, 303, 'a part-written version saves');
    const firstVersion = field((await founder.get(`${BASE}/${harborRef}`)).text, 'version');
    assert.ok(Number(firstVersion) >= 1);
    const refused = await founder.post(`${BASE}/${harborRef}`, { _csrf: csrf, do: 'approve', version: firstVersion });
    assert.equal(refused.status, 409);
    assert.match(refused.text, /Not ready to approve yet/);
    assert.equal((await get(db, 'SELECT status FROM business_beta_requests WHERE reference = ?', [harborRef])).status, 'accepted');
    const done = finished(engine, 'Reviewed and written by the founder');
    assert.equal((await founder.post(`${BASE}/${harborRef}`, { _csrf: csrf, do: 'save', based_on: firstVersion, ...Object.fromEntries(doc.SECTIONS.map(([name]) => [name, done[name]])), internal_notes: 'checked' })).status, 303);
    approvedVersion = field((await founder.get(`${BASE}/${harborRef}`)).text, 'version');
    assert.equal(Number(approvedVersion), Number(firstVersion) + 1);
    // A stale editor (based on the first version) cannot overwrite the newer one.
    const stale = await founder.post(`${BASE}/${harborRef}`, { _csrf: csrf, do: 'save', based_on: firstVersion, ...fields, internal_notes: '' });
    assert.equal(stale.status, 409);
    assert.match(stale.text, /A newer version was saved/);
    approvedText = doc.toText(done, { reference: harborRef, version: Number(approvedVersion), company: 'Fictional Harbor Lane Goods' });
  });

  await test('approval binds the exact version and recipient; the PDF and toolkit are built from that version only', async () => {
    const page = await founder.get(`${BASE}/${harborRef}`);
    const csrf = csrfOf(page.text);
    assert.equal((await founder.post(`${BASE}/${harborRef}`, { _csrf: csrf, do: 'approve', version: approvedVersion })).status, 303);
    const ready = await founder.get(`${BASE}/${harborRef}`);
    assert.match(ready.text, /Your AI Business Blueprint from Influzer/);
    assert.match(ready.text, new RegExp(`Attach both files</strong> \\(approved version ${approvedVersion}\\)`));
    assert.match(ready.text, /owner\.harbor@example\.test/);
    const pdf = await founder.get(`${BASE}/${harborRef}/blueprint.pdf`);
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers['content-type'], 'application/pdf');
    assert.match(pdf.headers['content-disposition'], new RegExp(`Influzer-AI-Business-Blueprint-${harborRef}-v${approvedVersion}\\.pdf`));
    pdfIsWellFormed(pdf.buffer);
    const pages = extractText(pdf.buffer).join('\n');
    assert.ok(!/\[\[FOUNDER/.test(pages), 'no marker in the PDF');
    for (const line of ['Reviewed and written by the founder (executive_summary).', 'Reviewed and written by the founder (roadmap).', 'Verified prices in this report: 0.']) assert.ok(pages.replace(/\n/g, ' ').includes(line) || pages.includes(line), `PDF has: ${line}`);
    assert.match(pages, new RegExp(`${harborRef} · page 1 of \\d+`));
    const zip = await founder.get(`${BASE}/${harborRef}/toolkit.zip`);
    assert.equal(zip.status, 200);
    const files = unzip(zip.buffer);
    assert.deepEqual(Object.keys(files).sort(), ['01-roadmap-checklist.md', '02-measurement-tracker.csv', '03-playbooks-and-prompts.md', '04-open-questions.md', 'README.txt', 'blueprint.md', 'blueprint.pdf']);
    assert.equal(files['blueprint.md'].toString('utf8'), approvedText, 'the toolkit holds exactly the approved text');
    assert.ok(files['blueprint.pdf'].equals(pdf.buffer), 'the same PDF');
    assert.match(files['01-roadmap-checklist.md'].toString('utf8'), /- \[ \] /);
    assert.match(files['README.txt'].toString('utf8'), new RegExp(`From ${harborRef}, version ${approvedVersion}\\.`));
    // Not yet sent: the customer still sees nothing.
    assert.equal((await harbor.get(`${PATH}/order/${harborRef}/toolkit.zip`)).status, 404);
  });

  await test('the founder records sending; then, and only then, the customer can download exactly that version', async () => {
    const page = await founder.get(`${BASE}/${harborRef}`);
    assert.equal((await founder.post(`${BASE}/${harborRef}`, { _csrf: csrfOf(page.text), do: 'sent' })).status, 303);
    const mine = await harbor.get(`${PATH}/order/${harborRef}`);
    assert.match(mine.text, /Your Blueprint is ready/);
    const pdf = await harbor.get(`${PATH}/order/${harborRef}/blueprint.pdf`);
    assert.equal(pdf.status, 200);
    assert.ok(extractText(pdf.buffer).join('\n').includes('Reviewed and written by the founder (playbooks).'));
    assert.equal((await harbor.get(`${PATH}/order/${harborRef}/toolkit.zip`)).status, 200);
    assert.equal((await client(app.base).get(`${PATH}/order/${harborRef}/blueprint.pdf`)).status, 404, 'still private');
    if (samplesAt) {
      fs.mkdirSync(samplesAt, { recursive: true });
      fs.writeFileSync(path.join(samplesAt, 'SAMPLE-fictional-harbor-lane-blueprint.pdf'), pdf.buffer);
      fs.writeFileSync(path.join(samplesAt, 'SAMPLE-fictional-harbor-lane-toolkit.zip'), (await harbor.get(`${PATH}/order/${harborRef}/toolkit.zip`)).buffer);
    }
  });

  await test('a refund or dispute after delivery withdraws the downloads and is flagged to the founder', async () => {
    const intent = (await get(db, 'SELECT payment_intent FROM business_blueprint_orders WHERE reference = ?', [harborRef])).payment_intent;
    const refund = await postEvent(harbor, { id: `evt_test_${crypto.randomBytes(6).toString('hex')}`, type: 'charge.refunded', livemode: false, data: { object: { id: 'ch_test_1', payment_intent: intent } } });
    assert.equal(JSON.parse(refund.text).outcome, 'refunded');
    assert.equal((await harbor.get(`${PATH}/order/${harborRef}/blueprint.pdf`)).status, 404);
    assert.match((await harbor.get(`${PATH}/order/${harborRef}`)).text, /on hold/);
    assert.match((await founder.get(BASE)).text, /refunded: do not deliver/);
    assert.ok(await waitFor(() => box.sent.some((m) => /Payment problem/.test(m.subject) && /refunded/.test(m.text))), 'refund alert');
  });

  // =====================================================================================================================
  let pineRef;
  await test('a failed engine draft is recorded, alerted and retried by the founder; a failed alert is shown and sent again', async () => {
    await app.close();
    box.fail = true;
    app = await startApp({ db, clock, box, engineRunner: () => { throw new Error('engine down'); } });
    const p = client(app.base);
    const order = await buy(p, PINECREST);
    assert.equal(order.res.status, 303);
    pineRef = (await all(db, 'SELECT reference FROM business_blueprint_orders ORDER BY id DESC LIMIT 1'))[0].reference;
    await payBySimulatedCheckout(p, order.res.headers.location);
    const row = await get(db, 'SELECT * FROM business_blueprint_orders WHERE reference = ?', [pineRef]);
    assert.equal(row.payment_state, 'paid');
    assert.equal(row.engine_status, 'failed');
    assert.ok(!/QuickBooks|supplier/i.test(row.engine_error), 'the error carries no customer text');
    const failed = await all(db, "SELECT kind, state FROM business_beta_notifications WHERE reference = ? ORDER BY id", [pineRef]);
    assert.deepEqual(failed.map((x) => `${x.kind}:${x.state}`), ['blueprint_submitted:failed', 'blueprint_paid:failed']);
    await app.close();
    box.fail = false;
    app = await startApp({ db, clock, box });
    const f = client(app.base, { user: 'founder' });
    const list = await f.get(BASE);
    assert.match(list.text, /Emails that were not sent/);
    assert.match(list.text, /engine draft failed/);
    const page = await f.get(`${BASE}/${pineRef}`);
    const csrf = csrfOf(page.text);
    assert.equal((await f.post(`${BASE}/${pineRef}`, { _csrf: csrf, do: 'retry_alert', kind: 'blueprint_paid' })).status, 303);
    assert.equal((await get(db, "SELECT state FROM business_beta_notifications WHERE reference = ? AND kind = 'blueprint_paid'", [pineRef])).state, 'sent');
    const again = await f.post(`${BASE}/${pineRef}`, { _csrf: csrf, do: 'retry_alert', kind: 'blueprint_paid' });
    assert.equal(again.status, 409, 'a sent alert is not sent twice');
    assert.equal((await f.post(`${BASE}/${pineRef}`, { _csrf: csrf, do: 'generate' })).status, 303);
    assert.equal((await get(db, 'SELECT engine_status FROM business_blueprint_orders WHERE reference = ?', [pineRef])).engine_status, 'complete');
    const engine = JSON.parse((await get(db, 'SELECT engine_json FROM business_blueprint_orders WHERE reference = ?', [pineRef])).engine_json);
    assert.match(engine.opportunities, /Keying supplier bills from email into QuickBooks/);
    assert.match(engine.executive_summary, /no engineer/, 'the engine names the blocker instead of recommending a developer tool');
  });

  await test('late payment after the reservation ran out is accepted once and flagged; expired and failed checkouts grant nothing', async () => {
    const c = client(app.base);
    const order = await buy(c, TWO_OAKS);
    const location = order.res.headers.location;
    const ref = (await all(db, 'SELECT reference FROM business_blueprint_orders ORDER BY id DESC LIMIT 1'))[0].reference;
    const checkoutId = await openCheckoutId(db, ref);
    assert.equal(JSON.parse((await postEvent(c, sessionEvent(ref, checkoutId, { payment_status: 'unpaid' }, { type: 'checkout.session.expired' }))).text).outcome, 'checkout_expired');
    assert.equal((await get(db, 'SELECT state FROM business_blueprint_checkouts WHERE checkout_id = ?', [checkoutId])).state, 'expired');
    // Pay again from the order page: a new checkout. The reservation then runs out before the payment arrives.
    const orderPage = await c.get(`${PATH}/order/${ref}`);
    assert.match(orderPage.text, /not paid yet/);
    const again = await c.post(`${PATH}/order/${ref}/pay`, { _csrf: csrfOf(orderPage.text) });
    assert.equal(again.status, 303);
    const second = await openCheckoutId(db, ref);
    assert.notEqual(second, checkoutId);
    clock.at += 2 * 60 * 60000;
    const late = await postEvent(c, sessionEvent(ref, second));
    assert.equal(JSON.parse(late.text).outcome, 'paid_late');
    assert.equal((await get(db, 'SELECT paid_late FROM business_blueprint_orders WHERE reference = ?', [ref])).paid_late, 1);
    assert.ok(location);
    // The software-would-be-wasteful case: the engine blocks paid paths and invents no price.
    // (The draft is written just after the webhook answers the provider, so wait for it.)
    for (let i = 0; i < 100 && (await get(db, 'SELECT engine_status FROM business_blueprint_orders WHERE reference = ?', [ref])).engine_status === 'none'; i += 1) await new Promise((resolve) => setTimeout(resolve, 20));
    const engine = JSON.parse((await get(db, 'SELECT engine_json FROM business_blueprint_orders WHERE reference = ?', [ref])).engine_json);
    assert.match(engine.stack_and_tools, /The stated budget is zero, so a new paid product is blocked/);
    assert.match(engine.investment, /about \$22 a month/);
    assert.ok(!/\$\d[\d,]*(\.\d+)? (a|per) (month|user|seat)(?! at the hourly)/i.test(engine.stack_and_tools), 'no vendor price stated');
  });

  await test('earlier free requests are kept, are never charged, and can still be answered while the Blueprint is on', async () => {
    const legacyDb = await freshDb();
    const off = await startApp({ db: legacyDb, env: { ...ON, BUSINESS_BLUEPRINT: '' } });
    const c = client(off.base);
    const page = await c.get(PATH);
    const free = { business: 'Fictional Larch Street Bakery, a small bakery', team_size: '2-5', task: 'Taking custom cake orders by phone', example: 'On Friday two cake orders were written on different notepads and one was missed until the customer called back.', frequency: 'weekly', hours_per_week: '3', tools: 'Phone and notepads', tried: '', decision: '', email: 'owner.larch@example.test' };
    const sent = await c.post(PATH, { _csrf: csrfOf(page.text), idempotency_key: field(page.text, 'idempotency_key'), ...free });
    assert.ok([200, 303].includes(sent.status), sent.text.slice(0, 300));
    await off.close();
    const legacy = await get(legacyDb, 'SELECT * FROM business_beta_requests');
    assert.ok(legacy, 'the free request is stored');
    const on = await startApp({ db: legacyDb });
    const f = client(on.base, { user: 'founder' });
    const list = await f.get(BASE);
    assert.match(list.text, /Free \(earlier offer\)/);
    let detail = await f.get(`${BASE}/${legacy.reference}`);
    const csrf = csrfOf(detail.text);
    await f.post(`${BASE}/${legacy.reference}`, { _csrf: csrf, do: 'accept' });
    const draft = { kind: 'first_action', bottleneck: 'Orders arrive in two places.', evidence: 'F1', known: 'Two notepads.', assumptions: 'Volume is steady.', upstream: '', first_action: 'Keep one order book by the phone for two weeks.', decision_criterion: 'No missed order in two weeks.', clarifying_question: '', leave_alone_reason: '', effort_tradeoffs: '', internal_notes: '' };
    assert.equal((await f.post(`${BASE}/${legacy.reference}`, { _csrf: csrf, do: 'save', based_on: '', ...draft })).status, 303);
    const legacyVersion = field((await f.get(`${BASE}/${legacy.reference}`)).text, 'version');
    const approved = await f.post(`${BASE}/${legacy.reference}`, { _csrf: csrf, do: 'approve', version: legacyVersion });
    assert.equal(approved.status, 303, `approved with no payment: ${/role="alert">([^<]*)/.exec(approved.text)?.[1]}`);
    detail = await f.get(`${BASE}/${legacy.reference}`);
    assert.match(detail.text, /Your business assessment from Influzer/);
    assert.ok(!(await get(legacyDb, 'SELECT 1 FROM business_blueprint_orders')), 'no order and no charge for a free request');
    assert.ok(!/\$49/.test(detail.text));
    await on.close();
  });

  await test('deletion clears every answer, address and draft of an order and keeps only the payment record; unpaid orders clear after 120 days', async () => {
    const result = await retention.deleteRequest(db, harborRef, { reason: 'customer_request', by: 'test' });
    assert.equal(result.deleted, true);
    const order = await get(db, 'SELECT * FROM business_blueprint_orders WHERE reference = ?', [harborRef]);
    assert.deepEqual([order.intake_json, order.email, order.engine_json, order.access_hash], [null, null, null, null]);
    assert.deepEqual([order.amount_cents, order.currency, order.payment_state], [4900, 'usd', 'refunded'], 'the payment record stays, without content');
    assert.ok(order.content_deleted_at);
    assert.equal((await get(db, 'SELECT COUNT(*) AS n FROM business_beta_notifications WHERE reference = ?', [harborRef])).n, 0);
    const verdict = await retention.verifyDeletion(db, harborRef, { email: 'owner.harbor@example.test' });
    assert.ok(!verdict.problems.length, JSON.stringify(verdict.problems));
    const sameBrowser = client(app.base); for (const [name, value] of harbor.jar) sameBrowser.jar.set(name, value); // the app was restarted
    assert.equal((await sameBrowser.get(`${PATH}/order/${harborRef}`)).status, 404, 'the access cookie no longer works');
    // An order never paid.
    const c = client(app.base);
    await buy(c, { ...PINECREST, email: 'owner.unpaid@example.test' });
    const unpaid = (await all(db, 'SELECT reference FROM business_blueprint_orders WHERE request_id IS NULL ORDER BY id DESC LIMIT 1'))[0].reference;
    assert.equal((await retention.purge(db, { now: () => clock.at + 119 * 86400000 })).unpaid_orders.done.length, 0, 'not before 120 days');
    const purged = await retention.purge(db, { now: () => clock.at + 121 * 86400000 });
    assert.ok(purged.unpaid_orders.done.includes(unpaid));
    assert.equal((await get(db, 'SELECT email FROM business_blueprint_orders WHERE reference = ?', [unpaid])).email, null);
    assert.ok(!(await get(db, 'SELECT 1 FROM business_blueprint_orders WHERE content_deleted_at IS NULL AND email = ?', ['owner.unpaid@example.test'])));
  });

  await test('review fixes: paid after deletion, partial refund, dispute won, unpaid limit, reservation cap, test events under live billing, webhook isolation', async () => {
    const fdb = await freshDb();
    const fbox = mailbox();
    const fclock = { at: Date.parse('2027-03-01T09:00:00Z') };
    appClock = fclock;
    const fapp = await startApp({ db: fdb, clock: fclock, box: fbox });
    // Paid after the customer had the unpaid order deleted: recorded, nothing created, the founder told to refund.
    const c = client(fapp.base);
    await buy(c, HARBOR);
    const ref = (await get(fdb, 'SELECT reference FROM business_blueprint_orders')).reference;
    const co = await openCheckoutId(fdb, ref);
    await retention.deleteRequest(fdb, ref, { reason: 'customer_request', by: 'test' });
    assert.equal((await get(fdb, 'SELECT state FROM business_blueprint_orders WHERE reference = ?', [ref])).state, 'canceled');
    const late = await postEvent(c, sessionEvent(ref, co));
    assert.equal(late.status, 200);
    assert.equal(JSON.parse(late.text).outcome, 'paid_after_cancel');
    assert.equal((await get(fdb, 'SELECT COUNT(*) AS n FROM business_beta_requests')).n, 0);
    assert.ok(await waitFor(() => fbox.sent.some((m) => /paid after cancellation/.test(m.subject))));
    // At most two unpaid orders per address.
    const greedy = client(fapp.base);
    for (let i = 0; i < 2; i += 1) assert.equal((await buy(greedy, PINECREST)).res.status, 303);
    const third = await buy(greedy, PINECREST);
    assert.equal(third.res.status, 429);
    assert.match(third.res.text, /already have unpaid orders/);
    // Renewing a reservation never holds a place more than three hours after the order.
    const pref = (await get(fdb, "SELECT reference FROM business_blueprint_orders WHERE state = 'awaiting_payment' ORDER BY id LIMIT 1")).reference;
    const pine = await get(fdb, 'SELECT created_at FROM business_blueprint_orders WHERE reference = ?', [pref]);
    fclock.at += 150 * 60000;
    await orders.openCheckout(fdb, pref, { env: ON, now: () => fclock.at });
    assert.equal((await get(fdb, 'SELECT reserved_until FROM business_blueprint_orders WHERE reference = ?', [pref])).reserved_until, new Date(Date.parse(pine.created_at) + 3 * 3600000).toISOString());
    // A paid order: a partial refund keeps it paid; a dispute withholds it; a won dispute restores it.
    const payer = client(fapp.base);
    const bought = await buy(payer, TWO_OAKS);
    await payBySimulatedCheckout(payer, bought.res.headers.location);
    const paid = await get(fdb, "SELECT reference, payment_intent FROM business_blueprint_orders WHERE state = 'paid'");
    const charge = (type, object) => postEvent(payer, { id: `evt_test_${crypto.randomBytes(6).toString('hex')}`, type, livemode: false, data: { object: { payment_intent: paid.payment_intent, ...object } } });
    assert.equal(JSON.parse((await charge('charge.refunded', { amount: 4900, amount_refunded: 1000 })).text).outcome, 'partially_refunded');
    assert.equal((await get(fdb, 'SELECT payment_state FROM business_blueprint_orders WHERE reference = ?', [paid.reference])).payment_state, 'paid');
    assert.equal(JSON.parse((await charge('charge.dispute.created', {})).text).outcome, 'disputed');
    assert.equal((await get(fdb, 'SELECT payment_state FROM business_blueprint_orders WHERE reference = ?', [paid.reference])).payment_state, 'disputed');
    assert.equal(JSON.parse((await charge('charge.dispute.closed', { status: 'won' })).text).outcome, 'dispute_won');
    assert.equal((await get(fdb, 'SELECT payment_state FROM business_blueprint_orders WHERE reference = ?', [paid.reference])).payment_state, 'paid');
    await fapp.close();
    // With live billing on, a test-mode event is refused.
    const liveEnv = { ...ON, BUSINESS_BLUEPRINT_SIMULATED_PAYMENTS: '', LIVE_BILLING: '1' };
    const liveApp = await startApp({ db: fdb, env: liveEnv, clock: fclock, box: fbox });
    assert.equal((await postEvent(client(liveApp.base), sessionEvent(paid.reference, 'co_x'))).status, 409);
    await liveApp.close();
    const noBase = { ...liveEnv, BASE_URL: '', STRIPE_SECRET_KEY: 'sk_x', STRIPE_BLUEPRINT_PRICE_ID: 'p', STRIPE_BLUEPRINT_PRODUCT_ID: 'q' };
    assert.deepEqual(checkoutMode(noBase), { mode: 'unavailable', why: 'BASE_URL is not set' }, 'hosted checkout needs BASE_URL');
    // A broken Blueprint database never answers for an event that is not a Blueprint event.
    const handle = require('../services/businessBeta/blueprint/webhook').handle;
    const fakeRes = { headersSent: false, status() { this.headersSent = true; return this; }, json() { return this; } };
    const other = { body: Buffer.from(JSON.stringify({ id: 'evt_o', type: 'checkout.session.completed', data: { object: { metadata: { product: 'assessment' } } } })), get: () => '' };
    assert.equal(await handle(other, fakeRes, { env: ON, blueprintDb: async () => { throw new Error('db down'); } }), false);
    const refund = { body: Buffer.from(JSON.stringify({ id: 'evt_r', type: 'charge.refunded', data: { object: { payment_intent: 'pi_other' } } })), get: () => '' };
    assert.equal(await handle(refund, { ...fakeRes, headersSent: false }, { env: ON, blueprintDb: async () => { throw new Error('db down'); } }), false);
    appClock = clock;
  });

  await test('hosted checkout: the key must match the mode, the browser may be sent to Stripe, and a rehearsal with a test key works end to end', async () => {
    const stripe = { BUSINESS_BETA: '1', BUSINESS_BLUEPRINT: '1', BUSINESS_BETA_MAX_OPEN: '5', COMMERCIAL_WEBHOOK_SECRET: SECRET, BASE_URL: 'https://www.example.test', STRIPE_BLUEPRINT_PRICE_ID: 'price_bp', STRIPE_BLUEPRINT_PRODUCT_ID: 'prod_bp' };
    const rehearsal = { ...stripe, BUSINESS_BLUEPRINT_STRIPE_TEST: '1', STRIPE_SECRET_KEY: 'sk_test_fake' };
    const live = { ...stripe, LIVE_BILLING: '1', STRIPE_SECRET_KEY: 'sk_live_fake' };
    assert.equal(checkoutMode(live).mode, 'stripe');
    assert.equal(checkoutMode({ ...live, NODE_ENV: 'production' }).mode, 'stripe');
    assert.equal(checkoutMode({ ...live, STRIPE_SECRET_KEY: 'sk_test_fake' }).mode, 'unavailable', 'a test key never sells for real');
    assert.equal(checkoutMode(rehearsal).mode, 'stripe');
    assert.equal(checkoutMode({ ...rehearsal, STRIPE_SECRET_KEY: 'sk_live_fake' }).mode, 'unavailable', 'a rehearsal never charges a real card');
    assert.equal(checkoutMode({ ...rehearsal, NODE_ENV: 'production' }).mode, 'unavailable', 'no rehearsal in production');
    assert.equal(checkoutMode({ ...stripe, STRIPE_SECRET_KEY: 'sk_test_fake' }).mode, 'unavailable', 'off unless switched on');
    // Browsers check form-action on the redirect after the Buy form too.
    assert.match(fs.readFileSync(path.join(root, 'middleware/cspNonce.js'), 'utf8'), /formAction: \["'self'", 'https:\/\/checkout\.stripe\.com'\]/);

    // The real provider code, with Stripe's answers stubbed at fetch: nothing leaves this machine.
    appClock = null; // this app runs on the real clock
    const sent = [];
    const sessions = {}; // provider session id -> status
    let stripeDown = false;
    const fetchStub = async (url, init) => {
      const at = new URL(url).pathname;
      if (stripeDown) throw new TypeError('fetch failed');
      if (init.method === 'GET' && at === '/v1/prices/price_bp') return { ok: true, json: async () => ({ id: 'price_bp', unit_amount: 4900, currency: 'usd', type: 'one_time', recurring: null, product: 'prod_bp', active: true }) };
      if (at === '/v1/checkout/sessions') { sent.push(new URLSearchParams(init.body)); const id = `cs_test_${sent.length}`; sessions[id] = 'open'; return { ok: true, json: async () => ({ id, url: `https://checkout.stripe.com/c/pay/${id}` }) }; }
      const [, id, expire] = at.match(/^\/v1\/checkout\/sessions\/(cs_test_\d+)(\/expire)?$/) || [];
      if (id && !expire) return { ok: true, json: async () => ({ id, status: sessions[id] }) };
      if (id && sessions[id] === 'open') { sessions[id] = 'expired'; return { ok: true, json: async () => ({ id, status: 'expired' }) }; }
      return { ok: false, status: 404, json: async () => ({}) };
    };
    const provider = require('../services/businessBeta/blueprint/stripeProvider').createStripeProvider(rehearsal, fetchStub);
    const db = await freshDb();
    const app = await startApp({ db, env: rehearsal, box: { mailer: { isEmailConfigured: () => false } }, provider });
    const c = client(app.base);
    const bought = await buy(c, PINECREST);
    assert.equal(bought.res.status, 303);
    assert.equal(bought.res.headers.location, 'https://checkout.stripe.com/c/pay/cs_test_1');
    assert.equal(sent.length, 1);
    assert.equal(sent[0].get('adaptive_pricing[enabled]'), 'false', 'always charged in usd');
    assert.equal(sent[0].get('payment_method_types[0]'), 'card', 'no delayed payment methods');
    assert.equal(sent[0].get('line_items[0][price]'), 'price_bp');
    const ref = sent[0].get('metadata[order_ref]');
    assert.equal(sent[0].get('success_url'), `https://www.example.test${PATH}/order/${ref}?returned=1`);
    // The private link survives the refresh the page asks for, and goes once the payment is confirmed and it was shown.
    for (let i = 0; i < 2; i += 1) assert.match((await c.get(`${PATH}/order/${ref}?returned=1`)).text, /\?access=/, 'the link stays while the payment is pending');
    // Paid, but the event is late: buying again must not open a second checkout, however often it is tried.
    sessions.cs_test_1 = 'complete';
    const unpaidPage = (await c.get(`${PATH}/order/${ref}`)).text;
    for (let i = 0; i < 2; i += 1) {
      const retry = await c.post(`${PATH}/order/${ref}/pay`, { _csrf: csrfOf(unpaidPage) });
      assert.equal(retry.headers.location, `${PATH}/order/${ref}?returned=1`, 'shown as being confirmed, not sold again');
    }
    assert.equal(sent.length, 1, 'no second checkout');
    // An order that really is unpaid still gets a fresh checkout, and the old one can no longer be paid.
    const other = client(app.base);
    await buy(other, TWO_OAKS);
    const otherRef = sent[1].get('metadata[order_ref]');
    const reopened = await other.post(`${PATH}/order/${otherRef}/pay`, { _csrf: csrfOf((await other.get(`${PATH}/order/${otherRef}`)).text) });
    assert.equal(reopened.headers.location, 'https://checkout.stripe.com/c/pay/cs_test_3');
    assert.equal(sessions.cs_test_2, 'expired');
    // Two tabs at the same moment: however they interleave, at most one checkout can be paid.
    const { openCheckout } = require('../services/businessBeta/blueprint/orders');
    const tab = (from) => openCheckout(db, otherRef, { env: rehearsal, provider: from, origin: 'https://www.example.test' });
    await Promise.allSettled([tab(provider), tab(provider)]);
    assert.equal(Object.values(sessions).filter((status) => status === 'open').length, 1, 'one payable checkout');
    // The worst case: the first tab's checkout is still being created while the second tab opens its own.
    let creating; let release;
    const reached = new Promise((resolve) => { creating = resolve; });
    const held = new Promise((resolve) => { release = resolve; });
    const slow = tab({ ...provider, createSession: async (params) => { creating(); await held; return provider.createSession(params); } });
    const refused = assert.rejects(slow, { code: 'superseded' });
    await reached;
    const winner = await tab(provider);
    release();
    await refused;
    assert.deepEqual(Object.keys(sessions).filter((id) => sessions[id] === 'open'), [winner.url.split('/').pop()], 'only the newer checkout can be paid');
    // The provider is down: nothing new opens, and the customer is not told that nothing was charged.
    const opened = sent.length;
    stripeDown = true;
    const down = await other.post(`${PATH}/order/${otherRef}/pay`, { _csrf: csrfOf((await other.get(`${PATH}/order/${otherRef}`)).text) });
    stripeDown = false;
    assert.equal(sent.length, opened);
    const downPage = (await other.get(down.headers.location)).text;
    assert.match(downPage, /already paid, please don't pay again/);
    assert.ok(!/Nothing was charged/.test(downPage));
    const event = { id: 'evt_rehearsal_1', type: 'checkout.session.completed', livemode: false, data: { object: { id: 'cs_test_1', mode: 'payment', payment_status: 'paid', amount_total: 4900, currency: 'usd', payment_intent: 'pi_test_1', metadata: { product: 'ai_blueprint', offer: 'blueprint_49_v1', order_ref: ref, checkout_id: sent[0].get('metadata[checkout_id]') } } } };
    // Sales were switched off while the customer was on Stripe's page: the payment still counts.
    const off = await startApp({ db, env: { ...rehearsal, BUSINESS_BLUEPRINT: '' }, box: { mailer: { isEmailConfigured: () => false } } });
    assert.equal(JSON.parse((await postEvent(client(off.base), event)).text).outcome, 'paid');
    // An inquiry that closes without becoming a dispute releases the order again.
    const charge = async (type, status) => JSON.parse((await postEvent(client(off.base), { id: `evt_${type}_${status}`, type, livemode: false, data: { object: { payment_intent: 'pi_test_1', status } } })).text).outcome;
    assert.equal(await charge('charge.dispute.created', 'warning_needs_response'), 'disputed');
    await charge('charge.dispute.closed', 'warning_closed');
    assert.equal((await get(db, 'SELECT payment_state FROM business_blueprint_orders WHERE reference = ?', [ref])).payment_state, 'paid');
    await off.close();
    const paidPage = (await c.get(`${PATH}/order/${ref}?returned=1`)).text;
    assert.match(paidPage, /payment is confirmed/);
    assert.match(paidPage, /\?access=/);
    assert.ok(!/\?access=/.test((await c.get(`${PATH}/order/${ref}`)).text), 'then it is not shown again');
    await app.close();
  });

  await test('the configured price must be exactly $49 USD, one time, on the Blueprint product, and the signature check matches the shared one', async () => {
    const env = { STRIPE_BLUEPRINT_PRICE_ID: 'price_bp', STRIPE_BLUEPRINT_PRODUCT_ID: 'prod_bp' };
    const good = { id: 'price_bp', unit_amount: 4900, currency: 'usd', type: 'one_time', recurring: null, product: 'prod_bp', active: true };
    assert.deepEqual(priceProblems(good, env), []);
    for (const bad of [{ unit_amount: 49900 }, { currency: 'eur' }, { type: 'recurring', recurring: { interval: 'month' } }, { product: 'prod_premium' }, { active: false }, { id: 'price_other' }]) assert.ok(priceProblems({ ...good, ...bad }, env).length, JSON.stringify(bad));
    const raw = Buffer.from('{"a":1}'); const t = Math.floor(Date.now() / 1000); const header = `t=${t},v1=${signature.signPayload('s', t, raw.toString())}`;
    const tampered = header.replace(/.$/, (c) => (c === '0' ? '1' : '0')); // always a different last character
    assert.equal(signature.verifySignature('s', header, raw), true);
    assert.equal(signature.verifySignature('s', tampered, raw), false);
    if (commercialRoutes) {
      const shared = require('../services/commercialBilling');
      for (const [secret, h, body] of [['s', header, raw], ['s', tampered, raw], ['x', header, raw], ['s', `t=${t - 400},v1=${signature.signPayload('s', t - 400, raw.toString())}`, raw]]) assert.equal(signature.verifySignature(secret, h, body), shared.verifyStripeSignature(secret, h, body), `agrees for ${h.slice(0, 20)}`);
    }
    assert.equal(OFFER.amount_cents, 4900);
    const offerSource = fs.readFileSync(path.join(root, 'services/businessBeta/blueprint/offer.js'), 'utf8') + fs.readFileSync(path.join(root, 'services/businessBeta/blueprint/orders.js'), 'utf8');
    const code = offerSource.split('\n').filter((line) => !/^\s*\/\//.test(line)).join('\n');
    assert.ok(!/49900|DEFAULT_AMOUNT_CENTS|COMMERCIAL_ASSESSMENT_AMOUNT_CENTS/.test(code), 'the legacy $499 default is never read');
  });

  await test('the Blueprint code loads no model, no unreleased generator and no mail or payment library; the hosted checkout is never called', async () => {
    const seen = new Set(); const visit = (file) => { if (seen.has(file)) return; seen.add(file); for (const [, target] of fs.readFileSync(file, 'utf8').matchAll(/require\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) { const next = path.resolve(path.dirname(file), target); const found = [next, `${next}.js`, path.join(next, 'index.js')].find((name) => fs.existsSync(name) && fs.statSync(name).isFile()); if (found && !/emailService|auth\.js|database\.js|stripeProvider/.test(found)) visit(found); } };
    for (const file of ['routes.js', 'webhook.js', 'orders.js', 'generate.js', 'alerts.js', 'package.js']) visit(path.join(root, 'services/businessBeta/blueprint', file));
    const files = [...seen].map((file) => path.relative(root, file));
    for (const name of ['advisor', 'services/blueprint/', 'assessmentEngine/premium', 'assessmentEngine/providers', 'commercialAssessment', 'commercialBilling', 'reasoning-pilot']) assert.ok(!files.some((file) => file.includes(name)), `${name} must not load`);
    const provider = fs.readFileSync(path.join(root, 'services/businessBeta/blueprint/stripeProvider.js'), 'utf8');
    assert.match(provider, /api\.stripe\.com/, 'the hosted checkout exists for later');
    assert.ok(!files.includes('services/businessBeta/blueprint/stripeProvider.js'), 'and is loaded only by server.js');
  });

  await app.close();
  assert.deepEqual(attempts, [], 'no network outside loopback');
  for (const handle of opened) if (handle.close) await handle.close();
  console.log(`business blueprint checks: ${passed} passed, 0 failed. Database: ${opened[0].engine}. Views: ${view.name}. Webhook: ${commercialRoutes ? 'the real /api/v1/billing/webhook route' : 'the Blueprint handler (sqlite3 package absent)'}. Network outside loopback: ${attempts.length}.${samplesAt ? ` Samples: ${samplesAt}` : ''}`);
})().catch((error) => { console.error(error.message); process.exit(1); });
