'use strict';

const fs = require('fs');
const path = require('path');
const { loadConfig } = require('../services/assessmentEngine/config');
const { createProvider } = require('../services/assessmentEngine/providers/openaiCompatible');
const { runPremiumAssessment } = require('../services/assessmentEngine/premium');
const { renderHtml } = require('../services/assessmentEngine/html');
const { harbor } = require('../services/assessmentEngine/fixtures');

const OUT = path.join(__dirname, '..', 'docs', 'assessments', 'internal-qa', 'live', 'experiment');
const FIXTURE = path.join(__dirname, '..', 'docs', 'assessment', 'fixtures', 'harbor-verified-research.json');

function arg(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? null : process.argv[index + 1];
}

function qualityConfig(stronger) {
  const config = loadConfig(process.env);
  config.models.reasoning.max_tokens = Math.max(config.models.reasoning.max_tokens, 25000);
  config.models.evaluation.max_tokens = Math.max(config.models.evaluation.max_tokens, 12000);
  config.models.reasoning.timeout_ms = Math.max(config.models.reasoning.timeout_ms, 180000);
  config.models.evaluation.timeout_ms = Math.max(config.models.evaluation.timeout_ms, 180000);
  config.models.reasoning.reasoning_effort = 'medium';
  config.models.evaluation.reasoning_effort = 'medium';
  config.stage_effort = {};
  if (stronger) {
    config.stage_effort['opportunity-discovery'] = 'high';
    config.stage_effort['research-synthesis'] = 'high';
    config.stage_effort['advisory-review'] = 'high';
  }
  return config;
}

async function main() {
  const arm = arg('--arm');
  if (arm !== 'b' && arm !== 'c' && arm !== 'd') {
    console.error('Use --arm b, --arm c, or --arm d');
    process.exit(2);
  }
  if (process.env.ASSESSMENT_ALLOW_MODEL_SPEND !== '1' || process.env.ASSESSMENT_MODEL_PROVIDER !== 'openai') {
    console.error('Live experiment blocked. No model call was made.');
    process.exit(2);
  }
  const fixture = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
  const provider = createProvider(process.env);
  const started = Date.now();
  const result = await runPremiumAssessment(harbor, {
    provider,
    config: qualityConfig(arm === 'c'),
    live: true,
    researchFixture: fixture,
    maxRepairs: 2,
    maxCostUsd: 8,
    checkpointDir: path.join(__dirname, '..', 'data', 'assessment-checkpoints', `harbor-experiment-${arm}`),
  });
  fs.mkdirSync(OUT, { recursive: true });
  const stem = `harbor-ledger-${arm}`;
  fs.writeFileSync(path.join(OUT, `${stem}.json`), JSON.stringify(result.report, null, 2));
  fs.writeFileSync(path.join(OUT, `${stem}.html`), renderHtml(result.report));
  fs.writeFileSync(path.join(OUT, `${stem}-manifest.json`), JSON.stringify({
    ...result.manifest,
    arm,
    stronger_stages: arm === 'c' ? ['opportunity-discovery', 'research-synthesis', 'advisory-review'] : [],
    latency_ms: Date.now() - started,
  }, null, 2));
  console.log(JSON.stringify({
    arm,
    generation_state: result.report.generation_state,
    publishable: result.publishable === true,
    cost_usd: result.manifest.cost_usd,
    latency_ms: Date.now() - started,
    tokens: result.manifest.tokens,
    evaluation: result.manifest.evaluation || null,
    recommendations: (result.report.recommendations || []).map((item) => ({
      id: item.opportunity_id,
      path: item.path,
      new_software: item.new_software,
    })),
    blocked: result.manifest.blocked || null,
  }, null, 2));
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
