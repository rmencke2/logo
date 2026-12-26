'use strict';

const fs = require('fs');
const path = require('path');
const { assertClaim, verifiedLike } = require('./schema');

const DEFAULT_DIR = path.join(__dirname, '..', '..', 'data', 'intelligence');

function storeDir(options = {}) {
  return options.dir || process.env.INTELLIGENCE_STORE_DIR || DEFAULT_DIR;
}

function storePath(options = {}) {
  return path.join(storeDir(options), 'store.json');
}

function emptyStore() {
  return {
    schema_version: 1,
    updated_at: null,
    records: [],
    reviews: [],
  };
}

function readStore(options = {}) {
  const file = storePath(options);
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return {
      schema_version: data.schema_version || 1,
      updated_at: data.updated_at || null,
      records: Array.isArray(data.records) ? data.records : [],
      reviews: Array.isArray(data.reviews) ? data.reviews : [],
    };
  } catch {
    return emptyStore();
  }
}

function writeStore(store, options = {}) {
  const dir = storeDir(options);
  fs.mkdirSync(dir, { recursive: true });
  const next = {
    schema_version: 1,
    updated_at: new Date().toISOString(),
    records: store.records || [],
    reviews: store.reviews || [],
  };
  fs.writeFileSync(storePath(options), JSON.stringify(next, null, 2));
  return next;
}

function currentRecord(store, subjectType, subjectId) {
  return (store.records || [])
    .filter((record) => record.subject_type === subjectType && record.subject_id === subjectId)
    .sort((a, b) => (b.version || 0) - (a.version || 0))[0] || null;
}

function persistRecord(record, options = {}) {
  for (const claim of record.claims || []) assertClaim(claim);
  for (const claim of record.claims || []) {
    if (verifiedLike(claim.verification_status) && (!claim.source_url || !claim.retrieved_at || !claim.excerpt)) {
      const error = new Error('A verified claim cannot be stored without source, time, and evidence.');
      error.code = 'invalid_claim';
      throw error;
    }
  }
  const store = readStore(options);
  const previous = currentRecord(store, record.subject_type, record.subject_id);
  const version = previous ? (previous.version || 1) + 1 : 1;
  const saved = {
    ...record,
    version,
    supersedes: previous ? previous.id : null,
    stored_at: new Date().toISOString(),
    id: `${record.subject_type}:${record.subject_id}:v${version}`,
  };
  store.records.push(saved);
  for (const review of record.reviews || []) {
    store.reviews.push({ ...review, record_id: saved.id, status: review.status || 'queued' });
  }
  writeStore(store, options);
  if (options.exportDir) {
    fs.mkdirSync(options.exportDir, { recursive: true });
    fs.writeFileSync(
      path.join(options.exportDir, `${record.subject_id}.json`),
      JSON.stringify(saved, null, 2),
    );
  }
  return saved;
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

module.exports = {
  DEFAULT_DIR,
  emptyStore,
  readStore,
  writeStore,
  persistRecord,
  currentRecord,
  claimsFor,
  latestRecords,
  storePath,
};
