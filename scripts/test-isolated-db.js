'use strict';

/**
 * Proves user persistence against a throwaway SQLite file.
 * Does not open logo_generator.db and does not read secrets.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const dbPath = path.join(os.tmpdir(), `influzer-verify-${process.pid}.db`);
process.env.DB_PATH = dbPath;

const { getDatabase } = require('../database');

function cleanup() {
  for (const suffix of ['', '-wal', '-shm']) {
    const file = `${dbPath}${suffix}`;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
}

(async () => {
  const email = `verify-${process.pid}@example.com`;
  // Two connections to one file lock each other out while the tables are made.
  const [db, ...others] = await Promise.all([getDatabase(), getDatabase(), getDatabase()]);
  if (others.some((other) => other !== db) || (await getDatabase()) !== db) throw new Error('simultaneous callers must share one connection');
  const created = await db.createUser({
    email,
    passwordHash: 'not-a-real-hash',
    provider: 'local',
    providerId: `verify-${process.pid}`,
    name: 'Verify',
  });
  if (!created || !created.id) throw new Error('isolated db did not return a user id');
  const row = await db.getUserById(created.id);
  if (!row || row.email !== email) throw new Error('isolated db readback failed');
  if (row.subscription_tier !== 'free') {
    throw new Error(`expected default subscription_tier free, got ${row.subscription_tier}`);
  }
  console.log('isolated db ok');
  cleanup();
  process.exit(0);
})().catch((err) => {
  console.error(err);
  cleanup();
  process.exit(1);
});
