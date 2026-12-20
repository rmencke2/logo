'use strict';

const fs = require('fs');
const path = require('path');
const { analyzeProfile } = require('../assessmentEngine/profile');
const { scoreReadiness } = require('../assessmentEngine/readiness');
const { portfolio } = require('./portfolio');
const { combinedFinance } = require('./finance');
const { technologyStrategy } = require('./technology');
const { roadmap } = require('./roadmap');

const ROOT = path.join(__dirname, '..', '..');
const SUPPORT_PACKET = path.join(ROOT, 'docs/assessment/phase-6u/fieldnote-support-drafts/Fieldnote-support-drafts-playbook.json');
const SUPPORT_ARCHIVE = path.join(ROOT, 'docs/assessment/phase-6u/fieldnote-support-drafts/research-archive.json');
const SALES_PACKET = path.join(ROOT, 'docs/assessment/phase-7b/fieldnote-sales-notes/Fieldnote-sales-notes-playbook.json');
const SALES_ARCHIVE = path.join(ROOT, 'docs/assessment/phase-7b/fieldnote-sales-notes/research-archive.json');
const SALES_LEDGER = path.join(ROOT, 'docs/assessment/phase-7b/fieldnote-sales-notes/evidence-ledger.json');

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function loadSupportPlaybook() {
  return readJson(SUPPORT_PACKET);
}

function loadSalesPlaybook() {
  return fs.existsSync(SALES_PACKET) ? readJson(SALES_PACKET) : null;
}

function sourcesFrom(playbook, archivePath, ledgerPath) {
  const archive = fs.existsSync(archivePath) ? readJson(archivePath) : { pages: [] };
  const dates = new Map((archive.pages || []).map((page) => [page.url, page.retrieved_at]));
  const ledger = ledgerPath && fs.existsSync(ledgerPath) ? readJson(ledgerPath) : null;
  const items = ledger?.pages || playbook.evidence_ledger || [];
  return items.map((item) => ({
    ...item,
    retrieved_at: item.retrieved_at || dates.get(item.url) || null,
    verification_status: item.verification_status || 'documentation_retrieved',
  }));
}

function workflowView(id, playbook, fallbackCurrent) {
  return {
    id,
    current: (() => {
      const raw = playbook?.workflows?.current || fallbackCurrent;
      const text = typeof raw === 'string' ? raw : raw?.confirmed || raw?.inputs || '';
      return String(text).replace(/The commercial decision record identifies Intercom as the current support inbox\./, 'Intercom is the current support inbox.');
    })(),
      improved_manual: playbook?.workflows?.first_manual_dry_run || (id === 'support-drafts'
        ? {
          steps: [
            'Build an approved article index and a reply template.',
            'Open a test conversation, find the approved article, and write the reply by hand.',
            'A person reviews and sends. Record minutes and whether anything was delivered early.',
          ],
        }
        : null),
    proposed: playbook?.workflows?.proposed || null,
  };
}

function playbookChapter(playbook, extras) {
  return {
    depth: 'detailed_playbook',
    source: extras.source,
    recommendation_status: playbook.recommendation_status,
    documented_path: playbook.configuration_guidance?.documented_path || playbook.commercial_decision_record?.documented_implementation_path,
    first_action: playbook.strategy?.first_action,
    human_gate: extras.human_gate,
    current_workflow: extras.current_workflow,
    improved_manual_baseline: extras.improved_manual_baseline,
    ai_assisted_target: extras.ai_assisted_target,
    technology_strategy: extras.technology_strategy,
    implementation_path: extras.implementation_path,
    expected_outcome: extras.expected_outcome,
    checklist: playbook.implementation_checklist || [],
    configuration_steps: (playbook.implementation_facts || []).length
      ? playbook.implementation_facts
      : (playbook.configuration_guidance?.documented_path
        ? [{
          product: playbook.configuration_guidance.documented_path.product,
          feature: 'Documented save path',
          menu_or_configuration_path: playbook.configuration_guidance.documented_path.path,
          setup_instructions: [playbook.configuration_guidance.documented_path.path],
          expected_result: extras.human_gate,
          source_url: playbook.configuration_guidance.documented_path.source_url,
        }]
        : []),
    configuration_guidance: playbook.configuration_guidance?.steps || [],
    comparison_rows: playbook.product_comparisons || playbook.deliverable_completeness?.comparison_rows || [],
    commercial_rows: playbook.deliverable_completeness?.commercial_rows || [],
    alternatives: playbook.alternatives || [],
    restrictions: playbook.deliverable_completeness?.restrictions || [],
    pilot_tests: playbook.pilot_test_suite || [],
    measurement: playbook.measurement_toolkit || null,
    go_no_go: playbook.go_no_go || null,
    exceptions: playbook.human_approval_and_exceptions || null,
    conditional_branches: playbook.conditional_branches || [],
    strategy: playbook.strategy || null,
    target_outcome: playbook.target_outcome || null,
    excluded: extras.excluded,
  };
}

function defaultSummary(finance) {
  const combinedBase = finance.scenarios.find((row) => row.id === 'base');
  const supportBase = finance.pools.find((pool) => pool.opportunity_id === 'support-drafts')?.recoverable_capacity?.find((row) => row.id === 'base');
  const salesBase = finance.pools.find((pool) => pool.opportunity_id === 'sales-notes')?.recoverable_capacity?.find((row) => row.id === 'base');
  return [
    'Start with two confirmed workloads. Support drafts are about 53% of combined base capacity. Sales notes are about 47%. Both receive a detailed playbook.',
    'Support target: an assistant searches approved Intercom and Notion sources and prepares an unsent reply. A person sends every reply. Copilot stays off until source isolation is shown.',
    'Sales-note target: eligible conversation information becomes a structured HubSpot note draft. The seller reviews, corrects, and intentionally saves it. The draft cannot write to HubSpot.',
    'Buy nothing. Fireflies, Otter, and Gong stay held comparison options. Billing lookup remains a hypothesis.',
    `Combined base recoverable capacity is $${Number(combinedBase.monthly_capacity_usd).toLocaleString('en-US')} a month, of which support is $${Number(supportBase.monthly_usd).toLocaleString('en-US')} and sales notes are $${Number(salesBase.monthly_usd).toLocaleString('en-US')}. That figure is capacity, not cash. It is not attributed to the improved manual process.`,
  ].join(' ');
}

function composeBlueprint({ profile: rawProfile, salesEvidence, narrative }) {
  const profile = analyzeProfile(rawProfile);
  profile.id = rawProfile.id;
  profile.budget_monthly_usd = rawProfile.budget_monthly_usd;
  profile.software_spend_monthly_usd = rawProfile.software_spend_monthly_usd ?? null;
  const supportPlaybook = loadSupportPlaybook();
  const salesPlaybook = loadSalesPlaybook();
  const items = portfolio(profile);
  const finance = combinedFinance(profile);
  const technology = technologyStrategy(profile, supportPlaybook, salesPlaybook);
  const plan = roadmap();
  const readiness = scoreReadiness(profile, []);
  const supportBase = finance.pools.find((pool) => pool.opportunity_id === 'support-drafts')?.recoverable_capacity?.find((row) => row.id === 'base');
  const salesBase = finance.pools.find((pool) => pool.opportunity_id === 'sales-notes')?.recoverable_capacity?.find((row) => row.id === 'base');
  const combinedBase = finance.scenarios.find((row) => row.id === 'base');
  const salesSources = salesPlaybook
    ? sourcesFrom(salesPlaybook, SALES_ARCHIVE, SALES_LEDGER)
    : (salesEvidence?.pages || []);
  return {
    schema_version: 'blueprint-1',
    company_name: profile.company_name,
    synthetic_profile: true,
    purchase_authorized: false,
    commercial_release_approved: false,
    price_usd: 49,
    selection: {
      business: 'Fieldnote',
      reason: 'Fieldnote is the only existing synthetic profile with two confirmed workflows and a multi-tool stack. Harbor Ledger and Northline Goods each confirm one workflow.',
    },
    customer_facts: {
      company_name: profile.company_name,
      industry: profile.industry,
      people: profile.people,
      region: profile.region,
      technical: profile.technical,
      budget_monthly_usd: profile.budget_monthly_usd,
      horizon_days: rawProfile.horizon_days ?? profile.horizon_days ?? null,
      goals: rawProfile.goals || profile.goals || [],
      business_model: rawProfile.business_model || profile.business_model || null,
      stack: profile.stack.map((item) => item.name),
      forbidden: profile.forbidden,
      workflows: profile.workflows,
    },
    executive_decision_summary: narrative?.executive_decision_summary || defaultSummary(finance),
    business_assessment_and_readiness: {
      summary: 'Fieldnote is a 150-person US SaaS company that sells B2B software with a support team and a sales team. It has an engineering team, a $2,000 monthly new-software ceiling, and a 90-day horizon. The stated goal is to draft replies and notes without refunds or payment data in prompts. Support time is $80 an hour. Sales time is $90 an hour. Current software spend and current plans are unknown.',
      readiness,
      readiness_explanation: `Readiness scores stated business facts, named software, workflow statements, technical capacity, budget and horizon, and forbidden actions. The sum is ${readiness.assessed_sum} of ${readiness.assessed_max}. Evidence completeness is scored separately and is not added to this total.`,
      unknowns: [
        ...(profile.gaps || []),
        'Current Intercom, Notion, and HubSpot plans were not stated.',
        'Support ticket volume was not stated.',
        'Sales-note volume was not stated.',
        'Account permissions for Inbox send and HubSpot note save were not stated.',
      ],
    },
    opportunity_portfolio: items,
    technology_strategy: technology,
    playbooks: {
      support_drafts: playbookChapter(supportPlaybook, {
        source: 'docs/assessment/phase-6u/fieldnote-support-drafts/',
        human_gate: 'A person sends every reply.',
        current_workflow: 'Six support people each spend five hours a week drafting replies in Intercom. Current search, review, and sending habits have not been measured.',
        improved_manual_baseline: 'Build an approved article index, use a reply template, and keep a person on every send. This reduces search waste. It is not the AI solution.',
        ai_assisted_target: 'The assistant reads the inbound message, searches only approved Intercom and Notion sources, and prepares an unsent draft with source references. A person reviews, edits, and sends. If sources do not support a reply, the case routes to a person.',
        technology_strategy: 'Reuse Intercom Inbox and Notion search. Leave Copilot off for the first dry run. Evaluate Copilot later only if approved-source isolation, payment-data exclusion, and human-only sending can be shown. Fin automatic answers stay off.',
        implementation_path: 'Dry-run the Inbox composer, validate the allowlist, then test a restricted draft. If those gates fail, stay with the improved manual process.',
        expected_outcome: `Base recoverable capacity is $${Number(supportBase?.monthly_usd).toLocaleString('en-US')} a month if the assisted draft reduces eligible drafting time. That figure is capacity, not cash, and it is not attributed to the manual index.`,
        excluded: ['Sales notes', 'Refunds', 'Payment data in prompts', 'Automatic customer replies', 'Copilot on the first dry run'],
      }),
      sales_notes: salesPlaybook
        ? playbookChapter(salesPlaybook, {
          source: 'docs/assessment/phase-7b/fieldnote-sales-notes/',
          human_gate: 'The seller reviews, corrects, and saves every note.',
          current_workflow: 'Eight account executives each spend three hours a week rewriting notes. Capture method, lookup steps, and note volume were not stated.',
          improved_manual_baseline: 'The seller fills the note template by hand, selects the HubSpot record, and clicks Save note. This is the comparator. It is not the AI solution.',
          ai_assisted_target: 'Eligible conversation information becomes a structured CRM note draft with company, contact, need, commitments, next step, and unknowns. The seller reviews, corrects, and intentionally saves. The draft cannot write to HubSpot.',
          technology_strategy: 'Start with HubSpot because it is already the CRM and the Save note path is documented. Breeze Assistant and HubSpot MCP stay conditional. Fireflies, Otter, and Gong stay held. Do not invent a new vendor recommendation.',
          implementation_path: 'Time the manual template, verify seller permissions on a test record, then test a restricted draft that cannot write, send, or receive payment data.',
          expected_outcome: `Base recoverable capacity is $${Number(salesBase?.monthly_usd).toLocaleString('en-US')} a month if the assisted draft reduces eligible rewriting time. That figure is capacity, not cash, and it is not attributed to the manual template.`,
          excluded: ['Automatic CRM writes', 'Payment data in prompts', 'Refunds', 'A second CRM', 'A new meeting-note purchase'],
        })
        : {
          depth: 'exploratory',
          status: 'sales_playbook_missing',
          guidance: ['The detailed sales-note playbook was not available. Do not invent HubSpot capabilities.'],
        },
      billing_lookup: {
        depth: 'held_hypothesis',
        label: 'Hypothesis, not a confirmed customer fact',
        guidance: [
          'Hypothesis, not a confirmed customer fact: support or finance staff might leave Intercom to check a Stripe plan.',
          'The profile did not confirm that workload, hours, or rate.',
          'Do not call Stripe refund tools. Keep payment data out of prompts.',
        ],
      },
    },
    workflows: [
      workflowView('support-drafts', supportPlaybook, supportPlaybook.workflows?.current),
      workflowView('sales-notes', salesPlaybook, salesPlaybook?.workflows?.current),
    ],
    combined_finance: finance,
    roadmap: plan,
    evidence_and_unresolved: {
      support_sources: sourcesFrom(supportPlaybook, SUPPORT_ARCHIVE),
      sales_sources: salesSources,
      sales_retrieval_failures: salesEvidence?.failures || [],
      unresolved: [
        'Current Intercom, Notion, and HubSpot plans are unknown.',
        'Current software spend is unknown.',
        'Support volume is unknown.',
        'Sales-note volume is unknown.',
        'Sales-note HubSpot path is not account-verified.',
        'Breeze Assistant, HubSpot MCP, and seller permissions are documentation, not Fieldnote account proof.',
        'Hypothesis, not a confirmed customer fact: billing lookup is unconfirmed.',
      ],
    },
    planning_figures: {
      support_base_monthly_capacity_usd: supportBase?.monthly_usd ?? null,
      sales_base_monthly_capacity_usd: salesBase?.monthly_usd ?? null,
      combined_base_monthly_capacity_usd: combinedBase?.monthly_capacity_usd ?? null,
    },
    methodology: {
      model_called: Boolean(narrative?.model_called),
      degraded_fallback: !narrative?.model_called,
      reused_playbook: 'docs/assessment/phase-6u/fieldnote-support-drafts/',
      reused_sales_playbook: salesPlaybook ? 'docs/assessment/phase-7b/fieldnote-sales-notes/' : null,
      retrieval_cost_usd: 0,
    },
  };
}

module.exports = { composeBlueprint, loadSupportPlaybook, loadSalesPlaybook, SUPPORT_PACKET, SALES_PACKET };
