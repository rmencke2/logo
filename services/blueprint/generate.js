'use strict';

const fs = require('fs');
const path = require('path');
const { loadConfig } = require('../assessmentEngine/config');
const { createProvider } = require('../assessmentEngine/providers/openaiCompatible');
const { writePdf } = require('../playbook/generate');
const { collectSalesEvidence } = require('./research');
const { composeBlueprint } = require('./compose');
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
  const salesEvidence = options.salesEvidence || await collectSalesEvidence({ fetch: options.fetch !== false });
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
    : await assembleNarrative(draft, options));
  const record = composeBlueprint({ profile, salesEvidence, narrative });
  const markdown = renderMarkdown(record);
  const html = renderHtml(record, markdown);
  const assets = toolkit(record);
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
  const stem = `${result.record.company_name}-blueprint`;
  fs.writeFileSync(path.join(outDir, `${stem}.json`), JSON.stringify(result.record, null, 2));
  fs.writeFileSync(path.join(outDir, `${stem}.md`), result.markdown);
  const htmlPath = path.join(outDir, `${stem}.html`);
  fs.writeFileSync(htmlPath, result.html);
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(result.manifest, null, 2));
  fs.writeFileSync(path.join(outDir, 'sales-evidence.json'), JSON.stringify(result.salesEvidence, null, 2));
  fs.writeFileSync(path.join(outDir, 'toolkit', 'index.html'), result.toolkit.index);
  for (const [name, body] of Object.entries(result.toolkit.files)) {
    fs.writeFileSync(path.join(outDir, 'toolkit', name), body);
  }
  const pdf = writePdf(htmlPath, path.join(outDir, `${stem}.pdf`));
  return { stem, pdf, htmlPath };
}

module.exports = { generateBlueprint, writeBlueprint, spendAllowed, assembleNarrative };
