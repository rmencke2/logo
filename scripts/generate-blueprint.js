#!/usr/bin/env node
'use strict';

const path = require('path');
const { fieldnote } = require('../services/assessmentEngine/fixtures');
const { generateBlueprint, writeBlueprint } = require('../services/blueprint/generate');

async function main() {
  const outDir = process.argv.includes('--out')
    ? process.argv[process.argv.indexOf('--out') + 1]
    : path.join(__dirname, '..', 'docs', 'assessment', 'phase-7b', 'fieldnote-blueprint');
  const reusePath = process.argv.includes('--reuse-narrative')
    ? process.argv[process.argv.indexOf('--reuse-narrative') + 1]
    : null;
  const reuseRecord = reusePath ? JSON.parse(require('fs').readFileSync(reusePath, 'utf8')) : null;
  const reuseManifestPath = reusePath ? require('path').join(require('path').dirname(reusePath), 'manifest.json') : null;
  const reuseManifest = reuseManifestPath && require('fs').existsSync(reuseManifestPath)
    ? JSON.parse(require('fs').readFileSync(reuseManifestPath, 'utf8'))
    : null;
  const result = await generateBlueprint(fieldnote, {
    fetch: process.argv.includes('--fetch'),
    deterministic: !process.argv.includes('--assemble') && !reuseRecord,
    reuseNarrative: reuseRecord?.executive_decision_summary || null,
    reuseCostUsd: reuseManifest?.cost_usd || 0,
    reuseModel: reuseManifest?.calls?.[0]?.model || null,
    reuseRequestId: reuseManifest?.calls?.[0]?.request_id || null,
    reuseLatencyMs: reuseManifest?.latency_ms || null,
  });
  const written = writeBlueprint(outDir, result);
  process.stdout.write(`${JSON.stringify({ outDir, stem: written.stem, pdf: written.pdf, zip: written.zipPath, manifest: result.manifest }, null, 2)}\n`);
}

main().catch((error) => {
  console.error(error.code || error.message);
  process.exit(error.code === 'model_spend_not_approved' ? 2 : 1);
});
