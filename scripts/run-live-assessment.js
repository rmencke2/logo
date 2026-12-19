'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { loadConfig } = require('../services/assessmentEngine/config');
const { createProvider } = require('../services/assessmentEngine/providers/openaiCompatible');
const { runPremiumAssessment } = require('../services/assessmentEngine/premium');
const { renderHtml } = require('../services/assessmentEngine/html');
const { harbor, northline, fieldnote } = require('../services/assessmentEngine/fixtures');

const OUT = path.join(__dirname, '..', 'docs', 'assessments', 'internal-qa', 'live');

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
  config.models.reasoning.max_tokens = Math.max(config.models.reasoning.max_tokens, 16000);
  config.models.evaluation.max_tokens = Math.max(config.models.evaluation.max_tokens, 6000);
  config.models.reasoning.timeout_ms = Math.max(config.models.reasoning.timeout_ms, 180000);
  config.models.evaluation.timeout_ms = Math.max(config.models.evaluation.timeout_ms, 180000);
  const ceiling = env.ASSESSMENT_MAX_COST_USD == null || env.ASSESSMENT_MAX_COST_USD === '' ? 25 : config.max_cost_usd;
  return { config, ceiling };
}

function words(markdown) {
  return String(markdown || '').split(/\s+/).filter(Boolean).length;
}

function writePdf(htmlPath, pdfPath) {
  const chrome = spawnSync('google-chrome', ['--version']);
  if (chrome.error) return { written: false, reason: 'google-chrome is not installed' };
  const printed = spawnSync('google-chrome', [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
    '--user-data-dir=/tmp/influzer-live-pdf', '--no-pdf-header-footer', '--timeout=60000',
    `--print-to-pdf=${pdfPath}`,
    `file://${htmlPath}`,
  ], { timeout: 70000 });
  if (!fs.existsSync(pdfPath) || fs.statSync(pdfPath).size < 10000) {
    return { written: false, reason: printed.error ? printed.error.message : `chrome status ${printed.status}` };
  }
  return { written: true };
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
  const { config, ceiling } = qualityConfig(process.env);
  const commit = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
  let spent = 0;
  const profiles = [harbor, northline, fieldnote];
  for (const input of profiles) {
    if (input !== harbor && spent >= ceiling) {
      console.error(`Stopping before ${input.company_name}. Cost ceiling $${ceiling} reached.`);
      break;
    }
    const started = Date.now();
    const result = await runPremiumAssessment(input, { provider, config, live: true, maxRepairs: 2 });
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
    if (input.id === 'harbor-ledger' && !harborReady) {
      console.error('Harbor did not reach the continuation bar. Northline and Fieldnote were not generated.');
      process.exit(result.live_validation ? 1 : 2);
    }
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
