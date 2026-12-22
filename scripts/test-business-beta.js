'use strict';

// End-to-end offline tests of the public business-assessment beta.
// Two fictional businesses, two dummy recipients at example.test, and an unauthorized visitor.
// Real Express routes over loopback HTTP, the real views, a real SQLite file, the operator command, and a local outbox.
// No model, mail, payment, analytics or other network traffic. Anything outside loopback throws.
const harness = require('./testing/business-beta-harness');
const attempts = harness.guardLoopback();
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const express = require('express');
const store = require('../services/businessBeta/store');
const flags = require('../services/businessBeta/flags');
const { registerBusinessBeta, PATH, HONEYPOT } = require('../services/businessBeta/routes');
const { applyBusinessBetaSchema, all, get } = require('../services/businessBeta/db');
const { validateIntake } = require('../services/businessBeta/intake');
const cli = require('./business-beta');

const root = path.join(__dirname, '..');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'business-beta-'));
const view = harness.viewEngine();
let checks = 0;
const test = async (name, body) => { try { await body(); checks += 1; } catch (error) { throw new Error(`${name}: ${error.stack || error.message}`); } };

// Two fictional businesses. Every detail is invented.
const BAKERY = { business: 'Fictional Fernhill Bakery, a seven-person wholesale bakery', team_size: '6-15', task: 'Taking wholesale orders from cafes by text and phone, then retyping them into a spreadsheet', example: 'Last Monday three cafes changed their orders by text after the spreadsheet was printed, so two dozen loaves were baked twice and one cafe was short.', frequency: 'daily', hours_per_week: '9', tools: 'A shared spreadsheet and the shop phone', tried: 'We asked cafes to order by Sunday night. About half do.', decision: 'Whether to pay for an ordering tool', email: 'owner.one@example.test' };
const FRAMER = { business: 'Fictional Larkspur Framing, a five-person picture framer', team_size: '2-5', task: 'Chasing customers to approve quotes', example: 'A customer took nine days and four calls to approve a quote because the PDF did not show the mount colour.', frequency: 'weekly', hours_per_week: '6', tools: 'PDF quotes by email', tried: '', decision: '', email: 'owner.two@example.test', followup: 'yes' };

// ---------- A local app: the real routes with a minimal cookie session, because express-session is not installed here ----------
function sessions() {
  const store_ = new Map();
  return (req, res, next) => {
    const sid = /(?:^|;\s*)sid=([a-f0-9]{32})/.exec(req.headers.cookie || '')?.[1];
    const id = sid && store_.has(sid) ? sid : crypto.randomBytes(16).toString('hex');
    if (!store_.has(id)) store_.set(id, {});
    req.session = store_.get(id);
    res.setHeader('Set-Cookie', `sid=${id}; HttpOnly; SameSite=Lax; Path=/`);
    next();
  };
}
async function startApp({ env, db, limiter }) {
  const app = express();
  app.engine('ejs', view.engine);
  app.set('view engine', 'ejs');
  app.set('views', path.join(root, 'views'));
  app.use(sessions());
  app.use(express.urlencoded({ extended: true }));
  registerBusinessBeta(app, { env, getDb: async () => db, limiter });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { app, server, base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((resolve) => server.close(resolve)) };
}
function request(base, method, url, { body = null, cookie = '' } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body ? new URLSearchParams(body).toString() : null;
    const req = http.request(`${base}${url}`, { method, headers: { cookie, ...(payload ? { 'content-type': 'application/x-www-form-urlencoded', 'content-length': Buffer.byteLength(payload) } : {}) } }, (res) => {
      let text = ''; res.setEncoding('utf8'); res.on('data', (chunk) => { text += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text, cookie: (res.headers['set-cookie'] || [''])[0].split(';')[0] }));
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}
// A visitor: loads the form, keeps the session cookie, and posts with the hidden fields the page gave them.
async function visitor(base) {
  const page = await request(base, 'GET', PATH);
  const field = (name) => new RegExp(`name="${name}" value="([^"]*)"`).exec(page.text)?.[1] || '';
  return { page, cookie: page.cookie, csrf: field('_csrf'), key: field('idempotency_key'), send: (values, extra = {}) => request(base, 'POST', PATH, { cookie: page.cookie, body: { _csrf: field('_csrf'), idempotency_key: field('idempotency_key'), ...values, ...extra } }) };
}
const rows = (db) => all(db, 'SELECT * FROM business_beta_requests ORDER BY id');
let dbCount = 0;
const opened = [];
async function freshDb() { const file = path.join(scratch, `beta-${dbCount += 1}.db`); const db = await harness.openTestDatabase(file); db.testFile = file; opened.push(db); await applyBusinessBetaSchema(db); return db; }
const ON = { BUSINESS_BETA: '1', BUSINESS_BETA_CTA: '1' };
const noLimit = (req, res, next) => next();

(async () => {
  // ---------- Switches ----------
  await test('switches are off by default, and the call to action needs both switches', () => {
    assert.equal(flags.businessBetaEnabled({}), false); assert.equal(flags.businessBetaCtaShown({}), false);
    assert.equal(flags.businessBetaCtaShown({ BUSINESS_BETA_CTA: '1' }), false, 'a call to action never points at a closed intake');
    assert.equal(flags.businessBetaCtaShown(ON), true); assert.equal(flags.defaultMaxOpen({}), 5);
  });
  await test('switch off: the page and direct posts answer 404, and the home page has no call to action', async () => {
    const db = await freshDb(); const app = await startApp({ env: {}, db, limiter: noLimit });
    assert.equal((await request(app.base, 'GET', PATH)).status, 404);
    assert.equal((await request(app.base, 'POST', PATH, { body: BAKERY })).status, 404);
    assert.equal((await rows(db)).length, 0); await app.close();
    const home = fs.readFileSync(path.join(root, 'views/home.ejs'), 'utf8');
    assert.match(home, /if \(typeof businessBetaCta !== 'undefined' && businessBetaCta\) \{ %><%- include\('partials\/business-assessment-cta'\)/);
    assert.match(fs.readFileSync(path.join(root, 'services/staticService.js'), 'utf8'), /businessBetaCta: require\('\.\/businessBeta\/flags'\)\.businessBetaCtaShown\(\)/);
  });
  await test('the call to action renders and links only to the beta page', () => {
    const html = harness.renderMini(path.join(root, 'views/partials/business-assessment-cta.ejs'), {});
    assert.match(html, /href="\/business-assessment"/); assert.ok(!/\/assessments|checkout|login|price|\$/i.test(html));
  });

  // ---------- The public journey ----------
  const db = await freshDb();
  const app = await startApp({ env: ON, db, limiter: noLimit });
  await test('switch on: an anonymous visitor gets the offer and the form, with no login, checkout or result', async () => {
    const page = await request(app.base, 'GET', PATH);
    assert.equal(page.status, 200); assert.equal(page.headers['cache-control'], 'no-store');
    for (const text of ['Where could your business save time?', 'Free business assessment', 'no account, no payment and no sales call', 'written and reviewed by a person', 'three business days', "What you'll need", '(fictional)', 'How we use what you send', '90 days', 'support@influzer.ai', 'name="_csrf"', 'name="idempotency_key"', `name="${HONEYPOT}"`, 'name="followup" type="checkbox" value="yes" />']) assert.ok(page.text.includes(text), text);
    assert.ok(!/href="\/assessments|checkout|\/login\?|instant results|guaranteed|Blueprint|premium/i.test(page.text.replace(/site-header[\s\S]*?<\/header>/, '')), 'no login, checkout, paid report or overpromise');
    assert.ok(!/AI-generated|generated by AI/i.test(page.text));
    // Offered as a product: no customer-facing beta, early-access, pilot, trial or experiment wording anywhere a customer reads.
    const customerText = [page.text, harness.renderMini(path.join(root, 'views/partials/business-assessment-cta.ejs'), {}),
      fs.readFileSync(path.join(root, 'views/business-assessment.ejs'), 'utf8').replace(/<%#[\s\S]*?%>/g, ''),
      fs.readFileSync(path.join(root, 'views/privacy.ejs'), 'utf8').split('id="business-assessment"')[1].split('</section>')[0],
      require('../services/businessBeta/draft').renderNote({ kind: 'first_action', bottleneck: 'x', known: 'x', assumptions: 'x', first_action: 'x', decision_criterion: 'x' }, { followup: true })].join('\n');
    assert.ok(!/\bbeta\b|early access|early-access|\bpilot\b|experiment|\btrial\b|testing/i.test(customerText.replace(/BUSINESS_BETA\w*|businessBeta\w*/g, '')), 'no beta or experiment wording for customers');
    assert.equal(page.headers['x-robots-tag'], undefined, 'the offer page may be indexed'); assert.match(page.text, /rel="canonical"/); assert.ok(!/name="robots" content="noindex"/.test(page.text));
    assert.match(page.text, /<meta name="viewport" content="width=device-width, initial-scale=1.0" \/>/);
    assert.match(fs.readFileSync(path.join(root, 'public/css/business-assessment.css'), 'utf8'), /@media \(max-width: 640px\)/);
  });
  await test('invalid input is refused on the server, keeps every answer, and escapes it', async () => {
    const v = await visitor(app.base);
    const sent = await v.send({ ...BAKERY, task: '', email: 'not-an-email', business: '<script>alert(1)</script> bakery' });
    assert.equal(sent.status, 422); assert.match(sent.text, /Please describe the recurring task/); assert.match(sent.text, /Please give an email address/);
    assert.ok(sent.text.includes('&lt;script&gt;alert(1)&lt;/script&gt; bakery')); assert.ok(!sent.text.includes('<script>alert(1)'));
    assert.ok(sent.text.includes(BAKERY.example)); assert.ok(sent.text.includes(`value="${v.key}"`), 'a retry keeps the same form key');
    assert.equal((await rows(db)).length, 0);
  });
  await test('contact details, links and impossible hours in the free text are refused', () => {
    for (const change of [{ example: 'Call 0161 496 0000 to see' }, { tools: 'see www.example.test' }, { tried: 'mail jo@example.test' }, { hours_per_week: '200' }, { frequency: 'hourly' }]) assert.equal(validateIntake({ ...BAKERY, ...change }).ok, false, JSON.stringify(change));
    assert.equal(validateIntake(BAKERY).ok, true);
  });
  await test('a missing or wrong CSRF token, and a filled trap field, store nothing', async () => {
    const v = await visitor(app.base);
    assert.equal((await request(app.base, 'POST', PATH, { cookie: v.cookie, body: { ...BAKERY, idempotency_key: v.key } })).status, 403);
    assert.equal((await v.send(BAKERY, { _csrf: 'x'.repeat(64) })).status, 403);
    const trapped = await v.send(BAKERY, { [HONEYPOT]: 'http://spam.example.test' }); assert.equal(trapped.status, 400); assert.ok(!/arrived/.test(trapped.text));
    assert.equal((await rows(db)).length, 0);
  });

  // Logs must never hold what visitors wrote.
  const logged = [];
  const original = { log: console.log, error: console.error };
  console.log = (...args) => logged.push(args.join(' ')); console.error = (...args) => logged.push(args.join(' '));
  let one; let two;
  try {
    await test('a valid request is stored before the confirmation, and the confirmation shows no private detail', async () => {
      one = await visitor(app.base);
      const sent = await one.send(BAKERY);
      assert.equal(sent.status, 200); assert.match(sent.text, /Thanks, your request has arrived/); assert.match(sent.text, /Nothing is generated or sent automatically/);
      const [row] = await rows(db); assert.equal(row.status, 'received'); assert.equal(row.email, BAKERY.email); assert.equal(row.followup_ok, 0);
      for (const secret of [BAKERY.email, 'Fernhill', 'retyping', row.reference]) assert.ok(!sent.text.includes(secret), secret);
      assert.ok(!/BA-[0-9A-F]{8}/.test(sent.text));
    });
    await test('a double click or a retry of the same form stores one request and confirms it again', async () => {
      const [a, b] = await Promise.all([one.send(BAKERY), one.send(BAKERY)]);
      assert.deepEqual([a.status, b.status], [200, 200]); assert.match(a.text + b.text, /has arrived/);
      assert.equal((await rows(db)).length, 1);
    });
    await test('a second visitor on a phone-sized form gets their own request, with follow-up permission kept separate', async () => {
      two = await visitor(app.base);
      assert.equal((await two.send(FRAMER)).status, 200);
      const list = await rows(db); assert.equal(list.length, 2); assert.equal(list[1].followup_ok, 1); assert.notEqual(list[0].reference, list[1].reference);
    });
  } finally { console.log = original.log; console.error = original.error; }
  await test('nothing a visitor wrote reaches the logs', () => { const text = logged.join('\n'); for (const secret of [BAKERY.email, FRAMER.email, 'Fernhill', 'Larkspur', 'mount colour']) assert.ok(!text.includes(secret), secret); });

  // ---------- An unauthorized visitor ----------
  await test('an unauthorized visitor finds no request, draft, approval or result anywhere on the web', async () => {
    const [row] = await rows(db);
    for (const url of [`${PATH}/${row.id}`, `${PATH}/${row.reference}`, `${PATH}?ref=${row.reference}`, `${PATH}/1/draft`, `${PATH}/admin`, '/assessments']) {
      const seen = await request(app.base, 'GET', url);
      assert.ok(!seen.text.includes(BAKERY.email) && !seen.text.includes('Fernhill'), url);
      if (url !== `${PATH}?ref=${row.reference}`) assert.equal(seen.status, 404, url);
    }
    const routes = app.app.router.stack.filter((layer) => layer.route).map((layer) => `${Object.keys(layer.route.methods).join(',')} ${layer.route.path}`);
    assert.deepEqual(routes.sort(), [`get ${PATH}`, `post ${PATH}`], 'the beta adds only the public page and its form post');
  });

  // ---------- Capacity and pause ----------
  await test('two simultaneous requests for the last slot: exactly one is stored, and the other is told it was not', async () => {
    await store.setCapacity(db, 3);
    const [a, b] = [await visitor(app.base), await visitor(app.base)];
    const results = await Promise.all([a.send({ ...BAKERY, email: 'slot.a@example.test' }), b.send({ ...FRAMER, email: 'slot.b@example.test' })]);
    assert.deepEqual(results.map((item) => item.status).sort(), [200, 503]);
    const refused = results.find((item) => item.status === 503); assert.match(refused.text, /Your request was not stored/); assert.ok(!/has arrived/.test(refused.text));
    assert.equal((await rows(db)).length, 3);
  });
  await test('when full, the page says so before asking for any detail, and a direct post stores nothing', async () => {
    const page = await request(app.base, 'GET', PATH);
    assert.match(page.text, /aren't taking new ones right now/); assert.ok(!/<form/.test(page.text)); assert.match(page.text, /No details have been asked for or stored/);
    const direct = await request(app.base, 'POST', PATH, { cookie: one.cookie, body: { _csrf: one.csrf, idempotency_key: crypto.randomBytes(18).toString('base64url'), ...BAKERY, email: 'late@example.test' } });
    assert.equal(direct.status, 503); assert.equal((await rows(db)).length, 3);
  });
  await test('pause closes intake at once and keeps existing requests in the private queue', async () => {
    await store.setCapacity(db, 10); await store.pause(db);
    assert.ok(!/<form/.test((await request(app.base, 'GET', PATH)).text));
    const direct = await request(app.base, 'POST', PATH, { cookie: one.cookie, body: { _csrf: one.csrf, idempotency_key: crypto.randomBytes(18).toString('base64url'), ...BAKERY } });
    assert.equal(direct.status, 503); assert.equal((await store.listQueue(db)).length, 3);
    await store.resume(db); assert.match((await request(app.base, 'GET', PATH)).text, /<form/);
  });
  await app.close();

  // ---------- The founder's private review, through the operator command ----------
  const out = []; const op = (...args) => cli.main(['--db', db.testFile, ...args], { openDb: async () => db, out: (line) => out.push(line) });
  const last = () => out.at(-1);
  const [bakery, framer] = (await rows(db)).slice(0, 2);
  const outbox = path.join(scratch, 'outbox');
  const draftFile = (name) => path.join(scratch, `${name}.json`);
  const write = (file, change) => { const content = JSON.parse(fs.readFileSync(file, 'utf8')); Object.assign(content.draft, change); fs.writeFileSync(file, JSON.stringify(content)); };
  await test('the command refuses to guess a database', async () => { const said = []; assert.equal(await cli.main(['queue'], { out: (line) => said.push(line) }), 1); assert.match(said[0], /--db/); });
  await test('nothing can be drafted, approved or exported before screening', async () => {
    await assert.rejects(store.saveDraft(db, bakery.reference, {}, { by: 'Founder' }), /Screen it first/);
    await assert.rejects(store.approve(db, bakery.reference, { version: 1, recipient: BAKERY.email, by: 'Founder' }), /cannot be approved/);
    await assert.rejects(store.prepareDelivery(db, bakery.reference), /cannot be delivered/);
    await assert.rejects(store.screen(db, bakery.reference, 'accept', {}), /reviewer's name/);
  });
  await test('screening: accept builds the Influzer intake sheet, a hold waits for manual handling, a decline can never be released', async () => {
    assert.equal(await op('screen', bakery.reference, 'accept', '--by', 'Founder'), 0);
    assert.equal(await op('screen', framer.reference, 'hold', '--by', 'Founder', '--note', 'Check the scope by email first'), 0);
    const third = (await rows(db))[2];
    assert.equal(await op('screen', third.reference, 'decline', '--by', 'Founder', '--note', 'Outside what we can help with'), 0);
    await assert.rejects(store.saveDraft(db, third.reference, {}, { by: 'Founder' }), /declined request cannot be drafted/);
    await assert.rejects(store.prepareDelivery(db, third.reference), /declined request cannot be delivered/);
    await assert.rejects(store.prepareDelivery(db, framer.reference), /held request cannot be delivered/);
    const [sheet] = await store.versionsOf(db, bakery.id); assert.equal(sheet.provenance, 'influzer_intake_sheet');
    const content = JSON.parse(sheet.content_json); assert.ok(content.facts.some((fact) => fact.text.includes('retyping')));
    assert.ok(content.figures[0].text.includes('39 hours a month'), content.figures[0].text);
    assert.ok(!/first step|recommend|should/i.test(JSON.stringify(content.facts) + JSON.stringify(content.figures)), 'the sheet gives no advice');
  });
  await test('the founder drafts in a structured file; an incomplete draft is refused', async () => {
    assert.equal(await op('draft', bakery.reference, '--out', draftFile('bakery')), 0);
    assert.equal(fs.statSync(draftFile('bakery')).mode & 0o777, 0o600);
    await assert.rejects(op('save', bakery.reference, draftFile('bakery'), '--by', 'Founder'), /not complete: bottleneck is needed/);
    write(draftFile('bakery'), {
      bottleneck: 'Orders change after the Monday bake list is fixed, so the list is wrong before baking starts.',
      evidence: 'F4: three cafes changed orders by text after the spreadsheet was printed. F8: about half order by Sunday night.',
      known: 'Orders arrive by text and phone (F3). The owner spends about 9 hours a week on it (F6). Half the cafes already order by Sunday.',
      assumptions: 'That most late changes come from the same few cafes. That cafes can see a cut-off time.',
      upstream: 'Fix the bake list at a set cut-off, and treat later changes as next-day changes.',
      first_action: 'For two weeks, send cafes a Sunday 8 pm cut-off by text, and tally every change that arrives after it.',
      decision_criterion: 'If late changes fall below one a week, keep the cut-off before paying for any tool.',
      internal_notes: 'Founder only. Considered an ordering tool, too early.',
    });
    assert.equal(await op('save', bakery.reference, draftFile('bakery'), '--by', 'Founder'), 0);
  });
  await test('approval needs the latest version, the stored recipient and no open concern', async () => {
    await assert.rejects(store.approve(db, bakery.reference, { version: 1, recipient: BAKERY.email, by: 'Founder' }), /not the latest draft/);
    await assert.rejects(store.approve(db, bakery.reference, { version: 2, recipient: FRAMER.email, by: 'Founder' }), /recipient does not match/);
    await op('concern', bakery.reference, 'Check that the cut-off does not upset the largest cafe', '--by', 'Founder');
    await assert.rejects(store.approve(db, bakery.reference, { version: 2, recipient: BAKERY.email, by: 'Founder' }), /not resolved/);
    await op('resolve', bakery.reference, '1', '--how', 'Added "agree the time with your largest cafe first"', '--by', 'Founder');
    assert.equal((await store.byReference(db, bakery.reference)).concerns[0].resolved, true, 'the concern is kept, marked resolved');
  });
  await test('an edit after approval withdraws it, and the stale version cannot be exported', async () => {
    assert.equal(await op('approve', bakery.reference, '--version', '2', '--recipient', BAKERY.email, '--by', 'Founder'), 0);
    assert.equal(await op('draft', bakery.reference, '--out', draftFile('bakery')), 0, 'a fresh file from version 2: the old one was made from the blank template and would be refused as stale');
    write(draftFile('bakery'), { first_action: 'Agree a Sunday 8 pm cut-off with your largest cafe first, then send it to all cafes by text for two weeks, and tally every change that arrives after it.' });
    assert.equal(await op('save', bakery.reference, draftFile('bakery'), '--by', 'Founder'), 0);
    assert.equal((await store.byReference(db, bakery.reference)).status, 'accepted');
    await assert.rejects(store.prepareDelivery(db, bakery.reference), /accepted request cannot be delivered/);
  });
  await test('a recipient change withdraws the approval; a hold after approval prevents release', async () => {
    await store.approve(db, bakery.reference, { version: 3, recipient: BAKERY.email, by: 'Founder' });
    await op('recipient', bakery.reference, 'someone.else@example.test', '--by', 'Founder');
    await assert.rejects(store.prepareDelivery(db, bakery.reference), /accepted request cannot be delivered/);
    await op('recipient', bakery.reference, BAKERY.email, '--by', 'Founder');
    await store.approve(db, bakery.reference, { version: 3, recipient: BAKERY.email, by: 'Founder' });
    await store.screen(db, bakery.reference, 'hold', { by: 'Founder', note: 'Second look' });
    await assert.rejects(store.prepareDelivery(db, bakery.reference), /held request cannot be delivered/);
    await store.screen(db, bakery.reference, 'accept', { by: 'Founder' });
    assert.equal((await store.versionsOf(db, bakery.id)).filter((row) => row.provenance === 'influzer_intake_sheet').length, 1, 'the sheet is built once');
  });
  await test('export re-checks the approval itself: a newer version written around the store is refused', async () => {
    await store.approve(db, bakery.reference, { version: 3, recipient: BAKERY.email, by: 'Founder' });
    const latest = await store.latestFounder(db, bakery.id);
    await all(db, "INSERT INTO business_beta_versions (request_id, version, provenance, author, content_json, sha256, created_at) VALUES (?, 4, 'founder', 'Someone', ?, ?, ?)", [bakery.id, latest.content_json.replace('Sunday', 'Saturday'), 'f'.repeat(64), new Date().toISOString()]);
    await assert.rejects(store.prepareDelivery(db, bakery.reference), /no longer the latest draft/);
    await all(db, 'DELETE FROM business_beta_versions WHERE request_id = ? AND version = 4', [bakery.id]);
    await all(db, "UPDATE business_beta_requests SET email = 'swapped@example.test' WHERE id = ?", [bakery.id]);
    await assert.rejects(store.prepareDelivery(db, bakery.reference), /recipient changed after the approval/);
    await all(db, 'UPDATE business_beta_requests SET email = ? WHERE id = ?', [BAKERY.email, bakery.id]);
    await store.screen(db, bakery.reference, 'hold', { by: 'Founder' }); await store.screen(db, bakery.reference, 'accept', { by: 'Founder' });
  });
  let exported;
  await test('export prepares the approved note once, for the right recipient, without internal notes, and does not mark it sent', async () => {
    await store.approve(db, bakery.reference, { version: 3, recipient: BAKERY.email, by: 'Founder' });
    const [a, b] = await Promise.allSettled([store.prepareDelivery(db, bakery.reference), store.prepareDelivery(db, bakery.reference)]);
    assert.deepEqual([a.status, b.status].sort(), ['fulfilled', 'rejected'], 'two simultaneous exports release once');
    assert.equal((await all(db, 'SELECT * FROM business_beta_deliveries WHERE request_id = ?', [bakery.id])).length, 1);
    await all(db, "UPDATE business_beta_deliveries SET state = 'not_sent', note = 'test reset' WHERE request_id = ?", [bakery.id]);
    assert.equal(await op('export', bakery.reference, '--outbox', outbox), 0); assert.match(last(), /NOT SENT/); assert.match(last(), new RegExp(`Recipient: ${BAKERY.email}`));
    exported = fs.readdirSync(outbox).map((name) => fs.readFileSync(path.join(outbox, name), 'utf8')).find((text) => text.startsWith(`To: ${BAKERY.email}`));
    assert.ok(exported); assert.ok(!exported.includes('Founder only') && !exported.includes('largest cafe first"'), 'no internal notes or concern text');
    assert.match(exported, /What, if anything, will you do differently after reading this\?/); assert.ok(!/check in once/.test(exported), 'no follow-up line without permission');
    assert.ok(!exported.includes(FRAMER.email)); assert.equal((await store.byReference(db, bakery.reference)).status, 'approved', 'exported is not sent');
    await assert.rejects(op('export', bakery.reference, '--outbox', outbox), /already prepared/);
  });
  await test('an uncertain delivery must be reconciled before anything is prepared again', async () => {
    assert.equal(await op('delivered', bakery.reference, 'uncertain', '--by', 'Founder', '--note', 'The mail program crashed'), 0);
    await assert.rejects(op('export', bakery.reference, '--outbox', outbox), /uncertain. Reconcile it/);
    await assert.rejects(store.screen(db, bakery.reference, 'decline', { by: 'Founder' }), /Record what happened to it first/);
    assert.equal(await op('delivered', bakery.reference, 'confirmed', '--by', 'Founder', '--note', 'Found it in the Sent folder'), 0);
    assert.equal((await store.byReference(db, bakery.reference)).status, 'delivered');
    await assert.rejects(op('export', bakery.reference, '--outbox', outbox), /cannot be delivered/);
    await assert.rejects(op('delivered', bakery.reference, 'confirmed', '--by', 'Founder'), /cannot be recorded/);
  });
  await test('a reconciled "not sent" allows exactly one new export', async () => {
    await store.screen(db, framer.reference, 'accept', { by: 'Founder' });
    await op('draft', framer.reference, '--out', draftFile('framer'));
    write(draftFile('framer'), { kind: 'clarifying_question', bottleneck: 'Customers cannot see the mount colour on the quote, so they phone.', evidence: 'F4: nine days and four calls for one quote.', known: 'Quotes go out as PDFs (F7). About 6 hours a week (F6).', assumptions: 'That colour is the usual question, not price.', clarifying_question: 'Of the last ten quotes that needed a call, how many were about the mount or frame colour?' });
    await op('save', framer.reference, draftFile('framer'), '--by', 'Founder');
    await store.approve(db, framer.reference, { version: 2, recipient: FRAMER.email, by: 'Founder' });
    await op('export', framer.reference, '--outbox', outbox);
    await op('delivered', framer.reference, 'uncertain', '--by', 'Founder');
    await op('delivered', framer.reference, 'not_sent', '--by', 'Founder', '--note', 'Not in the Sent folder');
    assert.equal(await op('export', framer.reference, '--outbox', outbox), 0);
    await assert.rejects(op('export', framer.reference, '--outbox', outbox), /already prepared/);
    await op('delivered', framer.reference, 'confirmed', '--by', 'Founder');
    const files = fs.readdirSync(outbox).filter((name) => name.startsWith(framer.reference)); assert.equal(files.length, 2, 'two files, one recorded as not sent');
    const note = fs.readFileSync(path.join(outbox, files.at(-1)), 'utf8'); assert.match(note, /^To: owner\.two@example\.test/); assert.match(note, /One question before suggesting a step/); assert.match(note, /check in once/);
  });
  await test('responses, permission and effort are recorded; a follow-up needs permission', async () => {
    await op('response', bakery.reference, 'feedback', 'We will try the Sunday cut-off.', '--by', 'Founder');
    await assert.rejects(op('response', bakery.reference, 'followup', 'Did it work?', '--by', 'Founder'), /did not agree/);
    await op('response', framer.reference, 'no_response', '', '--by', 'Founder');
    await op('effort', bakery.reference, '55', '--by', 'Founder'); await op('effort', framer.reference, '35', '--by', 'Founder');
    const later = () => Date.now() + 8 * 86400000;
    const said = []; await cli.main(['--db', db.testFile, 'followups'], { openDb: async () => db, out: (line) => said.push(line), now: later });
    assert.equal(said[0], `Database: ${db.testFile}`); assert.deepEqual(JSON.parse(said[1]).map((row) => row.reference), [framer.reference]);
  });
  let summary;
  await test('the summary counts only what was observed, and names what was not', async () => {
    summary = await store.summary(db);
    assert.equal(summary.submissions, 3); assert.equal(summary.deliveries_confirmed, 2); assert.equal(summary.responses, 1); assert.equal(summary.delivered_without_response, 1);
    assert.equal(summary.founder_minutes, 90); assert.equal(summary.refused.full, 2, "the last-slot race and the direct post"); assert.ok(summary.refused.paused >= 1); assert.ok(summary.refused.invalid >= 1); assert.equal(summary.refused.spam, 1);
    assert.match(summary.starts, /not observable/); assert.match(summary.cta_exposure, /page_views/); assert.match(summary.learning_checkpoint, /2 of 5/);
  });
  await test('provenance: Influzer built the sheet, the founder wrote the assessment, and the changes are measurable', async () => {
    const said = []; await cli.main(['--db', db.testFile, 'compare', bakery.reference], { openDb: async () => db, out: (line) => said.push(line) });
    const shown = JSON.parse(said[1]);
    assert.equal(shown.generated_by_influzer.kind, 'intake_sheet'); assert.equal(shown.first_founder_draft.version, 2); assert.deepEqual(shown.approved_or_delivered.changed_from_first_draft, ['first_action']);
    fs.writeFileSync(path.join(scratch, 'example-compare.json'), JSON.stringify(shown, null, 1));
    fs.writeFileSync(path.join(scratch, 'example-note.txt'), exported.replace(BAKERY.email, '[redacted]@example.test'));
  });

  // ---------- Isolation from the commercial slice and every generation path ----------
  await test('the beta loads no model, mail, billing, advisor, blueprint or commercial code', () => {
    const seen = new Set(); const visit = (file) => { if (seen.has(file)) return; seen.add(file); for (const [, target] of fs.readFileSync(file, 'utf8').matchAll(/require\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) { const next = path.resolve(path.dirname(file), target); const found = [next, `${next}.js`, path.join(next, 'index.js')].find((name) => fs.existsSync(name) && fs.statSync(name).isFile()); if (found) visit(found); } };
    for (const file of ['services/businessBeta/routes.js', 'services/businessBeta/store.js', 'scripts/business-beta.js']) visit(path.join(root, file));
    const files = [...seen].map((file) => path.relative(root, file));
    // The Blueprint offer's own modules (services/businessBeta/blueprint) and the engine's taxonomy data may load. The unreleased
    // Phase 7 generator (services/blueprint), the engine's model path, checkout and mail may not.
    for (const name of ['advisor', 'services/blueprint/', 'assessmentEngine/premium', 'assessmentEngine/providers', 'commercial', 'emailService', 'Billing', 'checkout', 'payments', 'reasoning-pilot', 'mcp']) assert.ok(!files.some((file) => file.includes(name)), `${name}: ${files.join(', ')}`);
    const source = files.map((file) => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');
    // No network call, and no mail, payment or model library or endpoint. ("Stripe" as a tool a customer uses is only data.)
    assert.ok(!/\bfetch\s*\(|require\(\s*['"](nodemailer|resend|stripe|openai|@anthropic-ai\/sdk)['"]|api\.stripe\.com|api\.openai\.com|api\.anthropic\.com/i.test(source));
  });

  assert.deepEqual(attempts, [], 'no network outside loopback');
  for (const handle of opened) await new Promise((resolve) => handle.close(resolve));
  console.log(`business beta tests ok, ${checks} checks. Database: ${db.engine}. Views: ${view.name}. Network outside loopback: ${attempts.length}. Example files: ${scratch}`);
})().catch((error) => { console.error(error.message); for (const handle of opened) handle.close?.(() => {}); process.exit(1); });
