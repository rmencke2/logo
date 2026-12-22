#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { fieldnote, harbor, northline } = require('../services/assessmentEngine/fixtures');
const { generateBlueprint, writeBlueprint } = require('../services/blueprint/generate');

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : process.argv[index + 1];
}

function loadProfile(name) {
  if (!name || name === 'fieldnote') return fieldnote;
  if (name === 'harbor' || name === 'harbor-ledger') return harbor;
  if (name === 'northline' || name === 'northline-goods') return northline;
  if (name === 'redcedar' || name === 'redcedar-freight' || name === 'unseen') {
    return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs/assessment/phase-7c/unseen-benchmark/PROFILE.json'), 'utf8'));
  }
  if (fs.existsSync(name)) return JSON.parse(fs.readFileSync(name, 'utf8'));
  return null;
}

async function main() {
  const profile = loadProfile(arg('--profile', 'fieldnote'));
  if (!profile) {
    process.stderr.write('Unknown profile\n');
    process.exit(2);
  }
  const defaultOut = path.join(__dirname, '..', 'docs', 'assessment', 'phase-7c', `${profile.id || 'fieldnote'}-blueprint`);
  const outDir = arg('--out', defaultOut);
  if (path.resolve(outDir).includes(`${path.sep}phase-7b${path.sep}fieldnote-blueprint`)) {
    process.stderr.write('Refusing to overwrite the accepted Phase 7B Fieldnote packet. Pass --out to a Phase 7C directory.\n');
    process.exit(2);
  }
  const reusePath = arg('--reuse-narrative', null);
  const reuseRecord = reusePath ? JSON.parse(fs.readFileSync(reusePath, 'utf8')) : null;
  const reuseManifestPath = reusePath ? path.join(path.dirname(reusePath), 'manifest.json') : null;
  const reuseManifest = reuseManifestPath && fs.existsSync(reuseManifestPath)
    ? JSON.parse(fs.readFileSync(reuseManifestPath, 'utf8'))
    : null;
  const result = await generateBlueprint(profile, {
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
