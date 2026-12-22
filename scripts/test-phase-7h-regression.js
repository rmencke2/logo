'use strict';

// Every file the Phase 7G and 7H hash lists name must still have the same bytes.
// The checks that rebuilt a packet moved to test-phase-7i-packets.js, which runs them on the current packets.
// The original Phase 7H suites still run against the original code in test-frozen-7h.js.
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
let checked = 0;
let absent = 0;
for (const phase of ['7g', '7h']) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, `docs/assessment/phase-${phase}/frozen-hashes.json`), 'utf8'));
  for (const [file, hash] of Object.entries(manifest.files)) {
    const localOnly = manifest.local_only?.includes(file) || /phase-7f\/.*\.pdf$/.test(file);
    if (localOnly && !fs.existsSync(path.join(root, file))) { absent += 1; continue; }
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex'), hash, `${file} changed`);
    checked += 1;
  }
}
console.log(`frozen history ok, ${checked} files checked, ${absent} local files absent`);
