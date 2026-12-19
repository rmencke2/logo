'use strict';

const { runAssessment } = require('./pipeline');
const { loadRegistry, loadPrompt } = require('./promptRegistry');
const { validateWorkflows, validatePlans, interpretEvaluation } = require('./schemas');
const { checkReport } = require('./quality');
const { renderHtml } = require('./html');
const { completionCeilingUsd, roundUsd } = require('./pricing');
const { commercialTerms } = require('./finance');
const { researchOpportunity } = require('./research');
const { design } = require('./architecture');
const { planFor } = require('./plan');
const { validateProposals, fieldIndex } = require('./proposals');
const { investigatePriority } = require('./vendorResearch');
const { reconcileRecommendation, alignNarrative, narrativeConflicts, explainRecommendation } = require('./recommendation');
const { reviewRecommendations, applyAdvisory } = require('./advisoryReview');
const { writeCheckpoint, readCheckpoint, reusable, hash } = require('./checkpoints');
const { loadResearchFixture } = require('./researchFixture');
const { lookupStoredIntelligence, mergeResearch, needsLiveResearch } = require('../intelligence/lookup');
const {
  annotateOpportunity,
  buildIntelligencePacket,
  enrichAssessmentIntelligence,
  candidateSlugsFromPacket,
  applyMatchConstraints,
  assetsFor,
} = require('./intelligenceIntegration');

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
  for (const bundle of report.external_research || []) {
    for (const page of bundle.pages || []) {
      if (page.url) urls.add(page.url);
    }
  }
  return urls;
}

function labeled(prefix, value) {
  const text = String(value || '').trim().replace(new RegExp(`^(?:${prefix}):\\s*`, 'i'), '');
  return `- ${prefix}: ${text}`;
}

function titleFor(report, id) {
  const item = (report.opportunities || []).find((entry) => entry.id === id);
  if (!item) return id;
  if (item.kind && item.kind !== 'confirmed') return `Hypothesis, not a confirmed customer fact: ${item.title}`;
  return item.title;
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
    for (const fact of report.analysis.facts || []) lines.push(labeled('Fact', fact));
    for (const assumption of report.analysis.assumptions || []) lines.push(labeled('Assumption', assumption));
    for (const gap of report.analysis.gaps || []) lines.push(labeled('Missing', gap));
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
    lines.push(`### ${item.kind && item.kind !== 'confirmed' ? `Hypothesis, not a confirmed customer fact: ${item.title}` : item.title}`);
    lines.push('');
    const hypothesis = item.hypothesis || '';
    const labeled = /hypothesis, not a confirmed customer fact|did not confirm/i.test(hypothesis);
    lines.push(item.kind && item.kind !== 'confirmed' && !labeled ? `Hypothesis, not a confirmed customer fact: ${hypothesis}` : hypothesis);
    if (item.problem) lines.push(item.problem);
    if (item.proposal) lines.push(item.proposal);
    if (item.oversight) lines.push(item.oversight);
    lines.push('');
  }
  lines.push('## Recommendations');
  lines.push('');
  for (const design of report.designs) {
    lines.push(`### ${titleFor(report, design.opportunity_id)}`);
    lines.push('');
    lines.push(design.canonical?.next_action || `Recommended path: ${design.recommended || 'none'}.`);
    lines.push('');
  }
  appendOpportunityBriefs(lines, report);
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
    const path = graph.nodes.map((node) => `${node.role}: ${node.label}`).join(' → ');
    lines.push(path);
    lines.push('');
  }
  lines.push('## Financial model');
  lines.push('');
  lines.push('Figures below are computed by the deterministic finance module. They are capacity, not guaranteed cash savings.');
  lines.push('');
  for (const item of report.finance) {
    lines.push(`### ${titleFor(report, item.opportunity_id)}`);
    lines.push('');
    const terms = item.commercial;
    if (terms) {
      lines.push(`Gross monthly productivity value: ${terms.gross_monthly_productivity_usd == null ? 'unknown' : `$${terms.gross_monthly_productivity_usd}`}. This is capacity, not cash, and not a revenue forecast.`);
      const softwareLabel = terms.incremental_monthly_software_usd == null ? 'unknown' : `$${terms.incremental_monthly_software_usd}`;
      const softwareStatus = terms.price_status && terms.price_status !== 'unknown' ? ` (${terms.price_status})` : '';
      lines.push(`Monthly incremental software: ${softwareLabel}${softwareStatus}.`);
      lines.push(`One-time setup: ${terms.one_time_setup_usd == null ? 'unpublished' : `$${terms.one_time_setup_usd}`}.`);
      lines.push(`First-year investment: ${terms.first_year_investment_usd == null ? 'conditional until a published price is known' : `$${terms.first_year_investment_usd}`}.`);
      lines.push(`First-year modeled net productivity: ${terms.first_year_modeled_net_productivity_usd == null ? 'conditional' : `$${terms.first_year_modeled_net_productivity_usd}`}.`);
      lines.push(`Recurring break-even software cost: ${terms.recurring_break_even_monthly_usd == null ? 'unknown' : `$${terms.recurring_break_even_monthly_usd}`}.`);
      lines.push(`First-year break-even software cost: ${terms.first_year_break_even_monthly_usd == null ? 'unknown until setup is known' : `$${terms.first_year_break_even_monthly_usd}`}.`);
      lines.push(`Realizable cash savings: ${terms.realizable_cash_savings_usd == null ? 'not established' : `$${terms.realizable_cash_savings_usd}`}.`);
      lines.push(`Indicative payback: ${terms.payback_months == null ? 'not calculated' : `${terms.payback_months} months`}.`);
      if (item.commercial_at_budget) {
        lines.push(`If monthly software equals the stated budget of $${item.commercial_at_budget.incremental_monthly_software_usd}, first-year spend would be $${item.commercial_at_budget.first_year_investment_usd}. That is a planning assumption, not a vendor price.`);
      }
    }
    for (const pool of item.pools || []) {
      lines.push(`Weekly labor: ${pool.weekly_usd == null ? 'unknown' : `$${pool.weekly_usd}`}.`);
      for (const scenario of pool.scenarios || []) {
        lines.push(`- ${scenario.id}: assumed share ${scenario.share}, annual capacity $${scenario.annual_usd}, monthly $${scenario.monthly_usd}. Not measured savings.`);
      }
    }
    lines.push('');
  }
  lines.push('## Roadmap');
  lines.push('');
  for (const plan of report.plans) {
    lines.push(`### ${titleFor(report, plan.opportunity_id)}`);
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
  lines.push('## Customer actions');
  lines.push('');
  for (const record of report.recommendations || []) {
    lines.push(`- ${record.opportunity_id}: ${record.next_action}`);
  }
  lines.push('');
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
  for (const bundle of report.external_research || []) {
    for (const page of bundle.pages || []) {
      const price = page.published_price ? ` Published price seen on the page: ${page.published_price.quote}.` : '';
      lines.push(`- Fetched page for ${bundle.opportunity_id}: ${page.name || 'untitled'}. ${page.url} (${page.retrieved_at}). ${page.evidence_status}.${price}`);
    }
    const stackNames = (report.profile?.stack || []).map((item) => String(item.name || '').toLowerCase());
    for (const item of bundle.pricing || []) {
      const host = String(item.host || item.url || '').toLowerCase();
      const related = stackNames.some((name) => name.split(/\s+/).some((word) => word.length >= 4 && host.includes(word.replace(/[^a-z0-9]/g, ''))));
      const amount = item.price?.quote ? ` Parsed published text: ${item.price.quote}. Not a customer contract.` : ' No unit price was parsed.';
      const scope = related ? 'This host matches software named in the profile.' : 'This host is not the customer\'s current software, so the amount is not their price.';
      lines.push(`- Pricing investigation for ${bundle.opportunity_id}: ${item.status || item.failure || 'unknown'}. ${item.host || 'no host'}. ${item.url || 'no url'}.${amount} ${scope}`);
    }
    for (const item of bundle.rejected || []) lines.push(`- Research not used: ${item.reason || item.url || 'rejected'}`);
  }
  lines.push('');
  return lines.join('\n');
}

function appendOpportunityBriefs(lines, report) {
  const rows = report.intelligence?.rows || [];
  if (!rows.length) return;
  lines.push('## Opportunity briefs');
  lines.push('');
  for (const id of report.priority_ids || []) {
    const opportunity = (report.opportunities || []).find((item) => item.id === id);
    const row = rows.find((item) => item.opportunity_id === id);
    const design = (report.designs || []).find((item) => item.opportunity_id === id);
    const plan = (report.plans || []).find((item) => item.opportunity_id === id);
    const finance = (report.finance || []).find((item) => item.opportunity_id === id);
    const graph = (report.workflows || []).find((item) => item.id === id);
    if (!opportunity || !row) continue;
    lines.push(`### ${opportunity.kind && opportunity.kind !== 'confirmed' ? `Hypothesis, not a confirmed customer fact: ${opportunity.title}` : opportunity.title}`);
    lines.push('');
    const hypothesis = opportunity.hypothesis || opportunity.title;
    const labeled = /hypothesis, not a confirmed customer fact|did not confirm/i.test(hypothesis || '');
    const problem = opportunity.kind && opportunity.kind !== 'confirmed'
      ? (labeled ? hypothesis : `Hypothesis, not a confirmed customer fact: ${hypothesis}`)
      : (opportunity.problem || opportunity.hypothesis || 'The customer described this workflow.');
    lines.push(`Customer problem: ${problem}`);
    lines.push(`Recommended path: ${design?.canonical?.next_action || design?.recommended || 'No canonical recommendation yet.'}`);
    const alternatives = (row.match?.candidates || []).filter((item) => item.slug !== 'manual-process').slice(0, 4);
    if (alternatives.length) {
      lines.push('Suitability from stored evidence:');
      for (const item of alternatives) {
        const supported = (item.mandatory_supported || []).join(', ') || 'none verified';
        const unknown = (item.mandatory_unknown || []).join(', ') || 'none';
        const availability = item.availability === 'not_public' ? ' Not available for public use; do not send it customer data.' : '';
        lines.push(`- ${item.name}: ${item.recommendation}. Supported: ${supported}. Unknown: ${unknown}.${availability}`);
      }
    } else {
      lines.push('No stored product currently has documentation support for the mandatory capabilities.');
    }
    if ((row.match?.mandatory_gaps || []).length) {
      lines.push(`Mandatory capability gaps: ${row.match.mandatory_gaps.join(', ')}.`);
    }
    lines.push('Process safeguard: a person approves every post, send, refund, or ledger write.');
    const discovered = row.discovery?.discovered || [];
    if (discovered.length) {
      lines.push(`Candidates researched beyond the current stack: ${discovered.map((item) => item.name).join(', ')}. None is selected by listing status or enrichment depth.`);
      for (const item of discovered.filter((entry) => entry.availability === 'not_public')) {
        lines.push(`${item.name}: Not available for public use; do not send it customer data.`);
      }
    }
    if (graph?.current_process) lines.push(`Current process: ${graph.current_process}`);
    if (row.implementation_pattern) {
      lines.push(`Proposed process: ${(row.implementation_pattern.steps || []).join(' → ')}.`);
      lines.push(`Human approval: ${row.implementation_pattern.human_approval}`);
    }
    if (plan) {
      lines.push(`Implementation effort: ${plan.horizon_days} days, owned by ${plan.role}.`);
      lines.push('Implementation steps:');
      for (const step of plan.steps || []) lines.push(`- ${step}`);
    }
    lines.push('Permissions and safeguards: a person approves every post, send, refund, or ledger write. Forbidden actions stay off.');
    const terms = finance?.commercial;
    if (terms) {
      lines.push(`Costs: monthly software ${terms.incremental_monthly_software_usd == null ? 'unknown' : `$${terms.incremental_monthly_software_usd}`}; setup ${terms.one_time_setup_usd == null ? 'unpublished' : `$${terms.one_time_setup_usd}`}. Unknown prices stay unknown.`);
      lines.push(`Financial scenarios use deterministic capacity figures. Realizable cash savings: ${terms.realizable_cash_savings_usd == null ? 'not established' : `$${terms.realizable_cash_savings_usd}`}.`);
    }
    if (plan?.acceptance) {
      lines.push('Pilot success criteria:');
      for (const item of plan.acceptance) lines.push(`- ${item}`);
    }
    const next = String(design?.canonical?.next_action || 'Confirm the missing customer facts before buying software.');
    lines.push(`Immediate next action: ${next.split(' Why not the other paths:')[0]}`);
    for (const asset of assetsFor(row.implementation_pattern, report.profile)) {
      lines.push(`${asset.title}:`);
      if (asset.text) lines.push(asset.text);
      for (const item of asset.items || []) lines.push(`- ${item}`);
    }
    lines.push('');
  }
}

function profileNameFor(stage) {
  if (stage === 'independent-evaluator' || stage === 'advisory-review') return 'evaluation';
  return 'reasoning';
}

function loadStagePrompt(stage) {
  try {
    return loadPrompt(stage, 'v2');
  } catch (error) {
    if (error.code === 'ENOENT') return loadPrompt(stage);
    throw error;
  }
}

async function callStage(provider, stage, input, config) {
  const prompt = loadStagePrompt(stage);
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
    reasoning_effort: config?.stage_effort?.[stage] || config?.models?.[profileName]?.reasoning_effort,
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
  if (options.researchFixture) {
    try {
      loadResearchFixture(options.researchFixture);
    } catch (error) {
      report.generation_state = 'degraded';
      report.methodology.degraded_fallback = true;
      report.methodology.customer_deliverable = false;
      manifest.blocked = error.code || 'invalid_fixture';
      return { status: 'failed', publishable: false, live_validation: false, report, manifest, error: { code: error.code || 'invalid_fixture', message: error.message } };
    }
  }
  if (!provider || provider.name === 'deterministic') {
    report.generation_state = 'degraded';
    report.methodology.degraded_fallback = true;
    report.methodology.model_called = false;
    report.methodology.customer_deliverable = false;
    manifest.blocked = 'model_not_configured';
    return { status: 'complete', publishable: false, live_validation: false, report, manifest };
  }
  report.generation_state = 'running';
  report.methodology.customer_deliverable = false;

  const opportunityIds = report.priority_ids;
  const profilePacket = {
    profile: report.profile,
    priority_ids: report.priority_ids,
    opportunities: report.opportunities.map((item) => ({ id: item.id, title: item.title, hypothesis: item.hypothesis })),
    urls: [...knownUrls(report)],
    copyable_facts: [
      report.profile.business_model,
      ...(report.profile.goals || []),
      ...(report.profile.workflows || []).map((item) => item.statement),
      ...(report.profile.stack || []).map((item) => item.name),
    ].filter(Boolean),
    profile_fields: [...fieldIndex(report.profile)].map(([id, value]) => ({ id, value })),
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
      reasoning_effort: options.config?.stage_effort?.[stage] || options.config?.models?.[profileNameFor(stage)]?.reasoning_effort || null,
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
      if (!recorded && error.result) recordStage(stage, loadStagePrompt(stage), error.result, Date.now() - started);
      throw error;
    }
  }

  function refreshPacket() {
    profilePacket.priority_ids = report.priority_ids;
    profilePacket.opportunities = report.opportunities.map((item) => ({ id: item.id, title: item.title, hypothesis: item.hypothesis }));
    profilePacket.urls = [...knownUrls(report)];
    profilePacket.canonical = report.designs.map((item) => item.canonical).filter(Boolean);
    profilePacket.fetched_pages = (report.external_research || []).flatMap((bundle) => (bundle.pages || []).map((page) => ({
      opportunity_id: bundle.opportunity_id,
      name: page.name,
      url: page.url,
      evidence_status: page.evidence_status,
      suitable_for_recommendation: page.suitable_for_recommendation,
      excerpt: page.excerpt,
      published_price: page.published_price,
    })));
    profilePacket.finance = report.finance.map((item) => ({
      id: item.opportunity_id,
      weekly_usd: item.pools[0]?.weekly_usd ?? null,
      scenarios: item.pools[0]?.scenarios || [],
      commercial: item.commercial || null,
    }));
    profilePacket.intelligence = report.intelligence || null;
  }

  function adoptProposals(raw) {
    const proposals = validateProposals(raw, report.profile, report.opportunities);
    const prior = report.proposals || { accepted: [], rejected: [] };
    report.proposals = {
      accepted: [...prior.accepted, ...proposals.accepted],
      rejected: [...prior.rejected, ...proposals.rejected],
      stages: proposals.stages,
    };
    let prioritized = 0;
    for (const item of proposals.accepted) {
      if (item.status === 'merged') {
        const target = report.opportunities.find((opportunity) => opportunity.id === item.id);
        if (!target) continue;
        if (item.problem) target.problem = item.problem;
        if (item.proposal) target.proposal = item.proposal;
        target.classification = item.classification;
        continue;
      }
      const opportunity = {
        id: item.id,
        title: item.title,
        kind: item.classification,
        hypothesis: item.problem,
        problem: item.problem,
        proposal: item.proposal,
        oversight: 'A person approves the result.',
        human_gate: 'A person approves before anything is posted or sent.',
        systems: [],
        alternatives: [],
        search_terms: [],
        benefits: item.benefit ? [item.benefit] : [],
        assessment_specific: true,
        complexity: 'medium',
        classification: item.classification,
        implementation_status: item.implementation_status,
        finance_status: item.finance_status,
      };
      report.opportunities.push(opportunity);
      if (item.implementation_status === 'blocked' || item.classification === 'deferred') {
        item.status = item.implementation_status === 'blocked' ? 'accepted_blocked' : 'accepted_deferred';
        item.reason = item.implementation_block || 'Deferred. The business question stays open.';
        continue;
      }
      if (prioritized >= 1 || report.priority_ids.length >= 4) {
        item.status = 'accepted_not_prioritized';
        item.reason = 'Accepted, and kept off the priority list so the same labor pool is not counted twice.';
        continue;
      }
      report.priority_ids.push(item.id);
      const research = researchOpportunity(report.profile, opportunity);
      report.research.push(research);
      const designed = design(report.profile, opportunity, research);
      report.designs.push(designed);
      report.plans.push(planFor(report.profile, opportunity, designed, research));
      report.finance.push({
        opportunity_id: item.id,
        status: 'unassessed',
        conditional: false,
        guaranteed: false,
        pools: [],
        combined: null,
        payback_months: null,
        break_even_monthly_usd: null,
        setup: null,
        note: item.finance_status === 'insufficient_inputs'
          ? 'No separate hours or rate were stated, so this discovery does not add a second labor value.'
          : 'No separate hours or rate were stated, so this discovery does not add a second labor value.',
        hourly_rate_usd: null,
      });
      prioritized += 1;
    }
  }

  function attachCommercial(records) {
    for (const item of report.finance) {
      const annual = item.pools?.[0]?.scenarios?.find((scenario) => scenario.id === 'base')?.annual_usd ?? null;
      const record = records.find((entry) => entry.opportunity_id === item.opportunity_id);
      const price = record?.new_software?.[0]?.published_price;
      let monthly = null;
      let status = 'unknown';
      if (price?.status === 'published_on_page' && price.unit === 'month') {
        monthly = price.amount;
        status = 'published_on_page';
      } else if (price?.status === 'published_on_page' && price.unit === 'year') {
        monthly = roundUsd(price.amount / 12);
        status = 'published_on_page';
      } else if (price) status = 'published_unit_unclear';
      item.commercial = commercialTerms({
        annualCapacity: annual,
        monthlySoftware: monthly,
        setupCost: null,
        priceStatus: status,
      });
      item.commercial.internal_effort = 'not estimated';
      if (monthly == null && annual != null && report.profile.budget_monthly_usd != null) {
        item.commercial_at_budget = commercialTerms({
          annualCapacity: annual,
          monthlySoftware: report.profile.budget_monthly_usd,
          setupCost: 0,
          priceStatus: 'budget_assumption_not_a_vendor_price',
        });
      }
    }
  }

  function seal(publishable) {
    rollupCost(manifest);
    const used = new Map(manifest.stages.map((stage) => [stage.prompt, stage]));
    manifest.prompt_accounting = registry.map((item) => {
      const stage = used.get(item.id);
      let reason = 'not_called';
      if (stage) reason = 'executed';
      else if (item.id === 'repair' && manifest.repairs === 0) reason = 'not_needed';
      return { id: item.id, executed: Boolean(stage), version: stage?.prompt_version || item.version, reason };
    });
    manifest.outcome = publishable ? 'passed_gates' : 'rejected';
    report.run = manifest;
  }

  function stageKey(stage) {
    let promptSha = null;
    try { promptSha = loadStagePrompt(stage).sha256; } catch { promptSha = null; }
    return hash({ stage, prompt: promptSha, company: report.company_name, priority: report.priority_ids });
  }

  function remember(stage, output, validationStatus, extra = {}) {
    if (!options.checkpointDir) return;
    writeCheckpoint(options.checkpointDir, {
      assessment_id: report.company_name,
      stage,
      input_hash: stageKey(stage),
      prompt_version: extra.prompt_version || null,
      model: extra.model || null,
      evidence_version: extra.evidence_version || null,
      output,
      validation_status: validationStatus,
      cost_usd: extra.cost_usd ?? null,
      latency_ms: extra.latency_ms ?? null,
      dependency_ids: report.priority_ids,
    });
  }

  try {
    const resumeSavedAuthor = options.resumeFrom === 'report-author' && options.resumeSnapshot;
    const resumeAtWorkflow = (options.resumeFrom === 'workflow-architecture' || resumeSavedAuthor) && options.resumeSnapshot;
    let discovered = null;
    if (resumeAtWorkflow) {
      const promptShas = options.resumeSnapshot.prompt_shas || {};
      manifest.prompt_drift = [];
      for (const stage of ['business-analysis', 'opportunity-discovery']) {
        const drifted = Boolean(promptShas[stage] && promptShas[stage] !== loadStagePrompt(stage).sha256);
        if (drifted) manifest.prompt_drift.push(stage);
        if (options.checkpointDir && !drifted) {
          const existing = readCheckpoint(options.checkpointDir, stage);
          const expected = { assessment_id: report.company_name, input_hash: stageKey(stage), dependency_ids: report.priority_ids };
          if (existing && !reusable(existing, expected).ok) {
            const error = new Error(`Cannot resume ${stage}: ${reusable(existing, expected).reason}`);
            error.code = 'stale_checkpoint';
            throw error;
          }
          if (!existing) remember(stage, stage === 'business-analysis' ? options.resumeSnapshot.analysis : options.resumeSnapshot.proposals, 'passed');
        }
      }
      report.analysis = options.resumeSnapshot.analysis || null;
      report.proposals = options.resumeSnapshot.proposals || { accepted: [], rejected: [] };
      report.external_research = options.resumeSnapshot.external_research || [];
      if (Array.isArray(options.resumeSnapshot.priority_ids) && options.resumeSnapshot.priority_ids.length) {
        report.priority_ids.splice(0, report.priority_ids.length, ...options.resumeSnapshot.priority_ids);
      }
      if (Array.isArray(options.resumeSnapshot.opportunities) && options.resumeSnapshot.opportunities.length) {
        report.opportunities = options.resumeSnapshot.opportunities;
      }
      if (Array.isArray(options.resumeSnapshot.designs) && options.resumeSnapshot.designs.length) {
        report.designs = options.resumeSnapshot.designs;
      }
      if (Array.isArray(options.resumeSnapshot.finance) && options.resumeSnapshot.finance.length) {
        report.finance = options.resumeSnapshot.finance;
      }
      report.opportunities = (report.opportunities || []).map((item) => annotateOpportunity(item, report.profile));
      report.intelligence = options.resumeSnapshot.intelligence || buildIntelligencePacket(
        report.profile,
        report.priority_ids.map((id) => report.opportunities.find((item) => item.id === id)).filter(Boolean),
      );
      manifest.resumed = ['business-analysis', 'opportunity-discovery', 'external-research'];
      manifest.research_actions = [{
        action: 'external_research',
        ok: true,
        resumed: true,
        pages: report.external_research.reduce((sum, bundle) => sum + (bundle.pages || []).length, 0),
        billed: false,
      }];
    } else {
    report.generation_state = 'running';
    const analysis = await tracked('business-analysis', profilePacket);
    report.analysis = analysis;
    remember('business-analysis', analysis, 'passed');
    discovered = await tracked('opportunity-discovery', profilePacket);
    report.proposals = { accepted: [], rejected: [] };
    for (const item of discovered?.opportunities || []) {
      if (!item?.id || item.profile_facts || item.claims || item.relevance || item.objective) continue;
      const target = report.opportunities.find((opportunity) => opportunity.id === item.id);
      if (!target) {
        report.proposals.rejected.push({
          title: item.title || item.id,
          reasons: ['The id is not in this assessment and the proposal has no provenance.'],
        });
        continue;
      }
      if (item.problem) {
        const problem = String(item.problem);
        target.problem = target.kind && target.kind !== 'confirmed' && !/hypothesis|not a confirmed|did not confirm/i.test(problem)
          ? `Hypothesis, not a confirmed customer fact: ${problem}`
          : problem;
      }
      if (item.proposal) target.proposal = String(item.proposal);
      if (item.oversight) target.oversight = String(item.oversight);
    }
    adoptProposals((discovered?.opportunities || []).filter((item) => !item?.id || item.profile_facts || item.claims || item.relevance || item.objective));
    remember('opportunity-discovery', report.proposals, 'passed');
    report.opportunities = report.opportunities.map((item) => annotateOpportunity(item, report.profile));
    manifest.research_actions = [];
    report.generation_state = 'awaiting_research';
    if (options.researchFixture) {
      const startedResearch = Date.now();
      report.intelligence = buildIntelligencePacket(report.profile, report.priority_ids.map((id) => report.opportunities.find((item) => item.id === id)).filter(Boolean));
      report.external_research = loadResearchFixture(options.researchFixture);
      manifest.research_actions.push({
        action: 'external_research',
        ok: true,
        fixture: true,
        pages: report.external_research.reduce((sum, bundle) => sum + (bundle.pages || []).length, 0),
        latency_ms: Date.now() - startedResearch,
        billed: false,
      });
      remember('external-research', report.external_research, 'passed', {
        evidence_version: hash((report.external_research || []).map((bundle) => (bundle.pages || []).map((page) => page.url))),
        latency_ms: manifest.research_actions.at(-1)?.latency_ms || null,
      });
    } else if (options.live === true || options.vendorSearch || options.vendorFetch) {
      const targets = report.priority_ids
        .map((id) => report.opportunities.find((item) => item.id === id))
        .filter(Boolean);
      const startedResearch = Date.now();
      try {
        const timeoutMs = options.researchTimeoutMs || 20000;
        const enriched = await enrichAssessmentIntelligence(report.profile, targets, {
          assessmentId: options.assessmentId || report.profile.id || 'assessment',
          timeoutMs,
          allow_hosted: options.allow_hosted === true,
          maxNewProducts: 4,
        });
        report.intelligence = enriched.packet;
        report.intelligence_enrichment = enriched.enrichment;
        const annotatedTargets = targets.map((item) => {
          const row = (report.intelligence.rows || []).find((entry) => entry.opportunity_id === item.id);
          return { ...item, capability_questions: row?.capability_questions || [] };
        });
        const stored = lookupStoredIntelligence(report.profile, annotatedTargets, {
          adaptiveGaps: true,
          candidateSlugs: candidateSlugsFromPacket(report.intelligence),
        });
        const live = needsLiveResearch(stored)
          ? await investigatePriority(annotatedTargets, report.profile, {
            search: options.vendorSearch,
            fetchPage: options.vendorFetch,
          })
          : [];
        report.external_research = mergeResearch(stored, live);
        const outcomes = report.external_research.flatMap((bundle) => bundle.outcomes || []);
        manifest.research_actions.push({
          action: 'external_research',
          ok: true,
          pages: report.external_research.reduce((sum, bundle) => sum + (bundle.pages || []).length, 0),
          intelligence_reused: enriched.enrichment.reused,
          intelligence_researched: enriched.enrichment.researched,
          enrichment_latency_ms: enriched.enrichment.latency_ms,
          failures: outcomes.filter((item) => item.failure).reduce((counts, item) => {
            counts[item.failure] = (counts[item.failure] || 0) + 1;
            return counts;
          }, {}),
          latency_ms: Date.now() - startedResearch,
          billed: false,
        });
      } catch (error) {
        report.external_research = [];
        report.intelligence = buildIntelligencePacket(report.profile, targets);
        manifest.research_actions.push({ action: 'external_research', ok: false, reason: error.message, billed: false });
      }
      remember('external-research', report.external_research, 'passed', {
        evidence_version: hash((report.external_research || []).map((bundle) => (bundle.pages || []).map((page) => page.url))),
        latency_ms: manifest.research_actions.at(-1)?.latency_ms || null,
      });
    } else {
      report.intelligence = buildIntelligencePacket(report.profile, report.priority_ids.map((id) => report.opportunities.find((item) => item.id === id)).filter(Boolean));
      report.external_research = [];
      manifest.research_actions.push({ action: 'external_research', ok: true, skipped: 'not_live', billed: false });
    }
    }
    refreshPacket();
    const research = resumeAtWorkflow ? { recommendations: [] } : await tracked('research-synthesis', profilePacket);
    for (const note of research?.rejected || []) manifest.dropped.push(String(note));
    const blob = JSON.stringify(research || {});
    for (const match of blob.match(/https?:\/\/[^\s"']+/g) || []) {
      if (!knownUrls(report).has(match.replace(/[",.]+$/, ''))) manifest.dropped.push(match);
    }
    const retain = (report.profile.stack || []).map((item) => item.name);
    const records = report.designs.map((item) => {
      const proposal = (research?.recommendations || []).find((entry) => entry.opportunity_id === item.opportunity_id);
      const evidence = (report.external_research || []).find((entry) => entry.opportunity_id === item.opportunity_id);
      const opportunity = (report.opportunities || []).find((entry) => entry.id === item.opportunity_id);
      const packetRow = (report.intelligence?.rows || []).find((row) => row.opportunity_id === item.opportunity_id);
      item.mandatory_capabilities = opportunity?.mandatory_capabilities || item.mandatory_capabilities || [];
      item.candidate_names = [
        ...(packetRow?.discovery?.discovered || []).map((entry) => entry.name || entry.slug),
        ...(item.alternatives || []).map((entry) => entry.name || entry),
      ].filter(Boolean);
      const record = reconcileRecommendation(item, proposal, evidence, retain, report.profile);
      applyMatchConstraints(record, (report.intelligence?.rows || []).find((row) => row.opportunity_id === item.opportunity_id), report.profile);
      item.canonical = record;
      item.recommended = record.path;
      return record;
    });
    report.recommendations = records;
    const localReview = reviewRecommendations(report);
    let modelReview = [];
    if (options.resumeFrom === 'workflow-architecture') {
      manifest.dropped.push('advisory-review: skipped because the run resumed at workflow-architecture');
    } else try {
      const reviewed = await tracked('advisory-review', {
        profile: report.profile,
        recommendations: records.map((record) => ({
          opportunity_id: record.opportunity_id,
          path: record.path,
          next_action: record.next_action,
          new_software: record.new_software,
          comparison: record.comparison,
          unresolved: record.unresolved,
        })),
        fetched_pages: profilePacket.fetched_pages || [],
      });
      modelReview = Array.isArray(reviewed?.findings) ? reviewed.findings : [];
    } catch (error) {
      if (error.code === 'degraded_fallback' || error.code === 'cost_ceiling') throw error;
      modelReview = [];
      manifest.dropped.push(`advisory-review: ${error.message}`);
    }
    report.advisory_review = [...localReview, ...modelReview];
    applyAdvisory(records, report.advisory_review);
    for (const record of records) {
      if (record.advisory_changed) explainRecommendation(record, report.profile);
      applyMatchConstraints(record, (report.intelligence?.rows || []).find((row) => row.opportunity_id === record.opportunity_id), report.profile);
    }
    for (const design of report.designs) {
      const record = records.find((item) => item.opportunity_id === design.opportunity_id);
      if (!record) continue;
      design.canonical = record;
      design.recommended = record.path;
    }
    attachCommercial(records);
    refreshPacket();
    const savedWorkflowPayload = resumeSavedAuthor ? { workflows: options.resumeSnapshot.workflows || [] } : null;
    const savedPlanPayload = resumeSavedAuthor ? { plans: options.resumeSnapshot.plans || [] } : null;
    const savedWorkflowCheck = savedWorkflowPayload ? validateWorkflows(savedWorkflowPayload, { opportunityIds }) : { ok: false };
    const savedPlanCheck = savedPlanPayload ? validatePlans(savedPlanPayload, { opportunityIds }) : { ok: false };
    let workflowPayload = savedWorkflowCheck.ok && savedPlanCheck.ok ? savedWorkflowPayload : null;
    let planPayload = savedWorkflowCheck.ok && savedPlanCheck.ok ? savedPlanPayload : null;
    if (workflowPayload) {
      manifest.resumed = [...(manifest.resumed || []), 'workflow-architecture', 'implementation-roadmap'];
    } else {
      workflowPayload = await tracked('workflow-architecture', profilePacket);
      planPayload = await tracked('implementation-roadmap', profilePacket);
    }
    let workflowCheck = validateWorkflows(workflowPayload, { opportunityIds });
    let planCheck = validatePlans(planPayload, { opportunityIds });
    while ((!workflowCheck.ok || !planCheck.ok) && manifest.repairs < maxRepairs) {
      report.generation_state = 'repair_required';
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
      report.workflow_attempt = workflowPayload || null;
      report.generation_state = 'failed_validation';
      report.methodology.model_called = true;
      report.methodology.degraded_fallback = true;
      report.methodology.customer_deliverable = false;
      const opener = 'Generated by the assessment engine from the structured profile. No model API was called. No vendor price was verified. Figures are planning math, not a quotation.';
      const replacement = `Diagnostic draft. Generation state: failed_validation. ${manifest.blocked.join(' ')} The premium narrative was not written. This is not a customer deliverable.`;
      if (String(report.markdown || '').includes(opener)) report.markdown = report.markdown.replace(opener, replacement);
      report.summary = replacement;
      report.recovery = {
        entitlement_retained: true,
        duplicate_payment_required: false,
        resume_from: 'workflow-architecture',
        note: 'A failed premium generation keeps the assessment credit. Resume reruns the failed stage. It does not request a second payment. Live billing is not active.',
      };
      remember('workflow-architecture', workflowPayload, 'failed', { latency_ms: null });
      seal(false);
      manifest.outcome = 'failed_validation';
      report.run = manifest;
      return { status: 'complete', publishable: false, live_validation: manifest.live_validation === true, report, manifest };
    }
    const prose = alignNarrative(
      await tracked('report-author', { ...profilePacket, workflows: workflowCheck.workflows }),
      report.recommendations || [],
    );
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
    const conflicts = narrativeConflicts(report.markdown, report.recommendations || []);
    manifest.recommendation_conflicts = conflicts;
    const quality = checkReport(report, { renderedText: renderHtml(report) });
    if (conflicts.length) {
      quality.acceptable = false;
      quality.failures.push(...conflicts);
    }
    report.generation_state = 'ready_for_evaluation';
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
    report.generation_state = publishable ? 'approved' : 'rejected';
    report.methodology.customer_deliverable = publishable;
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
    report.generation_state = 'degraded';
    report.methodology.customer_deliverable = false;
    manifest.blocked = error.code || error.message;
    manifest.live_validation = options.live === true && called;
    seal(false);
    return { status: 'failed', publishable: false, live_validation: manifest.live_validation === true, report, manifest, error: { code: error.code || 'failed', message: error.message } };
  }
}

module.exports = { runPremiumAssessment, composeMarkdown, labelUnknownPrices };
