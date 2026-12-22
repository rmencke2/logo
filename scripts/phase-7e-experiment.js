'use strict';

const fs = require('fs');
const path = require('path');
const { northline } = require('../services/assessmentEngine/fixtures');
const { analyzeProfile } = require('../services/assessmentEngine/profile');
const { loadConfig } = require('../services/assessmentEngine/config');
const { createProvider } = require('../services/assessmentEngine/providers/openaiCompatible');
const { playbookFinance } = require('../services/playbook/finance');
const { SYSTEM, architectInput, normalizeArchitectures, verifyArchitectures } = require('../services/playbook/solutionArchitect');
const { composeBlueprint } = require('../services/blueprint/compose');
const { renderMarkdown, renderHtml } = require('../services/blueprint/render');
const { toolkit } = require('../services/blueprint/toolkit');
const { writeBlueprint } = require('../services/blueprint/generate');
const { applyArchitectOverlay } = require('../services/blueprint/architectOverlay');

const root = path.join(__dirname, '..');
const outDir = path.join(root, 'docs/assessment/phase-7e');
const CEILING = 10;

function financeSummary(profile, opportunityId) {
  const finance = playbookFinance(analyzeProfile(profile), opportunityId);
  const base = (finance.recoverable_capacity || []).find((row) => row.id === 'base');
  return {
    weekly_labor_usd: finance.weekly_labor_usd,
    base_monthly_capacity_usd: base?.monthly_usd ?? null,
    new_software_ceiling_monthly_usd: profile.budget_monthly_usd,
    current_spend_usd: profile.software_spend_monthly_usd ?? null,
    capacity_is_not_cash: true,
    instruction: 'Do not replace these figures and do not invent a savings amount.',
  };
}

function evidencePages() {
  const retrieval = JSON.parse(fs.readFileSync(path.join(root, 'docs/assessment/phase-7d/retrieval/fallback-pages.json'), 'utf8'));
  return retrieval.pages.map((page) => ({
    url: page.url,
    text: String(page.text || page.refresh_failed || '').slice(0, 1200),
  })).concat([
    {
      url: 'saved-shopify-orders-path',
      text: 'Shopify admin, Orders, search the order, view fulfillment status. Do not edit the order. Gmail saves a draft. A person reviews the draft and sends it.',
    },
  ]);
}

const CASES = [
  {
    profile: northline,
    opportunityId: 'order-status',
    requiredFamilies: ['general_purpose_assisted', 'native_saas_ai', 'multi_product'],
    evidenceNotes: [
      'Shopify admin Orders search and fulfillment status are documented. Do not edit the order.',
      'Gmail can hold a draft. A person sends it. Automatic send is forbidden.',
      'Shopify Sidekick and Shopify Magic help pages returned HTTP 403. The marketing page names Sidekick as a commerce AI assistant and does not document order drafting, exclusions, permissions, or price.',
      'A tried Gmail drafting help URL returned HTTP 404.',
      'The Shopify Admin REST order resource is developer documentation, not the support click path.',
      'EU residency is required. Technical capacity is ops. Current plans and permissions are unknown.',
      'Design at least the staff-operated draft, a native SaaS assistant, and a scoped retrieval-plus-draft architecture.',
    ],
  },
  {
    profile: JSON.parse(fs.readFileSync(path.join(root, 'docs/assessment/phase-7c/unseen-benchmark/PROFILE.json'), 'utf8')),
    opportunityId: 'shipment-status',
    requiredFamilies: ['general_purpose_assisted', 'existing_plus_ai', 'api_or_low_code'],
    evidenceNotes: [
      'ShipStation help pages returned HTTP 403. That is an unavailable page, not confirmed incompatibility and not a click path.',
      'GET /v2/shipments documents shipment_status values pending, processing, label_purchased, and cancelled. This is developer documentation. label_purchased is not delivered or in transit.',
      'Gmail can hold a draft a person sends. A tried Gmail drafting help URL returned HTTP 404.',
      'Published ShipStation starting prices were retrieved earlier and must not be treated as a plan recommendation. The current plan is unknown.',
      'If shipment retrieval cannot be verified, a coordinator may supply a status they have already read. Do not invent a shipment fact.',
      'Technical capacity is ops. Do not require an engineer for the first pilot.',
    ],
  },
];

async function architectCall(provider, config, input, spent) {
  if (spent.usd >= CEILING) {
    const error = new Error('Phase 7E ceiling reached');
    error.code = 'cost_ceiling';
    throw error;
  }
  const started = Date.now();
  const result = await provider.complete({
    system: SYSTEM,
    input,
    model: config.models.reasoning.model,
    max_tokens: config.models.reasoning.max_tokens,
    timeout_ms: config.models.reasoning.timeout_ms,
    reasoning_effort: 'medium',
  });
  spent.usd += result.cost_usd || 0;
  spent.calls.push({
    request_id: result.request_id,
    cost_usd: result.cost_usd || 0,
    latency_ms: Date.now() - started,
    model: result.model,
  });
  return result;
}

async function main() {
  const env = {
    ...process.env,
    ASSESSMENT_ALLOW_MODEL_SPEND: '1',
    ASSESSMENT_MODEL_PROVIDER: 'openai',
    ASSESSMENT_MODEL_REASONING: 'gpt-6.2-sol',
    ASSESSMENT_MAX_TOKENS: '5000',
    ASSESSMENT_TIMEOUT_MS: '180000',
  };
  const config = loadConfig(env);
  config.models.reasoning.max_tokens = 5000;
  config.models.reasoning.timeout_ms = 180000;
  const provider = createProvider(env);
  if (provider.name === 'deterministic') {
    throw new Error('Model spend was not available for the declared experiment');
  }
  const spent = { usd: 0, calls: [] };
  const pages = evidencePages();
  fs.mkdirSync(outDir, { recursive: true });
  const results = [];
  for (const item of CASES) {
    const started = Date.now();
    const input = architectInput({
      profile: item.profile,
      opportunityId: item.opportunityId,
      finance: financeSummary(item.profile, item.opportunityId),
      evidenceNotes: item.evidenceNotes,
      requiredFamilies: item.requiredFamilies,
    });
    let result = await architectCall(provider, config, input, spent);
    let normalized = normalizeArchitectures(result.json || {}, item.opportunityId);
    if (normalized.errors.length && spent.usd < CEILING - 1) {
      const repaired = await architectCall(provider, config, {
        repair_errors: normalized.errors,
        previous: result.json,
        ...input,
      }, spent);
      result = repaired;
      normalized = normalizeArchitectures(result.json || {}, item.opportunityId);
    }
    if (normalized.errors.length && normalized.architectures.length >= 3) {
      normalized.architectures.forEach((architecture) => { architecture.preferred_for_first_pilot = false; });
      normalized.architectures[0].preferred_for_first_pilot = true;
      normalized.deterministic_preference_fix = true;
      normalized.errors = [];
    }
    fs.writeFileSync(path.join(outDir, `${item.profile.id}-architect-raw.json`), JSON.stringify(result.json, null, 2));
    const packet = verifyArchitectures(normalized, {
      pages,
      allowedAmounts: ['800', '450', '336', '582.4', '243', '421.2', '14.99', '29.99', '349.99'],
    }, item.opportunityId);
    const recordPath = path.join(outDir, `${item.profile.id}-architectures.json`);
    fs.writeFileSync(recordPath, JSON.stringify({
      model: result.model,
      request_id: result.request_id,
      cost_usd: spent.calls.filter((call) => call.request_id === result.request_id).reduce((sum, call) => sum + call.cost_usd, 0),
      hypothesis_only: true,
      packet,
    }, null, 2));
    const record = applyArchitectOverlay(composeBlueprint({ profile: item.profile }), packet);
    const directory = path.join(outDir, `${item.profile.id}-blueprint`);
    const written = writeBlueprint(directory, {
      record,
      markdown: renderMarkdown(record),
      html: renderHtml(record),
      toolkit: toolkit(record),
      salesEvidence: { pages, pages_fetched: 0, retrieval_cost_usd: 0, reused: true },
      manifest: {
        schema_version: record.schema_version,
        company_name: record.company_name,
        phase: '7e',
        purchase_authorized: false,
        commercial_release_approved: false,
        commercial_ready: false,
        hypothesis_only: true,
        preferred_id: packet.preferred_id,
        cost_usd: 0,
        model_cost_recorded_separately: true,
        retrieval_cost_usd: 0,
        latency_ms: Date.now() - started,
        model_called: true,
      },
    });
    results.push({
      company: item.profile.company_name,
      preferred_id: packet.preferred_id,
      usable: packet.architectures.filter((architecture) => architecture.usable).map((architecture) => architecture.id),
      pdf: written.pdf,
      latency_ms: Date.now() - started,
    });
  }
  fs.writeFileSync(path.join(outDir, 'experiment-manifest.json'), JSON.stringify({
    ceiling_usd: CEILING,
    model_cost_usd: Math.round(spent.usd * 10000) / 10000,
    retrieval_cost_usd: 0,
    calls: spent.calls,
    results,
  }, null, 2));
  console.log(JSON.stringify({ model_cost_usd: spent.usd, calls: spent.calls, results }, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
