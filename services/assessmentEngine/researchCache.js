'use strict';

const fs = require('fs');
const path = require('path');

const CACHE_PATH = path.join(__dirname, '..', '..', 'data', 'assessment-research-cache.json');
const FRESH_MS = 30 * 24 * 60 * 60 * 1000;

function readCache() {
  try {
    const data = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
    return Array.isArray(data.records) ? data : { records: [] };
  } catch {
    return { records: [] };
  }
}

function fresh(record, now) {
  const at = Date.parse(record?.retrieved_at || '');
  return Number.isFinite(at) && now - at < FRESH_MS && record.evidence_status === 'fetched_page';
}

function lookup(url, now = Date.now()) {
  const key = String(url || '');
  const hit = readCache().records.find((record) => record.url === key);
  if (!hit || !fresh(hit, now)) return null;
  return { ...hit, cache_hit: true };
}

function store(record) {
  if (!record?.url || record.evidence_status !== 'fetched_page') return;
  const cache = readCache();
  const next = cache.records.filter((item) => item.url !== record.url);
  next.push({
    url: record.url,
    name: record.name || null,
    evidence_status: record.evidence_status,
    published_price: record.published_price || null,
    excerpt: String(record.excerpt || '').slice(0, 700),
    retrieved_at: record.retrieved_at,
    query: record.query || null,
  });
  fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true });
  fs.writeFileSync(CACHE_PATH, `${JSON.stringify({ records: next.slice(-200) }, null, 2)}\n`);
}

module.exports = { lookup, store, CACHE_PATH, FRESH_MS };
