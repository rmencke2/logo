'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { loadConfig } = require('../services/assessmentEngine/config');
const { createProvider } = require('../services/assessmentEngine/providers/openaiCompatible');
const { runPremiumAssessment } = require('../services/assessmentEngine/premium');
const { renderHtml } = require('../services/assessmentEngine/html');
const { harbor, northline, fieldnote } = require('../services/assessmentEngine/fixtures');

const OUT = path.join(__dirname, '..', 'docs', 'assessments', 'internal-qa', 'live', process.env.ASSESSMENT_OUTPUT_DIR || '');

function missingConfiguration(env) {
  const missing = [];
  if (!env.ASSESSMENT_MODEL_API_KEY && !env.OPENAI_API_KEY && !env.XAI_API_KEY) missing.push('ASSESSMENT_MODEL_API_KEY');
  if (env.ASSESSMENT_ALLOW_MODEL_SPEND !== '1') missing.push('ASSESSMENT_ALLOW_MODEL_SPEND=1');
  if (!env.ASSESSMENT_MODEL_PROVIDER || env.ASSESSMENT_MODEL_PROVIDER === 'deterministic') missing.push('ASSESSMENT_MODEL_PROVIDER=openai');
  if (!env.ASSESSMENT_MODEL_REASONING) missing.push('ASSESSMENT_MODEL_REASONING=gpt-6.3-astra');
  if (!env.ASSESSMENT_MODEL_EVALUATION) missing.push('ASSESSMENT_MODEL_EVALUATION=gpt-6.2-sol');
  return missing;
}

function publicHost(env) {
  const base = env.ASSESSMENT_MODEL_BASE_URL || (env.ASSESSMENT_MODEL_PROVIDER === 'xai' ? 'https://api.x.ai/v1' : 'https://api.openai.com/v1');
  return new URL(base).host;
}

function qualityConfig(env) {
  const config = loadConfig(env);
  // max_completion_tokens covers reasoning and visible output together.
  // 16,000 left too little room once reasoning is included. 25,000 is the
  // provider's starting buffer. The evaluator rubric is smaller, but medium
  // reasoning still needs more than the old 6,000 cap.
  config.models.reasoning.max_tokens = Math.max(config.models.reasoning.max_tokens, 25000);
  config.models.evaluation.max_tokens = Math.max(config.models.evaluation.max_tokens, 12000);
  config.models.reasoning.timeout_ms = Math.max(config.models.reasoning.timeout_ms, 180000);
  config.models.evaluation.timeout_ms = Math.max(config.models.evaluation.timeout_ms, 180000);
  config.models.reasoning.reasoning_effort = env.ASSESSMENT_REASONING_EFFORT || 'medium';
  config.models.evaluation.reasoning_effort = env.ASSESSMENT_EVALUATION_REASONING_EFFORT || 'medium';
  config.stage_effort = {};
  if (env.ASSESSMENT_EFFORT_AUTHOR) config.stage_effort['report-author'] = env.ASSESSMENT_EFFORT_AUTHOR;
  if (env.ASSESSMENT_EFFORT_ADVISORY) config.stage_effort['advisory-review'] = env.ASSESSMENT_EFFORT_ADVISORY;
  if (env.ASSESSMENT_EFFORT_SYNTHESIS) config.stage_effort['research-synthesis'] = env.ASSESSMENT_EFFORT_SYNTHESIS;
  if (env.ASSESSMENT_EFFORT_DISCOVERY) config.stage_effort['opportunity-discovery'] = env.ASSESSMENT_EFFORT_DISCOVERY;
  const ceiling = env.ASSESSMENT_MAX_COST_USD == null || env.ASSESSMENT_MAX_COST_USD === '' ? 25 : config.max_cost_usd;
  return { config, ceiling };
}

function words(markdown) {
  return String(markdown || '').split(/\s+/).filter(Boolean).length;
}

function writePdf(htmlPath, pdfPath) {
  const chrome = spawnSync('google-chrome', ['--version']);
  if (chrome.error) return { written: false, reason: 'google-chrome is not installed' };
  const profileDir = fs.mkdtempSync(path.join('/tmp', 'influzer-live-pdf-'));
  const printed = spawnSync('google-chrome', [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
    `--user-data-dir=${profileDir}`, '--no-pdf-header-footer', '--timeout=60000',
    `--print-to-pdf=${pdfPath}`,
    `file://${htmlPath}`,
  ], { timeout: 45000 });
  if (fs.existsSync(pdfPath) && fs.statSync(pdfPath).size >= 10000) return { written: true };
  return { written: false, reason: printed.error ? printed.error.message : `chrome status ${printed.status}` };
}

function writeArtifacts(input, result) {
  fs.mkdirSync(OUT, { recursive: true });
  const stem = input.id;
  const html = renderHtml(result.report);
  const htmlPath = path.join(OUT, `${stem}.html`);
  fs.writeFileSync(htmlPath, html);
  fs.writeFileSync(path.join(OUT, `${stem}.json`), JSON.stringify(result.report, null, 2));
  fs.writeFileSync(path.join(OUT, `${stem}-manifest.json`), JSON.stringify(result.manifest, null, 2));
  fs.writeFileSync(path.join(OUT, `${stem}-evaluation.json`), JSON.stringify(result.manifest.evaluation || null, null, 2));
  fs.writeFileSync(path.join(OUT, `${stem}-workflows.json`), JSON.stringify(result.report.workflows || [], null, 2));
  fs.writeFileSync(path.join(OUT, `${stem}-research.json`), JSON.stringify({
    catalog: result.report.research || [],
    external: result.report.external_research || [],
    actions: result.manifest.research_actions || [],
  }, null, 2));
  fs.writeFileSync(path.join(OUT, `${stem}-proposals.json`), JSON.stringify(result.report.proposals || null, null, 2));
  fs.writeFileSync(path.join(OUT, `${stem}-recommendations.json`), JSON.stringify(result.report.recommendations || [], null, 2));
  fs.writeFileSync(path.join(OUT, `${stem}-advisory.json`), JSON.stringify(result.report.advisory_review || [], null, 2));
  fs.writeFileSync(path.join(OUT, `${stem}-finance.json`), JSON.stringify(result.report.finance || [], null, 2));
  fs.writeFileSync(path.join(OUT, `${stem}-cost.json`), JSON.stringify({
    outcome: result.manifest.outcome || null,
    cost_usd: result.manifest.cost_usd,
    cost_status: result.manifest.cost_status,
    tokens: result.manifest.tokens,
    stages: result.manifest.stages,
    prompt_accounting: result.manifest.prompt_accounting || [],
    research_actions: result.manifest.research_actions || [],
    recommendation_conflicts: result.manifest.recommendation_conflicts || [],
  }, null, 2));
  const pdf = writePdf(htmlPath, path.join(OUT, `${stem}.pdf`));
  return { htmlPath, pdf };
}

async function main() {
  const missing = missingConfiguration(process.env);
  const provider = createProvider(process.env);
  const host = missing.includes('ASSESSMENT_MODEL_PROVIDER=openai') ? null : publicHost(process.env);
  if (missing.length || provider.name === 'deterministic' || host === 'localhost' || host === '127.0.0.1') {
    console.error('Live assessment blocked. No model call was made.');
    for (const item of missing) console.error(`missing ${item}`);
    if (host === 'localhost' || host === '127.0.0.1') console.error('ASSESSMENT_MODEL_BASE_URL points at this machine. That is not a live model.');
    console.error('Add the key as a Cloud Agent environment secret, then run:');
    console.error('ASSESSMENT_MODEL_PROVIDER=openai ASSESSMENT_ALLOW_MODEL_SPEND=1 ASSESSMENT_MODEL_REASONING=gpt-6.3-astra ASSESSMENT_MODEL_EVALUATION=gpt-6.2-sol node scripts/run-live-assessment.js');
    process.exit(2);
  }
  if (process.env.ASSESSMENT_INPUT_USD_PER_MILLION || process.env.ASSESSMENT_OUTPUT_USD_PER_MILLION) {
    console.error('Single blended rate variables are ignored. Astra and Sol use their own list prices.');
  }
  const { config, ceiling } = qualityConfig(process.env);
  const perAssessment = process.env.ASSESSMENT_PER_ASSESSMENT_USD == null || process.env.ASSESSMENT_PER_ASSESSMENT_USD === ''
    ? ceiling
    : Number(process.env.ASSESSMENT_PER_ASSESSMENT_USD);
  const commit = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
  let spent = 0;
  const profiles = [harbor, northline, fieldnote];
  for (const input of profiles) {
    if (input !== harbor && spent >= ceiling) {
      console.error(`Stopping before ${input.company_name}. Cost ceiling $${ceiling} reached.`);
      break;
    }
    const started = Date.now();
    const result = await runPremiumAssessment(input, {
      provider,
      config,
      live: true,
      maxRepairs: 2,
      maxCostUsd: perAssessment,
      assessmentId: input.id,
      allow_hosted: process.env.ASSESSMENT_ALLOW_MODEL_SPEND === '1',
    });
    const elapsed = Date.now() - started;
    const files = result.report ? writeArtifacts(input, result) : null;
    const summary = {
      id: input.id,
      commit,
      live_validation: result.live_validation === true,
      publishable: result.publishable === true,
      words: words(result.report?.markdown),
      repairs: result.manifest?.repairs ?? null,
      tokens: result.manifest?.tokens || null,
      cost_usd: result.manifest?.cost_usd ?? null,
      cost_status: result.manifest?.cost_status || null,
      evaluation: result.manifest?.evaluation || null,
      latency_ms: elapsed,
      pdf: files?.pdf || null,
      blocked: result.manifest?.blocked || result.error || null,
    };
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, `${input.id}-summary.json`), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify(summary));
    if (typeof result.manifest?.cost_usd === 'number') spent += result.manifest.cost_usd;
    const harborReady = input.id === 'harbor-ledger' && result.publishable === true && summary.words >= 3000 && result.manifest?.evaluation?.ok === true;
    if (input.id === 'harbor-ledger' && process.env.ASSESSMENT_GENERATE_ALL !== '1' && process.env.ASSESSMENT_CONTINUE !== '1') {
      if (!harborReady) {
        console.error('Harbor did not reach the continuation bar. Northline and Fieldnote were not generated.');
        process.exit(result.live_validation ? 1 : 2);
      }
      console.error('Harbor passed the continuation bar. Northline and Fieldnote stay ungenerated until the owner asks.');
      process.exit(0);
    }
    if (input.id === 'harbor-ledger' && process.env.ASSESSMENT_GENERATE_ALL !== '1' && !harborReady) {
      console.error('Harbor did not reach the continuation bar. Northline and Fieldnote were not generated.');
      process.exit(result.live_validation ? 1 : 2);
    }
    if (!harborReady && input.id === 'harbor-ledger' && process.env.ASSESSMENT_GENERATE_ALL === '1') {
      console.error('Harbor did not qualify for release. Continuing sequential generation for measurement. Rejected reports stay unreleased.');
    }
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
