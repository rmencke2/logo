'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { assertClaim, verifiedLike } = require('./schema');

const DEFAULT_DIR = path.join(__dirname, '..', '..', 'data', 'intelligence');
const LOCK_STALE_MS = 15000;
const LOCK_WAIT_MS = 8000;

function storeDir(options = {}) {
  return options.dir || process.env.INTELLIGENCE_STORE_DIR || DEFAULT_DIR;
}

function storePath(options = {}) {
  return path.join(storeDir(options), 'store.json');
}

function backupPath(options = {}) {
  return `${storePath(options)}.bak`;
}

function lockPath(options = {}) {
  return path.join(storeDir(options), 'store.lock');
}

function emptyStore() {
  return {
    schema_version: 1,
    updated_at: null,
    records: [],
    reviews: [],
  };
}

function normalizeStore(data) {
  return {
    schema_version: data.schema_version || 1,
    updated_at: data.updated_at || null,
    records: Array.isArray(data.records) ? data.records : [],
    reviews: Array.isArray(data.reviews) ? data.reviews : [],
  };
}

function parseStoreFile(file) {
  const raw = fs.readFileSync(file, 'utf8');
  return normalizeStore(JSON.parse(raw));
}

function sleep(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    // Busy wait is acceptable for a short local lock.
  }
}

function acquireLock(options = {}) {
  const dir = storeDir(options);
  fs.mkdirSync(dir, { recursive: true });
  const file = lockPath(options);
  const started = Date.now();
  while (true) {
    try {
      const fd = fs.openSync(file, 'wx');
      fs.writeFileSync(fd, `${process.pid}\n${Date.now()}\n`);
      fs.closeSync(fd);
      return file;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      try {
        const stat = fs.statSync(file);
        if (Date.now() - stat.mtimeMs > LOCK_STALE_MS) {
          fs.unlinkSync(file);
          continue;
        }
      } catch {
        continue;
      }
      if (Date.now() - started > LOCK_WAIT_MS) {
        const lockError = new Error('Intelligence store lock timed out');
        lockError.code = 'store_lock_timeout';
        throw lockError;
      }
      sleep(20);
    }
  }
}

function releaseLock(file) {
  try {
    fs.unlinkSync(file);
  } catch {
    // Another process may already have cleared a stale lock.
  }
}

function withLock(options, fn) {
  const file = acquireLock(options);
  try {
    return fn();
  } finally {
    releaseLock(file);
  }
}

function readStoreUnlocked(options = {}) {
  const file = storePath(options);
  if (!fs.existsSync(file)) return emptyStore();
  try {
    return parseStoreFile(file);
  } catch (primaryError) {
    const bak = backupPath(options);
    if (fs.existsSync(bak)) {
      try {
        const recovered = parseStoreFile(bak);
        recovered.recovered_from_backup = true;
        return recovered;
      } catch {
        // Fall through to the explicit corrupt-store error.
      }
    }
    const error = new Error('Intelligence store is corrupt and no usable backup was found.');
    error.code = 'store_corrupt';
    error.cause = primaryError;
    throw error;
  }
}

function readStore(options = {}) {
  return readStoreUnlocked(options);
}

function writeStoreUnlocked(store, options = {}) {
  const dir = storeDir(options);
  fs.mkdirSync(dir, { recursive: true });
  const file = storePath(options);
  const next = {
    schema_version: 1,
    updated_at: new Date().toISOString(),
    records: store.records || [],
    reviews: store.reviews || [],
  };
  const payload = JSON.stringify(next, null, 2);
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeFileSync(fd, payload);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  if (fs.existsSync(file)) {
    fs.copyFileSync(file, backupPath(options));
  }
  fs.renameSync(tmp, file);
  return next;
}

function writeStore(store, options = {}) {
  return withLock(options, () => writeStoreUnlocked(store, options));
}

function currentRecord(store, subjectType, subjectId) {
  return (store.records || [])
    .filter((record) => record.subject_type === subjectType && record.subject_id === subjectId)
    .sort((a, b) => (b.version || 0) - (a.version || 0))[0] || null;
}

function recordFingerprint(record) {
  const payload = {
    subject_type: record.subject_type,
    subject_id: record.subject_id,
    listing_slug: record.listing_slug,
    identity: record.identity || null,
    sources: (record.sources || []).map((source) => ({
      url: source.url,
      excerpt: source.excerpt,
    })),
    claims: (record.claims || []).map((claim) => ({
      id: claim.id,
      kind: claim.kind,
      text: claim.text,
      capability_ids: claim.capability_ids || [],
      source_url: claim.source_url,
      excerpt: claim.excerpt,
      verification_status: claim.verification_status,
      amount: claim.amount == null ? null : claim.amount,
      plan: claim.plan || null,
    })),
    extraction_method: record.extraction_method || null,
    tier: record.tier || 1,
  };
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function persistRecordUnlocked(record, options = {}) {
  for (const claim of record.claims || []) assertClaim(claim);
  for (const claim of record.claims || []) {
    if (verifiedLike(claim.verification_status) && (!claim.source_url || !claim.retrieved_at || !claim.excerpt)) {
      const error = new Error('A verified claim cannot be stored without source, time, and evidence.');
      error.code = 'invalid_claim';
      throw error;
    }
  }
  const store = readStoreUnlocked(options);
  const previous = currentRecord(store, record.subject_type, record.subject_id);
  const fingerprint = recordFingerprint(record);
  if (previous && (previous.content_hash === fingerprint || recordFingerprint(previous) === fingerprint)) {
    return { ...previous, idempotent: true };
  }
  const version = previous ? (previous.version || 1) + 1 : 1;
  const saved = {
    ...record,
    version,
    supersedes: previous ? previous.id : null,
    stored_at: new Date().toISOString(),
    content_hash: fingerprint,
    id: `${record.subject_type}:${record.subject_id}:v${version}`,
  };
  store.records.push(saved);
  for (const review of record.reviews || []) {
    store.reviews.push({ ...review, record_id: saved.id, status: review.status || 'queued' });
  }
  writeStoreUnlocked(store, options);
  if (options.exportDir) {
    fs.mkdirSync(options.exportDir, { recursive: true });
    fs.writeFileSync(
      path.join(options.exportDir, `${record.subject_id}.json`),
      JSON.stringify(saved, null, 2),
    );
  }
  return saved;
}

function persistRecord(record, options = {}) {
  return withLock(options, () => persistRecordUnlocked(record, options));
}

function claimsFor(subjectId, options = {}) {
  const store = readStore(options);
  const latest = new Map();
  for (const record of store.records) {
    const key = `${record.subject_type}:${record.subject_id}`;
    const current = latest.get(key);
    if (!current || (record.version || 0) >= (current.version || 0)) latest.set(key, record);
  }
  const records = [...latest.values()].filter((record) => !subjectId || record.subject_id === subjectId || record.listing_slug === subjectId);
  return records.flatMap((record) => record.claims || []);
}

function latestRecords(options = {}) {
  const store = readStore(options);
  const latest = new Map();
  for (const record of store.records) {
    const key = `${record.subject_type}:${record.subject_id}`;
    const current = latest.get(key);
    if (!current || (record.version || 0) >= (current.version || 0)) latest.set(key, record);
  }
  return [...latest.values()];
}

function recordsAtTier(tier, options = {}) {
  const store = readStore(options);
  const chosen = new Map();
  for (const record of store.records) {
    const recordTier = record.tier || 1;
    if (tier === 1 && recordTier !== 1) continue;
    if (tier === 2 && recordTier !== 2) continue;
    const key = `${record.subject_type}:${record.subject_id}`;
    const current = chosen.get(key);
    if (!current || (record.version || 0) >= (current.version || 0)) chosen.set(key, record);
  }
  return [...chosen.values()];
}

module.exports = {
  DEFAULT_DIR,
  emptyStore,
  readStore,
  writeStore,
  persistRecord,
  currentRecord,
  claimsFor,
  latestRecords,
  recordsAtTier,
  storePath,
  backupPath,
  recordFingerprint,
  withLock,
  storeDir,
};
