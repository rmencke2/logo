'use strict';

/** Tables of the submit test. They are only added: nothing that existed before is changed. */

const TABLES = [
  `CREATE TABLE IF NOT EXISTS submit_flow_settings (name TEXT PRIMARY KEY, value TEXT NOT NULL, changed_at TEXT NOT NULL, changed_by TEXT)`,
  // No email, address, key or name of a server ever goes into this table.
  `CREATE TABLE IF NOT EXISTS submit_flow_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, variant TEXT NOT NULL, visitor TEXT NOT NULL, event TEXT NOT NULL, entry TEXT, type TEXT, outcome TEXT, label TEXT)`,
  `CREATE INDEX IF NOT EXISTS idx_submit_flow_events ON submit_flow_events(event, at)`,
  `CREATE INDEX IF NOT EXISTS idx_submit_flow_events_visitor ON submit_flow_events(visitor)`,
  // Connects a submission with its variant, so that a decision weeks later counts for the right one.
  `CREATE TABLE IF NOT EXISTS submit_flow_submissions (
    reference TEXT PRIMARY KEY, submission_key TEXT UNIQUE, variant TEXT NOT NULL, visitor TEXT, type TEXT, label TEXT, newsletter INTEGER NOT NULL DEFAULT 0, listed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL, decision TEXT, decided_at TEXT, review_opened_at TEXT, review_seconds INTEGER)`,
  `CREATE TABLE IF NOT EXISTS submit_flow_checks (id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, check_json TEXT NOT NULL, scan_id TEXT)`,
  `CREATE TABLE IF NOT EXISTS submit_flow_drafts (token_hash TEXT PRIMARY KEY, email_hash TEXT NOT NULL, visitor TEXT, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, draft_json TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS submit_flow_suggestions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, slug TEXT NOT NULL, topic TEXT NOT NULL, note TEXT NOT NULL, note_hash TEXT NOT NULL, times INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'open', created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, UNIQUE (kind, slug, topic, note_hash))`,
];

const run = (db, sql, params = []) => new Promise((resolve, reject) => { db.run(sql, params, function done(err) { if (err) reject(err); else resolve(this); }); });
const get = (db, sql, params = []) => new Promise((resolve, reject) => { db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row || null))); });
const all = (db, sql, params = []) => new Promise((resolve, reject) => { db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || []))); });

const ready = new WeakMap();
/** @returns {Promise<object>} the open sqlite3 database with our tables */
async function database() {
  const { getDatabase } = require('../../database');
  const { db } = await getDatabase();
  if (!ready.has(db)) ready.set(db, (async () => { for (const sql of TABLES) await run(db, sql); })().catch((err) => { ready.delete(db); throw err; }));
  await ready.get(db);
  return db;
}

module.exports = { database, run, get, all };
