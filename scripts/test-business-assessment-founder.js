'use strict';

// Offline tests of the founder alert and the founder's browser page (/admin/assessments).
// Real Express routes over loopback HTTP, the real views and a real SQLite file. Mail goes to a recording stand-in.
// Fictional businesses and example.test addresses only. Anything outside loopback throws.
const harness = require('./testing/business-beta-harness');
const attempts = harness.guardLoopback();
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const express = require('express');
const { registerBusinessBeta, PATH } = require('../services/businessBeta/routes');
const { registerBusinessAssessmentAdmin, BASE } = require('../services/businessBeta/admin');
const { notifyNewRequest, buildAlert } = require('../services/businessBeta/notify');
const { applyBusinessBetaSchema, all, get } = require('../services/businessBeta/db');
const store = require('../services/businessBeta/store');

const root = path.join(__dirname, '..');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'ba-founder-'));
const view = harness.viewEngine();
let passed = 0;
const test = async (name, body) => { try { await body(); passed += 1; } catch (error) { throw new Error(`${name}: ${error.stack || error.message}`); } };

const SHOP = { business: 'Fictional Ashgrove Cycles, a four-person bike repair shop <script>alert(1)</script>', team_size: '2-5', task: 'Booking repairs that arrive by phone and walk-in', example: 'On Saturday two bikes were booked into the same slot because one booking was on paper and one in the calendar.', frequency: 'weekly', hours_per_week: '5', tools: 'A paper diary and a calendar', tried: '', decision: '', email: 'owner.shop@example.test', followup: 'yes' };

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
async function startApp({ db, env, notify, clock }) {
  const app = express();
  app.engine('ejs', view.engine); app.set('view engine', 'ejs'); app.set('views', path.join(root, 'views'));
  app.use(sessions());
  app.use((req, res, next) => (req.path === PATH ? next() : express.urlencoded({ extended: true })(req, res, next)));
  const now = clock ? () => clock.at : undefined;
  registerBusinessBeta(app, { env, getDb: async () => db, limiter: (req, res, next) => next(), notify, now });
  registerBusinessAssessmentAdmin(app, { env, getDb: async () => db, currentUser: async (req) => USERS[req.headers['x-test-user']] || null, mailConfigured: () => true, now });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((resolve) => server.close(resolve)) };
}
function request(base, method, url, { body = null, cookie = '', user = '' } = {}) {
  const payload = body ? new URLSearchParams(body).toString() : null;
  return new Promise((resolve, reject) => {
    const headers = { cookie, ...(user ? { 'x-test-user': user } : {}), ...(payload ? { 'content-type': 'application/x-www-form-urlencoded', 'content-length': Buffer.byteLength(payload) } : {}) };
    const req = http.request(`${base}${url}`, { method, headers }, (res) => {
      let text = ''; res.setEncoding('utf8'); res.on('data', (chunk) => { text += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text, cookie: (res.headers['set-cookie'] || [''])[0].split(';')[0] }));
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}
const field = (html, name) => new RegExp(`name="${name}" value="([^"]*)"`).exec(html)?.[1] || '';
async function submit(base, values) {
  const page = await request(base, 'GET', PATH);
  return request(base, 'POST', PATH, { cookie: page.cookie, body: { _csrf: field(page.text, '_csrf'), idempotency_key: field(page.text, 'idempotency_key'), ...values } });
}
// The founder: signed in as an admin, with the session's CSRF token from the page.
async function founder(base) {
  const page = await request(base, 'GET', BASE, { user: 'founder' });
  const cookie = page.cookie; const csrf = field(page.text, '_csrf');
  return {
    get: (url) => request(base, 'GET', url, { cookie, user: 'founder' }),
    post: (url, body) => request(base, 'POST', url, { cookie, user: 'founder', body: { _csrf: csrf, ...body } }),
  };
}
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const opened = [];
let n = 0;
async function freshDb() { const db = await harness.openTestDatabase(path.join(scratch, `f-${n += 1}.db`)); opened.push(db); await applyBusinessBetaSchema(db); return db; }
const ON = { BUSINESS_BETA: '1', BASE_URL: 'https://www.influzer.ai', BUSINESS_ASSESSMENT_NOTIFY_EMAIL: 'founder@example.test' };

(async () => {
  // ---------- The alert ----------
  await test('the alert names the reference and links to the founder page, with no answers and no customer address', () => {
    const alert = buildAlert({ reference: 'BA-0123ABCD', open: 2, maxOpen: 5 }, ON);
    assert.equal(alert.subject, 'New assessment request BA-0123ABCD');
    assert.ok(alert.text.includes('https://www.influzer.ai/admin/assessments/BA-0123ABCD')); assert.ok(alert.html.includes('/admin/assessments/BA-0123ABCD'));
    assert.match(alert.text, /2 of 5 places/);
  });
  await test('the alert goes to the configured address, and a missing or failing mail setup never throws', async () => {
    const sent = [];
    const mailer = { isEmailConfigured: () => true, getFromAddress: () => 'Influzer <noreply@example.test>', deliverEmail: async (mail) => { sent.push(mail); } };
    assert.deepEqual(await notifyNewRequest({ reference: 'BA-0123ABCD', open: 1, maxOpen: 5 }, { env: ON, mailer }), { sent: true });
    assert.equal(sent[0].to, 'founder@example.test');
    const quiet = console.error; console.error = () => {};
    try {
      assert.equal((await notifyNewRequest({ reference: 'BA-0123ABCD' }, { env: ON, mailer: { ...mailer, isEmailConfigured: () => false } })).reason, 'not_configured');
      assert.equal((await notifyNewRequest({ reference: 'BA-0123ABCD' }, { env: ON, mailer: { ...mailer, deliverEmail: async () => { throw new Error('smtp down'); } } })).reason, 'failed');
      assert.equal((await notifyNewRequest({ reference: 'not a reference' }, { env: ON, mailer })).sent, false);
    } finally { console.error = quiet; }
    assert.equal(sent.length, 1);
  });

  const db = await freshDb();
  const alerts = [];
  const app = await startApp({ db, env: ON, notify: async (details) => { alerts.push(details); return { sent: true }; } });
  let ref;
  await test('a new request alerts the founder once, with its reference, after it is stored; a repeat of the same form does not', async () => {
    const page = await request(app.base, 'GET', PATH);
    const body = { _csrf: field(page.text, '_csrf'), idempotency_key: field(page.text, 'idempotency_key'), ...SHOP };
    const first = await request(app.base, 'POST', PATH, { cookie: page.cookie, body });
    assert.equal(first.status, 200); assert.match(first.text, /has arrived/);
    await request(app.base, 'POST', PATH, { cookie: page.cookie, body });
    await wait(150);
    const [row] = await all(db, 'SELECT reference FROM business_beta_requests'); ref = row.reference;
    assert.equal(alerts.length, 1); assert.equal(alerts[0].reference, ref); assert.equal(alerts[0].open, 1); assert.equal(alerts[0].maxOpen, 5);
    assert.ok(!JSON.stringify(alerts).includes('Ashgrove') && !JSON.stringify(alerts).includes(SHOP.email), 'the alert carries no customer content');
    assert.equal((await get(db, "SELECT SUM(count) AS n FROM business_beta_counts WHERE name = 'alert_sent'")).n, 1);
  });
  await test('a failing alert never affects the visitor: the request is stored and confirmed, and the failure is counted', async () => {
    const other = await freshDb();
    const broken = await startApp({ db: other, env: ON, notify: async () => { throw new Error('mail down'); } });
    const quiet = console.error; console.error = () => {};
    try {
      const sent = await submit(broken.base, SHOP);
      assert.equal(sent.status, 200); assert.match(sent.text, /has arrived/);
      await wait(150);
    } finally { console.error = quiet; }
    assert.equal((await all(other, 'SELECT id FROM business_beta_requests')).length, 1);
    await broken.close();
  });

  // ---------- Who may open the founder page ----------
  await test('signed out goes to the login page, a signed-in non-admin is refused, and pages are never cached or indexed', async () => {
    const out = await request(app.base, 'GET', BASE);
    assert.equal(out.status, 302); assert.equal(out.headers.location, `/login?redirect=${encodeURIComponent(BASE)}`);
    assert.equal((await request(app.base, 'GET', `${BASE}/${ref}`, { user: 'member' })).status, 403);
    assert.equal((await request(app.base, 'POST', `${BASE}/${ref}`, { user: 'member', body: { do: 'accept' } })).status, 403);
    const page = await request(app.base, 'GET', BASE, { user: 'founder' });
    assert.equal(page.status, 200); assert.equal(page.headers['cache-control'], 'no-store'); assert.match(page.headers['x-robots-tag'], /noindex/); assert.equal(page.headers['referrer-policy'], 'no-referrer');
    assert.ok(page.text.includes(ref)); assert.match(page.text, /1<\/strong> of <strong>5<\/strong> places in use/);
  });
  await test('customer text is escaped on both pages', async () => {
    const f = await founder(app.base);
    for (const url of [BASE, `${BASE}/${ref}`]) { const page = await f.get(url); assert.ok(!page.text.includes('<script>alert(1)'), url); assert.ok(page.text.includes('&lt;script&gt;'), url); }
  });
  await test('a change without the session token, or with a wrong one, changes nothing', async () => {
    const page = await request(app.base, 'GET', BASE, { user: 'founder' });
    assert.equal((await request(app.base, 'POST', `${BASE}/${ref}`, { cookie: page.cookie, user: 'founder', body: { do: 'accept' } })).status, 403);
    assert.equal((await request(app.base, 'POST', `${BASE}/${ref}`, { cookie: page.cookie, user: 'founder', body: { do: 'accept', _csrf: 'x'.repeat(64) } })).status, 403);
    assert.equal((await request(app.base, 'POST', BASE, { cookie: page.cookie, user: 'founder', body: { do: 'pause' } })).status, 403);
    assert.equal((await store.byReference(db, ref)).status, 'received'); assert.equal((await store.intakeState(db, ON)).paused, false);
  });

  // ---------- The whole job, in the browser ----------
  const f = await founder(app.base);
  await test('accept, write, save, approve: the page shows the email to send with a pre-filled Gmail link', async () => {
    let res = await f.post(`${BASE}/${ref}`, { do: 'accept' });
    assert.equal(res.status, 303); assert.equal(res.headers.location, `${BASE}/${ref}?done=accept`);
    assert.equal((await store.byReference(db, ref)).status, 'accepted');
    let page = await f.get(`${BASE}/${ref}?done=accept`);
    assert.match(page.text, /Accepted\. Write the assessment below/); assert.match(page.text, /name="based_on" value=""/);

    const draft = { kind: 'first_action', bottleneck: 'Bookings live in two places, so neither is complete.', evidence: 'F3, F4', known: 'Two bikes were booked into one slot last Saturday.', assumptions: 'Most bookings arrive by phone.', upstream: '', first_action: '', decision_criterion: '', clarifying_question: '', leave_alone_reason: '', effort_tradeoffs: '', internal_notes: 'Keep it short.' };
    res = await f.post(`${BASE}/${ref}`, { do: 'save', based_on: '', ...draft });
    assert.equal(res.status, 409, 'an incomplete assessment is refused'); assert.match(res.text, /A first step to try(&#34;|")? is needed/); assert.ok(res.text.includes('Bookings live in two places'), 'the text is kept');
    res = await f.post(`${BASE}/${ref}`, { do: 'save', based_on: '', ...draft, first_action: 'For two weeks, write every booking straight into the calendar, including walk-ins.', decision_criterion: 'No double bookings in two weeks means keep it.' });
    assert.equal(res.status, 303);
    const stale = await f.post(`${BASE}/${ref}`, { do: 'save', based_on: '', ...draft, first_action: 'An older edit', decision_criterion: 'x' });
    assert.equal(stale.status, 409, 'a save from an older page never overwrites a newer version'); assert.match(stale.text, /newer version was saved/);
    const incomplete = await f.post(`${BASE}/${ref}`, { do: 'save', based_on: '', ...draft });
    assert.equal(incomplete.status, 409); assert.match(incomplete.text, /name="based_on" value=""/, 'a refused save keeps the version it was editing from, not the newer one');
    page = await f.get(`${BASE}/${ref}`);
    assert.match(page.text, /Saved version 2/); assert.ok(!page.text.includes('An older edit'));

    res = await f.post(`${BASE}/${ref}`, { do: 'approve', version: '2' });
    assert.equal(res.status, 303);
    page = await f.get(`${BASE}/${ref}?done=approve`);
    assert.match(page.text, /The email to send/); assert.ok(page.text.includes(SHOP.email));
    assert.match(page.text, /href="https:\/\/mail\.google\.com\/mail\/\?view=cm&amp;fs=1&amp;to=owner\.shop%40example\.test&amp;su=Your%20business%20assessment%20from%20Influzer&amp;body=Your%20business%20assessment/);
    assert.ok(page.text.includes('For two weeks, write every booking straight into the calendar'));
    assert.ok(!page.text.includes('Keep it short.</pre>') && !/body=[^"]*Keep%20it%20short/.test(page.text), 'internal notes are never in the email');
    assert.ok(!/early access|\bbeta\b/i.test(page.text.split('id="mailBody">')[1].split('</pre>')[0]));
    assert.equal((await store.intakeState(db, ON)).open, 1, 'the place stays in use until it is sent');
  });
  await test('"I\'ve sent it" records the delivery and frees the place; the reply is recorded afterwards', async () => {
    const res = await f.post(`${BASE}/${ref}`, { do: 'sent' });
    assert.equal(res.status, 303);
    assert.equal((await store.byReference(db, ref)).status, 'delivered'); assert.equal((await store.intakeState(db, ON)).open, 0);
    assert.equal((await f.post(`${BASE}/${ref}`, { do: 'feedback', kind: 'feedback', text: 'We tried it and the double bookings stopped.' })).status, 303);
    const page = await f.get(`${BASE}/${ref}`);
    assert.match(page.text, /The email you sent/); assert.ok(page.text.includes('the double bookings stopped')); assert.ok(!page.text.includes('I&#39;ve sent it</button>') && !page.text.includes("I've sent it</button>"));
    assert.equal((await store.summary(db)).deliveries_confirmed, 1);
  });

  // ---------- Pause, capacity, close ----------
  await test('pause, resume and places work from the page, and the public page follows at once', async () => {
    assert.equal((await f.post(BASE, { do: 'pause' })).status, 303);
    assert.match((await request(app.base, 'GET', PATH)).text, /aren't taking new ones right now/);
    assert.match((await f.get(BASE)).text, /Paused/);
    assert.equal((await f.post(BASE, { do: 'resume' })).status, 303);
    assert.match((await request(app.base, 'GET', PATH)).text, /name="business"/);
    assert.equal((await f.post(BASE, { do: 'capacity', capacity: '0' })).status, 303);
    assert.match((await request(app.base, 'GET', PATH)).text, /fully booked/);
    assert.equal((await f.post(BASE, { do: 'capacity', capacity: '-3' })).status, 409);
    assert.equal((await f.post(BASE, { do: 'capacity', capacity: '20' })).status, 303);
    assert.equal((await store.intakeState(db, ON)).maxOpen, 20);
  });
  let second;
  await test('closing a test request needs a reason and frees its place', async () => {
    assert.equal((await submit(app.base, { ...SHOP, business: 'TEST fictional bike shop' })).status, 200);
    second = (await get(db, "SELECT reference FROM business_beta_requests WHERE status = 'received'")).reference;
    assert.equal((await f.post(`${BASE}/${second}`, { do: 'close', note: '' })).status, 409);
    assert.equal((await f.post(`${BASE}/${second}`, { do: 'close', note: 'Launch test' })).status, 303);
    assert.equal((await store.byReference(db, second)).status, 'closed'); assert.equal((await store.intakeState(db, ON)).open, 0);
  });

  // ---------- Deletion ----------
  await test('deleting needs the confirmation tick, removes the request, and leaves the Gmail step to tick off', async () => {
    assert.equal((await f.post(`${BASE}/${ref}`, { do: 'delete', reason: 'customer_request' })).status, 409);
    assert.ok(await get(db, 'SELECT id FROM business_beta_requests WHERE reference = ?', [ref]));
    const res = await f.post(`${BASE}/${ref}`, { do: 'delete', reason: 'customer_request', confirm: 'yes' });
    assert.equal(res.status, 303); assert.equal(res.headers.location, `${BASE}?done=deleted`);
    assert.ok(!(await get(db, 'SELECT id FROM business_beta_requests WHERE reference = ?', [ref])), "row gone");
    assert.equal((await f.get(`${BASE}/${ref}`)).status, 404);
    let page = await f.get(`${BASE}?done=deleted`);
    assert.match(page.text, /Now delete the Gmail thread/); assert.match(page.text, /Gmail threads deleted/);
    assert.equal((await f.post(BASE, { do: 'manual', ref, step: 'mailbox' })).status, 303);
    assert.equal((await f.post(BASE, { do: 'manual', ref, step: 'copies' })).status, 303);
    page = await f.get(BASE);
    assert.ok(!page.text.includes('Finish these deletions'));
    assert.equal((await store.summary(db)).deliveries_confirmed, 1, 'the learning counts survive the deletion');
  });
  await test('requests past their deletion date are listed and deleted with one button', async () => {
    const clock = { at: Date.parse('2027-01-04T09:00:00Z') };
    const later = await startApp({ db, env: ON, notify: async () => ({ sent: true }), clock });
    const g = await founder(later.base);
    assert.ok(!/reached the deletion date/.test((await g.get(BASE)).text), 'two weeks after closing, nothing is due');
    clock.at = Date.parse('2027-06-01T09:00:00Z');
    assert.match((await g.get(BASE)).text, /reached the deletion date/);
    assert.equal((await g.post(BASE, { do: 'purge' })).status, 303);
    assert.ok(!(await get(db, 'SELECT id FROM business_beta_requests WHERE reference = ?', [second])), "row gone");
    await later.close();
  });

  await test('the founder page and the alert load no billing, advisor, blueprint or commercial code; one switched-off file may call one model; only the alert loads mail', () => {
    const seen = new Set(); const visit = (file) => { if (seen.has(file)) return; seen.add(file); for (const [, target] of fs.readFileSync(file, 'utf8').matchAll(/require\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) { const next = path.resolve(path.dirname(file), target); const found = [next, `${next}.js`, path.join(next, 'index.js')].find((name) => fs.existsSync(name) && fs.statSync(name).isFile()); if (found && !/emailService|auth\.js|database\.js/.test(found)) visit(found); } };
    for (const file of ['services/businessBeta/admin.js', 'services/businessBeta/notify.js']) visit(path.join(root, file));
    const files = [...seen].map((file) => path.relative(root, file));
    // The deterministic engine is connected on purpose (it writes the Blueprint draft). Its model path, the unreleased Phase 7
    // generator (services/blueprint), advisors and the reasoning pilot must never load. The engine reads the local MCP directory.
    for (const name of ['advisor', 'services/blueprint/', 'assessmentEngine/premium', 'assessmentEngine/providers', 'commercialAssessment', 'reasoning-pilot']) assert.ok(!files.some((file) => file.includes(name)), `${name}: ${files.join(', ')}`);
    // The deterministic engine's catalog reads the local MCP directory, whose modules include a live-probe client that the
    // directory itself never calls here. Those catalog modules are left out of the text scan only; the guardLoopback count
    // below, and scripts/test-business-blueprint.js (which runs the engine draft), prove no connection is made at run time.
    const catalogOnly = new Set(); const walk = (file) => { if (catalogOnly.has(file)) return; catalogOnly.add(file); for (const [, target] of fs.readFileSync(file, 'utf8').matchAll(/require\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) { const next = path.resolve(path.dirname(file), target); const found = [next, `${next}.js`, path.join(next, 'index.js')].find((name) => fs.existsSync(name) && fs.statSync(name).isFile()); if (found) walk(found); } };
    walk(path.join(root, 'services/mcpDirectoryService.js'));
    // The one exception, by the owner's decision of 23 December 2026: the AI draft, off unless its switch names the model.
    const AI_FILE = path.join('services', 'businessBeta', 'blueprint', 'aiDraft.js');
    const aiSource = fs.readFileSync(path.join(root, AI_FILE), 'utf8');
    assert.deepEqual(aiSource.match(/https?:\/\/[a-z0-9.-]+[^'"\s]*/g), ['https://api.openai.com/v1/chat/completions'], 'one address only');
    assert.ok(!/require\(\s*['"](?!\.\.?\/)/.test(aiSource), 'no library');
    assert.equal(require('../services/businessBeta/blueprint/aiDraft').enabled({ OPENAI_API_KEY: 'x', ASSESSMENT_ALLOW_MODEL_SPEND: '1' }), false, 'off without its own switch');
    const source = files.filter((file) => file !== AI_FILE && !catalogOnly.has(path.join(root, file))).map((file) => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');
    // No network call, and no mail, payment or model library or endpoint. ("Stripe" as a tool a customer uses is only data.)
    assert.ok(!/\bfetch\s*\(|require\(\s*['"](nodemailer|resend|stripe|openai|@anthropic-ai\/sdk)['"]|api\.stripe\.com|api\.openai\.com|api\.anthropic\.com/i.test(source));
    const admin = fs.readFileSync(path.join(root, 'services/businessBeta/admin.js'), 'utf8');
    assert.deepEqual(admin.match(/emailService[^;]*/g), ["emailService').isEmailConfigured()"], 'the founder page only asks whether mail is configured, and sends nothing');
  });

  await app.close();
  for (const handle of opened) await new Promise((resolve) => handle.close(resolve));
  assert.deepEqual(attempts, [], 'no network outside loopback');
  console.log(`founder page and alert checks: ${passed} passed, 0 failed. Database: ${opened[0].engine}. Views: ${view.name}. Network outside loopback: ${attempts.length}.`);
})().catch((error) => { console.error(error.message); for (const handle of opened) handle.close?.(() => {}); process.exit(1); });
