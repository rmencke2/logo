'use strict';

/** Tables of the homepage test. They are only added: nothing that existed before is changed. */

const { run, get, all } = require('../submitFlow/db');

const TABLES = [
  'CREATE TABLE IF NOT EXISTS home_test_settings (name TEXT PRIMARY KEY, value TEXT NOT NULL, changed_at TEXT NOT NULL, changed_by TEXT)',
  // Fixed words only. No address, email, search text or anything a person typed ever goes into this table.
  `CREATE TABLE IF NOT EXISTS home_test_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, run TEXT NOT NULL, variant TEXT NOT NULL, visitor TEXT NOT NULL, event TEXT NOT NULL, detail TEXT, device TEXT NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS idx_home_test_events ON home_test_events(run, event)',
  'CREATE TABLE IF NOT EXISTS home_test_speed (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, run TEXT NOT NULL, variant TEXT NOT NULL, device TEXT NOT NULL, lcp INTEGER, inp INTEGER, cls INTEGER)',
  'CREATE INDEX IF NOT EXISTS idx_home_test_speed ON home_test_speed(run)',
  // Connects a submission or a $49 order with the homepage, and a submission with the version of the submit page too.
  `CREATE TABLE IF NOT EXISTS home_test_outcomes (
    kind TEXT NOT NULL, reference TEXT NOT NULL, at TEXT NOT NULL, run TEXT NOT NULL, variant TEXT NOT NULL, visitor TEXT NOT NULL, submit_variant TEXT, PRIMARY KEY (kind, reference))`,
];

const ready = new WeakMap();
/** @returns {Promise<object>} the open sqlite3 database with our tables */
async function database() {
  const { db } = await require('../../database').getDatabase();
  if (!ready.has(db)) {
    const work = (async () => { for (const sql of TABLES) await run(db, sql); })();
    ready.set(db, work);
    work.catch(() => ready.delete(db));
  }
  await ready.get(db);
  return db;
}

module.exports = { database, run, get, all };
