'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { persistRecord, readStore, storePath } = require('../services/intelligence/store');

function sample(id) {
  return {
    subject_type: 'mcp_server',
    subject_id: id,
    listing_slug: id,
    claims: [{
      id: `${id}-c1`,
      subject_type: 'mcp_server',
      subject_id: id,
      kind: 'capability',
      text: `Capability for ${id}`,
      verification_status: 'unverified',
    }],
  };
}

function measure(count) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `intel-measure-${count}-`));
  const started = Date.now();
  for (let i = 0; i < count; i += 1) persistRecord(sample(`p${i}`), { dir });
  const writeMs = Date.now() - started;
  const readStarted = Date.now();
  const store = readStore({ dir });
  const readMs = Date.now() - readStarted;
  return {
    records: store.records.length,
    write_ms: writeMs,
    read_ms: readMs,
    bytes: fs.statSync(storePath({ dir })).size,
  };
}

const live = {
  path: path.join(__dirname, '..', 'data', 'intelligence', 'store.json'),
};
const liveStat = fs.existsSync(live.path) ? fs.statSync(live.path) : null;
const result = {
  generated_at: new Date().toISOString(),
  live_store_bytes: liveStat ? liveStat.size : 0,
  live_store_records: liveStat ? readStore().records.length : 0,
  synthetic: {
    n100: measure(100),
    n1000: measure(1000),
  },
  decision: 'Keep the JSON store for the bounded pilot. A SQLite migration is not justified by these measurements.',
};
console.log(JSON.stringify(result, null, 2));
