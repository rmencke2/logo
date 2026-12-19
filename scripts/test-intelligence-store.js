'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const {
  persistRecord,
  readStore,
  writeStore,
  storePath,
  backupPath,
} = require('../services/intelligence/store');

function sample(id, text) {
  return {
    subject_type: 'mcp_server',
    subject_id: id,
    listing_slug: id,
    claims: [{
      id: `${id}-c1`,
      subject_type: 'mcp_server',
      subject_id: id,
      kind: 'capability',
      text,
      verification_status: 'unverified',
    }],
  };
}

function runWorker(id, dir, worker) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['-e', worker, id, dir], { encoding: 'utf8' });
    let stderr = '';
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('close', (status) => {
      if (status === 0) resolve();
      else reject(new Error(stderr || `worker ${id} exited ${status}`));
    });
  });
}

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'intel-store-'));
  const first = persistRecord(sample('alpha', 'Alpha capability'), { dir });
  assert.equal(first.version, 1);
  const again = persistRecord(sample('alpha', 'Alpha capability'), { dir });
  assert.equal(again.version, 1);
  assert.equal(again.idempotent, true);
  const changed = persistRecord(sample('alpha', 'Alpha capability updated'), { dir });
  assert.equal(changed.version, 2);

  const file = storePath({ dir });
  const bak = backupPath({ dir });
  assert.ok(fs.existsSync(file));
  fs.writeFileSync(file, '{not-json');
  const recovered = readStore({ dir });
  assert.equal(recovered.recovered_from_backup, true);
  assert.ok(recovered.records.length >= 1);

  fs.writeFileSync(file, '{still-bad');
  fs.writeFileSync(bak, '{also-bad');
  assert.throws(() => readStore({ dir }), /corrupt/);

  const concurrentDir = fs.mkdtempSync(path.join(os.tmpdir(), 'intel-lock-'));
  writeStore({ records: [], reviews: [] }, { dir: concurrentDir });
  const worker = `
    const { persistRecord } = require(${JSON.stringify(path.join(__dirname, '..', 'services/intelligence/store.js'))});
    persistRecord({
      subject_type: 'mcp_server',
      subject_id: process.argv[1],
      listing_slug: process.argv[1],
      claims: [{
        id: process.argv[1] + '-c1',
        subject_type: 'mcp_server',
        subject_id: process.argv[1],
        kind: 'capability',
        text: process.argv[1],
        verification_status: 'unverified',
      }],
    }, { dir: process.argv[2] });
  `;
  await Promise.all(['one', 'two', 'three'].map((id) => runWorker(id, concurrentDir, worker)));
  const concurrent = readStore({ dir: concurrentDir });
  assert.equal(concurrent.records.length, 3);

  const scaleDir = fs.mkdtempSync(path.join(os.tmpdir(), 'intel-scale-'));
  const started = Date.now();
  for (let i = 0; i < 200; i += 1) {
    persistRecord(sample(`p${i}`, `Product ${i}`), { dir: scaleDir });
  }
  const elapsed = Date.now() - started;
  const bytes = fs.statSync(storePath({ dir: scaleDir })).size;
  assert.equal(readStore({ dir: scaleDir }).records.length, 200);
  console.log(JSON.stringify({ store_ok: true, scale_records: 200, scale_ms: elapsed, scale_bytes: bytes }));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
