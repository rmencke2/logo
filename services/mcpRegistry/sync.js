'use strict';

/**
 * Copies the Official MCP Registry into the mirror. It writes to the mirror only,
 * never to a listing, pack, recipe or WebMCP file.
 *
 * Rows and the next cursor are saved in one transaction per page, so a stopped run goes on
 * from the last saved page. Only a completed run moves the start of the next incremental run.
 */

const crypto = require('crypto');
const zlib = require('zlib');
const defaults = require('../../config/mcp-registry-sync');
const { createRegistryClient } = require('./client');
const { normalizeRow } = require('./normalize');

const COUNTS = ['inserted', 'updated', 'deprecated', 'deleted', 'skipped', 'failed'];
const MAX_ROW_ERRORS = 20;

async function takeLock(db, holder, lockMs, now) {
  await db.run('DELETE FROM sync_lock WHERE name = ? AND expires_at <= ?', ['registry', now]);
  const { changes } = await db.run('INSERT OR IGNORE INTO sync_lock (name, holder, expires_at) VALUES (?, ?, ?)', ['registry', holder, now + lockMs]);
  if (!changes) throw new Error('Another registry sync is running');
}

async function keepLock(db, holder, lockMs, now) {
  const { changes } = await db.run('UPDATE sync_lock SET expires_at = ? WHERE name = ? AND holder = ?', [now + lockMs, 'registry', holder]);
  if (!changes) throw new Error('Lost the sync lock to another run');
}

async function saveRow(db, row, previous, at) {
  const changed = !previous || previous.payload_hash !== row.payloadHash
    || previous.registry_status !== row.status || previous.registry_version !== row.version;
  if (!changed) { // the caller updates last_synced_at for all of these at once
    if (previous.registry_updated_at !== row.updatedAt) {
      await db.run('UPDATE registry_servers SET registry_updated_at = ? WHERE registry_name = ?', [row.updatedAt, row.name]);
    }
    return 'skipped';
  }
  await db.run(
    `INSERT INTO registry_servers (registry_name, registry_version, registry_status, registry_updated_at,
       registry_published_at, title, description, website_url, repository_url, namespace_type, publisher_proof,
       payload_hash, payload_gz, first_seen_at, last_synced_at, last_changed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (registry_name) DO UPDATE SET
       registry_version = excluded.registry_version, registry_status = excluded.registry_status,
       registry_updated_at = excluded.registry_updated_at, registry_published_at = excluded.registry_published_at,
       title = excluded.title, description = excluded.description, website_url = excluded.website_url,
       repository_url = excluded.repository_url, namespace_type = excluded.namespace_type,
       publisher_proof = excluded.publisher_proof, payload_hash = excluded.payload_hash, payload_gz = excluded.payload_gz,
       last_synced_at = excluded.last_synced_at, last_changed_at = excluded.last_changed_at,
       missing_since = NULL, needs_enrichment = 1`,
    [row.name, row.version, row.status, row.updatedAt, row.publishedAt, row.title, row.description, row.websiteUrl,
      row.repositoryUrl, row.namespaceType, row.publisherProof, row.payloadHash, zlib.gzipSync(row.payload), at, at, at],
  );
  await db.run('DELETE FROM registry_remotes WHERE registry_name = ?', [row.name]);
  await db.run('DELETE FROM registry_packages WHERE registry_name = ?', [row.name]);
  for (const [i, remote] of row.remotes.entries()) {
    await db.run('INSERT INTO registry_remotes VALUES (?, ?, ?, ?, ?)', [row.name, i, remote.url, remote.transport, remote.declaredAuth]);
  }
  for (const [i, pkg] of row.packages.entries()) {
    await db.run('INSERT INTO registry_packages VALUES (?, ?, ?, ?, ?, ?, ?)',
      [row.name, i, pkg.registryType, pkg.identifier, pkg.version, pkg.transport, pkg.declaredAuth]);
  }
  if (!previous) return 'inserted';
  if (previous.registry_status !== row.status && row.status !== 'active') return row.status;
  return 'updated';
}

async function savePage(db, run, page, { at, holder, lockMs, now }) {
  const counts = Object.fromEntries(COUNTS.map((key) => [key, 0]));
  const errors = [];
  const listedNames = []; // rows we could not read are still listed, so they are not missing
  const rows = new Map();
  for (const raw of page.servers) {
    try {
      const row = normalizeRow(raw);
      rows.set(row.name, row);
    } catch (err) {
      counts.failed += 1;
      const name = String(raw?.server?.name || '').slice(0, 300);
      if (name) listedNames.push(name);
      errors.push({ name, error: err.message });
    }
  }
  await db.transaction(async () => {
    await keepLock(db, holder, lockMs, now);
    const names = [...rows.keys()];
    const marks = names.map(() => '?').join(',');
    const known = new Map((await db.all(
      `SELECT registry_name, payload_hash, registry_status, registry_version, registry_updated_at FROM registry_servers WHERE registry_name IN (${marks})`, names,
    )).map((row) => [row.registry_name, row]));
    const unchanged = listedNames;
    for (const row of rows.values()) {
      const result = await saveRow(db, row, known.get(row.name), at);
      counts[result] += 1;
      if (result === 'skipped') unchanged.push(row.name);
    }
    if (unchanged.length) {
      await db.run(
        `UPDATE registry_servers SET last_synced_at = ?, missing_since = NULL WHERE registry_name IN (${unchanged.map(() => '?').join(',')})`,
        [at, ...unchanged],
      );
    }
    run.errors = [...run.errors, ...errors].slice(0, MAX_ROW_ERRORS);
    await db.run(
      `UPDATE sync_runs SET cursor = ?, pages = pages + 1, updated_at = ?, row_errors = ?,
         ${COUNTS.map((key) => `${key} = ${key} + ?`).join(', ')} WHERE id = ?`,
      [page.nextCursor, at, run.errors.length ? JSON.stringify(run.errors) : null, ...COUNTS.map((key) => counts[key]), run.id],
    );
  });
}

/**
 * A complete backfill lists every server, deleted ones too. One that two backfills in a row did not list
 * is marked, never removed. A listing that is far too short fails the run.
 */
async function markMissing(db, run, config, at) {
  // Servers already marked do not count again, or they would add up until every backfill fails.
  const { total, listed, missing } = await db.get(
    `SELECT COUNT(*) AS total, SUM(last_synced_at >= ?1) AS listed,
       SUM(last_synced_at < ?1 AND registry_status != 'deleted' AND missing_since IS NULL) AS missing FROM registry_servers`,
    [run.started_at],
  );
  if (missing > total * config.maxMissingRatio) throw new Error(`The full listing lacks ${missing} of ${total} known servers`);
  if (listed < config.minServers) throw new Error(`The full listing has only ${listed} servers`);
  const before = await db.get("SELECT started_at FROM sync_runs WHERE status = 'completed' AND mode = 'backfill' ORDER BY id DESC LIMIT 1");
  if (!before) return;
  const marked = await db.run(
    `UPDATE registry_servers SET missing_since = COALESCE(missing_since, ?), needs_enrichment = 1
     WHERE last_synced_at < ? AND registry_status != 'deleted' AND missing_since IS NULL`,
    [at, before.started_at],
  );
  await db.run('UPDATE sync_runs SET missing = ? WHERE id = ?', [marked.changes, run.id]);
}

/** Start of the last completed run of any mode: everything changed before it has been seen. */
async function lastCompleted(db) {
  return db.get("SELECT * FROM sync_runs WHERE status = 'completed' ORDER BY started_at DESC, id DESC LIMIT 1");
}

/** Changes from here on may not have been stored: later ones were not read, or a row could not be read. */
async function watermark(db, completed, config) {
  const clean = await db.get("SELECT started_at FROM sync_runs WHERE status = 'completed' AND failed = 0 ORDER BY started_at DESC, id DESC LIMIT 1");
  const latest = Date.parse(completed.started_at);
  const from = completed.failed ? Math.max(clean ? Date.parse(clean.started_at) : 0, latest - config.retryFailedRowsMs) : latest;
  return new Date(from - config.overlapMs).toISOString();
}

/** The run to go on with, or a new one. */
async function chooseRun(db, mode, config, nowMs, log) {
  const at = new Date(nowMs).toISOString();
  const completed = await lastCompleted(db);
  const backfilled = await db.get("SELECT 1 FROM sync_runs WHERE status = 'completed' AND mode = 'backfill'");
  if (mode === 'incremental' && !backfilled) throw new Error('No completed backfill yet. Run with --mode backfill first.');
  const open = await db.get(
    `SELECT * FROM sync_runs WHERE status != 'completed' ${mode === 'auto' ? '' : 'AND mode = ?'} ORDER BY id DESC LIMIT 1`,
    mode === 'auto' ? [] : [mode],
  );
  const usable = open && open.cursor && nowMs - Date.parse(open.started_at) <= config.resumeWithinMs
    && (!completed || open.id > completed.id);
  if (usable) {
    log(`Going on with ${open.mode} run ${open.id} after ${open.pages} page(s)`);
    await db.run("UPDATE sync_runs SET status = 'running', error = NULL, updated_at = ? WHERE id = ?", [at, open.id]);
    return { ...open, resumed: true, errors: JSON.parse(open.row_errors || '[]') };
  }
  const chosen = mode === 'auto' ? (backfilled ? 'incremental' : 'backfill') : mode;
  const filters = { version: 'latest', limit: String(config.pageSize) };
  if (chosen === 'backfill') filters.include_deleted = 'true';
  else filters.updated_since = await watermark(db, completed, config);
  const { lastID } = await db.run(
    "INSERT INTO sync_runs (mode, filters, status, started_at, updated_at) VALUES (?, ?, 'running', ?, ?)",
    [chosen, JSON.stringify(filters), at, at],
  );
  return { id: lastID, mode: chosen, filters: JSON.stringify(filters), cursor: null, started_at: at, resumed: false, errors: [] };
}

/** One faulty reply without a cursor must not pass for the end of the listing, so the end is read twice. The fuller reply counts. */
async function readPage(client, filters, cursor) {
  const page = await client.fetchPage(filters, cursor);
  if (page.nextCursor) return page;
  const again = await client.fetchPage(filters, cursor);
  return again.nextCursor || again.servers.length > page.servers.length ? again : page;
}

/**
 * @param {object} options
 * @param {'auto'|'backfill'|'incremental'} [options.mode]
 * @param {number} [options.maxPages] pause after this many pages. The next run goes on from there.
 * @returns {Promise<object>} the row of sync_runs
 */
async function syncRegistry(db, { mode = 'auto', maxPages = Infinity, config = defaults, client = createRegistryClient({ config }), now = Date.now, log = () => {} } = {}) {
  const holder = crypto.randomUUID();
  await takeLock(db, holder, config.lockMs, now());
  let run = null;
  try {
    run = await chooseRun(db, mode, config, now(), log);
    const filters = JSON.parse(run.filters);
    const seen = new Set();
    let { cursor } = run;
    let finished = false;
    for (let pages = 0; pages < maxPages; pages += 1) {
      const page = await readPage(client, filters, cursor);
      if (run.mode === 'backfill' && !cursor && !page.servers.length) throw new Error('The registry listed no servers at all');
      if (page.nextCursor && (page.nextCursor === cursor || seen.has(page.nextCursor))) throw new Error('The registry repeated a cursor');
      seen.add(page.nextCursor);
      const nowMs = now();
      await savePage(db, run, page, { at: new Date(nowMs).toISOString(), holder, lockMs: config.lockMs, now: nowMs });
      cursor = page.nextCursor;
      if ((pages + 1) % 100 === 0) log(`  ${pages + 1} pages`);
      if (!cursor) { finished = true; break; }
      await client.sleep(config.pageDelayMs);
    }
    const at = new Date(now()).toISOString();
    if (finished) {
      await db.transaction(async () => {
        await keepLock(db, holder, config.lockMs, now());
        if (run.mode === 'backfill') await markMissing(db, run, config, at);
        await db.run("UPDATE sync_runs SET status = 'completed', cursor = NULL, finished_at = ?, updated_at = ? WHERE id = ?", [at, at, run.id]);
      });
    } else {
      await db.run("UPDATE sync_runs SET status = 'paused', updated_at = ? WHERE id = ?", [at, run.id]);
    }
    return { ...(await db.get('SELECT * FROM sync_runs WHERE id = ?', [run.id])), resumed: run.resumed };
  } catch (err) {
    if (run) {
      // The registry refused the saved cursor, so going on from it can never work.
      const cursor = [400, 422].includes(err.status) ? ', cursor = NULL' : '';
      // Without the lock, another process owns this run now.
      await db.run(`UPDATE sync_runs SET status = 'failed', error = ?, updated_at = ?${cursor}
        WHERE id = ? AND EXISTS (SELECT 1 FROM sync_lock WHERE name = 'registry' AND holder = ?)`,
      [String(err.message).slice(0, 500), new Date(now()).toISOString(), run.id, holder]).catch(() => {});
    }
    throw err;
  } finally {
    await db.run('DELETE FROM sync_lock WHERE name = ? AND holder = ?', ['registry', holder]).catch(() => {});
  }
}

module.exports = { syncRegistry, COUNTS };
