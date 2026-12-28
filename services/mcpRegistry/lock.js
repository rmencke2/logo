'use strict';

/** One worker of a kind at a time. A lock that its holder did not renew in time is free again. */

const LABELS = { registry: 'registry sync', trust: 'trust run' };

async function takeLock(db, name, holder, lockMs, now) {
  await db.run('DELETE FROM sync_lock WHERE name = ? AND expires_at <= ?', [name, now]);
  const { changes } = await db.run('INSERT OR IGNORE INTO sync_lock (name, holder, expires_at) VALUES (?, ?, ?)', [name, holder, now + lockMs]);
  if (!changes) throw new Error(`Another ${LABELS[name]} is running`);
}

async function keepLock(db, name, holder, lockMs, now) {
  const { changes } = await db.run('UPDATE sync_lock SET expires_at = ? WHERE name = ? AND holder = ?', [now + lockMs, name, holder]);
  if (!changes) throw new Error('Lost the sync lock to another run');
}

function releaseLock(db, name, holder) {
  return db.run('DELETE FROM sync_lock WHERE name = ? AND holder = ?', [name, holder]);
}

module.exports = { takeLock, keepLock, releaseLock };
