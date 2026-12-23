'use strict';

// Regression tests for the pre-launch corrections of the public business-assessment beta.
// Each check runs on its own and reports PASS or FAIL, so the same file shows every failure against the original code.
// Fictional data, isolated SQLite files in a temporary folder, loopback HTTP only. No mail, model, payment or network.
//
// Concurrency checks use separate database connections on the same file, as the server and the operator command do.
// Where an interleaving must be forced, a third connection holds the write lock while both operations start, then lets go.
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
const { registerBusinessBeta, PATH } = require('../services/businessBeta/routes');
const { applyBusinessBetaSchema, run, get, all } = require('../services/businessBeta/db');
const { founderTemplate } = require('../services/businessBeta/draft');
const { mountBodyParsers } = require('../middleware/bodyParsers');
const cli = require('./business-beta');

const root = path.join(__dirname, '..');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'business-beta-prelaunch-'));
const view = harness.viewEngine();
const results = [];
const only = process.argv.slice(2);
async function test(name, body) {
  if (only.length && !only.some((word) => name.includes(word))) return;
  try { await body(); results.push({ name, ok: true }); console.log(`PASS ${name}`); } catch (error) { results.push({ name, ok: false }); console.log(`FAIL ${name}\n     ${String(error.message).split('\n').slice(0, 4).join('\n     ')}`); }
}

// ---------- Fixtures ----------
const VISITOR = { business: 'Fictional Fernhill Bakery, a seven-person wholesale bakery', team_size: '6-15', task: 'Taking wholesale orders from cafes by text and phone, then retyping them into a spreadsheet', example: 'Last Monday three cafes changed their orders by text after the spreadsheet was printed, so two dozen loaves were baked twice.', frequency: 'daily', hours_per_week: '9', tools: 'A shared spreadsheet', tried: '', decision: '', email: 'owner.one@example.test' };
const DRAFT = {
  ...founderTemplate({ facts: [{ id: 'F1' }, { id: 'F2' }] }),
  bottleneck: 'Orders change after the Monday bake list is fixed.', evidence: 'F1 and F2.', known: 'Orders arrive by text and phone.',
  assumptions: 'That most late changes come from a few cafes.', upstream: 'Fix the bake list at a set cut-off.',
  first_action: 'For two weeks, send cafes a Sunday 8 pm cut-off by text, and tally every change after it.', decision_criterion: 'If late changes fall below one a week, keep the cut-off.',
  internal_notes: 'Founder only.',
};
const BY = { by: 'Founder' };
let fileCount = 0;
const opened = [];
const newFile = () => path.join(scratch, `beta-${fileCount += 1}.db`);
async function connect(file) { const db = await harness.openTestDatabase(file); opened.push(db); await applyBusinessBetaSchema(db); return db; }
async function freshDb() { const file = newFile(); return { file, db: await connect(file) }; }
const key = () => crypto.randomBytes(18).toString('base64url');
const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// A stored, screened request with one founder version, approved for its own recipient.
async function approvedRequest(db, { email = VISITOR.email } = {}) {
  const intake = { ...VISITOR, hours_per_week: 9, email: undefined };
  const stored = await store.submitRequest(db, { idempotencyKey: key(), intake, email, followup: false });
  assert.ok(stored.stored, 'the fixture request was stored');
  const ref = stored.reference;
  await store.screen(db, ref, 'accept', BY);
  const saved = await store.saveDraft(db, ref, DRAFT, { ...BY, basedOn: null });
  await store.approve(db, ref, { version: saved.version, recipient: email, ...BY });
  return ref;
}
const deliveries = async (db, ref) => all(db, 'SELECT d.* FROM business_beta_deliveries d JOIN business_beta_requests r ON r.id = d.request_id WHERE r.reference = ? ORDER BY d.id', [ref]);
const statusOf = async (db, ref) => (await store.byReference(db, ref)).status;
const openCount = async (db) => (await store.intakeState(db)).open;

// Starts `work` while another connection holds the write lock, then releases it. Both operations have begun before either can write.
async function interleaved(file, work) {
  const holder = await connect(file);
  await run(holder, 'BEGIN IMMEDIATE');
  const settled = Promise.allSettled(work());
  await sleep(400);
  await run(holder, 'COMMIT');
  return settled;
}

// The operator command against a real file path. `opener` stands in for node-sqlite3, which is not installed in every worktree.
// It creates a missing file, exactly as sqlite3's default open mode does, so the command itself must refuse first.
function operator(file, { opener } = {}) {
  const said = [];
  const openDb = opener || (async (where) => connect(where));
  const op = (...args) => cli.main(['--db', file, ...args], { openDb, out: (line) => said.push(String(line)) });
  return { op, said };
}

// ---------- The app, through the production body-parser sequence ----------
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
// The same order as services/core.js and server.js: session, the site-wide parsers, then the beta routes, then everything else.
async function startApp(db, env = { BUSINESS_BETA: '1' }) {
  const app = express();
  app.engine('ejs', view.engine); app.set('view engine', 'ejs'); app.set('views', path.join(root, 'views'));
  app.use(sessions());
  mountBodyParsers(app);
  registerBusinessBeta(app, { env, getDb: async () => db, limiter: (req, res, next) => next() });
  app.post('/another-form', (req, res) => res.json({ bytes: JSON.stringify(req.body || {}).length, nested: req.body?.a?.b ?? null }));
  app.use((err, req, res, _next) => res.status(err.status || 500).json({ error: err.type || 'error' }));
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((resolve) => server.close(resolve)) };
}
function request(base, method, url, { payload = null, cookie = '', type = 'application/x-www-form-urlencoded' } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(`${base}${url}`, { method, headers: { cookie, ...(payload != null ? { 'content-type': type, 'content-length': Buffer.byteLength(payload) } : {}) } }, (res) => {
      let text = ''; res.setEncoding('utf8'); res.on('data', (chunk) => { text += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, text, cookie: (res.headers['set-cookie'] || [''])[0].split(';')[0] }));
    });
    req.on('error', reject);
    if (payload != null) req.write(payload);
    req.end();
  });
}
async function visitor(base) {
  const page = await request(base, 'GET', PATH);
  const field = (name) => new RegExp(`name="${name}" value="([^"]*)"`).exec(page.text)?.[1] || '';
  return { page, cookie: page.cookie, csrf: field('_csrf'), key: field('idempotency_key') };
}
const form = (v, values) => new URLSearchParams({ _csrf: v.csrf, idempotency_key: v.key, ...values }).toString();
// A valid submission padded with an unused field to exactly `bytes` bytes.
function sized(v, bytes) {
  const plain = form(v, { ...VISITOR, pad: '' });
  assert.ok(plain.length < bytes);
  const body = `${plain}${'x'.repeat(bytes - plain.length)}`;
  assert.equal(Buffer.byteLength(body), bytes);
  return body;
}

(async () => {
  console.log(`Database: ${(await freshDb()).db.engine}. Views: ${view.name}.`);

  // =====================================================================
  // Defect 1: stale approval and delivery confirmation
  // =====================================================================
  await test('1a export, then a recipient change: the change is refused or the stale note cannot be confirmed', async () => {
    const { db } = await freshDb(); const ref = await approvedRequest(db);
    const prepared = await store.prepareDelivery(db, ref);
    let changed = true;
    try { await store.setRecipient(db, ref, 'someone.else@example.test', BY); } catch (error) { changed = false; assert.match(error.message, /Record|record/); }
    let confirmed = true;
    try { await store.recordDelivery(db, ref, 'confirmed', BY); } catch { confirmed = false; }
    const row = await store.byReference(db, ref);
    if (changed) assert.equal(confirmed, false, 'a note exported for the old recipient was confirmed after the recipient changed');
    else assert.deepEqual([confirmed, row.status, row.email, prepared.recipient], [true, 'delivered', VISITOR.email, VISITOR.email], 'with the change refused, the unchanged export is confirmed normally');
  });
  await test('1b export, then a content change: the edit is refused or the stale note cannot be confirmed', async () => {
    const { db } = await freshDb(); const ref = await approvedRequest(db);
    await store.prepareDelivery(db, ref);
    let changed = true;
    try { await store.saveDraft(db, ref, { ...DRAFT, first_action: 'A different first step, written after the export.' }, { ...BY, basedOn: 2 }); } catch (error) { changed = false; assert.match(error.message, /Record|record/); }
    let confirmed = true;
    try { await store.recordDelivery(db, ref, 'confirmed', BY); } catch { confirmed = false; }
    if (changed) assert.equal(confirmed, false, 'version 2 was confirmed as delivered after version 3 replaced it');
    else assert.equal(await statusOf(db, ref), 'delivered');
  });
  await test('1c export, then a new concern: the concern is refused or the note cannot be confirmed with it open', async () => {
    const { db } = await freshDb(); const ref = await approvedRequest(db);
    await store.prepareDelivery(db, ref);
    let added = true;
    try { await store.addConcern(db, ref, 'The cut-off may upset the largest cafe', BY); } catch (error) { added = false; assert.match(error.message, /Record|record/); }
    let confirmed = true;
    try { await store.recordDelivery(db, ref, 'confirmed', BY); } catch { confirmed = false; }
    if (added) assert.equal(confirmed, false, 'a note was confirmed as delivered while a concern added after its export was open');
    else assert.equal(await statusOf(db, ref), 'delivered');
  });
  await test('1d confirmation re-checks the approval: version, content, recipient, status and concerns changed around the store', async () => {
    const changes = [
      ['the recipient', (db, id) => run(db, "UPDATE business_beta_requests SET email = 'swapped@example.test' WHERE id = ?", [id])],
      ['the content', (db, id) => run(db, "UPDATE business_beta_versions SET content_json = replace(content_json, 'Sunday', 'Saturday') WHERE request_id = ? AND version = 2", [id])],
      ['a newer version', (db, id) => run(db, "INSERT INTO business_beta_versions (request_id, version, provenance, author, content_json, sha256, created_at) SELECT request_id, 3, provenance, 'Someone', content_json, 'f' || substr(sha256, 2), created_at FROM business_beta_versions WHERE request_id = ? AND version = 2", [id])],
      ['the review status', (db, id) => run(db, "UPDATE business_beta_requests SET status = 'held' WHERE id = ?", [id])],
      ['an open concern', (db, id) => run(db, "UPDATE business_beta_requests SET concerns_json = '[{\"id\":1,\"text\":\"x\",\"resolved\":false}]' WHERE id = ?", [id])],
    ];
    for (const [name, change] of changes) {
      const { db } = await freshDb(); const ref = await approvedRequest(db); const { id } = await store.byReference(db, ref);
      await store.prepareDelivery(db, ref); await change(db, id);
      await assert.rejects(store.recordDelivery(db, ref, 'confirmed', BY), /stale|no longer|changed|open|not approved|cannot be recorded as confirmed/i, `confirmed after ${name} changed`);
      assert.equal((await deliveries(db, ref))[0].state, 'prepared', `${name}: the delivery record is unchanged`);
    }
  });
  await test('1e recovery: an invalidated export is recorded as not sent, corrected, re-approved and delivered, and the slot is released', async () => {
    const { db } = await freshDb(); await store.setCapacity(db, 1);
    const ref = await approvedRequest(db, { email: 'typo@example.test' });
    await store.prepareDelivery(db, ref);
    assert.equal(await openCount(db), 1); assert.equal((await store.submitRequest(db, { idempotencyKey: key(), intake: { business: 'x' }, email: 'late@example.test' })).stored, false, 'full while the request is open');
    // The founder notices the wrong address before sending.
    await store.recordDelivery(db, ref, 'not_sent', { ...BY, note: 'Wrong address, not sent' });
    await store.setRecipient(db, ref, VISITOR.email, BY);
    await store.approve(db, ref, { version: 2, recipient: VISITOR.email, ...BY });
    const again = await store.prepareDelivery(db, ref); assert.equal(again.recipient, VISITOR.email);
    await store.recordDelivery(db, ref, 'confirmed', BY);
    assert.equal(await statusOf(db, ref), 'delivered');
    assert.deepEqual((await deliveries(db, ref)).map((row) => [row.state, row.recipient]), [['not_sent', 'typo@example.test'], ['confirmed', VISITOR.email]], 'history is kept');
    assert.equal(await openCount(db), 0, 'the slot is released');
    assert.equal((await store.submitRequest(db, { idempotencyKey: key(), intake: { business: 'x' }, email: 'next@example.test' })).stored, true, 'a new request fits');
  });
  await test('1f recovery: a request already stuck with a stale confirmed delivery can be closed, releasing its slot and keeping history', async () => {
    const { db } = await freshDb(); await store.setCapacity(db, 1);
    const ref = await approvedRequest(db); const { id } = await store.byReference(db, ref);
    // The state the original defect could leave behind: a confirmed delivery while the request went back to accepted.
    await run(db, "INSERT INTO business_beta_deliveries (request_id, version, sha256, recipient, state, prepared_at, resolved_at) VALUES (?, 2, 'old', ?, 'confirmed', ?, ?)", [id, VISITOR.email, new Date().toISOString(), new Date().toISOString()]);
    await run(db, "UPDATE business_beta_requests SET status = 'accepted' WHERE id = ?", [id]);
    await assert.rejects(store.prepareDelivery(db, ref));
    assert.equal(typeof store.closeRequest, 'function', 'there is a close operation');
    await store.closeRequest(db, ref, { ...BY, note: 'Stale note was sent before the fix; told the owner' });
    assert.equal(await statusOf(db, ref), 'closed'); assert.equal(await openCount(db), 0);
    assert.equal((await deliveries(db, ref)).length, 1, 'the delivery record is kept');
  });
  await test('1g duplicate delivery: one export at a time, on two connections at once, and nothing after a confirmed delivery', async () => {
    const { file, db } = await freshDb(); const ref = await approvedRequest(db); const other = await connect(file);
    const outcomes = await interleaved(file, () => [store.prepareDelivery(db, ref), store.prepareDelivery(other, ref)]);
    assert.deepEqual(outcomes.map((item) => item.status).sort(), ['fulfilled', 'rejected']);
    assert.equal((await deliveries(db, ref)).length, 1);
    await store.recordDelivery(db, ref, 'confirmed', BY);
    await assert.rejects(store.prepareDelivery(db, ref)); await assert.rejects(store.recordDelivery(db, ref, 'confirmed', BY));
    const twice = await interleaved(file, () => [store.recordDelivery(db, ref, 'not_sent', BY), store.recordDelivery(other, ref, 'uncertain', BY)]);
    assert.ok(twice.every((item) => item.status === 'rejected'), 'a confirmed delivery cannot be reopened');
    assert.deepEqual((await deliveries(db, ref)).map((row) => row.state), ['confirmed']);
  });

  await test('1h while a note is exported, every change it was built from is refused with the way forward, and nothing changes', async () => {
    const { db } = await freshDb(); const ref = await approvedRequest(db); await store.prepareDelivery(db, ref);
    const before = JSON.stringify(await store.byReference(db, ref));
    for (const [name, attempt] of [
      ['recipient', () => store.setRecipient(db, ref, 'other@example.test', BY)],
      ['draft', () => store.saveDraft(db, ref, { ...DRAFT, known: 'Changed' }, { ...BY, basedOn: 2 })],
      ['concern', () => store.addConcern(db, ref, 'Late concern', BY)],
      ['hold', () => store.screen(db, ref, 'hold', BY)],
      ['decline', () => store.screen(db, ref, 'decline', BY)],
      ['close', () => store.closeRequest(db, ref, { ...BY, note: 'x' })],
    ]) await assert.rejects(attempt(), new RegExp(`Nothing was changed. Record what happened to it first: delivered ${ref} confirmed\\|not_sent`), name);
    assert.equal(JSON.stringify(await store.byReference(db, ref)), before);
    await store.recordDelivery(db, ref, 'not_sent', BY);
    await store.setRecipient(db, ref, 'other@example.test', BY);
    assert.equal(await statusOf(db, ref), 'accepted', 'after the outcome is recorded, the change goes through and withdraws the approval');
  });

  // =====================================================================
  // Defect 2: approval and concern concurrency
  // =====================================================================
  await test('2a approval and a new concern at the same moment, on two connections: never approved with the concern open', async () => {
    for (let round = 0; round < 3; round += 1) {
      const { file, db } = await freshDb(); const ref = await approvedRequest(db); const other = await connect(file);
      await store.saveDraft(db, ref, { ...DRAFT, known: `Round ${round}.` }, { ...BY, basedOn: 2 });
      assert.equal(await statusOf(db, ref), 'accepted');
      await interleaved(file, () => [store.approve(db, ref, { version: 3, recipient: VISITOR.email, ...BY }), store.addConcern(other, ref, 'Raised while approving', BY)]);
      const row = await store.byReference(db, ref);
      const open = row.concerns.filter((item) => !item.resolved).length;
      assert.equal(open, 1, 'the concern was kept');
      assert.notEqual(row.status, 'approved', `round ${round}: approved with ${open} open concern`);
      await assert.rejects(store.prepareDelivery(db, ref));
    }
  });
  await test('2b export re-checks open concerns, even when an approval exists beside one', async () => {
    const { db } = await freshDb(); const ref = await approvedRequest(db); const { id } = await store.byReference(db, ref);
    await run(db, "UPDATE business_beta_requests SET concerns_json = '[{\"id\":1,\"text\":\"x\",\"resolved\":false}]' WHERE id = ?", [id]);
    await assert.rejects(store.prepareDelivery(db, ref), /concern/);
    assert.equal((await deliveries(db, ref)).length, 0);
  });
  await test('2c two concerns added at the same moment are both kept', async () => {
    const { file, db } = await freshDb(); const ref = await approvedRequest(db); const other = await connect(file);
    await interleaved(file, () => [store.addConcern(db, ref, 'First concern', BY), store.addConcern(other, ref, 'Second concern', BY)]);
    const row = await store.byReference(db, ref);
    assert.deepEqual(row.concerns.map((item) => item.text).sort(), ['First concern', 'Second concern']);
    assert.deepEqual(row.concerns.map((item) => item.id).sort(), [1, 2], 'distinct ids');
  });

  // =====================================================================
  // Defect 3: a wrong database path
  // =====================================================================
  await test('3a a nonexistent path is refused for every operational command, and no file is created', async () => {
    for (const command of [['pause'], ['resume'], ['status'], ['queue'], ['screen', 'BA-00000000', 'accept', '--by', 'Founder'], ['delivered', 'BA-00000000', 'confirmed', '--by', 'Founder']]) {
      const file = path.join(scratch, `missing-${fileCount += 1}.db`);
      const { op, said } = operator(file);
      let code; try { code = await op(...command); } catch { code = 'threw'; }
      assert.notEqual(code, 0, `${command[0]} succeeded on a missing database`);
      assert.equal(fs.existsSync(file), false, `${command[0]} created ${file}`);
      assert.match(said.join('\n'), new RegExp(`No database file at ${file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`), `${command[0]} names the path it refused`);
    }
  });
  await test('3b an existing database without the beta tables is refused, and no table is added', async () => {
    const file = newFile(); const plain = await harness.openTestDatabase(file); opened.push(plain);
    await run(plain, 'CREATE TABLE users (id INTEGER PRIMARY KEY)');
    const { op, said } = operator(file, { opener: async () => plain });
    let code; try { code = await op('pause'); } catch { code = 'threw'; }
    assert.notEqual(code, 0); assert.match(said.join('\n'), /not a business beta database|no business beta tables/i);
    assert.deepEqual((await all(plain, "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'business_beta%'")).length, 0);
  });
  await test('3c a folder is refused', async () => {
    // sqlite3 cannot open a folder. The opener says so, as sqlite3 would, instead of starting the test bridge on it.
    const { op, said } = operator(scratch, { opener: async (where) => { if (fs.statSync(where).isDirectory()) throw Object.assign(new Error('SQLITE_CANTOPEN: unable to open database file'), { code: 'SQLITE_CANTOPEN' }); return connect(where); } });
    let code; try { code = await op('status'); } catch { code = 'threw'; }
    assert.notEqual(code, 0); assert.match(said.join('\n'), /No database file/);
  });
  await test('3d pause, resume, review and delivery commands name the database they changed', async () => {
    const { file, db } = await freshDb(); const ref = await approvedRequest(db);
    const { op, said } = operator(file, { opener: async () => db });
    for (const command of [['pause'], ['resume'], ['screen', ref, 'hold', '--by', 'Founder'], ['screen', ref, 'accept', '--by', 'Founder']]) {
      said.length = 0; assert.equal(await op(...command), 0, command.join(' '));
      assert.ok(said[0] === `Database: ${path.resolve(file)}`, `${command[0]}: first line was ${said[0]}`);
    }
    await store.approve(db, ref, { version: 2, recipient: VISITOR.email, ...BY }); await store.prepareDelivery(db, ref);
    said.length = 0; assert.equal(await op('delivered', ref, 'confirmed', '--by', 'Founder'), 0); assert.equal(said[0], `Database: ${path.resolve(file)}`);
  });
  await test('3e init adds the beta tables only on purpose, and creates a file only with --create', async () => {
    const file = path.join(scratch, `init-${fileCount += 1}.db`);
    const { op, said } = operator(file, { opener: async (where) => { const db = await harness.openTestDatabase(where); opened.push(db); return db; } });
    assert.notEqual(await op('init'), 0); assert.equal(fs.existsSync(file), false); assert.match(said.join('\n'), /--create/);
    assert.equal(await op('init', '--create'), 0); assert.equal(fs.existsSync(file), true);
    said.length = 0; assert.equal(await operator(file).op('status'), 0);
  });

  // =====================================================================
  // Defect 4: stale draft overwrites
  // =====================================================================
  await test('4a saving a draft made from an older version is refused, and the newer version is kept', async () => {
    const { file, db } = await freshDb(); const ref = await approvedRequest(db);
    const { op, said } = operator(file, { opener: async () => db });
    const older = path.join(scratch, 'older.json'); const newer = path.join(scratch, 'newer.json');
    await op('draft', ref, '--out', older); await op('draft', ref, '--out', newer);
    const edit = (target, change) => { const content = JSON.parse(fs.readFileSync(target, 'utf8')); Object.assign(content.draft, change); fs.writeFileSync(target, JSON.stringify(content)); };
    edit(newer, { first_action: 'Newer edit that must survive.' }); assert.equal(await op('save', ref, newer, '--by', 'Founder'), 0);
    edit(older, { known: 'Older edit made from version 2.' });
    said.length = 0;
    let code; try { code = await op('save', ref, older, '--by', 'Founder'); } catch (error) { code = 'refused'; said.push(error.message); }
    assert.notEqual(code, 0, 'the stale save went through');
    assert.match(said.join('\n'), /version 3/i); assert.match(said.join('\n'), /draft/);
    const versions = await store.versionsOf(db, (await store.byReference(db, ref)).id);
    assert.equal(versions.length, 3, 'nothing new was saved'); assert.match(versions.at(-1).content_json, /Newer edit that must survive/);
  });
  await test('4b two saves from the same version at the same moment: exactly one is kept, the other gets a clear conflict', async () => {
    const { file, db } = await freshDb(); const ref = await approvedRequest(db); const other = await connect(file);
    const outcomes = await interleaved(file, () => [store.saveDraft(db, ref, { ...DRAFT, known: 'Edit A' }, { ...BY, basedOn: 2 }), store.saveDraft(other, ref, { ...DRAFT, known: 'Edit B' }, { ...BY, basedOn: 2 })]);
    assert.deepEqual(outcomes.map((item) => item.status).sort(), ['fulfilled', 'rejected']);
    const refused = outcomes.find((item) => item.status === 'rejected').reason;
    assert.match(refused.message, /saved after|based on|Nothing was saved/i, `unclear: ${refused.message}`);
    const versions = await store.versionsOf(db, (await store.byReference(db, ref)).id); assert.equal(versions.length, 3);
  });
  await test('4c a save that does not say which version it was based on is refused', async () => {
    const { db } = await freshDb(); const ref = await approvedRequest(db);
    await assert.rejects(store.saveDraft(db, ref, { ...DRAFT, known: 'No base given' }, BY), /based on|based_on/i);
  });

  // =====================================================================
  // Defect 5: the 32 KB limit, through the production parser sequence
  // =====================================================================
  await test('5a a submission at exactly 32 KB is stored; one byte more is refused with nothing stored', async () => {
    const { db } = await freshDb(); const app = await startApp(db);
    try {
      const a = await visitor(app.base);
      const at = await request(app.base, 'POST', PATH, { cookie: a.cookie, payload: sized(a, 32 * 1024) });
      assert.equal(at.status, 200, `at the limit: ${at.status}`);
      const b = await visitor(app.base);
      const over = await request(app.base, 'POST', PATH, { cookie: b.cookie, payload: sized(b, 32 * 1024 + 1) });
      assert.equal(over.status, 413, `one byte over: ${over.status}`);
      assert.match(over.text, /too long/); assert.ok(!/has arrived/.test(over.text));
      assert.equal((await all(db, 'SELECT id FROM business_beta_requests')).length, 1);
    } finally { await app.close(); }
  });
  await test('5b a repeated field is refused, not stored', async () => {
    const { db } = await freshDb(); const app = await startApp(db);
    try {
      const v = await visitor(app.base);
      const sent = await request(app.base, 'POST', PATH, { cookie: v.cookie, payload: `${form(v, VISITOR)}&idempotency_key=${key()}&idempotency_key=${key()}` });
      assert.equal(sent.status, 400); assert.equal((await all(db, 'SELECT id FROM business_beta_requests')).length, 0);
    } finally { await app.close(); }
  });
  await test('5c other routes keep the site-wide 1 MB extended parsing', async () => {
    const { db } = await freshDb(); const app = await startApp(db);
    try {
      const big = await request(app.base, 'POST', '/another-form', { payload: `a[b]=${'y'.repeat(200 * 1024)}` });
      assert.equal(big.status, 200); assert.equal(JSON.parse(big.text).nested.length, 200 * 1024);
      const json = await request(app.base, 'POST', '/another-form', { payload: JSON.stringify({ a: { b: 'z' } }), type: 'application/json' });
      assert.equal(JSON.parse(json.text).nested, 'z');
    } finally { await app.close(); }
  });
  await test('5d the site mounts the parsers from that module, before the beta routes', () => {
    const core = fs.readFileSync(path.join(root, 'services/core.js'), 'utf8');
    assert.match(core, /require\('\.\.\/middleware\/bodyParsers'\)\.mountBodyParsers\(app\)/);
    assert.ok(!/express\.(json|urlencoded)\(/.test(core), 'no other site-wide body parser in core.js');
    const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
    assert.ok(server.indexOf('initializeCore(app)') > 0 && server.indexOf('initializeCore(app)') < server.indexOf('registerBusinessBeta(app'));
  });

  // =====================================================================
  // End to end, with fictional submissions
  // =====================================================================
  await test('end to end: visit, store, review, edit, approve, deliver once, feedback, release, pause', async () => {
    const { file, db } = await freshDb(); await store.setCapacity(db, 1);
    const app = await startApp(db);
    const outbox = path.join(scratch, `outbox-${fileCount += 1}`);
    const { op, said } = operator(file, { opener: async () => db });
    const ref0 = said.length;
    try {
      // An anonymous visitor completes the form.
      const v = await visitor(app.base); assert.equal(v.page.status, 200); assert.match(v.page.text, /<form/);
      const sent = await request(app.base, 'POST', PATH, { cookie: v.cookie, payload: form(v, VISITOR) });
      assert.equal(sent.status, 200); assert.match(sent.text, /has arrived/);
      const [stored] = await all(db, 'SELECT * FROM business_beta_requests');
      assert.equal(stored.status, 'received'); const ref = stored.reference;
      // Capacity is now full: the page says so and a second visitor cannot submit.
      assert.ok(!/<form/.test((await request(app.base, 'GET', PATH)).text));
      // No visitor can reach the request or any draft.
      for (const url of [`${PATH}/${ref}`, `${PATH}?ref=${ref}`, `${PATH}/${stored.id}`, `/outbox/${ref}`]) { const seen = await request(app.base, 'GET', url); assert.ok(!seen.text.includes('Fernhill') && !seen.text.includes(VISITOR.email), url); }
      // The founder reviews, drafts, edits and approves.
      assert.equal(await op('screen', ref, 'accept', '--by', 'Founder'), 0);
      const draft = path.join(scratch, `e2e-${fileCount}.json`);
      assert.equal(await op('draft', ref, '--out', draft), 0);
      const content = JSON.parse(fs.readFileSync(draft, 'utf8')); Object.assign(content.draft, { ...DRAFT, evidence: content.draft.evidence }); fs.writeFileSync(draft, JSON.stringify(content));
      assert.equal(await op('save', ref, draft, '--by', 'Founder'), 0);
      assert.equal(await op('draft', ref, '--out', draft), 0);
      const edited = JSON.parse(fs.readFileSync(draft, 'utf8')); edited.draft.first_action = 'Agree a Sunday 8 pm cut-off with your largest cafe first, then tally every late change for two weeks.'; fs.writeFileSync(draft, JSON.stringify(edited));
      assert.equal(await op('save', ref, draft, '--by', 'Founder'), 0);
      // No visitor can see the unapproved assessment.
      for (const url of [PATH, `${PATH}/${ref}`, `${PATH}?ref=${ref}`]) assert.ok(!(await request(app.base, 'GET', url)).text.includes('Sunday 8 pm'), url);
      await assert.rejects(op('approve', ref, '--version', '2', '--recipient', VISITOR.email, '--by', 'Founder'), /not the latest/);
      await assert.rejects(op('approve', ref, '--version', '3', '--recipient', 'other@example.test', '--by', 'Founder'), /recipient/);
      assert.equal(await op('approve', ref, '--version', '3', '--recipient', VISITOR.email, '--by', 'Founder'), 0);
      // Exported once, for the right recipient and version, and not marked sent.
      assert.equal(await op('export', ref, '--outbox', outbox), 0);
      const [note] = fs.readdirSync(outbox); assert.match(note, new RegExp(`^${ref}-v3-d\\d+\\.txt$`));
      const text = fs.readFileSync(path.join(outbox, note), 'utf8'); assert.match(text, new RegExp(`^To: ${VISITOR.email.replace('.', '\\.')}`)); assert.match(text, /largest cafe first/); assert.ok(!text.includes('Founder only'));
      assert.equal(await statusOf(db, ref), 'approved');
      await assert.rejects(op('export', ref, '--outbox', outbox), /already/);
      // Recorded once.
      assert.equal(await op('delivered', ref, 'confirmed', '--by', 'Founder'), 0);
      await assert.rejects(op('delivered', ref, 'confirmed', '--by', 'Founder'));
      assert.deepEqual((await deliveries(db, ref)).map((row) => [row.state, row.version, row.recipient]), [['confirmed', 3, VISITOR.email]]);
      // Feedback.
      assert.equal(await op('response', ref, 'feedback', 'We will try the cut-off.', '--by', 'Founder'), 0);
      assert.equal((await store.summary(db)).responses, 1);
      // Capacity released: a new visitor can submit.
      assert.equal(await openCount(db), 0);
      const next = await visitor(app.base); assert.match(next.page.text, /<form/);
      assert.equal((await request(app.base, 'POST', PATH, { cookie: next.cookie, payload: form(next, { ...VISITOR, email: 'second@example.test' }) })).status, 200);
      // Pause stops further submissions.
      await store.setCapacity(db, 5); assert.equal(await op('pause'), 0);
      const paused = await visitor(app.base); assert.ok(!/<form/.test(paused.page.text));
      const refused = await request(app.base, 'POST', PATH, { cookie: next.cookie, payload: form({ csrf: next.csrf, key: key() }, { ...VISITOR, email: 'third@example.test' }) });
      assert.equal(refused.status, 503); assert.equal((await all(db, 'SELECT id FROM business_beta_requests')).length, 2);
      assert.ok(said.slice(ref0).every((line) => !line.includes('Database:') || line === `Database: ${path.resolve(file)}`));
    } finally { await app.close(); }
  });

  for (const handle of opened) await new Promise((resolve) => { handle.close(() => resolve()); });
  const failed = results.filter((item) => !item.ok);
  console.log(`\nbusiness beta pre-launch checks: ${results.length - failed.length} passed, ${failed.length} failed. Network outside loopback: ${attempts.length}.`);
  if (attempts.length) console.log(attempts.join('\n'));
  process.exitCode = failed.length || attempts.length ? 1 : 0;
})().catch((error) => { console.error(error.stack || error.message); for (const handle of opened) handle.close?.(() => {}); process.exit(1); });
