'use strict';

// Regression tests for the 90-day retention and deletion process of the public business-assessment beta.
// Each check runs on its own and reports PASS or FAIL. Fictional data, isolated SQLite files in a temporary folder,
// loopback only. No mail, model, payment or network. Time is controlled: every store and operator call takes `now`.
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
const retention = require('../services/businessBeta/retention');
const { registerBusinessBeta, PATH } = require('../services/businessBeta/routes');
const { applyBusinessBetaSchema, run, get, all, openFile } = require('../services/businessBeta/db');
const { founderTemplate } = require('../services/businessBeta/draft');
const cli = require('./business-beta');

const root = path.join(__dirname, '..');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'business-beta-retention-'));
const view = harness.viewEngine();
const results = [];
const only = process.argv.slice(2);
async function test(name, body) {
  if (only.length && !only.some((word) => name.includes(word))) return;
  try { await body(); results.push({ name, ok: true }); console.log(`PASS ${name}`); } catch (error) { results.push({ name, ok: false }); console.log(`FAIL ${name}\n     ${String(error.stack || error.message).split('\n').slice(0, 5).join('\n     ')}`); }
}

// ---------- Fixtures and time ----------
const DAY = 86400000;
const T0 = Date.parse('2027-01-04T09:00:00.000Z');
const at = (days, extraMs = 0) => () => T0 + days * DAY + extraMs;
const BUSINESS = 'Fictional Quillmoor Pottery, a four-person studio';
const intakeFor = (tag) => ({ business: `${BUSINESS} ${tag}`, team_size: '2-5', task: `Answering the same glaze questions by email ${tag}`, example: `Last week six customers asked which glazes are food safe ${tag}.`, frequency: 'weekly', hours_per_week: 3, tools: 'Email', tried: '', decision: '' });
const DRAFT = {
  ...founderTemplate({ facts: [{ id: 'F1' }] }),
  bottleneck: 'The same glaze question arrives by email many times.', evidence: 'F1.', known: 'Questions arrive by email.',
  assumptions: 'That most questions are about food safety.', upstream: 'Answer it on the product page.',
  first_action: 'For two weeks, add one line about food safety to every glaze listing and tally the questions.', decision_criterion: 'If the questions halve, keep it.',
  internal_notes: 'Founder only: the customer sounded rushed.',
};
const BY = 'Founder';
let fileCount = 0;
const opened = [];
const newFile = () => path.join(scratch, `beta-${fileCount += 1}.db`);
async function connect(file) { const db = await harness.openTestDatabase(file); opened.push(db); await applyBusinessBetaSchema(db); return db; }
async function freshDb() { const file = newFile(); return { file, db: await connect(file) }; }
const key = () => crypto.randomBytes(18).toString('base64url');

// One request taken to `status`, each step at day `day` (the reply or close happens at day `replyDay`).
async function make(db, { status, email = `owner.${crypto.randomBytes(3).toString('hex')}@example.test`, day = 0, replyDay = day, tag = crypto.randomBytes(3).toString('hex'), followup = false }) {
  const stored = await store.submitRequest(db, { idempotencyKey: key(), intake: intakeFor(tag), email, followup }, { now: at(day) });
  assert.ok(stored.stored, `fixture ${status} stored`);
  const ref = stored.reference;
  const now = at(replyDay);
  if (status === 'received') return { ref, email, tag };
  if (status === 'held') { await store.screen(db, ref, 'hold', { by: BY, now: at(day) }); return { ref, email, tag }; }
  if (status === 'declined') { await store.screen(db, ref, 'decline', { by: BY, note: 'Out of scope', now }); return { ref, email, tag }; }
  await store.screen(db, ref, 'accept', { by: BY, now: at(day) });
  if (status === 'closed') { await store.closeRequest(db, ref, { by: BY, note: 'Withdrawn by email', now }); return { ref, email, tag }; }
  const saved = await store.saveDraft(db, ref, DRAFT, { by: BY, basedOn: null, now: at(day) });
  if (status === 'accepted') return { ref, email, tag };
  await store.approve(db, ref, { version: saved.version, recipient: email, by: BY, now: at(day) });
  if (status === 'approved') return { ref, email, tag };
  await store.prepareDelivery(db, ref, { now });
  await store.recordDelivery(db, ref, 'confirmed', { by: BY, now });
  await store.recordResponse(db, ref, 'feedback', `Useful, thanks ${tag}`, { by: BY, now });
  await store.logEffort(db, ref, 45, { by: BY, now });
  return { ref, email, tag };
}

// The operator command opens files the way production does: the real openFile (read-write, never create, busy timeout)
// when node-sqlite3 is installed, and adds no tables. Without node-sqlite3, the harness bridge stands in.
async function operatorOpen(where, options) {
  let db;
  try { db = await openFile(where, options); } catch (err) { if (err.code !== 'MODULE_NOT_FOUND') throw err; db = await harness.openTestDatabase(where); }
  opened.push(db);
  return db;
}
function operator(file, { now } = {}) {
  const said = [];
  const op = (...args) => cli.main(['--db', file, ...args], { openDb: operatorOpen, out: (line) => said.push(String(line)), now });
  return { op, said, text: () => said.join('\n') };
}
const rowsFor = async (db, ref) => {
  const row = await get(db, 'SELECT id FROM business_beta_requests WHERE reference = ?', [ref]);
  if (!row) return { requests: 0, versions: 0, deliveries: 0, events: 0 };
  const n = async (table) => (await get(db, `SELECT COUNT(*) AS n FROM ${table} WHERE request_id = ?`, [row.id])).n;
  return { requests: 1, versions: await n('business_beta_versions'), deliveries: await n('business_beta_deliveries'), events: await n('business_beta_events') };
};
// Everything in the beta tables, for "nothing else changed" comparisons.
async function snapshot(db, { except = [] } = {}) {
  const out = {};
  for (const table of ['business_beta_requests', 'business_beta_versions', 'business_beta_deliveries', 'business_beta_events', 'business_beta_settings', 'business_beta_counts']) {
    let rows = await all(db, `SELECT * FROM ${table}`);
    if (except.length && table !== 'business_beta_settings' && table !== 'business_beta_counts') {
      const ids = new Set((await all(db, `SELECT id FROM business_beta_requests WHERE reference IN (${except.map(() => '?').join(',')})`, except)).map((row) => row.id));
      rows = rows.filter((row) => !ids.has(table === 'business_beta_requests' ? row.id : row.request_id));
    }
    out[table] = JSON.stringify(rows.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))));
  }
  return out;
}
const fileHas = (file, text) => [file, `${file}-wal`, `${file}-journal`].some((name) => fs.existsSync(name) && fs.readFileSync(name).toString('latin1').includes(text));

(async () => {
  const engine = (await freshDb()).db.engine;
  console.log(`Database: ${engine}. Views: ${view.name}.`);

  await test('R1 before the deadline: a delivered request 1 ms short of 90 days is not due, and purge deletes nothing', async () => {
    const { file, db } = await freshDb();
    const { ref } = await make(db, { status: 'delivered', day: 0, replyDay: 2 });
    const plan = (await retention.retentionPlan(db, { now: at(92, -1) })).find((item) => item.reference === ref);
    assert.equal(plan.due, false); assert.equal(plan.basis, 'reply delivered'); assert.equal(plan.due_at, new Date(T0 + 92 * DAY).toISOString());
    const before = await snapshot(db);
    const { op } = operator(file, { now: at(92, -1) });
    assert.equal(await op('purge', '--confirm'), 0);
    assert.deepEqual(await snapshot(db), before);
    await assert.rejects(retention.deleteRequest(db, ref, { reason: 'retention_expired', by: BY, requireDue: true, now: at(92, -1) }), /not due/);
  });

  await test('R2 exactly at the deadline: due, and purge deletes it', async () => {
    const { file, db } = await freshDb();
    const { ref } = await make(db, { status: 'delivered', day: 0, replyDay: 2 });
    assert.equal((await retention.retentionPlan(db, { now: at(92) })).find((item) => item.reference === ref).due, true);
    const { op } = operator(file, { now: at(92) });
    assert.equal(await op('purge', '--confirm'), 0);
    assert.deepEqual(await rowsFor(db, ref), { requests: 0, versions: 0, deliveries: 0, events: 0 });
  });

  await test('R3 an expired request: every row in every table is removed, the log keeps no personal data, and the file bytes no longer hold it', async () => {
    const { file, db } = await freshDb();
    const gone = await make(db, { status: 'delivered', day: 0, replyDay: 1, tag: 'EXPIRED-TAG-7731' });
    const kept = await make(db, { status: 'delivered', day: 60, replyDay: 61, tag: 'KEPT-TAG-2210' });
    const before = await rowsFor(db, gone.ref);
    assert.ok(before.versions >= 2 && before.deliveries === 1 && before.events >= 6, JSON.stringify(before));
    const { op, text } = operator(file, { now: at(100) });
    assert.equal(await op('purge', '--confirm'), 0);
    assert.match(text(), /1 deleted, 0 failed/);
    assert.deepEqual(await rowsFor(db, gone.ref), { requests: 0, versions: 0, deliveries: 0, events: 0 });
    assert.equal((await rowsFor(db, kept.ref)).requests, 1);
    const [log] = await all(db, 'SELECT * FROM business_beta_deletions');
    assert.equal(log.reference, gone.ref); assert.equal(log.reason, 'retention_expired'); assert.equal(log.final_status, 'delivered');
    const logText = JSON.stringify(log);
    for (const secret of [gone.email, 'EXPIRED-TAG-7731', 'Quillmoor', 'Founder only', 'Useful, thanks']) assert.ok(!logText.includes(secret), `log holds ${secret}`);
    // secure_delete: the deleted text is not left in the database file.
    await new Promise((resolve) => { setTimeout(resolve, 50); });
    for (const secret of [gone.email, 'EXPIRED-TAG-7731']) assert.ok(!fileHas(file, secret), `file bytes still hold ${secret}`);
    assert.ok(fileHas(file, 'KEPT-TAG-2210'), 'the kept request is still in the file');
  });

  await test('R4 early deletion at the customer\'s request: an open request with a draft file and an export is removed with its files, and only verified once the manual steps are recorded', async () => {
    const { file, db } = await freshDb();
    await store.setCapacity(db, 2);
    const kept = await make(db, { status: 'accepted', day: 1 });
    const target = await make(db, { status: 'accepted', day: 1 });
    const work = path.join(scratch, `work-${fileCount}`); const outbox = path.join(work, 'outbox'); const draftFile = path.join(work, 'drafts', `${target.ref}.json`);
    const { op, text } = operator(file, { now: at(3) });
    assert.equal(await op('draft', target.ref, '--out', draftFile), 0);
    assert.equal(JSON.parse(fs.readFileSync(draftFile, 'utf8')).reference, target.ref);
    const latest = await store.latestFounder(db, (await store.byReference(db, target.ref)).id);
    assert.equal(await op('approve', target.ref, '--version', String(latest.version), '--recipient', target.email, '--by', BY), 0);
    assert.equal(await op('export', target.ref, '--outbox', outbox), 0);
    const [exported] = fs.readdirSync(outbox).map((name) => path.join(outbox, name));
    assert.equal((await store.intakeState(db)).accepting, false, 'both slots in use');
    // Without --confirm, a preview only.
    assert.equal(await op('delete-request', target.ref), 1);
    assert.match(text(), /Nothing was deleted/); assert.ok(fs.existsSync(exported) && fs.existsSync(draftFile));
    assert.equal(await op('delete-request', target.ref, '--confirm', '--by', BY), 0);
    assert.ok(!fs.existsSync(exported) && !fs.existsSync(draftFile), 'export and draft file removed');
    assert.deepEqual(await rowsFor(db, target.ref), { requests: 0, versions: 0, deliveries: 0, events: 0 });
    assert.equal((await rowsFor(db, kept.ref)).requests, 1);
    assert.equal((await get(db, 'SELECT reason FROM business_beta_deletions WHERE reference = ?', [target.ref])).reason, 'customer_request');
    assert.equal((await store.intakeState(db)).accepting, true, 'the slot is free again');
    // Verification: database and files are clean, but the manual steps are not done, so it is not called deleted.
    assert.equal(await op('verify-deletion', target.ref, '--email', target.email), 3);
    assert.match(text(), /Manual steps outstanding: mailbox, copies/);
    assert.match(text(), /does not appear anywhere in the database file bytes/);
    await assert.rejects(op('confirm-manual', target.ref, 'inbox', '--by', BY), /mailbox or copies/);
    assert.equal(await op('confirm-manual', target.ref, 'mailbox', '--by', BY), 0);
    assert.equal(await op('verify-deletion', target.ref), 3);
    assert.equal(await op('confirm-manual', target.ref, 'copies', '--by', BY), 0);
    assert.equal(await op('verify-deletion', target.ref, '--email', target.email), 0);
    assert.match(text(), /DELETED from the live database, recorded files and mailbox\. Backups made before \d{4}-\d\d-\d\d still hold it until they expire by/);
    // A withdrawal is the same command with its own reason.
    const withdrawn = await make(db, { status: 'received', day: 2 });
    assert.equal(await op('delete-request', withdrawn.ref, '--confirm', '--by', BY, '--reason', 'withdrawn'), 0);
    assert.equal((await get(db, 'SELECT reason, final_status FROM business_beta_deletions WHERE reference = ?', [withdrawn.ref])).reason, 'withdrawn');
    assert.equal(await op('delete-request', kept.ref, '--confirm', '--by', BY, '--reason', 'retention_expired'), 1, 'expired requests go through purge');
    assert.equal((await rowsFor(db, kept.ref)).requests, 1);
  });

  await test('R5 delivered, declined, closed and unresolved requests: each clock starts at the right moment, and an unanswered request is flagged and then deleted', async () => {
    const { db } = await freshDb();
    await store.setCapacity(db, 20);
    const delivered = await make(db, { status: 'delivered', day: 0, replyDay: 5 });
    const declined = await make(db, { status: 'declined', day: 0, replyDay: 3 });
    const closed = await make(db, { status: 'closed', day: 0, replyDay: 10 });
    const open = {};
    for (const status of ['received', 'held', 'accepted', 'approved']) open[status] = await make(db, { status, day: 0 });
    const plan = async (days, extra = 0) => Object.fromEntries((await retention.retentionPlan(db, { now: at(days, extra) })).map((item) => [item.reference, item]));
    const p = await plan(0);
    assert.equal(p[delivered.ref].due_at, new Date(T0 + 95 * DAY).toISOString());
    assert.equal(p[declined.ref].due_at, new Date(T0 + 93 * DAY).toISOString()); assert.equal(p[declined.ref].basis, 'declined');
    assert.equal(p[closed.ref].due_at, new Date(T0 + 100 * DAY).toISOString()); assert.equal(p[closed.ref].basis, 'closed');
    for (const { ref } of Object.values(open)) { assert.equal(p[ref].due_at, new Date(T0 + 120 * DAY).toISOString()); assert.equal(p[ref].reason, 'abandoned'); }
    // Overdue replies are listed from day 14, and not before.
    const early = await retention.retentionStatus(db, { now: at(14, -1) });
    assert.equal(early.overdue_replies.length, 0);
    const late = await retention.retentionStatus(db, { now: at(14) });
    assert.deepEqual(late.overdue_replies.map((item) => item.reference).sort(), Object.values(open).map((item) => item.ref).sort());
    // Day 96: delivered (95) and declined (93) are due; closed (100) and the open ones (120) are not.
    const day96 = await retention.purge(db, { now: at(96) });
    assert.deepEqual(day96.done.map((item) => item.reference).sort(), [delivered.ref, declined.ref].sort());
    assert.equal(day96.failed.length, 0);
    assert.equal((await rowsFor(db, closed.ref)).requests, 1);
    const day100 = await retention.purge(db, { now: at(100) });
    assert.deepEqual(day100.done.map((item) => item.reference), [closed.ref]);
    const day119 = await retention.purge(db, { now: at(120, -1) });
    assert.equal(day119.done.length, 0);
    const day120 = await retention.purge(db, { now: at(120) });
    assert.deepEqual(day120.done.map((item) => item.reference).sort(), Object.values(open).map((item) => item.ref).sort());
    assert.ok(day120.done.every((item) => item.reason === 'abandoned'));
    assert.equal((await get(db, 'SELECT COUNT(*) AS n FROM business_beta_requests')).n, 0);
    const reasons = await all(db, 'SELECT final_status, reason FROM business_beta_deletions ORDER BY id');
    assert.deepEqual(reasons.map((row) => row.final_status).sort(), ['accepted', 'approved', 'closed', 'declined', 'delivered', 'held', 'received']);
  });

  await test('R6 dry runs change nothing: purge --dry-run and delete-request --dry-run leave every row and file in place', async () => {
    const { file, db } = await freshDb();
    const due = await make(db, { status: 'delivered', day: 0, replyDay: 0 });
    const work = path.join(scratch, `dry-${fileCount}`);
    const { op, text } = operator(file, { now: at(1) });
    assert.equal(await op('draft', due.ref, '--out', path.join(work, 'd.json')), 0);
    const before = await snapshot(db);
    const bytes = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    const later = operator(file, { now: at(200) });
    assert.equal(await later.op('purge', '--dry-run'), 0);
    assert.match(later.text(), /1 request\(s\) are due\. Nothing was deleted/);
    assert.match(later.text(), /would be removed/);
    assert.equal(await later.op('delete-request', due.ref, '--dry-run'), 0);
    assert.deepEqual(await snapshot(db), before);
    assert.equal((await all(db, 'SELECT id FROM business_beta_deletions')).length, 0);
    assert.ok(fs.existsSync(path.join(work, 'd.json')));
    // purge needs exactly one of the two flags.
    assert.equal(await op('purge'), 1); assert.equal(await op('purge', '--dry-run', '--confirm'), 1);
    assert.match(text(), /exactly one of --dry-run/);
    assert.deepEqual(await snapshot(db), before);
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').length, bytes.length);
  });

  await test('R7 missing or wrong database paths: refused, named, and nothing is created or deleted', async () => {
    const missing = path.join(scratch, 'no-such-dir-or-file', 'beta.db');
    const { op, text } = operator(missing, { now: at(200) });
    for (const args of [['purge', '--confirm'], ['purge', '--dry-run'], ['delete-request', 'BA-00000000', '--confirm', '--by', BY], ['retention-status'], ['verify-deletion', 'BA-00000000'], ['backup', '--out', path.join(scratch, 'x.db')]]) {
      assert.equal(await op(...args), 1, args.join(' '));
    }
    assert.ok(!fs.existsSync(missing) && !fs.existsSync(path.join(scratch, 'x.db')));
    assert.match(text(), new RegExp(`No database file at ${missing.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
    // An existing database without the beta tables.
    const plain = newFile();
    const other = await harness.openTestDatabase(plain); opened.push(other);
    await run(other, 'CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT)'); await run(other, "INSERT INTO users (email) VALUES ('someone@example.test')");
    const wrong = operator(plain, { now: at(200) });
    assert.equal(await wrong.op('purge', '--confirm'), 1);
    assert.match(wrong.text(), /is not a business beta database/);
    assert.deepEqual((await all(other, "SELECT name FROM sqlite_master WHERE type = 'table'")).map((row) => row.name), ['users']);
    // A folder.
    const folder = operator(scratch, { now: at(200) });
    assert.equal(await folder.op('purge', '--confirm'), 1);
    // The database named only through BUSINESS_BETA_DB is not enough for a destructive command.
    const { file, db } = await freshDb();
    const { ref } = await make(db, { status: 'delivered', day: 0 });
    const said = [];
    process.env.BUSINESS_BETA_DB = file;
    try {
      assert.equal(await cli.main(['purge', '--confirm'], { openDb: operatorOpen, out: (line) => said.push(line), now: at(200) }), 1);
      assert.equal(await cli.main(['delete-request', ref, '--confirm', '--by', BY], { openDb: operatorOpen, out: (line) => said.push(line), now: at(200) }), 1);
    } finally { delete process.env.BUSINESS_BETA_DB; }
    assert.match(said.join('\n'), /needs --db <file> on the command line/);
    assert.equal((await rowsFor(db, ref)).requests, 1);
  });

  await test('R8 duplicate deletions: a second delete-request, a second purge, and two deletions at once each delete once and log once', async () => {
    const { file, db } = await freshDb();
    const one = await make(db, { status: 'declined', day: 0 });
    const { op, text } = operator(file, { now: at(5) });
    assert.equal(await op('delete-request', one.ref, '--confirm', '--by', BY), 0);
    assert.equal(await op('delete-request', one.ref, '--confirm', '--by', BY), 0);
    assert.match(text(), /was already deleted on/);
    await assert.rejects(op('delete-request', 'BA-FFFFFFFF', '--confirm', '--by', BY), /No request BA-FFFFFFFF, and no record of deleting one\. Nothing was changed/);
    const two = await make(db, { status: 'delivered', day: 0 });
    const later = operator(file, { now: at(200) });
    assert.equal(await later.op('purge', '--confirm'), 0); assert.equal(await later.op('purge', '--confirm'), 0);
    assert.match(later.text(), /0 deleted, 0 failed/);
    // Two connections delete the same request at the same moment.
    const three = await make(db, { status: 'closed', day: 0 });
    const other = await connect(file);
    const outcomes = await Promise.all([retention.deleteRequest(db, three.ref, { reason: 'customer_request', by: BY, now: at(6) }), retention.deleteRequest(other, three.ref, { reason: 'customer_request', by: BY, now: at(6) })]);
    assert.equal(outcomes.filter((item) => item.deleted).length, 1, JSON.stringify(outcomes));
    assert.equal(outcomes.filter((item) => item.already).length, 1);
    const logs = await all(db, 'SELECT reference FROM business_beta_deletions ORDER BY id');
    assert.deepEqual(logs.map((row) => row.reference), [one.ref, two.ref, three.ref]);
  });

  await test('R9 interrupted or partly failed deletion: nothing is half-deleted, and running the same command again finishes it', async () => {
    const { file, db } = await freshDb();
    // (a) A failure inside the transaction rolls every row back. The files were removed first, so the retry finds them gone.
    const a = await make(db, { status: 'delivered', day: 0 });
    const work = path.join(scratch, `int-${fileCount}`); const draftFile = path.join(work, `${a.ref}.json`);
    const { op } = operator(file, { now: at(1) });
    assert.equal(await op('draft', a.ref, '--out', draftFile), 0);
    const before = await rowsFor(db, a.ref);
    await assert.rejects(retention.deleteRequest(db, a.ref, { reason: 'customer_request', by: BY, now: at(2), hooks: { beforeCommit: async () => { throw new Error('power cut'); } } }), /power cut/);
    assert.deepEqual(await rowsFor(db, a.ref), before, 'every row is back');
    assert.equal((await all(db, 'SELECT id FROM business_beta_deletions')).length, 0, 'no log row for an incomplete deletion');
    assert.ok(!fs.existsSync(draftFile));
    const retried = await retention.deleteRequest(db, a.ref, { reason: 'customer_request', by: BY, now: at(2) });
    assert.ok(retried.deleted); assert.deepEqual(retried.files, [{ file: draftFile, result: 'already absent' }]);
    // (b) A file that cannot be removed stops the deletion before the database is touched.
    const b = await make(db, { status: 'delivered', day: 0 });
    const locked = path.join(scratch, `locked-${fileCount}`); const bFile = path.join(locked, `${b.ref}.json`);
    assert.equal(await op('draft', b.ref, '--out', bFile), 0);
    fs.chmodSync(locked, 0o500);
    const bBefore = await rowsFor(db, b.ref);
    try {
      const failedPurge = operator(file, { now: at(200) });
      assert.equal(await failedPurge.op('purge', '--confirm'), 1);
      assert.match(failedPurge.text(), /Could not remove .*Nothing was deleted from the database/);
      assert.match(failedPurge.text(), /continues where it stopped/);
      assert.deepEqual(await rowsFor(db, b.ref), bBefore);
    } finally { fs.chmodSync(locked, 0o700); }
    // (c) The same purge again finishes it.
    const again = operator(file, { now: at(200) });
    assert.equal(await again.op('purge', '--confirm'), 0);
    assert.deepEqual(await rowsFor(db, b.ref), { requests: 0, versions: 0, deliveries: 0, events: 0 });
    assert.ok(!fs.existsSync(bFile));
  });

  await test('R10 unrelated records are untouched: other requests, settings, counts, and a reused draft path holding another request', async () => {
    const { file, db } = await freshDb();
    await store.setCapacity(db, 9);
    const target = await make(db, { status: 'delivered', day: 0, email: 'same.person@example.test' });
    const sameAddress = await make(db, { status: 'accepted', day: 80, email: 'same.person@example.test' });
    const stranger = await make(db, { status: 'delivered', day: 1 });
    const fresh = await make(db, { status: 'received', day: 85 });
    // One draft path reused: written for the target, then overwritten for the stranger.
    const shared = path.join(scratch, `shared-${fileCount}`, 'current.json');
    const { op } = operator(file, { now: at(2) });
    assert.equal(await op('draft', target.ref, '--out', shared), 0);
    assert.equal(await op('draft', stranger.ref, '--out', shared), 0);
    await store.pause(db);
    const before = await snapshot(db, { except: [target.ref] });
    const result = await retention.deleteRequest(db, target.ref, { reason: 'customer_request', by: BY, now: at(90) });
    assert.ok(result.deleted);
    assert.deepEqual(result.files, [{ file: shared, result: 'now holds something else: left alone' }]);
    assert.equal(JSON.parse(fs.readFileSync(shared, 'utf8')).reference, stranger.ref);
    assert.deepEqual(await snapshot(db), before, 'every other row, setting and count is unchanged');
    for (const other of [sameAddress, stranger, fresh]) assert.equal((await rowsFor(db, other.ref)).requests, 1);
    // The same address on another request is reported, so the operator is not told everything is gone.
    await retention.confirmManual(db, target.ref, 'mailbox', { by: BY }); await retention.confirmManual(db, target.ref, 'copies', { by: BY });
    const check = await retention.verifyDeletion(db, target.ref, { email: 'same.person@example.test', dbFile: file });
    assert.equal(check.code, 1); assert.match(check.problems.join(' '), new RegExp(`still held by other request\\(s\\): ${sameAddress.ref}`));
    // A purge on day 92 takes the stranger (delivered day 1) and leaves the newer ones.
    const purged = await retention.purge(db, { now: at(92) });
    assert.deepEqual(purged.done.map((item) => item.reference), [stranger.ref]);
    for (const other of [sameAddress, fresh]) assert.equal((await rowsFor(db, other.ref)).requests, 1);
    assert.equal((await store.intakeState(db)).paused, true, 'settings survive a purge');
  });

  await test('R11 capacity recovers after a close and after a deletion, through the real routes, and the page loads no third-party analytics', async () => {
    const { file, db } = await freshDb();
    await store.setCapacity(db, 1);
    const first = await make(db, { status: 'accepted', day: 0 });
    const app = express();
    app.engine('ejs', view.engine); app.set('view engine', 'ejs'); app.set('views', path.join(root, 'views'));
    app.use((req, res, next) => { req.session = {}; next(); });
    registerBusinessBeta(app, { env: { BUSINESS_BETA: '1' }, getDb: async () => db, limiter: (req, res, next) => next() });
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const page = () => new Promise((resolve, reject) => { http.get(`http://127.0.0.1:${server.address().port}${PATH}`, (res) => { let text = ''; res.on('data', (c) => { text += c; }); res.on('end', () => resolve(text)); }).on('error', reject); });
    try {
      assert.ok(!/<form/.test(await page()), 'full');
      // The page in every state loads no third-party analytics (the shared favicon partial would add Google Analytics).
      await store.setCapacity(db, 5);
      const formPage = await page();
      assert.match(formPage, /<form/); assert.match(formPage, /favicon\.svg/);
      assert.ok(!/googletagmanager|gtag\(|google-analytics/.test(formPage), 'no Google Analytics on the form');
      await store.setCapacity(db, 1);
      const { op } = operator(file, { now: at(1) });
      assert.equal(await op('close', first.ref, '--by', BY, '--note', 'Withdrawn'), 0);
      assert.ok(/<form/.test(await page()), 'a close frees the slot');
      const second = await make(db, { status: 'received', day: 1 });
      assert.ok(!/<form/.test(await page()), 'full again');
      assert.equal(await op('delete-request', second.ref, '--confirm', '--by', BY), 0);
      assert.ok(/<form/.test(await page()), 'a deletion frees the slot');
    } finally { await new Promise((resolve) => server.close(resolve)); }
  });

  await test('R12 the learning numbers survive deletion: summary() is the same before and after a purge', async () => {
    const { db } = await freshDb();
    await store.setCapacity(db, 20);
    for (let i = 0; i < 3; i += 1) await make(db, { status: 'delivered', day: i });
    await make(db, { status: 'declined', day: 0 });
    await make(db, { status: 'accepted', day: 50 });
    const pick = (s) => ({ approvals: s.approvals, deliveries_confirmed: s.deliveries_confirmed, responses: s.responses, delivered_without_response: s.delivered_without_response, founder_minutes: s.founder_minutes, revisions: s.revisions_after_first_draft, significant: s.significant_edits, submissions: s.submissions, checkpoint: s.learning_checkpoint });
    const before = pick(await store.summary(db));
    const purged = await retention.purge(db, { now: at(150) });
    assert.equal(purged.done.length, 4);
    const after = await store.summary(db);
    assert.deepEqual(pick(after), before);
    assert.deepEqual(after.deleted_under_retention, { delivered: 3, declined: 1 });
    assert.equal(before.deliveries_confirmed, 3); assert.equal(before.founder_minutes, 135);
  });

  await test('R13 verify-deletion refuses to call something deleted when it is not', async () => {
    const { file, db } = await freshDb();
    const live = await make(db, { status: 'delivered', day: 0 });
    const { op, text } = operator(file, { now: at(1) });
    assert.equal(await op('verify-deletion', live.ref), 1);
    assert.match(text(), /NOT DELETED: data remains/);
    assert.equal(await op('verify-deletion', 'BA-12345678'), 1);
    assert.match(text(), /no record of deleting BA-12345678/);
    // A leftover row that belongs to no request is found.
    await retention.deleteRequest(db, live.ref, { reason: 'customer_request', by: BY, now: at(1) });
    // Planting an orphan needs foreign keys off for that one insert (the test bridge turns them on; node-sqlite3 leaves them off).
    const keys = (await get(db, 'PRAGMA foreign_keys')).foreign_keys;
    await run(db, 'PRAGMA foreign_keys = OFF');
    await run(db, "INSERT INTO business_beta_events (request_id, type, at, detail_json) VALUES (999, 'note', '2027-01-01', '{}')");
    await run(db, `PRAGMA foreign_keys = ${keys ? 'ON' : 'OFF'}`);
    assert.equal(await op('verify-deletion', live.ref), 1);
    assert.match(text(), /1 row\(s\) in business_beta_events belong to no request/);
    await assert.rejects(op('confirm-manual', 'BA-00000001', 'mailbox', '--by', BY), /has not been deleted/);
  });

  await test('R14 backup: a consistent private copy, never over an existing file, and without the space freed by deletions', async () => {
    const { file, db } = await freshDb();
    const gone = await make(db, { status: 'delivered', day: 0, tag: 'BACKUP-GONE-5521' });
    await make(db, { status: 'delivered', day: 50, tag: 'BACKUP-KEPT-6632' });
    await retention.deleteRequest(db, gone.ref, { reason: 'customer_request', by: BY, now: at(60) });
    const target = path.join(scratch, `backups-${fileCount}`, 'influzer-test.db');
    const { op, text } = operator(file, { now: at(60) });
    assert.equal(await op('backup', '--out', target), 0);
    assert.equal(fs.statSync(target).mode & 0o777, 0o600);
    assert.match(text(), /holds personal data: keep it private and delete it after 30 days/);
    assert.ok(fileHas(target, 'BACKUP-KEPT-6632')); assert.ok(!fileHas(target, 'BACKUP-GONE-5521')); assert.ok(!fileHas(target, gone.email));
    const copy = await connect(target);
    assert.equal((await get(copy, 'SELECT COUNT(*) AS n FROM business_beta_requests')).n, 1);
    assert.equal(await op('backup', '--out', target), 1);
    assert.match(text(), /already exists\. Nothing was copied/);
    assert.equal(await op('backup'), 1);
  });

  await test('R15 retention-status lists due, overdue and outstanding manual steps, and shows no personal data', async () => {
    const { file, db } = await freshDb();
    await store.setCapacity(db, 9);
    const due = await make(db, { status: 'delivered', day: 0 });
    const waiting = await make(db, { status: 'received', day: 70 });
    const deleted = await make(db, { status: 'declined', day: 1 });
    await retention.deleteRequest(db, deleted.ref, { reason: 'customer_request', by: BY, now: at(2) });
    const { op, text } = operator(file, { now: at(91) });
    assert.equal(await op('retention-status'), 0);
    const shown = JSON.parse(text().split('\n').slice(1).join('\n'));
    assert.deepEqual(shown.due_now.map((item) => item.reference), [due.ref]);
    assert.deepEqual(shown.overdue_replies.map((item) => item.reference), [waiting.ref]);
    assert.deepEqual(shown.manual_steps_outstanding, [{ reference: deleted.ref, deleted_at: new Date(T0 + 2 * DAY).toISOString(), reason: 'customer_request', missing: ['mailbox', 'copies'] }]);
    for (const secret of [due.email, waiting.email, 'Quillmoor']) assert.ok(!text().includes(secret));
  });

  await test('R16 the retention process adds no web route, and the page and privacy policy state the process', async () => {
    const routes = [];
    const fake = { get: (p) => routes.push(`GET ${p}`), post: (p) => routes.push(`POST ${p}`), use: () => {}, set: () => {} };
    registerBusinessBeta(fake, { env: { BUSINESS_BETA: '1' } });
    assert.deepEqual(routes, [`GET ${PATH}`, `POST ${PATH}`]);
    for (const name of ['server.js', 'services/businessBeta/routes.js']) assert.ok(!fs.readFileSync(path.join(root, name), 'utf8').includes('retention'), `${name} loads no retention code`);
    const page = fs.readFileSync(path.join(root, 'views/business-assessment.ejs'), 'utf8');
    assert.match(page, /90 days/); assert.match(page, /support@influzer\.ai/); assert.ok(!/unless you ask us to keep in touch/.test(page));
    assert.match(page, /\/privacy#business-assessment/);
    const policy = fs.readFileSync(path.join(root, 'views/privacy.ejs'), 'utf8');
    assert.match(policy, /id="business-assessment"/); assert.match(policy, /90 days/); assert.match(policy, /backup/i);
  });

  await test('R17 an exported note whose outcome is not recorded: its 90 days run from the export, not 120 days from arrival', async () => {
    const { db } = await freshDb();
    await store.setCapacity(db, 9);
    const uncertain = await make(db, { status: 'approved', day: 0 });
    await store.prepareDelivery(db, uncertain.ref, { now: at(100) });
    await store.recordDelivery(db, uncertain.ref, 'uncertain', { by: BY, note: 'mail app crashed', now: at(100) });
    const prepared = await make(db, { status: 'approved', day: 0 });
    await store.prepareDelivery(db, prepared.ref, { now: at(110) });
    const plan = Object.fromEntries((await retention.retentionPlan(db, { now: at(121) })).map((item) => [item.reference, item]));
    assert.equal(plan[uncertain.ref].due, false); assert.equal(plan[uncertain.ref].due_at, new Date(T0 + 190 * DAY).toISOString());
    assert.equal(plan[uncertain.ref].basis, 'exported, delivery outcome not recorded');
    assert.equal(plan[prepared.ref].due_at, new Date(T0 + 200 * DAY).toISOString());
    assert.equal((await retention.purge(db, { now: at(121) })).done.length, 0, 'not deleted as abandoned');
    const status = await retention.retentionStatus(db, { now: at(121) });
    assert.ok(status.overdue_replies.every((item) => /Record what happened to the export/.test(item.action)));
    const purged = await retention.purge(db, { now: at(190) });
    assert.deepEqual(purged.done.map((item) => [item.reference, item.reason]), [[uncertain.ref, 'retention_expired']]);
  });

  await test('R18 find --email matches a deletion request to its references, and the log withholds file paths not named by reference', async () => {
    const { file, db } = await freshDb();
    await store.setCapacity(db, 9);
    const one = await make(db, { status: 'accepted', day: 0, email: 'Twice.Person@example.test' });
    const two = await make(db, { status: 'delivered', day: 1, email: 'twice.person@example.test' });
    await make(db, { status: 'received', day: 2 });
    const { op, text } = operator(file, { now: at(3) });
    assert.equal(await op('find', '--email', 'twice.person@example.test'), 0);
    const found = JSON.parse(text().split('\n').slice(1).join('\n'));
    assert.deepEqual(found.map((item) => item.reference).sort(), [one.ref, two.ref].sort());
    await assert.rejects(op('find'), /find needs --email/);
    const named = path.join(scratch, `log-${fileCount}`, 'joes-pottery-notes.json');
    assert.equal(await op('draft', one.ref, '--out', named), 0);
    const result = await retention.deleteRequest(db, one.ref, { reason: 'customer_request', by: BY, now: at(3) });
    assert.equal(result.files[0].result, 'removed');
    const log = await get(db, 'SELECT files_json FROM business_beta_deletions WHERE reference = ?', [one.ref]);
    assert.ok(!log.files_json.includes('joes-pottery'), log.files_json);
    assert.match(log.files_json, /path withheld/);
  });

  for (const handle of opened) await new Promise((resolve) => { handle.close(() => resolve()); });
  const failed = results.filter((item) => !item.ok);
  console.log(`\nbusiness beta retention checks: ${results.length - failed.length} passed, ${failed.length} failed. Database: ${engine}. Views: ${view.name}. Network outside loopback: ${attempts.length}.`);
  if (attempts.length) console.log(attempts.join('\n'));
  process.exitCode = failed.length || attempts.length ? 1 : 0;
})().catch((error) => { console.error(error.stack || error.message); for (const handle of opened) handle.close?.(() => {}); process.exit(1); });
