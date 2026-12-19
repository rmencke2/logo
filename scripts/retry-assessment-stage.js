'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { loadConfig } = require('../services/assessmentEngine/config');
const { createProvider } = require('../services/assessmentEngine/providers/openaiCompatible');
const { runPremiumAssessment } = require('../services/assessmentEngine/premium');
const { renderHtml } = require('../services/assessmentEngine/html');
const { harbor } = require('../services/assessmentEngine/fixtures');

const STAGES = ['business-analysis', 'opportunity-discovery', 'external-research', 'workflow-architecture', 'implementation-roadmap', 'report-author', 'independent-evaluator'];

function arg(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? null : process.argv[index + 1];
}

function usage() {
  console.error('Retry one assessment stage from saved output.');
  console.error('node scripts/retry-assessment-stage.js --stage workflow-architecture --snapshot docs/assessments/internal-qa/live/harbor-ledger.json');
  console.error('Add --dry-run to validate the snapshot without a model call.');
  console.error(`Stages: ${STAGES.join(', ')}`);
}

async function main() {
  const stage = arg('--stage');
  const snapshotPath = arg('--snapshot');
  if (!stage || !snapshotPath || !STAGES.includes(stage)) {
    usage();
    process.exit(2);
  }
  if (stage !== 'workflow-architecture' && stage !== 'report-author') {
    console.error('This command resumes from workflow-architecture or report-author. Earlier stages are reused only when their saved output is still valid.');
    process.exit(2);
  }
  const saved = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
  const manifestPath = snapshotPath.replace(/\.json$/, '-manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
  const promptShas = {};
  for (const item of manifest.stages || []) {
    if (item.prompt_sha256 && promptShas[item.stage] == null) promptShas[item.stage] = item.prompt_sha256;
  }
  const snapshot = {
    analysis: saved.analysis || null,
    proposals: saved.proposals || null,
    external_research: saved.external_research || [],
    priority_ids: saved.priority_ids || [],
    opportunities: saved.opportunities || [],
    designs: saved.designs || [],
    finance: saved.finance || [],
    workflows: saved.workflow_attempt?.workflows || saved.workflows || [],
    plans: saved.workflow_attempt?.plans || saved.plans || [],
    prompt_shas: promptShas,
  };
  if (!snapshot.analysis || !snapshot.external_research) {
    console.error('The snapshot has no analysis or research to resume from.');
    process.exit(2);
  }
  const checkpointDir = path.join(__dirname, '..', 'data', 'assessment-checkpoints', saved.id || 'harbor-ledger', stage);
  if (arg('--dry-run') != null || process.argv.includes('--dry-run')) {
    console.log(JSON.stringify({
      stage,
      company: saved.company_name,
      priority_ids: snapshot.priority_ids,
      research_bundles: snapshot.external_research.length,
      pages: snapshot.external_research.reduce((sum, bundle) => sum + (bundle.pages || []).length, 0),
      checkpoint_dir: checkpointDir,
      model_call: false,
    }, null, 2));
    return;
  }
  const provider = createProvider(process.env);
  if (!provider || provider.name === 'deterministic' || process.env.ASSESSMENT_ALLOW_MODEL_SPEND !== '1') {
    console.error('Live resume blocked. No model call was made.');
    process.exit(2);
  }
  const config = loadConfig(process.env);
  config.models.reasoning.max_tokens = Math.max(config.models.reasoning.max_tokens, 25000);
  config.models.evaluation.max_tokens = Math.max(config.models.evaluation.max_tokens, 12000);
  config.models.reasoning.timeout_ms = Math.max(config.models.reasoning.timeout_ms, 180000);
  config.models.evaluation.timeout_ms = Math.max(config.models.evaluation.timeout_ms, 180000);
  config.models.reasoning.reasoning_effort = process.env.ASSESSMENT_REASONING_EFFORT || 'medium';
  config.models.evaluation.reasoning_effort = process.env.ASSESSMENT_EVALUATION_REASONING_EFFORT || 'medium';
  const started = Date.now();
  const result = await runPremiumAssessment(harbor, {
    provider,
    config,
    live: true,
    maxRepairs: 2,
    maxCostUsd: 25,
    resumeFrom: stage,
    resumeSnapshot: snapshot,
    checkpointDir,
  });
  const out = path.join(__dirname, '..', 'docs', 'assessments', 'internal-qa', 'live');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'harbor-ledger-resumed.json'), JSON.stringify(result.report, null, 2));
  fs.writeFileSync(path.join(out, 'harbor-ledger-resumed.html'), renderHtml(result.report));
  fs.writeFileSync(path.join(out, 'harbor-ledger-resumed-manifest.json'), JSON.stringify({
    ...result.manifest,
    latency_ms: Date.now() - started,
    resumed_from: stage,
  }, null, 2));
  const commit = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
  console.log(JSON.stringify({
    commit,
    publishable: result.publishable === true,
    generation_state: result.report.generation_state,
    resumed: result.manifest.resumed || [],
    stages: (result.manifest.stages || []).map((item) => ({ stage: item.stage, latency_ms: item.latency_ms, cost_usd: item.cost_usd })),
    cost_usd: result.manifest.cost_usd,
    evaluation: result.manifest.evaluation || null,
    blocked: result.manifest.blocked || null,
    latency_ms: Date.now() - started,
  }, null, 2));
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
