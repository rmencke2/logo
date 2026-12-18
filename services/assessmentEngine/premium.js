'use strict';

const { runAssessment } = require('./pipeline');
const { loadRegistry, loadPrompt } = require('./promptRegistry');
const { validateWorkflows, validatePlans, interpretEvaluation } = require('./schemas');
const { checkReport } = require('./quality');
const { completionCeilingUsd, roundUsd } = require('./pricing');

const INPUT_ALLOWANCE_USD = 0.25;

function knownUrls(report) {
  const urls = new Set();
  for (const bundle of report.research || []) {
    for (const vendor of bundle.vendors || []) {
      for (const claim of vendor.claims || []) {
        if (claim.url) urls.add(claim.url);
      }
      if (vendor.docs_url) urls.add(vendor.docs_url);
    }
  }
  return urls;
}

function labelUnknownPrices(report, dropped) {
  for (const bundle of report.research || []) {
    for (const vendor of bundle.vendors || []) {
      if (vendor.price != null) {
        dropped.push(`ignored unverified price on ${vendor.slug}`);
        vendor.price = null;
      }
      if (!vendor.pricing_scenario) {
        vendor.pricing_scenario = {
          status: 'unknown',
          low_usd: null,
          high_usd: null,
          note: 'No public price was verified in this run.',
        };
      }
    }
  }
}

function composeMarkdown(report, prose) {
  const lines = [];
  lines.push(`# Influzer AI Business Assessment — ${report.company_name}`);
  lines.push('');
  lines.push('## Executive overview');
  lines.push('');
  lines.push(prose.executive || report.summary);
  lines.push('');
  if (report.analysis) {
    lines.push('## Business context');
    lines.push('');
    for (const fact of report.analysis.facts || []) lines.push(`- Fact: ${fact}`);
    for (const assumption of report.analysis.assumptions || []) lines.push(`- Assumption: ${assumption}`);
    for (const gap of report.analysis.gaps || []) lines.push(`- Missing: ${gap}`);
    lines.push('');
  }
  if (prose.context) {
    lines.push(prose.context);
    lines.push('');
  }
  lines.push('## Readiness');
  lines.push('');
  if (report.readiness.blocker) lines.push(`Blocker: ${report.readiness.blocker}`);
  lines.push('');
  for (const [key, value] of Object.entries(report.readiness.dimensions)) {
    lines.push(`- ${key}: ${value == null ? 'unassessed' : `${value} of 3`}`);
  }
  lines.push('');
  lines.push('## Opportunities');
  lines.push('');
  for (const item of report.opportunities) {
    lines.push(`### ${item.title}`);
    lines.push('');
    lines.push(item.hypothesis || '');
    if (item.problem) lines.push(item.problem);
    if (item.proposal) lines.push(item.proposal);
    if (item.oversight) lines.push(item.oversight);
    lines.push('');
  }
  lines.push('## Recommendations');
  lines.push('');
  for (const design of report.designs) {
    lines.push(`### ${design.opportunity_id}`);
    lines.push('');
    lines.push(`Recommended path: ${design.recommended || 'none'}.`);
    lines.push('');
  }
  lines.push('## Workflow');
  lines.push('');
  lines.push(prose.workflow || '');
  lines.push('');
  for (const graph of report.workflows || []) {
    lines.push(`### ${graph.id}`);
    lines.push('');
    if (graph.current_process) lines.push(String(graph.current_process));
    if (graph.bottleneck) lines.push(`Bottleneck: ${graph.bottleneck}`);
    if (graph.metrics) lines.push(`Metrics: ${graph.metrics}`);
    lines.push('');
    for (const node of graph.nodes) lines.push(`- ${node.role}: ${node.label}`);
    lines.push('');
  }
  lines.push('## Financial model');
  lines.push('');
  lines.push('Figures below are computed by the deterministic finance module. They are capacity, not guaranteed cash savings.');
  lines.push('');
  for (const item of report.finance) {
    lines.push(`### ${item.opportunity_id}`);
    lines.push('');
    for (const pool of item.pools || []) {
      lines.push(`Weekly labor: ${pool.weekly_usd == null ? 'unknown' : `$${pool.weekly_usd}`}.`);
      for (const scenario of pool.scenarios || []) {
        lines.push(`- ${scenario.id}: share ${scenario.share}, annual $${scenario.annual_usd}`);
      }
    }
    lines.push('');
  }
  lines.push('## Roadmap');
  lines.push('');
  for (const plan of report.plans) {
    lines.push(`### ${plan.opportunity_id}`);
    lines.push('');
    lines.push(`Role: ${plan.role}. Horizon: ${plan.horizon_days} days.`);
    lines.push('');
  }
  lines.push('## Implementation playbook');
  lines.push('');
  lines.push(prose.playbook || '');
  lines.push('');
  for (const plan of report.plans) {
    for (const step of plan.steps) lines.push(`- ${step}`);
    lines.push('');
  }
  lines.push('## Security and privacy');
  lines.push('');
  lines.push(prose.security || 'A person approves every restricted action. Forbidden actions stay off.');
  lines.push('');
  if (prose.technology) {
    lines.push('## Technology');
    lines.push('');
    lines.push(prose.technology);
    lines.push('');
  }
  if (prose.metrics) {
    lines.push('## Success metrics');
    lines.push('');
    lines.push(prose.metrics);
    lines.push('');
  }
  if (prose.assumptions) {
    lines.push('## Assumptions');
    lines.push('');
    lines.push(prose.assumptions);
    lines.push('');
  }
  lines.push('## Sources');
  lines.push('');
  for (const bundle of report.research) {
    for (const vendor of bundle.vendors || []) {
      for (const claim of vendor.claims || []) {
        lines.push(`- ${vendor.slug}: ${claim.state}. ${claim.url} (${claim.retrieved_at}).`);
      }
      const catalog = vendor.business_catalog;
      if (catalog) {
        lines.push(`- ${vendor.slug} business catalog: ${catalog.service}. ${catalog.official || 'official status unstated'}. ${catalog.readiness || 'readiness unstated'}. Auth: ${catalog.auth || 'unstated'}. ${catalog.docs_url || 'No documentation URL in the catalog.'} Source: ${catalog.source}.`);
      }
    }
  }
  lines.push('');
  return lines.join('\n');
}

function profileNameFor(stage) {
  return stage === 'independent-evaluator' ? 'evaluation' : 'reasoning';
}

async function callStage(provider, stage, input, config) {
  const prompt = loadPrompt(stage);
  const profileName = profileNameFor(stage);
  const model = config?.models?.[profileName]?.model || null;
  const started = Date.now();
  const result = await provider.complete({
    profile: profileName,
    system: `id: ${prompt.id}\nversion: ${prompt.version}\nsha256: ${prompt.sha256}\n\n${prompt.text}`,
    input,
    model,
    max_tokens: config?.models?.[profileName]?.max_tokens,
    timeout_ms: config?.models?.[profileName]?.timeout_ms,
    reasoning_effort: config?.models?.[profileName]?.reasoning_effort,
  });
  return {
    prompt,
    result,
    latency_ms: Date.now() - started,
  };
}

function rollupCost(manifest) {
  const stages = manifest.stages;
  manifest.tokens = stages.reduce((tokens, stage) => ({
    input: tokens.input + (stage.input_tokens || 0),
    output: tokens.output + (stage.output_tokens || 0),
    cached_input: tokens.cached_input + (stage.cached_input_tokens || 0),
    cache_write: tokens.cache_write + (stage.cache_write_tokens || 0),
    reasoning: tokens.reasoning + (stage.reasoning_tokens || 0),
  }), { input: 0, output: 0, cached_input: 0, cache_write: 0, reasoning: 0 });
  if (!stages.length) return;
  const missing = stages.some((stage) => stage.cost_usd == null);
  manifest.cost_usd = missing ? null : roundUsd(stages.reduce((sum, stage) => sum + stage.cost_usd, 0));
  if (missing) manifest.cost_status = 'unknown';
  else if (stages.some((stage) => stage.cost_status === 'partial_unknown' || stage.unmetered_attempts > 0)) manifest.cost_status = 'partial_unknown';
  else if (stages.some((stage) => stage.cost_status === 'usage_inconsistent')) manifest.cost_status = 'usage_inconsistent';
  else manifest.cost_status = 'configured_rate';
}

async function runPremiumAssessment(input, options = {}) {
  const provider = options.provider;
  const maxRepairs = options.maxRepairs == null ? 2 : options.maxRepairs;
  const base = runAssessment(input, { provider: options.deterministicProvider, config: options.config });
  if (base.status !== 'complete') return { status: 'failed', live_validation: false, report: null, error: base.error };
  const report = base.report;
  const registry = loadRegistry();
  const manifest = {
    company: report.company_name,
    live_validation: false,
    prompts: registry.map((item) => ({ id: item.id, version: item.version, sha256: item.sha256 })),
    stages: [],
    repairs: 0,
    dropped: [],
    tokens: { input: 0, output: 0, cached_input: 0, cache_write: 0, reasoning: 0 },
    cost_usd: null,
    cost_status: 'unknown',
  };
  if (!provider || provider.name === 'deterministic') {
    report.methodology.degraded_fallback = true;
    report.methodology.model_called = false;
    manifest.blocked = 'model_not_configured';
    return { status: 'complete', publishable: false, live_validation: false, report, manifest };
  }

  const opportunityIds = report.priority_ids;
  const profilePacket = {
    profile: report.profile,
    priority_ids: report.priority_ids,
    opportunities: report.opportunities.map((item) => ({ id: item.id, title: item.title, hypothesis: item.hypothesis })),
    urls: [...knownUrls(report)],
    finance: report.finance.map((item) => ({
      id: item.opportunity_id,
      weekly_usd: item.pools[0]?.weekly_usd ?? null,
      scenarios: item.pools[0]?.scenarios || [],
    })),
  };

  function recordStage(stage, prompt, result, latency) {
    manifest.stages.push({
      stage,
      prompt: prompt.id,
      prompt_version: prompt.version,
      prompt_sha256: prompt.sha256,
      model: result.model || null,
      request_id: result.request_id || null,
      request_ids: result.request_ids || [],
      used: result.used === true,
      attempts: result.attempts || 1,
      unmetered_attempts: result.unmetered_attempts || 0,
      input_tokens: result.input_tokens || 0,
      cached_input_tokens: result.cached_input_tokens || 0,
      cache_write_tokens: result.cache_write_tokens || 0,
      output_tokens: result.output_tokens || 0,
      reasoning_tokens: result.reasoning_tokens || 0,
      long_context: result.long_context === true,
      rate_id: result.rate_id || null,
      cost_usd: result.cost_usd,
      cost_status: result.cost_status || 'unknown',
      latency_ms: latency,
    });
    rollupCost(manifest);
  }

  function assertRoom(stage) {
    if (options.maxCostUsd == null) return;
    const profileName = profileNameFor(stage);
    const model = options.config?.models?.[profileName]?.model;
    const maxTokens = options.config?.models?.[profileName]?.max_tokens;
    const outputCap = completionCeilingUsd(model, maxTokens);
    if (outputCap == null) return;
    const spent = manifest.stages.reduce((sum, item) => sum + (item.cost_usd || 0), 0);
    if (spent + outputCap + INPUT_ALLOWANCE_USD > options.maxCostUsd) {
      const error = new Error('Assessment cost ceiling reached');
      error.code = 'cost_ceiling';
      throw error;
    }
  }

  async function tracked(stage, packet) {
    assertRoom(stage);
    const started = Date.now();
    let recorded = false;
    try {
      const call = await callStage(provider, stage, packet, options.config);
      recordStage(stage, call.prompt, call.result, call.latency_ms);
      recorded = true;
      if (call.result.used !== true) {
        const error = new Error(`${stage} did not use a model`);
        error.code = 'degraded_fallback';
        throw error;
      }
      return call.result.json;
    } catch (error) {
      if (!recorded && error.result) recordStage(stage, loadPrompt(stage), error.result, Date.now() - started);
      throw error;
    }
  }

  function seal(publishable) {
    rollupCost(manifest);
    manifest.outcome = publishable ? 'passed_gates' : 'rejected';
    report.run = manifest;
  }

  try {
    const analysis = await tracked('business-analysis', profilePacket);
    report.analysis = analysis;
    const research = await tracked('research-synthesis', profilePacket);
    for (const note of research?.rejected || []) manifest.dropped.push(String(note));
    const blob = JSON.stringify(research || {});
    for (const match of blob.match(/https?:\/\/[^\s"']+/g) || []) {
      if (!knownUrls(report).has(match.replace(/[",.]+$/, ''))) manifest.dropped.push(match);
    }
    const discovered = await tracked('opportunity-discovery', profilePacket);
    for (const item of discovered?.opportunities || []) {
      const target = report.opportunities.find((opportunity) => opportunity.id === item.id);
      if (!target) continue;
      if (item.problem) target.problem = String(item.problem);
      if (item.proposal) target.proposal = String(item.proposal);
      if (item.oversight) target.oversight = String(item.oversight);
    }
    let workflowPayload = await tracked('workflow-architecture', profilePacket);
    let planPayload = await tracked('implementation-roadmap', profilePacket);
    let workflowCheck = validateWorkflows(workflowPayload, { opportunityIds });
    let planCheck = validatePlans(planPayload, { opportunityIds });
    while ((!workflowCheck.ok || !planCheck.ok) && manifest.repairs < maxRepairs) {
      manifest.repairs += 1;
      const repaired = await tracked('repair', {
        ...profilePacket,
        failures: [...workflowCheck.failures, ...planCheck.failures],
      });
      workflowPayload = repaired;
      planPayload = repaired;
      workflowCheck = validateWorkflows(workflowPayload, { opportunityIds });
      planCheck = validatePlans(planPayload, { opportunityIds });
    }
    if (!workflowCheck.ok || !planCheck.ok) {
      manifest.blocked = [...workflowCheck.failures, ...planCheck.failures];
      manifest.live_validation = options.live === true;
      report.methodology.model_called = true;
      report.methodology.degraded_fallback = true;
      seal(false);
      return { status: 'complete', publishable: false, live_validation: manifest.live_validation === true, report, manifest };
    }
    const prose = await tracked('report-author', { ...profilePacket, workflows: workflowCheck.workflows });
    report.workflows = workflowCheck.workflows;
    for (const plan of report.plans) {
      const replacement = planCheck.plans.find((item) => item.opportunity_id === plan.opportunity_id);
      if (replacement) {
        plan.steps = replacement.steps;
        plan.role = replacement.role || plan.role;
        plan.horizon_days = replacement.horizon_days || plan.horizon_days;
      }
    }
    labelUnknownPrices(report, manifest.dropped);
    report.markdown = composeMarkdown(report, prose);
    report.summary = prose.executive || report.summary;
    report.methodology.model_called = true;
    report.methodology.degraded_fallback = false;
    report.methodology.prompts = manifest.prompts;
    const quality = checkReport(report);
    const evaluationJson = await tracked('independent-evaluator', {
      profile: report.profile,
      markdown: report.markdown,
      finance: profilePacket.finance,
      workflows: report.workflows,
    });
    const evaluation = interpretEvaluation(evaluationJson);
    manifest.evaluation = evaluation;
    manifest.live_validation = options.live === true;
    const publishable = quality.acceptable && evaluation.ok;
    manifest.quality_failures = quality.failures.map((item) => item.code);
    seal(publishable);
    return {
      status: 'complete',
      publishable,
      live_validation: manifest.live_validation === true,
      report,
      manifest,
      quality,
    };
  } catch (error) {
    const called = manifest.stages.some((stage) => stage.used === true);
    report.methodology.model_called = called;
    report.methodology.degraded_fallback = true;
    manifest.blocked = error.code || error.message;
    manifest.live_validation = options.live === true && called;
    seal(false);
    return { status: 'failed', publishable: false, live_validation: manifest.live_validation === true, report, manifest, error: { code: error.code || 'failed', message: error.message } };
  }
}

module.exports = { runPremiumAssessment, composeMarkdown, labelUnknownPrices };
