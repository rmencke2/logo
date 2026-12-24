'use strict';

const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3');

const MIGRATION_ID = '003_mcp_listing_safety';
const MIGRATIONS = [
  [
    '003_mcp_listing_safety',
    fs.readFileSync(path.join(__dirname, '..', 'scripts', 'migrations', '003_mcp_listing_safety.sql'), 'utf8'),
  ],
  [
    '004_mcp_submit_controls',
    fs.readFileSync(path.join(__dirname, '..', 'scripts', 'migrations', '004_mcp_submit_controls.sql'), 'utf8'),
  ],
];

let dbHandle = null;
let ready = null;
const cache = {
  loaded: false,
  bySlug: new Map(),
};

function dbPath() {
  return process.env.DB_PATH || path.join(__dirname, '..', 'logo_generator.db');
}

function connect(file) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(file, (err) => (err ? reject(err) : resolve(db)));
  });
}

function run(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function get(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row || null)));
  });
}

function all(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || [])));
  });
}

function exec(db, sql) {
  return new Promise((resolve, reject) => {
    db.exec(sql, (err) => (err ? reject(err) : resolve()));
  });
}

function parseFlags(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function rowToSafety(row) {
  if (!row) {
    return {
      slug: null,
      approved_summary: null,
      accept_sanitized_description: false,
      risk_flags: [],
      risk_cleared: false,
      held_for_review: false,
      claimed_by: null,
    };
  }
  return {
    slug: row.slug,
    approved_summary: row.approved_summary || null,
    accept_sanitized_description: Boolean(row.accept_sanitized_description),
    risk_flags: parseFlags(row.risk_flags),
    risk_cleared: Boolean(row.risk_cleared),
    held_for_review: Boolean(row.held_for_review),
    claimed_by: row.claimed_by || null,
    updated_at: row.updated_at,
  };
}

async function openAndMigrate() {
  if (dbHandle) return dbHandle;
  const db = await connect(dbPath());
  await run(db, 'PRAGMA foreign_keys = ON');
  for (const [id, sql] of MIGRATIONS) {
    await exec(db, sql);
    await run(
      db,
      `INSERT INTO mcp_listing_schema_migrations (id, applied_at)
       VALUES (?, ?)
       ON CONFLICT(id) DO NOTHING`,
      [id, new Date().toISOString()],
    );
  }
  dbHandle = db;
  return db;
}

async function refreshCache() {
  const db = await openAndMigrate();
  const rows = await all(db, 'SELECT * FROM mcp_listing_safety');
  cache.bySlug = new Map(rows.map((row) => [row.slug, rowToSafety(row)]));
  cache.loaded = true;
}

async function ensureListingSafetyReady() {
  if (!ready) {
    ready = refreshCache().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
}

function getCachedSafety(slug) {
  return cache.bySlug.get(String(slug || '')) || rowToSafety(null);
}

function isListingHeld(slug) {
  const safety = getCachedSafety(slug);
  return Boolean(safety.held_for_review) && !safety.risk_cleared;
}

async function upsertSafety(slug, patch = {}) {
  const db = await openAndMigrate();
  const key = String(slug || '').trim();
  if (!key) throw new Error('slug is required');
  const current = rowToSafety(await get(db, 'SELECT * FROM mcp_listing_safety WHERE slug = ?', [key]));
  const next = {
    approved_summary:
      patch.approved_summary !== undefined ? patch.approved_summary : current.approved_summary,
    accept_sanitized_description:
      patch.accept_sanitized_description !== undefined
        ? patch.accept_sanitized_description
          ? 1
          : 0
        : current.accept_sanitized_description
          ? 1
          : 0,
    risk_flags: JSON.stringify(
      patch.risk_flags !== undefined ? patch.risk_flags : current.risk_flags,
    ),
    risk_cleared:
      patch.risk_cleared !== undefined ? (patch.risk_cleared ? 1 : 0) : current.risk_cleared ? 1 : 0,
    held_for_review:
      patch.held_for_review !== undefined
        ? patch.held_for_review
          ? 1
          : 0
        : current.held_for_review
          ? 1
          : 0,
    claimed_by: patch.claimed_by !== undefined ? patch.claimed_by : current.claimed_by,
    updated_at: new Date().toISOString(),
  };
  await run(
    db,
    `INSERT INTO mcp_listing_safety (
        slug, approved_summary, accept_sanitized_description, risk_flags,
        risk_cleared, held_for_review, claimed_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(slug) DO UPDATE SET
        approved_summary = excluded.approved_summary,
        accept_sanitized_description = excluded.accept_sanitized_description,
        risk_flags = excluded.risk_flags,
        risk_cleared = excluded.risk_cleared,
        held_for_review = excluded.held_for_review,
        claimed_by = excluded.claimed_by,
        updated_at = excluded.updated_at`,
    [
      key,
      next.approved_summary,
      next.accept_sanitized_description,
      next.risk_flags,
      next.risk_cleared,
      next.held_for_review,
      next.claimed_by,
      next.updated_at,
    ],
  );
  await refreshCache();
  return getCachedSafety(key);
}

async function recordApproval({ slug, approved_summary, accept_sanitized_description, approved_by }) {
  const db = await openAndMigrate();
  const summary = String(approved_summary || '').trim();
  const accepted = accept_sanitized_description ? 1 : 0;
  if (!summary && !accepted) {
    throw new Error('Approving a listing requires approved_summary or an explicit accept of the sanitised description');
  }
  if (summary.length > 300) {
    throw new Error('approved_summary must be 300 characters or fewer');
  }
  await run(
    db,
    `INSERT INTO mcp_listing_approvals (
        slug, approved_summary, accept_sanitized_description, approved_at, approved_by
      ) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(slug) DO UPDATE SET
        approved_summary = excluded.approved_summary,
        accept_sanitized_description = excluded.accept_sanitized_description,
        approved_at = excluded.approved_at,
        approved_by = excluded.approved_by`,
    [slug, summary, accepted, new Date().toISOString(), approved_by || null],
  );
  return upsertSafety(slug, {
    approved_summary: summary || null,
    accept_sanitized_description: Boolean(accepted),
  });
}

async function clearListingRisk(slug) {
  return upsertSafety(slug, { risk_cleared: true, held_for_review: false });
}

function resetListingSafetyForTests() {
  dbHandle = null;
  ready = null;
  cache.loaded = false;
  cache.bySlug = new Map();
}

module.exports = {
  MIGRATION_ID,
  ensureListingSafetyReady,
  getCachedSafety,
  isListingHeld,
  upsertSafety,
  recordApproval,
  clearListingRisk,
  refreshCache,
  resetListingSafetyForTests,
  openAndMigrate,
  run,
  get,
  all,
};
