'use strict';

const fs = require('fs');
const path = require('path');
const { loadConfig } = require('../assessmentEngine/config');
const { createProvider } = require('../assessmentEngine/providers/openaiCompatible');
const { writeCustomerPdf } = require('./pdf');
const { collectSalesEvidence } = require('./research');
const { composeBlueprint, SALES_PACKET } = require('./compose');
const { renderMarkdown, renderHtml } = require('./render');
const { toolkit } = require('./toolkit');

const SYSTEM = `You write the customer narrative for one Influzer blueprint.
Use only the supplied packet. Do not invent prices, hours, rates, volumes, plans, click paths, or specialist capabilities.
Keep capacity distinct from cash. Keep hypotheses labeled "Hypothesis, not a confirmed customer fact".
Return JSON with executive_decision_summary only.`;

function spendAllowed(env = process.env) {
  const config = loadConfig(env);
  const apiKey = env.ASSESSMENT_MODEL_API_KEY || env.OPENAI_API_KEY || env.XAI_API_KEY || '';
  return config.allow_model_spend && config.models.reasoning.provider !== 'deterministic' && Boolean(apiKey) && Boolean(config.models.reasoning.model);
}

async function assembleNarrative(packet, options = {}) {
  const env = options.env || process.env;
  if (!spendAllowed(env) && !options.provider) {
    const error = new Error('Live blueprint assembly needs ASSESSMENT_ALLOW_MODEL_SPEND=1, a provider, a reasoning model, and a credential');
    error.code = 'model_spend_not_approved';
    throw error;
  }
  const config = options.config || loadConfig(env);
  config.models.reasoning.max_tokens = Math.max(config.models.reasoning.max_tokens || 0, 4000);
  config.models.reasoning.timeout_ms = Math.max(config.models.reasoning.timeout_ms || 0, 180000);
  const provider = options.provider || createProvider(env);
  if (provider.name === 'deterministic') {
    const error = new Error('Deterministic provider cannot author a premium blueprint');
    error.code = 'model_spend_not_approved';
    throw error;
  }
  const result = await provider.complete({
    system: SYSTEM,
    input: {
      company_name: packet.company_name,
      portfolio: packet.opportunity_portfolio,
      finance: packet.combined_finance,
      technology: packet.technology_strategy.coherent_stack,
      playbooks: packet.playbooks,
      roadmap: packet.roadmap.immediate,
    },
    model: config.models.reasoning.model,
    max_tokens: config.models.reasoning.max_tokens,
    timeout_ms: config.models.reasoning.timeout_ms,
    reasoning_effort: config.models.reasoning.reasoning_effort || 'medium',
  });
  return {
    executive_decision_summary: result.json?.executive_decision_summary || packet.executive_decision_summary,
    model_called: true,
    cost_usd: result.cost_usd || 0,
    model: result.model,
    request_id: result.request_id,
    latency_ms: result.latency_ms || null,
  };
}

async function generateBlueprint(profile, options = {}) {
  const started = Date.now();
  const savedArchive = path.join(path.dirname(SALES_PACKET), 'research-archive.json');
  const fieldnote = !profile.id || profile.id === 'fieldnote';
  const salesEvidence = options.salesEvidence || (!fieldnote
    ? { pages: [], failures: [], pages_fetched: 0, retrieval_cost_usd: 0 }
    : options.fetch === false && fs.existsSync(savedArchive)
      ? { ...JSON.parse(fs.readFileSync(savedArchive, 'utf8')), pages_fetched: 0, retrieval_cost_usd: 0 }
      : await collectSalesEvidence({ fetch: options.fetch !== false }));
  const draft = composeBlueprint({ profile, salesEvidence });
  const narrative = options.narrative || (options.reuseNarrative
    ? {
      executive_decision_summary: options.reuseNarrative,
      model_called: true,
      cost_usd: options.reuseCostUsd || 0,
      model: options.reuseModel || null,
      request_id: options.reuseRequestId || null,
      reused: true,
    }
    : options.deterministic
      ? {
        executive_decision_summary: draft.executive_decision_summary,
        model_called: false,
        cost_usd: 0,
      }
      : await assembleNarrative(draft, options));
  const record = composeBlueprint({ profile, salesEvidence, narrative });
  const assets = toolkit(record);
  record.toolkit_files = Object.keys(assets.files);
  delete record.playbook_sources;
  const markdown = renderMarkdown(record);
  const html = renderHtml(record);
  return {
    record,
    markdown,
    html,
    toolkit: assets,
    salesEvidence,
    manifest: {
      schema_version: record.schema_version,
      company_name: record.company_name,
      purchase_authorized: false,
      commercial_release_approved: false,
      cost_usd: narrative.cost_usd || 0,
      retrieval_cost_usd: 0,
      latency_ms: narrative.reused ? (options.reuseLatencyMs || Date.now() - started) : Date.now() - started,
      recompose_latency_ms: narrative.reused ? Date.now() - started : 0,
      pages_fetched: salesEvidence.pages_fetched || 0,
      calls: narrative.model_called ? [{ stage: 'blueprint-assembly', cost_usd: narrative.cost_usd || 0, model: narrative.model, request_id: narrative.request_id }] : [],
      model_called: Boolean(narrative.model_called),
      narrative_reused: Boolean(narrative.reused),
    },
  };
}

function writeBlueprint(outDir, result) {
  fs.mkdirSync(path.join(outDir, 'toolkit'), { recursive: true });
  const stem = `${String(result.record.company_name || 'blueprint').replace(/\s+/g, '-')}-blueprint`;
  fs.writeFileSync(path.join(outDir, `${stem}.json`), JSON.stringify(result.record, null, 2));
  fs.writeFileSync(path.join(outDir, `${stem}.md`), result.markdown);
  const htmlPath = path.join(outDir, `${stem}.html`);
  fs.writeFileSync(htmlPath, result.html);
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(result.manifest, null, 2));
  fs.writeFileSync(path.join(outDir, result.evidenceArchive ? 'evidence-archive.json' : 'sales-evidence.json'), JSON.stringify(result.evidenceArchive || result.salesEvidence, null, 2));
  fs.writeFileSync(path.join(outDir, 'evidence-ledger.json'), JSON.stringify({
    support: result.record.evidence_and_unresolved.support_sources || null,
    sales_notes: result.record.evidence_and_unresolved.sales_sources || null,
    sources: result.record.evidence_and_unresolved.sources || null,
    unresolved: result.record.evidence_and_unresolved.unresolved,
  }, null, 2));
  fs.writeFileSync(path.join(outDir, 'toolkit', 'index.html'), result.toolkit.index);
  for (const [name, body] of Object.entries(result.toolkit.files)) {
    fs.writeFileSync(path.join(outDir, 'toolkit', name), body);
  }
  const zipPath = path.join(outDir, `${stem}-toolkit.zip`);
  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
  require('child_process').spawnSync('zip', ['-qr', path.basename(zipPath), 'toolkit'], { cwd: outDir });
  if (!fs.existsSync(zipPath)) {
    require('child_process').spawnSync('python3', ['-c', 'import os,zipfile,sys\nzip_path=sys.argv[1]\narchive=zipfile.ZipFile(zip_path,"w",zipfile.ZIP_DEFLATED)\n[archive.write(os.path.join("toolkit", name), os.path.join("toolkit", name)) for name in sorted(os.listdir("toolkit"))]\narchive.close()', path.basename(zipPath)], { cwd: outDir });
  }
  const pdf = result.skipPdf
    ? { written: false, reason: 'PDF printing was skipped for this run.' }
    : writeCustomerPdf(htmlPath, path.join(outDir, `${stem}.pdf`));
  return { stem, pdf, htmlPath, zipPath };
}

module.exports = { generateBlueprint, writeBlueprint, spendAllowed, assembleNarrative };
