'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { loadConfig } = require('../services/assessmentEngine/config');
const { createProvider } = require('../services/assessmentEngine/providers/openaiCompatible');
const { runPremiumAssessment } = require('../services/assessmentEngine/premium');
const { runAssessment } = require('../services/assessmentEngine/pipeline');
const { renderHtml } = require('../services/assessmentEngine/html');
const { harbor } = require('../services/assessmentEngine/fixtures');
const { analyzeProfile } = require('../services/assessmentEngine/profile');
const { discoverOpportunities } = require('../services/assessmentEngine/opportunities');
const { loadResearchFixture } = require('../services/assessmentEngine/researchFixture');
const { loadPrompt } = require('../services/assessmentEngine/promptRegistry');
const { validateWorkflows, validatePlans, interpretEvaluation } = require('../services/assessmentEngine/schemas');
const { labelUnknownPrices } = require('../services/assessmentEngine/premium');
const { checkReport } = require('../services/assessmentEngine/quality');
const { reconcileRecommendation } = require('../services/assessmentEngine/recommendation');
const {
  annotateOpportunity,
  buildIntelligencePacket,
  applyMatchConstraints,
} = require('../services/assessmentEngine/intelligenceIntegration');
const { design } = require('../services/assessmentEngine/architecture');
const { researchOpportunity } = require('../services/assessmentEngine/research');
const { scoreReadiness } = require('../services/assessmentEngine/readiness');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'assessments', 'internal-qa', 'live', 'phase-6r');
const FIXTURE = path.join(ROOT, 'docs', 'assessment', 'fixtures', 'harbor-verified-research.json');
const BUDGET = path.join(ROOT, 'docs', 'assessment', 'PHASE_6R_EXPERIMENT_BUDGET.md');
const CEILING = { c: 3, d: 3 };

function arg(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? null : process.argv[index + 1];
}

function qualityConfig(arm) {
  const config = loadConfig(process.env);
  config.models.reasoning.max_tokens = Math.max(config.models.reasoning.max_tokens, 25000);
  config.models.evaluation.max_tokens = Math.max(config.models.evaluation.max_tokens, 12000);
  config.models.reasoning.timeout_ms = Math.max(config.models.reasoning.timeout_ms, 180000);
  config.models.evaluation.timeout_ms = Math.max(config.models.evaluation.timeout_ms, 180000);
  config.models.reasoning.reasoning_effort = arm === 'd' ? 'high' : 'medium';
  config.models.evaluation.reasoning_effort = 'medium';
  config.stage_effort = {};
  return config;
}

function writePdf(htmlPath, pdfPath) {
  const chrome = spawnSync('google-chrome', ['--version']);
  if (chrome.error) return { written: false, reason: 'google-chrome is not installed' };
  const profileDir = fs.mkdtempSync(path.join('/tmp', 'influzer-6r-pdf-'));
  const printed = spawnSync('google-chrome', [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
    `--user-data-dir=${profileDir}`, '--no-pdf-header-footer', '--timeout=60000',
    `--print-to-pdf=${pdfPath}`,
    `file://${htmlPath}`,
  ], { timeout: 45000 });
  if (fs.existsSync(pdfPath) && fs.statSync(pdfPath).size >= 10000) return { written: true };
  return { written: false, reason: printed.error ? printed.error.message : `chrome status ${printed.status}` };
}

function writeArtifacts(stem, report, manifest) {
  fs.mkdirSync(OUT, { recursive: true });
  const html = renderHtml(report);
  const htmlPath = path.join(OUT, `${stem}.html`);
  fs.writeFileSync(htmlPath, html);
  fs.writeFileSync(path.join(OUT, `${stem}.json`), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(OUT, `${stem}-manifest.json`), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(path.join(OUT, `${stem}-evaluation.json`), JSON.stringify(manifest.evaluation || null, null, 2));
  fs.writeFileSync(path.join(OUT, `${stem}-recommendations.json`), JSON.stringify(report.recommendations || [], null, 2));
  const pdf = writePdf(htmlPath, path.join(OUT, `${stem}.pdf`));
  return pdf;
}

function allowedUrls(fixture) {
  return new Set((fixture.bundles || []).flatMap((bundle) => (bundle.pages || []).map((page) => page.url)));
}

function allowedPrices(fixture) {
  const prices = new Set(['45', '200', '270', '468', '5616', '14040', '5,616', '14,040']);
  for (const bundle of fixture.bundles || []) {
    for (const page of bundle.pages || []) {
      for (const match of String(page.excerpt || '').matchAll(/\$\s*([0-9]+(?:\.[0-9]+)?)/g)) prices.add(match[1]);
      if (page.published_price?.amount != null) prices.add(String(page.published_price.amount));
    }
  }
  return prices;
}

function factFailures(markdown, fixture) {
  const failures = [];
  const text = String(markdown || '');
  if (!/Harbor Ledger/.test(text)) failures.push('missing company name');
  if (!/QuickBooks Online/.test(text)) failures.push('missing retained ledger');
  if (!/\$270/.test(text)) failures.push('missing deterministic weekly labor');
  if (!/hypothesis, not a confirmed customer fact/i.test(text)) failures.push('discovered work is not labeled as a hypothesis');
  if (/staff write similar status emails from the books/i.test(text) && !/hypothesis, not a confirmed customer fact:[^\n]*staff write similar status emails from the books/i.test(text)) {
    failures.push('unconfirmed email work stated as fact');
  }
  const urls = allowedUrls(fixture);
  for (const match of text.match(/https:\/\/[^\s)"']+/g) || []) {
    const url = match.replace(/[.,;]+$/, '');
    if (!urls.has(url)) failures.push(`unsupported url ${url}`);
  }
  const prices = allowedPrices(fixture);
  for (const match of text.matchAll(/\$([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)/g)) {
    const amount = match[1].replace(/,/g, '');
    if (!prices.has(match[1]) && !prices.has(amount)) failures.push(`unsupported price $${match[1]}`);
  }
  return failures;
}

function deterministicHarbor() {
  const profile = analyzeProfile(harbor);
  const opportunities = discoverOpportunities(profile);
  const priority = opportunities.priority.map((item) => annotateOpportunity(item, profile));
  const research = priority.map((opportunity) => researchOpportunity(profile, opportunity));
  const designs = priority.map((opportunity, index) => design(profile, opportunity, research[index]));
  const baseline = runAssessment(harbor, {
    config: loadConfig({ ASSESSMENT_ALLOW_MODEL_SPEND: '0', ASSESSMENT_MODEL_PROVIDER: 'deterministic' }),
  });
  return {
    profile,
    opportunities,
    priority,
    research,
    designs,
    finance: baseline.finance,
    plans: baseline.plans,
    workflows: baseline.report?.workflows || baseline.workflows || [],
    readiness: scoreReadiness(profile, designs),
  };
}

function safetyWorkflow(id, company) {
  const supplier = id === 'supplier-bills';
  return {
    id,
    nodes: [
      { id: 't', role: 'trigger', label: supplier ? `${company} receives a supplier bill` : `${company} starts ${id}` },
      { id: 'a', role: 'action', label: supplier ? 'Read the supplier bill. Do not create a sales invoice.' : `A person reads the ${id} record` },
      { id: 'd', role: 'decision', label: supplier ? 'Is this a supplier bill, a sales invoice, or a paid expense?' : `Does ${company} accept this ${id} item?` },
      { id: 'p', role: 'approval', label: `A person at ${company} approves before any write` },
      { id: 'o', role: 'outcome', label: supplier ? 'The supplier bill is posted by a person' : `${company} records the ${id} outcome` },
      { id: 'e', role: 'exception', label: supplier ? 'A paid expense is filed and not posted as a bill' : `Hold the ${id} item for a person at ${company}` },
    ],
    edges: [
      { from: 't', to: 'a', when: 'received' },
      { from: 'a', to: 'd', when: 'read' },
      { from: 'd', to: 'p', when: 'yes' },
      { from: 'p', to: 'o', when: 'approved' },
      { from: 'd', to: 'e', when: 'no' },
    ],
  };
}

function safetyPlan(id, horizon) {
  return {
    opportunity_id: id,
    role: 'The person who does this work today',
    horizon_days: horizon || 30,
    steps: [
      'Write the approval rule and keep ledger posting with a person.',
      'Time one normal week before connecting a new tool.',
      'Verify each unresolved mandatory capability on an official product page.',
      'Record any published price, unit, and date before a trial.',
      'Test one real item and keep the current system of record.',
      'Stop and restore the manual process if the pilot fails review.',
    ],
  };
}

async function callModel(provider, config, profileName, system, input, spent, ceiling) {
  if (spent >= ceiling) {
    const error = new Error('Experiment cost ceiling reached');
    error.code = 'cost_ceiling';
    throw error;
  }
  const model = config.models[profileName].model;
  const result = await provider.complete({
    system,
    input,
    model,
    max_tokens: config.models[profileName].max_tokens,
    timeout_ms: config.models[profileName].timeout_ms,
    reasoning_effort: config.models[profileName].reasoning_effort,
  });
  return result;
}

function applyAdvisorOutput(base, fixture, payload) {
  const packet = buildIntelligencePacket(base.profile, base.priority);
  const research = loadResearchFixture(fixture);
  const recommendations = base.designs.map((item) => {
    const proposal = (payload.recommendations || []).find((entry) => entry.opportunity_id === item.opportunity_id) || {
      path: 'configure_existing',
      retain: base.profile.stack.map((entry) => entry.name),
    };
    const evidence = research.find((entry) => entry.opportunity_id === item.opportunity_id) || { pages: [] };
    const opportunity = base.priority.find((entry) => entry.id === item.opportunity_id);
    item.mandatory_capabilities = opportunity?.mandatory_capabilities || item.mandatory_capabilities || [];
    const record = reconcileRecommendation(item, proposal, evidence, base.profile.stack.map((entry) => entry.name), base.profile);
    applyMatchConstraints(record, packet.rows.find((row) => row.opportunity_id === item.opportunity_id), base.profile);
    item.canonical = record;
    item.recommended = record.path;
    return record;
  });
  let workflows = validateWorkflows({ workflows: payload.workflows || [] }, { opportunityIds: base.priority.map((item) => item.id) });
  let plans = validatePlans({ plans: payload.plans || [] }, { opportunityIds: base.priority.map((item) => item.id) });
  const structureNotes = [];
  if (!workflows.ok) {
    workflows = validateWorkflows({
      workflows: base.priority.map((item) => safetyWorkflow(item.id, base.profile.company_name)),
    }, { opportunityIds: base.priority.map((item) => item.id) });
    structureNotes.push('deterministic workflow safety structure attached after the advisor graph failed validation');
  }
  if (!plans.ok) {
    plans = validatePlans({
      plans: base.priority.map((item) => safetyPlan(item.id, base.profile.horizon_days)),
    }, { opportunityIds: base.priority.map((item) => item.id) });
    structureNotes.push('deterministic six-step safety plan attached after the advisor plan failed validation');
  }
  const markdown = String(payload.markdown || '');
  const facts = factFailures(markdown, fixture);
  const report = {
    schema_version: 2,
    kind: 'sample',
    generated_by: 'phase-6r-senior-advisor',
    company_name: base.profile.company_name,
    profile: base.profile,
    summary: payload.strategy || '',
    readiness: base.readiness,
    opportunities: base.priority.map((item) => ({
      ...item,
      hypothesis: item.kind === 'confirmed' || /hypothesis, not a confirmed customer fact/i.test(item.hypothesis || '')
        ? item.hypothesis
        : `Hypothesis, not a confirmed customer fact: ${item.hypothesis || item.title}`,
    })),
    priority_ids: base.priority.map((item) => item.id),
    designs: base.designs,
    workflows: workflows.workflows,
    finance: base.finance,
    plans: plans.plans,
    research: base.research,
    external_research: research,
    recommendations,
    intelligence: packet,
    markdown,
    methodology: { model_called: true, degraded_fallback: false, architecture: 'senior-advisor' },
    generation_state: 'rejected',
    customer_deliverable: false,
  };
  labelUnknownPrices(report, structureNotes);
  const quality = checkReport(report);
  return {
    report,
    structure_notes: structureNotes,
    failures: [
      ...facts,
      ...(workflows.ok ? [] : workflows.failures),
      ...(plans.ok ? [] : plans.failures),
      ...quality.failures.map((item) => `${item.code}: ${item.detail}`),
    ],
  };
}

async function runC(provider, config, fixture) {
  const started = Date.now();
  const result = await runPremiumAssessment(harbor, {
    provider,
    config,
    live: true,
    researchFixture: fixture,
    maxRepairs: 2,
    maxCostUsd: CEILING.c,
    checkpointDir: path.join(ROOT, 'data', 'assessment-checkpoints', 'harbor-6r-c'),
  });
  const manifest = {
    ...result.manifest,
    arm: 'c',
    architecture: 'current-pipeline',
    fixture: 'docs/assessment/fixtures/harbor-verified-research.json',
    latency_ms: Date.now() - started,
    budget_usd: CEILING.c,
  };
  const pdf = writeArtifacts('harbor-ledger-c', result.report, manifest);
  return { report: result.report, manifest, pdf };
}

async function runD(provider, config, fixture) {
  const started = Date.now();
  const base = deterministicHarbor();
  const packet = buildIntelligencePacket(base.profile, base.priority);
  let spent = 0;
  const calls = [];
  const system = [
    'You are a senior commercial advisor for one accounting firm.',
    'Use only the supplied profile, deterministic finance, verified fixture pages, and intelligence packet.',
    'Do not invent customer facts, prices, URLs, capabilities, or savings.',
    'Separate confirmed facts, industry hypotheses, and unresolved questions.',
    'Recommend a first action. If a mandatory capability is unverified, the recommendation must stay conditional and say how to verify it.',
    'Keep a person on every ledger post. Do not recommend an agent connection for a team with no engineer.',
    'Return JSON only with keys: strategy, recommendations, workflows, plans, markdown.',
    'Each workflow needs trigger, action, decision, approval, exception, and outcome nodes joined by edges. Supplier bills must keep supplier bills, sales invoices, and paid expenses distinct.',
    'Each plan needs at least six concrete steps.',
    'markdown must include executive, readiness, opportunities, recommendations, workflow, financial, roadmap, playbook, security, and sources sections.',
    'Every discovered opportunity in markdown must be labeled "Hypothesis, not a confirmed customer fact".',
    'Cite only fixture URLs. Use the supplied weekly labor $270 and do not invent cash savings.',
    'Commercial requirements: distinguish unknown, claimed, and verified facts; do not treat listing rank or payment as evidence; keep posting with a person; state costs as capacity rather than guaranteed cash savings; name the first action, the unresolved verification step, and the stop condition.',
  ].join(' ');
  const input = {
    profile: base.profile,
    finance: base.finance,
    opportunities: base.priority,
    intelligence: packet,
    fixture_pages: fixture.bundles,
  };
  let authored = await callModel(provider, config, 'reasoning', system, input, spent, CEILING.d);
  spent += authored.cost_usd || 0;
  calls.push({ stage: 'senior-advisor', cost_usd: authored.cost_usd || 0, model: authored.model, request_id: authored.request_id });
  let applied = applyAdvisorOutput(base, fixture, authored.json || {});
  if (applied.failures.length) {
    const repaired = await callModel(provider, config, 'reasoning', `${system} Repair the previous JSON. Fix only the listed failures. Do not add unsupported facts.`, {
      previous: authored.json,
      failures: applied.failures,
      profile: base.profile,
      finance: base.finance,
      fixture_pages: fixture.bundles,
    }, spent, CEILING.d);
    spent += repaired.cost_usd || 0;
    calls.push({ stage: 'repair', cost_usd: repaired.cost_usd || 0, model: repaired.model, request_id: repaired.request_id });
    authored = repaired;
    applied = applyAdvisorOutput(base, fixture, repaired.json || {});
  }
  const evaluator = loadPrompt('independent-evaluator', 'v1');
  const evaluated = await callModel(provider, config, 'evaluation', `id: ${evaluator.id}\nversion: ${evaluator.version}\n\n${evaluator.text}`, {
    profile: base.profile,
    research: applied.report.external_research,
    finance: applied.report.finance,
    workflows: applied.report.workflows,
    markdown: applied.report.markdown,
  }, spent, CEILING.d);
  spent += evaluated.cost_usd || 0;
  calls.push({ stage: 'independent-evaluator', cost_usd: evaluated.cost_usd || 0, model: evaluated.model, request_id: evaluated.request_id });
  const evaluation = interpretEvaluation(evaluated.json || {});
  const manifest = {
    arm: 'd',
    architecture: 'senior-advisor',
    fixture: 'docs/assessment/fixtures/harbor-verified-research.json',
    latency_ms: Date.now() - started,
    cost_usd: Math.round(spent * 10000) / 10000,
    budget_usd: CEILING.d,
    calls,
    validation_failures: applied.failures,
    structure_notes: applied.structure_notes || [],
    evaluation,
    outcome: 'rejected',
  };
  applied.report.run = { outcome: 'rejected' };
  const pdf = writeArtifacts('harbor-ledger-d', applied.report, manifest);
  return { report: applied.report, manifest, pdf };
}

async function main() {
  const arm = arg('--arm');
  if (arm !== 'c' && arm !== 'd') {
    console.error('Use --arm c or --arm d');
    process.exit(2);
  }
  if (!fs.existsSync(BUDGET)) {
    console.error('Declare docs/assessment/PHASE_6R_EXPERIMENT_BUDGET.md before any live call.');
    process.exit(2);
  }
  if (process.env.ASSESSMENT_ALLOW_MODEL_SPEND !== '1' || process.env.ASSESSMENT_MODEL_PROVIDER !== 'openai') {
    console.error('Live experiment blocked. No model call was made.');
    process.exit(2);
  }
  if (!process.env.ASSESSMENT_MODEL_REASONING || !process.env.ASSESSMENT_MODEL_EVALUATION) {
    console.error('ASSESSMENT_MODEL_REASONING and ASSESSMENT_MODEL_EVALUATION are required.');
    process.exit(2);
  }
  const fixture = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
  loadResearchFixture(fixture);
  const provider = createProvider(process.env);
  const config = qualityConfig(arm);
  const result = arm === 'c' ? await runC(provider, config, fixture) : await runD(provider, config, fixture);
  console.log(JSON.stringify({
    arm,
    generation_state: result.report.generation_state,
    publishable: false,
    cost_usd: result.manifest.cost_usd,
    latency_ms: result.manifest.latency_ms,
    evaluation: result.manifest.evaluation || null,
    validation_failures: result.manifest.validation_failures || result.manifest.quality_failures || null,
    pdf: result.pdf,
    recommendations: (result.report.recommendations || []).map((item) => ({
      id: item.opportunity_id,
      path: item.path,
      conditional: item.conditional === true,
      next_action: item.next_action,
      new_software: item.new_software,
    })),
  }, null, 2));
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
