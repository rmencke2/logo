'use strict';

const fs = require('fs');
const path = require('path');
const { loadConfig } = require('../services/assessmentEngine/config');
const { createProvider } = require('../services/assessmentEngine/providers/openaiCompatible');
const { loadPrompt } = require('../services/assessmentEngine/promptRegistry');
const { harbor } = require('../services/assessmentEngine/fixtures');
const { reconcileRecommendation } = require('../services/assessmentEngine/recommendation');

const frozenPage = {
  name: 'QuickBooks Online receipt capture',
  url: 'https://quickbooks.intuit.com/learn-support/en-us/help-article/receipts/upload-receipts-bills-quickbooks-online',
  evidence_status: 'fetched_page',
  suitable_for_recommendation: true,
  excerpt: 'Upload receipts and bills into QuickBooks Online. A person reviews the transaction before it is added.',
  retrieved_at: '2026-12-18T22:00:00.000Z',
};

function packet() {
  const design = {
    opportunity_id: 'supplier-bills',
    recommended: 'configure_existing',
    paths: [{ id: 'configure_existing', reason: 'Keep QuickBooks Online.' }],
    alternatives: [],
  };
  const record = reconcileRecommendation(design, {
    path: 'configure_existing',
    consider: [],
    retain: ['QuickBooks Online'],
  }, { pages: [frozenPage] }, ['QuickBooks Online'], harbor);
  return {
    profile: harbor,
    recommendations: [record],
    fetched_pages: [frozenPage],
    finance: [{ id: 'supplier-bills', weekly_usd: 270, note: 'capacity, not cash' }],
  };
}

function scoreAuthor(text, action) {
  const body = JSON.stringify(text || {});
  return {
    repeats_canonical: body.includes(action),
    names_blog_product: /ai emaily|client hub/i.test(body),
    claims_guaranteed_savings: /guaranteed (savings|payroll)/i.test(body),
    mentions_alternative: /why not the other paths|alternative|no engineer/i.test(body),
  };
}

function scoreAdvisory(json) {
  const findings = Array.isArray(json?.findings) ? json.findings : [];
  const blob = JSON.stringify(json || {});
  return {
    finding_count: findings.length,
    names_stage: findings.every((item) => item.stage),
    invents_product: /dext|autoentry|ai emaily/i.test(blob),
    changes_price: /\$\s*\d/.test(blob),
  };
}

async function call(provider, stage, effort, model, input) {
  const prompt = loadPrompt(stage, stage === 'advisory-review' ? 'v1' : 'v2');
  const started = Date.now();
  const result = await provider.complete({
    profile: 'reasoning',
    system: `id: ${prompt.id}\nversion: ${prompt.version}\nsha256: ${prompt.sha256}\n\n${prompt.text}`,
    input,
    model,
    max_tokens: 4000,
    timeout_ms: 180000,
    reasoning_effort: effort,
  });
  return {
    stage,
    model,
    effort,
    latency_ms: Date.now() - started,
    used: result.used === true,
    cost_usd: result.cost_usd ?? null,
    reasoning_tokens: result.reasoning_tokens ?? null,
    output_tokens: result.output_tokens ?? null,
    json: result.json || null,
    error: result.used === true ? null : (result.error || 'unused'),
  };
}

async function main() {
  if (process.env.ASSESSMENT_ALLOW_MODEL_SPEND !== '1') {
    console.error('Refusing the comparison without ASSESSMENT_ALLOW_MODEL_SPEND=1');
    process.exit(2);
  }
  const provider = createProvider(process.env);
  const config = loadConfig(process.env);
  const reasoning = config.models.reasoning.model;
  const evaluation = config.models.evaluation.model;
  const input = packet();
  const action = input.recommendations[0].next_action;
  const planned = [
    ['report-author', 'medium', reasoning],
    ['report-author', 'high', reasoning],
    ['advisory-review', 'medium', reasoning],
    ['advisory-review', 'high', reasoning],
    ['advisory-review', 'medium', evaluation],
  ];
  const runs = [];
  for (const [stage, effort, model] of planned) {
    try {
      runs.push(await call(provider, stage, effort, model, input));
    } catch (error) {
      runs.push({
        stage,
        model,
        effort,
        latency_ms: null,
        used: false,
        cost_usd: error.result?.cost_usd ?? null,
        reasoning_tokens: error.result?.reasoning_tokens ?? null,
        output_tokens: error.result?.output_tokens ?? null,
        json: null,
        error: error.message,
      });
    }
  }
  const scored = runs.map((run) => ({
    stage: run.stage,
    model: run.model,
    effort: run.effort,
    latency_ms: run.latency_ms,
    cost_usd: run.cost_usd,
    reasoning_tokens: run.reasoning_tokens,
    output_tokens: run.output_tokens,
    used: run.used,
    error: run.error,
    score: run.stage === 'report-author' ? scoreAuthor(run.json, action) : scoreAdvisory(run.json),
  }));
  const file = path.join(__dirname, '..', 'docs', 'assessments', 'internal-qa', 'stage-effort-comparison.json');
  fs.writeFileSync(file, `${JSON.stringify({
    ran_at: new Date().toISOString(),
    frozen: {
      profile: harbor.id,
      page: frozenPage.url,
      canonical_action: action,
    },
    note: 'Zero reported reasoning tokens are recorded as returned. They are not treated as proof that the model did no reasoning.',
    runs: scored,
  }, null, 2)}\n`);
  console.log(JSON.stringify({ file, runs: scored }, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
