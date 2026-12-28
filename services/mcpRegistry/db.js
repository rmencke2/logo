'use strict';

/** The registry mirror's own SQLite file. The accounts database is never opened here. */

const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3');

const ROOT = path.join(__dirname, '..', '..');
const DEFAULT_PATH = path.join(ROOT, 'data', 'mcp_intel.db');
const MIGRATIONS = ['mcp_intel_001_registry', 'mcp_intel_002_trust', 'mcp_intel_003_daily_checks'];

function intelDbPath() {
  return process.env.MCP_INTEL_DB_PATH || DEFAULT_PATH;
}

async function openIntelDb(file = intelDbPath()) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const raw = await new Promise((resolve, reject) => {
    const handle = new sqlite3.Database(file, (err) => (err ? reject(err) : resolve(handle)));
  });
  const call = (method) => (sql, params = []) => new Promise((resolve, reject) => {
    raw[method](sql, params, function done(err, result) {
      if (err) reject(err);
      else resolve(method === 'run' ? { changes: this.changes, lastID: this.lastID } : result);
    });
  });
  const db = {
    run: call('run'),
    get: call('get'),
    all: call('all'),
    exec: (sql) => new Promise((resolve, reject) => raw.exec(sql, (err) => (err ? reject(err) : resolve()))),
    close: () => new Promise((resolve, reject) => raw.close((err) => (err ? reject(err) : resolve()))),
    /** All or nothing. Callers must not start two at once on one connection. */
    async transaction(fn) {
      await db.run('BEGIN IMMEDIATE');
      try {
        const result = await fn();
        await db.run('COMMIT');
        return result;
      } catch (err) {
        await db.run('ROLLBACK').catch(() => {});
        throw err;
      }
    },
  };
  await db.run('PRAGMA busy_timeout = 10000');
  await db.run('PRAGMA journal_mode = WAL');
  await db.run('PRAGMA foreign_keys = ON');
  await migrate(db);
  return db;
}

async function migrate(db) {
  const hasTable = await db.get("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'");
  const applied = new Set(hasTable ? (await db.all('SELECT id FROM schema_migrations')).map((row) => row.id) : []);
  for (const id of MIGRATIONS) {
    if (applied.has(id)) continue;
    const sql = fs.readFileSync(path.join(ROOT, 'scripts', 'migrations', `${id}.sql`), 'utf8');
    await db.transaction(async () => {
      await db.exec(sql);
      await db.run('INSERT OR IGNORE INTO schema_migrations (id, applied_at) VALUES (?, ?)', [id, new Date().toISOString()]);
    });
  }
}

module.exports = { intelDbPath, openIntelDb };
