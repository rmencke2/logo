'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { loadConfig } = require('../assessmentEngine/config');
const { createProvider } = require('../assessmentEngine/providers/openaiCompatible');
const { analyzeProfile } = require('../assessmentEngine/profile');
const { discoverOpportunities } = require('../assessmentEngine/opportunities');
const {
  annotateOpportunity,
  buildIntelligencePacket,
  patternFor,
} = require('../assessmentEngine/intelligenceIntegration');
const { playbookFinance } = require('./finance');
const { clarificationFor } = require('./clarify');
const { collectEvidence } = require('./research');
const { SYSTEM, advisorInput } = require('./advisor');
const { composePlaybook } = require('./compose');
const { buildDecisionRecord } = require('./decisionRecord');
const { validatePlaybook } = require('./validate');
const { generateToolkit } = require('./toolkit');
const { renderMarkdown, renderHtml, assertParity } = require('./render');
const { rewritePdfFileUrls } = require('../blueprint/pdf');

const ROOT = path.join(__dirname, '..', '..');

function writePdf(htmlPath, pdfPath) {
  const chrome = spawnSync('google-chrome', ['--version']);
  if (chrome.error) return { written: false, reason: 'google-chrome is not installed' };
  if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
  const profileDir = fs.mkdtempSync(path.join('/tmp', 'influzer-playbook-pdf-'));
  const printed = spawnSync('timeout', [
    '25', 'google-chrome',
    '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
    `--user-data-dir=${profileDir}`, '--no-pdf-header-footer',
    `--print-to-pdf=${pdfPath}`,
    `file://${path.resolve(htmlPath)}`,
  ], { timeout: 30000 });
  const rewrite = fs.existsSync(pdfPath) ? rewritePdfFileUrls(pdfPath, path.dirname(path.resolve(htmlPath))) : { rewritten: 0 };
  if (fs.existsSync(pdfPath) && fs.statSync(pdfPath).size >= 8000) {
    return { written: true, chrome_status: printed.status, rewritten_file_urls: rewrite.rewritten };
  }
  return { written: false, reason: printed.error ? printed.error.message : `chrome status ${printed.status}` };
}

function spendAllowed(env = process.env) {
  const config = loadConfig(env);
  const apiKey = env.ASSESSMENT_MODEL_API_KEY || env.OPENAI_API_KEY || env.XAI_API_KEY || '';
  return config.allow_model_spend && config.models.reasoning.provider !== 'deterministic' && Boolean(apiKey) && Boolean(config.models.reasoning.model);
}

async function callAdvisor(provider, config, system, input, spent, ceiling) {
  if (spent >= ceiling) {
    const error = new Error('Playbook cost ceiling reached');
    error.code = 'cost_ceiling';
    throw error;
  }
  return provider.complete({
    system,
    input,
    model: config.models.reasoning.model,
    max_tokens: config.models.reasoning.max_tokens,
    timeout_ms: config.models.reasoning.timeout_ms,
    reasoning_effort: config.models.reasoning.reasoning_effort,
  });
}

function prepareContext(rawProfile, opportunityId) {
  const profile = analyzeProfile(rawProfile);
  profile.id = rawProfile.id;
  profile.software_spend_monthly_usd = rawProfile.software_spend_monthly_usd ?? null;
  profile.residency_required = rawProfile.residency_required || null;
  const discovered = discoverOpportunities(profile);
  const opportunity = annotateOpportunity(
    (discovered.priority || []).concat(discovered.opportunities || []).find((item) => item.id === opportunityId)
      || { id: opportunityId, title: opportunityId, kind: 'confirmed' },
    profile,
  );
  const finance = playbookFinance(profile, opportunityId);
  const intelligence = buildIntelligencePacket(profile, [opportunity]);
  const pattern = patternFor(opportunityId);
  return { profile, opportunity, finance, intelligence, pattern };
}

async function generatePlaybook(rawProfile, opportunityId, options = {}) {
  const started = Date.now();
  const env = options.env || process.env;
  const config = options.config || loadConfig(env);
  config.models.reasoning.max_tokens = Math.max(config.models.reasoning.max_tokens || 0, 16000);
  config.models.reasoning.timeout_ms = Math.max(config.models.reasoning.timeout_ms || 0, 180000);
  config.models.reasoning.reasoning_effort = config.models.reasoning.reasoning_effort || 'high';
  const ceiling = options.maxCostUsd == null ? config.max_cost_usd : options.maxCostUsd;
  const context = prepareContext(rawProfile, opportunityId);
  const evidence = options.evidence || await collectEvidence(context.profile, opportunityId, {
    fetch: options.fetch !== false,
    timeoutMs: options.timeoutMs,
    maxPages: options.maxPages,
  });
  const clarification = clarificationFor(context.profile, context.opportunity, evidence);
  const decision = buildDecisionRecord({ ...context, evidence });
  const input = advisorInput({ ...context, clarification, evidence, decision });

  if (!options.authored && !spendAllowed(env) && !options.provider) {
    const error = new Error('Live playbook generation needs ASSESSMENT_ALLOW_MODEL_SPEND=1, a provider, a reasoning model, and a credential');
    error.code = 'model_spend_not_approved';
    throw error;
  }

  let authored = options.authored || null;
  const calls = [];
  let spent = 0;
  if (!authored) {
    const provider = options.provider || createProvider(env);
    if (provider.name === 'deterministic') {
      const error = new Error('Deterministic provider cannot author a playbook');
      error.code = 'model_spend_not_approved';
      throw error;
    }
    let result = await callAdvisor(provider, config, SYSTEM, input, spent, ceiling);
    spent += result.cost_usd || 0;
    calls.push({ stage: 'senior-advisor', cost_usd: result.cost_usd || 0, model: result.model, request_id: result.request_id, latency_ms: result.latency_ms || null });
    authored = result.json || {};
    const advisorDir = opportunityId === 'supplier-bills' ? 'phase-6t' : opportunityId === 'sales-notes' ? 'phase-7b' : opportunityId === 'shipment-status' ? 'phase-7c' : 'phase-6u';
    fs.mkdirSync(path.join(ROOT, 'docs', 'assessment', advisorDir), { recursive: true });
    const advisorPayload = {
      authored,
      cost_usd: result.cost_usd || 0,
      model: result.model,
      request_id: result.request_id,
      opportunity_id: opportunityId,
    };
    fs.writeFileSync(path.join(ROOT, 'docs', 'assessment', advisorDir, 'last-advisor-output.json'), JSON.stringify(advisorPayload, null, 2));
    fs.writeFileSync(path.join(ROOT, 'docs', 'assessment', advisorDir, `last-advisor-output-${opportunityId}.json`), JSON.stringify(advisorPayload, null, 2));
    let record = composePlaybook({ authored, ...context, clarification, evidence, decision });
    if (record.workflows?.proposed) record.workflows.proposed.id = opportunityId;
    record.toolkit = { files: ['index.html'], delivery: 'pending' };
    let failures = validatePlaybook(record, { ...context, evidence, decision });
    if (failures.length) {
      const repaired = await callAdvisor(provider, config, `${SYSTEM} Repair the previous JSON. Fix only the listed failures. Do not add unsupported facts.`, {
        previous: authored,
        failures,
        ...input,
      }, spent, ceiling);
      spent += repaired.cost_usd || 0;
      calls.push({ stage: 'repair', cost_usd: repaired.cost_usd || 0, model: repaired.model, request_id: repaired.request_id });
      authored = repaired.json || {};
      const repairedPayload = {
        authored,
        cost_usd: repaired.cost_usd || 0,
        model: repaired.model,
        request_id: repaired.request_id,
        stage: 'repair',
        opportunity_id: opportunityId,
      };
      fs.writeFileSync(path.join(ROOT, 'docs', 'assessment', advisorDir, 'last-advisor-output.json'), JSON.stringify(repairedPayload, null, 2));
      fs.writeFileSync(path.join(ROOT, 'docs', 'assessment', advisorDir, `last-advisor-output-${opportunityId}.json`), JSON.stringify(repairedPayload, null, 2));
      record = composePlaybook({ authored, ...context, clarification, evidence, decision });
      if (record.workflows?.proposed) record.workflows.proposed.id = opportunityId;
      record.toolkit = { files: ['index.html'], delivery: 'pending' };
      failures = validatePlaybook(record, { ...context, evidence, decision });
    }
    return finish(record, failures, { context, evidence, clarification, calls, spent, started, ceiling });
  }

  const record = composePlaybook({ authored, ...context, clarification, evidence, decision });
  if (record.workflows?.proposed) record.workflows.proposed.id = opportunityId;
  record.toolkit = { files: ['index.html'], delivery: 'pending' };
  const failures = validatePlaybook(record, { ...context, evidence, decision });
  return finish(record, failures, { context, evidence, clarification, decision, calls, spent, started, ceiling });
}

function finish(record, failures, meta) {
  if (failures.length) {
    record.implementation_ready = false;
    record.validation_failures = failures;
    record.generic_fallback = false;
  } else {
    record.validation_failures = [];
    record.generic_fallback = false;
    const missingCapability = (meta.evidence?.pages || []).some((page) => page.refresh_failed && /help\.shipstation\.com/i.test(page.url || ''));
    record.implementation_ready = record.recommendation_status !== 'insufficient_evidence' && !missingCapability;
  }
  const toolkit = generateToolkit(record);
  record.toolkit = { files: toolkit.files, delivery: 'toolkit/index.html beside the playbook HTML and PDF' };
  const markdown = renderMarkdown(record);
  const html = renderHtml(record, markdown);
  const parity = assertParity(record, markdown, html, toolkit);
  return {
    record,
    markdown,
    html,
    toolkit,
    failures: [...failures, ...parity],
    manifest: {
      schema_version: record.schema_version,
      opportunity_id: record.opportunity_id,
      company_name: record.company_name,
      recommendation_status: record.recommendation_status,
      implementation_ready: record.implementation_ready,
      purchase_authorized: false,
      commercial_release_approved: false,
      cost_usd: meta.spent,
      generation_cost_usd: meta.generationCostUsd == null ? meta.spent : meta.generationCostUsd,
      recompose_cost_usd: meta.recomposeCostUsd || 0,
      budget_usd: meta.ceiling,
      latency_ms: Date.now() - meta.started,
      retrieval_cost_usd: meta.evidence.retrieval_cost_usd || 0,
      retrieval_latency_ms: meta.evidence.latency_ms || 0,
      pages_fetched: meta.evidence.pages_fetched || 0,
      reused_pages: meta.evidence.reused_pages || 0,
      calls: meta.calls,
      cost_accounting_note: meta.costNote || null,
      validation_failures: failures,
    },
    evidence: meta.evidence,
  };
}

function writePlaybook(outDir, result) {
  const toolkitDir = path.join(outDir, 'toolkit');
  fs.mkdirSync(toolkitDir, { recursive: true });
  const keep = new Set(['index.html', ...(result.toolkit.assets || []).map((asset) => asset.file)]);
  for (const name of fs.readdirSync(toolkitDir)) {
    if (!keep.has(name)) fs.unlinkSync(path.join(toolkitDir, name));
  }
  const stem = `${result.record.company_name.replace(/\s+/g, '-')}-${result.record.opportunity_id}-playbook`;
  fs.writeFileSync(path.join(outDir, `${stem}.json`), JSON.stringify(result.record, null, 2));
  fs.writeFileSync(path.join(outDir, `${stem}.md`), result.markdown);
  const htmlPath = path.join(outDir, `${stem}.html`);
  fs.writeFileSync(htmlPath, result.html);
  const { IRRELEVANT_URL } = require('./completeness');
  fs.writeFileSync(path.join(outDir, 'research-archive.json'), JSON.stringify({
    pages: (result.evidence.pages || []).map((page) => {
      if (IRRELEVANT_URL.test(page.url || '')) {
        return { ...page, suitable_for_recommendation: false, recommendation_note: 'Retained for provenance. Not a customer-facing source for this opportunity.' };
      }
      const cited = (result.record.evidence_ledger || []).some((item) => item.url === page.url);
      return cited ? { ...page, suitable_for_recommendation: true } : page;
    }),
    unresolved: result.evidence.unresolved,
    failures: result.evidence.failures,
    required_pages: result.evidence.required_pages || [],
    note: result.evidence.note,
  }, null, 2));
  fs.writeFileSync(path.join(outDir, 'evidence-ledger.json'), JSON.stringify({
    pages: result.record.evidence_ledger || [],
    note: 'Customer-facing sources that support material claims, recommendations, prices, implementation instructions, or limitations.',
  }, null, 2));
  if (result.record.commercial_decision_record) {
    fs.writeFileSync(path.join(outDir, 'commercial-decision-record.json'), JSON.stringify(result.record.commercial_decision_record, null, 2));
  }
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(result.manifest, null, 2));
  fs.writeFileSync(path.join(outDir, 'toolkit', 'index.html'), result.toolkit.index);
  for (const asset of result.toolkit.assets) {
    fs.writeFileSync(path.join(outDir, 'toolkit', asset.file), asset.body);
  }
  const pdf = writePdf(htmlPath, path.join(outDir, `${stem}.pdf`));
  return { stem, pdf, htmlPath };
}

module.exports = {
  generatePlaybook,
  writePlaybook,
  prepareContext,
  spendAllowed,
  writePdf,
  ROOT,
};
