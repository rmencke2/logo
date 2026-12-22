#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { harbor, northline, fieldnote } = require('../services/assessmentEngine/fixtures');
const unseenPath = path.join(__dirname, '..', 'docs/assessment/phase-7c/unseen-benchmark/PROFILE.json');
const unseen = fs.existsSync(unseenPath) ? JSON.parse(fs.readFileSync(unseenPath, 'utf8')) : null;
const { generatePlaybook, writePlaybook } = require('../services/playbook/generate');
const { fetchDocumentation } = require('../services/intelligence/fetch');
const { publishedPrices } = require('../services/playbook/research');

const PROFILES = {
  'harbor-ledger': harbor,
  'northline-goods': northline,
  fieldnote,
  'redcedar-freight': unseen,
  redcedar: unseen,
  unseen,
};

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : process.argv[index + 1];
}

async function main() {
  const started = Date.now();
  const sourceDir = arg('--from');
  const outDir = arg('--out', sourceDir);
  const profileId = arg('--profile');
  const refreshUrl = arg('--refresh-url', '');
  if (!sourceDir || !PROFILES[profileId]) {
    process.stderr.write('Usage: node scripts/recompose-saved-playbook.js --profile <id> --from <packet> [--out <packet>] [--refresh-url <url>]\n');
    process.exit(2);
  }
  const profile = PROFILES[profileId];
  const opportunityId = arg('--opportunity', profile.id === 'northline-goods' ? 'order-status' : profile.id === 'fieldnote' ? 'support-drafts' : profile.id === 'redcedar-freight' ? 'shipment-status' : 'supplier-bills');
  const stem = `${profile.company_name.replace(/\s+/g, '-')}-${opportunityId}-playbook`;
  const saved = JSON.parse(fs.readFileSync(path.join(sourceDir, `${stem}.json`), 'utf8'));
  const archive = JSON.parse(fs.readFileSync(path.join(sourceDir, 'research-archive.json'), 'utf8'));
  const pages = [...(archive.pages || [])].map((page) => ({
    ...page,
    published_prices: page.text || page.excerpt ? publishedPrices(page.text || page.excerpt) : (page.published_prices || []),
  }));
  let pagesFetched = 0;
  let freshness = null;
  if (refreshUrl) {
    const fetched = await fetchDocumentation(refreshUrl, { maxText: /pricing/i.test(refreshUrl) ? 50000 : undefined });
    const index = pages.findIndex((page) => page.url === refreshUrl || page.url === fetched.url);
    const previous = index === -1 ? null : pages[index];
    const next = {
      ...(previous || {}),
      url: fetched.url,
      retrieved_at: fetched.retrieved_at,
      previous_retrieved_at: previous?.retrieved_at || null,
      text: fetched.text,
      excerpt: fetched.text,
      evidence_status: 'fetched_page',
      published_prices: publishedPrices(fetched.text),
      refreshed: true,
      reused: false,
      source: 'freshness-refresh',
    };
    if (index === -1) pages.push(next);
    else pages[index] = next;
    pagesFetched = 1;
    freshness = {
      url: fetched.url,
      previous_retrieved_at: previous?.retrieved_at || null,
      retrieved_at: fetched.retrieved_at,
    };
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
  const result = await generatePlaybook(profile, opportunityId, {
    authored: saved,
    evidence,
    fetch: false,
  });
  const ledgerCandidates = [
    path.join(__dirname, '..', 'docs', 'assessment', 'phase-7b', 'cost-ledger.json'),
    path.join(__dirname, '..', 'docs', 'assessment', 'phase-6u', 'cost-ledger.json'),
  ];
  const ledgerKey = opportunityId === 'sales-notes' ? 'fieldnote_sales_notes' : profile.id;
  let cost = null;
  for (const ledgerPath of ledgerCandidates) {
    if (!fs.existsSync(ledgerPath)) continue;
    const ledger = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    if (ledger?.[ledgerKey]) {
      cost = ledger[ledgerKey];
      break;
    }
  }
  const previousManifestPath = path.join(sourceDir, 'manifest.json');
  const previousManifest = fs.existsSync(previousManifestPath) ? JSON.parse(fs.readFileSync(previousManifestPath, 'utf8')) : null;
  result.manifest.cost_usd = 0;
  result.manifest.recompose_cost_usd = 0;
  result.manifest.generation_cost_usd = cost?.recorded_generation_cost_usd ?? previousManifest?.generation_cost_usd ?? previousManifest?.cost_usd ?? null;
  result.manifest.generation_cost_complete = cost?.recorded_generation_cost_complete ?? (previousManifest ? true : null);
  result.manifest.calls = cost?.calls || (cost?.repair_call ? [cost.repair_call] : previousManifest?.calls || []);
  result.manifest.retrieval_cost_usd = 0;
  result.manifest.model_calls_avoided = 1;
  result.manifest.latency_ms = Date.now() - started;
  result.manifest.cost_accounting_note = cost
    ? 'Recomposition made no model call. Generation cost is the recorded historical charge. Retrieval cost is $0.'
    : 'Recomposition made no model call. Retrieval cost is $0.';
  if (freshness) result.manifest.evidence_freshness = freshness;
  if (cost?.first_senior_advisor_call) result.manifest.unrecovered_calls = [cost.first_senior_advisor_call];
  const written = writePlaybook(outDir, result);
  const archiveOut = {
    ...archive,
    pages,
    freshness,
  };
  fs.writeFileSync(path.join(outDir, 'research-archive.json'), JSON.stringify(archiveOut, null, 2));
  process.stdout.write(`${JSON.stringify({ outDir, stem: written.stem, pdf: written.pdf, manifest: result.manifest, failures: result.failures }, null, 2)}\n`);
  if (result.failures.length) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
