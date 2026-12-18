'use strict';

const { harbor, northline } = require('../services/assessmentEngine/fixtures');
const { modelStatus, traceGeneration, releaseDecision } = require('../services/assessmentEngine/harness');

const traces = [harbor, northline].map((input) => traceGeneration(input));
const model = modelStatus();
const decision = releaseDecision({ traces, model, rubric: null });

console.log(JSON.stringify({
  approved: decision.approved,
  blockers: decision.blockers,
  model: {
    status: model.status,
    provider: model.provider,
    configured_model: model.configured_model,
    spend_approved: model.spend_approved,
    key_names_present: model.key_names_present,
    prompt_versions: model.prompt_versions,
  },
  traces: traces.map((trace) => ({
    company: trace.company,
    pipeline_status: trace.pipeline_status,
    provider: trace.provider,
    model: trace.model,
    prompt_version: trace.prompt_version,
    model_called: trace.model_called,
    stages: trace.stages,
    research_requests: trace.research_requests,
    tokens: trace.tokens,
    cost_usd: trace.cost_usd,
    latency_ms: trace.latency_ms,
    retries: trace.retries,
    fallback: trace.fallback,
    publishable: trace.publishable,
    quality_codes: trace.quality_codes,
    parity_codes: trace.parity_codes,
    pdf_written: trace.pdf_written,
  })),
}, null, 2));

if (!decision.approved) {
  console.error('release blocked');
  process.exit(1);
}
console.log('release approved');
