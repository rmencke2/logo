#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { harbor } = require('../services/assessmentEngine/fixtures');
const { analyzeProfile } = require('../services/assessmentEngine/profile');
const { playbookFinance } = require('../services/playbook/finance');
const { clarificationFor } = require('../services/playbook/clarify');
const { buildDecisionRecord } = require('../services/playbook/decisionRecord');
const { composePlaybook } = require('../services/playbook/compose');
const { validatePlaybook } = require('../services/playbook/validate');
const { generateToolkit } = require('../services/playbook/toolkit');
const { renderMarkdown, renderHtml, assertParity } = require('../services/playbook/render');
const { prepareContext, writePlaybook, writePdf } = require('../services/playbook/generate');
const { fetchDocumentation } = require('../services/intelligence/fetch');

const AUTOENTRY_TRIAL_URL = 'https://help.autoentry.com/en/articles/1312900-sign-up-for-autoentry-free-trial';

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : process.argv[index + 1];
}

async function main() {
  const started = Date.now();
  const sourceDir = arg('--from', path.join(__dirname, '..', 'docs', 'assessment', 'phase-6t1', 'harbor-ledger-supplier-bills'));
  const outDir = arg('--out', path.join(__dirname, '..', 'docs', 'assessment', 'phase-6t2', 'harbor-ledger-supplier-bills'));
  const saved = JSON.parse(fs.readFileSync(path.join(sourceDir, 'Harbor-Ledger-supplier-bills-playbook.json'), 'utf8'));
  const archivePath = fs.existsSync(path.join(sourceDir, 'research-archive.json'))
    ? path.join(sourceDir, 'research-archive.json')
    : path.join(sourceDir, 'evidence-ledger.json');
  const archive = JSON.parse(fs.readFileSync(archivePath, 'utf8'));
  const profile = analyzeProfile(harbor);
  profile.id = harbor.id;
  profile.region = harbor.region;
  const context = prepareContext(harbor, 'supplier-bills');
  const pages = [...(archive.pages || [])];
  let pagesFetched = 0;
  const savedTrial = path.join(outDir, 'research-archive.json');
  if (!pages.some((page) => page.url === AUTOENTRY_TRIAL_URL) && fs.existsSync(savedTrial)) {
    const current = JSON.parse(fs.readFileSync(savedTrial, 'utf8'));
    const trial = (current.pages || []).find((page) => page.url === AUTOENTRY_TRIAL_URL);
    if (trial) pages.push(trial);
  }
  if (!pages.some((page) => page.url === AUTOENTRY_TRIAL_URL)) {
    const fetched = await fetchDocumentation(AUTOENTRY_TRIAL_URL);
    pages.push({
      url: fetched.url,
      question: 'AutoEntry free trial terms',
      name: 'AutoEntry free trial terms',
      role: 'supporting',
      text: fetched.text,
      excerpt: fetched.text,
      retrieved_at: fetched.retrieved_at,
      evidence_status: 'documentation_retrieved',
      suitable_for_recommendation: true,
      source: 'targeted-trial-fetch',
    });
    pagesFetched = 1;
  }
  const evidence = {
    pages,
    unresolved: archive.unresolved || [],
    failures: archive.failures || [],
    required_pages: archive.required_pages || [],
    note: archive.note,
    retrieval_cost_usd: 0,
    latency_ms: 0,
    pages_fetched: pagesFetched,
    reused_pages: (archive.pages || []).length,
  };
  const decision = buildDecisionRecord({ ...context, evidence, finance: playbookFinance(profile, 'supplier-bills') });
  const clarification = clarificationFor(profile, context.opportunity, evidence);
  const record = composePlaybook({
    authored: saved,
    ...context,
    clarification,
    evidence,
    decision,
  });
  const failures = validatePlaybook(record, { ...context, evidence, decision });
  record.validation_failures = failures;
  record.implementation_ready = failures.length === 0 && record.recommendation_status !== 'insufficient_evidence';
  const toolkit = generateToolkit(record);
  record.toolkit = { files: toolkit.files, delivery: 'toolkit/index.html beside the playbook HTML and PDF' };
  const markdown = renderMarkdown(record);
  const html = renderHtml(record, markdown);
  const parity = assertParity(record, markdown, html, toolkit);
  const result = {
    record,
    markdown,
    html,
    toolkit,
    evidence,
    failures: [...failures, ...parity],
    manifest: {
      schema_version: record.schema_version,
      opportunity_id: record.opportunity_id,
      company_name: record.company_name,
      recommendation_status: record.recommendation_status,
      implementation_ready: record.implementation_ready,
      purchase_authorized: false,
      commercial_release_approved: false,
      cost_usd: 0,
      budget_usd: 0,
      latency_ms: Date.now() - started,
      retrieval_cost_usd: 0,
      retrieval_latency_ms: 0,
      pages_fetched: evidence.pages_fetched,
      reused_pages: evidence.reused_pages,
      calls: [],
      model_calls_avoided: 1,
      validation_failures: [...failures, ...parity],
      source_packet: sourceDir,
      note: pagesFetched
        ? 'Recomposed from the saved Phase 6T.1 advisor JSON, decision inputs, and research archive. No model call was made. One official AutoEntry trial page was fetched because those terms were missing from the saved archive.'
        : 'Recomposed from the saved Phase 6T.1 advisor JSON, decision inputs, and research archive. No model call was made. The previously fetched AutoEntry trial page was reused.',
    },
  };
  const written = writePlaybook(outDir, result);
  process.stdout.write(`${JSON.stringify({ outDir, stem: written.stem, pdf: written.pdf, failures: result.failures, cost_usd: 0, model_calls: 0 }, null, 2)}\n`);
  if (result.failures.length) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
