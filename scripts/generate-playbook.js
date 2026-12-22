#!/usr/bin/env node
'use strict';

const path = require('path');
const fs = require('fs');
const { harbor, northline, fieldnote } = require('../services/assessmentEngine/fixtures');
const { generatePlaybook, writePlaybook, spendAllowed } = require('../services/playbook/generate');

const unseenPath = path.join(__dirname, '..', 'docs/assessment/phase-7c/unseen-benchmark/PROFILE.json');
const unseen = fs.existsSync(unseenPath) ? JSON.parse(fs.readFileSync(unseenPath, 'utf8')) : null;

const PROFILES = {
  harbor,
  'harbor-ledger': harbor,
  northline,
  'northline-goods': northline,
  fieldnote,
  unseen,
  redcedar: unseen,
  'redcedar-freight': unseen,
};

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : process.argv[index + 1];
}

async function main() {
  const reuse = process.argv.includes('--reuse-advisor');
  if (!reuse && !spendAllowed(process.env)) {
    process.stderr.write('Live playbook generation needs ASSESSMENT_ALLOW_MODEL_SPEND=1, ASSESSMENT_MODEL_PROVIDER, ASSESSMENT_MODEL_REASONING, and a credential. No model call was made.\n');
    process.exit(2);
  }
  const profile = PROFILES[arg('--profile', 'harbor')];
  if (!profile) {
    process.stderr.write('Unknown profile\n');
    process.exit(2);
  }
  const opportunityId = arg('--opportunity', profile.id === 'northline-goods' ? 'order-status' : profile.id === 'fieldnote' ? 'support-drafts' : profile.id === 'redcedar-freight' ? 'shipment-status' : 'supplier-bills');
  const defaultPhase = profile.id === 'harbor-ledger' ? 'phase-6t' : opportunityId === 'sales-notes' ? 'phase-7b' : profile.id === 'redcedar-freight' ? 'phase-7c' : 'phase-6u';
  const outDir = arg('--out', path.join(__dirname, '..', 'docs', 'assessment', defaultPhase, `${profile.id}-${opportunityId}`));
  let authored;
  if (reuse) {
    const advisorPhase = profile.id === 'harbor-ledger' ? 'phase-6t' : profile.id === 'redcedar-freight' ? 'phase-7c' : 'phase-6u';
    const specific = path.join(__dirname, '..', 'docs', 'assessment', advisorPhase, `last-advisor-output-${opportunityId}.json`);
    const fallback = path.join(__dirname, '..', 'docs', 'assessment', advisorPhase, 'last-advisor-output.json');
    const saved = JSON.parse(require('fs').readFileSync(require('fs').existsSync(specific) ? specific : fallback, 'utf8'));
    authored = saved.authored;
  }
  let evidence;
  if (reuse && process.argv.includes('--no-fetch')) {
    const ledgerPath = path.join(outDir, 'evidence-ledger.json');
    if (require('fs').existsSync(ledgerPath)) {
      const ledger = JSON.parse(require('fs').readFileSync(ledgerPath, 'utf8'));
      evidence = {
        pages: ledger.pages || [],
        unresolved: ledger.unresolved || [],
        failures: ledger.failures || [],
        reused_pages: (ledger.pages || []).length,
        retrieval_cost_usd: 0,
        latency_ms: 0,
        pages_fetched: 0,
        note: ledger.note,
      };
    }
  }
  const result = await generatePlaybook(profile, opportunityId, {
    maxCostUsd: Number(process.env.ASSESSMENT_MAX_COST_USD || 3),
    fetch: process.argv.includes('--no-fetch') ? false : true,
    authored,
    evidence,
    maxPages: profile.id === 'redcedar-freight' ? 20 : undefined,
  });
  const written = writePlaybook(outDir, result);
  process.stdout.write(`${JSON.stringify({ outDir, stem: written.stem, pdf: written.pdf, manifest: result.manifest, failures: result.failures }, null, 2)}\n`);
  if (result.failures.length) process.exit(1);
}

main().catch((error) => {
  process.stderr.write(`${error.code || 'error'}: ${error.message}\n`);
  process.exit(error.code === 'model_spend_not_approved' ? 2 : 1);
});
