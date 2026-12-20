#!/usr/bin/env node
'use strict';

const path = require('path');
const { harbor, northline, fieldnote } = require('../services/assessmentEngine/fixtures');
const { generatePlaybook, writePlaybook, spendAllowed } = require('../services/playbook/generate');

const PROFILES = {
  harbor,
  'harbor-ledger': harbor,
  northline,
  'northline-goods': northline,
  fieldnote,
};

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : process.argv[index + 1];
}

async function main() {
  if (!spendAllowed(process.env)) {
    process.stderr.write('Live playbook generation needs ASSESSMENT_ALLOW_MODEL_SPEND=1, ASSESSMENT_MODEL_PROVIDER, ASSESSMENT_MODEL_REASONING, and a credential. No model call was made.\n');
    process.exit(2);
  }
  const profile = PROFILES[arg('--profile', 'harbor')];
  const opportunityId = arg('--opportunity', 'supplier-bills');
  if (!profile) {
    process.stderr.write('Unknown profile\n');
    process.exit(2);
  }
  const outDir = arg('--out', path.join(__dirname, '..', 'docs', 'assessment', 'phase-6t', `${profile.id}-${opportunityId}`));
  const result = await generatePlaybook(profile, opportunityId, {
    maxCostUsd: Number(process.env.ASSESSMENT_MAX_COST_USD || 3),
    fetch: process.argv.includes('--no-fetch') ? false : true,
  });
  const written = writePlaybook(outDir, result);
  process.stdout.write(`${JSON.stringify({ outDir, stem: written.stem, pdf: written.pdf, manifest: result.manifest, failures: result.failures }, null, 2)}\n`);
  if (result.failures.length) process.exit(1);
}

main().catch((error) => {
  process.stderr.write(`${error.code || 'error'}: ${error.message}\n`);
  process.exit(error.code === 'model_spend_not_approved' ? 2 : 1);
});
