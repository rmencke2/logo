'use strict';

// Phase 7G is history. Its packets must stay as reviewed, and the script that built them must refuse to run.
// The checks that rebuilt a packet moved to test-phase-7h-regression.js, which runs them on the current packets.
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file));
const hash = (file) => crypto.createHash('sha256').update(read(file)).digest('hex');
let checked = 0;
for (const phase of ['7g', '7h']) {
  const manifest = JSON.parse(read(`docs/assessment/phase-${phase}/frozen-hashes.json`));
  for (const [file, expected] of Object.entries(manifest.files)) {
    if ((manifest.local_only?.includes(file) || /phase-7f\/.*\.pdf$/.test(file)) && !fs.existsSync(path.join(root, file))) continue;
    if (phase === '7h' && !file.startsWith('docs/assessment/phase-7g/')) continue;
    assert.equal(hash(file), expected, `${file} changed`);
    checked += 1;
  }
}
const before = hash('docs/assessment/phase-7g/northline-goods-blueprint/manifest.json');
const run = spawnSync(process.execPath, [path.join(root, 'scripts/phase-7g-cycle.js')], { encoding: 'utf8' });
assert.equal(run.status, 1);
assert.ok(/frozen and were not rebuilt/.test(run.stderr));
assert.equal(hash('docs/assessment/phase-7g/northline-goods-blueprint/manifest.json'), before);
console.log(`phase 7g regression tests ok, ${checked} frozen files checked`);
