'use strict';

// Promise helpers over a node-sqlite3 style handle (run/get/all/exec with callbacks), the same shape as services/commercialDb.js.
// sqlite3 is required only when a file is opened, so this module loads without it.
const fs = require('fs');
const path = require('path');

const MIGRATION = ['003_business_beta', path.join(__dirname, '..', '..', 'scripts', 'migrations', '003_business_beta.sql')];
// Additive: the deletion log of the 90-day retention process. Applied with 003 by the server and by init.
const RETENTION_MIGRATION = ['004_business_beta_retention', path.join(__dirname, '..', '..', 'scripts', 'migrations', '004_business_beta_retention.sql')];
// Additive: Blueprint orders, checkouts, payment events and founder alerts. Applied with 003 and 004.
const BLUEPRINT_MIGRATION = ['005_business_blueprint', path.join(__dirname, '..', '..', 'scripts', 'migrations', '005_business_blueprint.sql')];
// Additive: the AI-written first draft of a paid Blueprint, for the founder. Applied with the others.
const AI_DRAFT_MIGRATION = ['006_blueprint_ai_drafts', path.join(__dirname, '..', '..', 'scripts', 'migrations', '006_blueprint_ai_drafts.sql')];
const TABLES = Object.freeze(['business_beta_migrations', 'business_beta_settings', 'business_beta_requests', 'business_beta_versions', 'business_beta_deliveries', 'business_beta_events', 'business_beta_counts']);
const BUSY_MS = 5000;

const run = (db, sql, params = []) => new Promise((resolve, reject) => { db.run(sql, params, function onRun(err) { if (err) reject(err); else resolve({ lastID: this.lastID, changes: this.changes }); }); });
const get = (db, sql, params = []) => new Promise((resolve, reject) => { db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row || null))); });
const all = (db, sql, params = []) => new Promise((resolve, reject) => { db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || []))); });
const exec = (db, sql) => new Promise((resolve, reject) => { db.exec(sql, (err) => (err ? reject(err) : resolve())); });

const applied = new WeakSet();
async function applyBusinessBetaSchema(db) {
  if (applied.has(db)) return;
  await exec(db, fs.readFileSync(MIGRATION[1], 'utf8'));
  await run(db, 'INSERT INTO business_beta_migrations (id, applied_at) VALUES (?, ?) ON CONFLICT(id) DO NOTHING', [MIGRATION[0], new Date().toISOString()]);
  await applyRetentionSchema(db);
  await exec(db, fs.readFileSync(BLUEPRINT_MIGRATION[1], 'utf8'));
  await run(db, 'INSERT INTO business_beta_migrations (id, applied_at) VALUES (?, ?) ON CONFLICT(id) DO NOTHING', [BLUEPRINT_MIGRATION[0], new Date().toISOString()]);
  await exec(db, fs.readFileSync(AI_DRAFT_MIGRATION[1], 'utf8'));
  await run(db, 'INSERT INTO business_beta_migrations (id, applied_at) VALUES (?, ?) ON CONFLICT(id) DO NOTHING', [AI_DRAFT_MIGRATION[0], new Date().toISOString()]);
  applied.add(db);
}

// Adds the deletion log to a database that already holds the beta tables. Returns true when it was not there before.
async function applyRetentionSchema(db) {
  const before = await get(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'business_beta_deletions'");
  await exec(db, fs.readFileSync(RETENTION_MIGRATION[1], 'utf8'));
  await run(db, 'INSERT INTO business_beta_migrations (id, applied_at) VALUES (?, ?) ON CONFLICT(id) DO NOTHING', [RETENTION_MIGRATION[0], new Date().toISOString()]);
  return !before;
}

// For the operator command: the database must already hold the beta tables. Nothing is created here.
async function checkBusinessBetaSchema(db) {
  const present = new Set((await all(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'business_beta_%'")).map((row) => row.name));
  const missing = TABLES.filter((name) => !present.has(name));
  if (missing.length) throw Object.assign(new Error(`it has no business beta tables (${missing.length} of ${TABLES.length} missing)`), { code: 'not_beta_database' });
  if (!(await get(db, 'SELECT id FROM business_beta_migrations WHERE id = ?', [MIGRATION[0]]))) throw Object.assign(new Error(`the ${MIGRATION[0]} migration is not recorded in it`), { code: 'not_beta_database' });
  applied.add(db);
}

// One write transaction at a time. BEGIN IMMEDIATE takes the write lock before anything is read, so every check and change
// inside `work` sees one consistent state, and another connection (the server, or a second operator command) waits its turn.
// Transactions on the same connection are queued, because SQLite cannot nest them.
const queues = new WeakMap();
async function transaction(db, work) {
  await applyBusinessBetaSchema(db);
  const before = queues.get(db) || Promise.resolve();
  let release;
  const mine = new Promise((resolve) => { release = resolve; });
  queues.set(db, before.then(() => mine));
  await before;
  try {
    await run(db, 'BEGIN IMMEDIATE');
    try {
      const result = await work();
      await run(db, 'COMMIT');
      return result;
    } catch (err) {
      await run(db, 'ROLLBACK').catch(() => {});
      throw err;
    }
  } finally { release(); }
}

// Opens an existing file only. A mistyped path must never become a new, empty database. `create` is for `init --create`.
function openFile(file, { create = false } = {}) {
  const sqlite3 = require('sqlite3');
  const mode = create ? sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE : sqlite3.OPEN_READWRITE;
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(file, mode, (err) => {
      if (err) return reject(err);
      db.configure('busyTimeout', BUSY_MS);
      return resolve(db);
    });
  });
}

module.exports = { run, get, all, exec, applyBusinessBetaSchema, applyRetentionSchema, checkBusinessBetaSchema, transaction, openFile, MIGRATION, RETENTION_MIGRATION, BLUEPRINT_MIGRATION, AI_DRAFT_MIGRATION, TABLES, BUSY_MS };
