'use strict';

const { loadConfig } = require('./config');
const { runAssessment } = require('./pipeline');
const { renderHtml } = require('./html');
const { assertPublishable, checkRenderedParity } = require('./quality');

const KEY_NAMES = [
  'OPENAI_API_KEY',
  'ANTHROPIC_API_KEY',
  'XAI_API_KEY',
  'GEMINI_API_KEY',
  'GOOGLE_API_KEY',
  'ASSESSMENT_MODEL_API_KEY',
];

function modelStatus(env = process.env) {
  const config = loadConfig(env);
  const keyNamesPresent = KEY_NAMES.filter((name) => env[name]);
  const provider = config.models.reasoning.provider;
  const configured = keyNamesPresent.length > 0 && provider !== 'deterministic' && config.allow_model_spend;
  return {
    status: configured ? 'configured' : 'unconfigured',
    provider,
    configured_model: config.models.reasoning.model,
    spend_approved: config.allow_model_spend,
    key_names_present: keyNamesPresent,
    prompt_versions: [],
    reason: configured ? null : 'No model provider, approved spend, and credential are configured together. Live model evaluation was not run.',
  };
}

function traceGeneration(input, options = {}) {
  const started = Date.now();
  const job = runAssessment(input, options);
  const report = job.report || {};
  const rendered = job.status === 'complete' ? renderHtml(report) : '';
  let publishable = false;
  let quality = null;
  if (job.status === 'complete') {
    try {
      assertPublishable(report, { renderedText: rendered });
      publishable = true;
    } catch (error) {
      quality = error.quality || null;
    }
  }
  const parity = job.status === 'complete' ? checkRenderedParity(report, rendered) : { ok: false, failures: [{ code: 'not_rendered' }] };
  return {
    company: report.company_name || input.company_name || input.id || 'unknown',
    pipeline_status: job.status,
    stages: Object.keys(job.completed || {}),
    provider: 'deterministic',
    model: null,
    prompt_version: null,
    model_called: report.methodology?.model_called === true,
    research_requests: job.performance?.research_requests ?? job.research_requests ?? 0,
    tokens: { input: 0, output: 0 },
    cost_usd: job.performance?.cost_usd ?? job.cost_usd ?? 0,
    latency_ms: Date.now() - started,
    retries: job.performance?.retries ?? 0,
    fallback: report.methodology?.model_called !== true,
    publishable,
    quality_codes: [...new Set((quality?.failures || []).map((item) => item.code))],
    parity_ok: parity.ok,
    parity_codes: parity.failures.map((item) => item.code),
    pdf_written: false,
  };
}

function releaseDecision({ traces = [], model = null, rubric = null } = {}) {
  const blockers = [];
  if (!model || model.status !== 'configured') {
    blockers.push({ code: 'model_evaluation_unconfigured', detail: model?.reason || 'model evaluation was not run' });
  }
  if (!traces.length) blockers.push({ code: 'no_generation_trace', detail: 'no pipeline run was evaluated' });
  for (const trace of traces) {
    if (trace.fallback || trace.model_called !== true) blockers.push({ code: 'degraded_fallback', detail: trace.company });
    if (!trace.publishable) blockers.push({ code: 'not_publishable', detail: trace.company });
    if (!trace.parity_ok) blockers.push({ code: 'render_parity', detail: trace.company });
    if (!trace.prompt_version) blockers.push({ code: 'prompt_unversioned', detail: trace.company });
  }
  if (!rubric || rubric.independent !== true) blockers.push({ code: 'independent_review_missing', detail: 'the author is not an independent reviewer' });
  else if ((rubric.critical || []).length) blockers.push({ code: 'critical_failure', detail: rubric.critical.join(', ') });
  else if (!(Number(rubric.total) >= 85)) blockers.push({ code: 'below_bar', detail: String(rubric.total) });
  return { approved: blockers.length === 0, blockers };
}

module.exports = { modelStatus, traceGeneration, releaseDecision, KEY_NAMES };
