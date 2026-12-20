'use strict';

const fs = require('fs');
const path = require('path');
const { analyzeProfile } = require('../assessmentEngine/profile');
const { scoreReadiness } = require('../assessmentEngine/readiness');
const { portfolio } = require('./portfolio');
const { combinedFinance } = require('./finance');
const { technologyStrategy } = require('./technology');
const { roadmap } = require('./roadmap');
const { salesPath } = require('./research');

const ROOT = path.join(__dirname, '..', '..');
const SUPPORT_PACKET = path.join(ROOT, 'docs/assessment/phase-6u/fieldnote-support-drafts/Fieldnote-support-drafts-playbook.json');
const SUPPORT_ARCHIVE = path.join(ROOT, 'docs/assessment/phase-6u/fieldnote-support-drafts/research-archive.json');

function loadSupportPlaybook() {
  return JSON.parse(fs.readFileSync(SUPPORT_PACKET, 'utf8'));
}

function supportSources(playbook) {
  const archive = JSON.parse(fs.readFileSync(SUPPORT_ARCHIVE, 'utf8'));
  const dates = new Map((archive.pages || []).map((page) => [page.url, page.retrieved_at]));
  return (playbook.evidence_ledger || []).map((item) => ({
    ...item,
    retrieved_at: item.retrieved_at || dates.get(item.url) || null,
    verification_status: item.verification_status || 'documentation_retrieved',
  }));
}

function workflows(supportPlaybook) {
  const support = supportPlaybook.workflows?.proposed || null;
  const sales = {
    id: 'sales-notes',
    nodes: [
      { id: 't', role: 'trigger', label: 'A seller finishes a customer conversation and needs a HubSpot note.' },
      { id: 'd', role: 'decision', label: 'Does the HubSpot draft stay free of payment data and refund instructions?' },
      { id: 'a', role: 'action', label: 'Prepare a HubSpot draft note from the conversation. Do not save it yet.' },
      { id: 'p', role: 'approval', label: 'The seller reviews the HubSpot draft and decides whether to save it.' },
      { id: 'x', role: 'exception', label: 'If the draft is unsafe or the seller rejects it, leave the HubSpot record unchanged.' },
      { id: 'o', role: 'outcome', label: 'The seller saves the approved HubSpot note.' },
      { id: 'u', role: 'outcome', label: 'The HubSpot record stays unchanged.' },
    ],
    edges: [
      { from: 't', to: 'd' },
      { from: 'd', to: 'a', when: 'safe to draft' },
      { from: 'd', to: 'x', when: 'unsafe content' },
      { from: 'a', to: 'p' },
      { from: 'p', to: 'o', when: 'seller saves' },
      { from: 'p', to: 'x', when: 'seller rejects' },
      { from: 'x', to: 'u', when: 'record unchanged' },
    ],
  };
  return [support, sales].filter(Boolean);
}

function composeBlueprint({ profile: rawProfile, salesEvidence, narrative }) {
  const profile = analyzeProfile(rawProfile);
  profile.id = rawProfile.id;
  profile.budget_monthly_usd = rawProfile.budget_monthly_usd;
  profile.software_spend_monthly_usd = rawProfile.software_spend_monthly_usd ?? null;
  const supportPlaybook = loadSupportPlaybook();
  const items = portfolio(profile);
  const finance = combinedFinance(profile);
  const technology = technologyStrategy(profile, supportPlaybook);
  const plan = roadmap();
  const readiness = scoreReadiness(profile, []);
  const sales = salesPath(salesEvidence?.pages || []);
  const supportBase = finance.pools.find((pool) => pool.opportunity_id === 'support-drafts')?.recoverable_capacity?.find((row) => row.id === 'base');
  const salesBase = finance.pools.find((pool) => pool.opportunity_id === 'sales-notes')?.recoverable_capacity?.find((row) => row.id === 'base');
  const combinedBase = finance.scenarios.find((row) => row.id === 'base');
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
    executive_decision_summary: narrative?.executive_decision_summary || [
      'Start with the confirmed support-drafts dry run in Intercom and Notion. Buy nothing. A person sends every reply. Leave Copilot off for the first dry run.',
      'Treat sales notes as the second confirmed workload. Prepare the note, and let the seller save it. Do not add a CRM.',
      'Hypothesis, not a confirmed customer fact: billing lookup may exist because Stripe is on the stack. Do not start that work, and do not put payment data in a prompt.',
      `Combined base recoverable capacity is $${Number(combinedBase.monthly_capacity_usd).toLocaleString('en-US')} a month. That figure is capacity, not cash.`,
    ].join(' '),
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
      support_drafts: {
        depth: 'detailed_playbook',
        source: 'docs/assessment/phase-6u/fieldnote-support-drafts/',
        recommendation_status: supportPlaybook.recommendation_status,
        documented_path: supportPlaybook.configuration_guidance?.documented_path || supportPlaybook.commercial_decision_record?.documented_implementation_path,
        first_action: supportPlaybook.strategy?.first_action,
        human_gate: 'A person sends every reply.',
        checklist: supportPlaybook.implementation_checklist || [],
        configuration_steps: supportPlaybook.implementation_facts || [],
        configuration_guidance: supportPlaybook.configuration_guidance?.steps || [],
        pilot_tests: supportPlaybook.pilot_test_suite || [],
        measurement: supportPlaybook.measurement_toolkit || null,
        go_no_go: supportPlaybook.go_no_go || null,
        exceptions: supportPlaybook.human_approval_and_exceptions || null,
        conditional_branches: supportPlaybook.conditional_branches || [],
        strategy: supportPlaybook.strategy || null,
        excluded: ['Sales notes', 'Refunds', 'Payment data in prompts', 'Automatic customer replies', 'Copilot on the first dry run'],
      },
      sales_notes: {
        depth: 'exploratory',
        status: 'confirmed_workload_incomplete_implementation_evidence',
        guidance: [
          'Eight account executives each spend 3 hours a week rewriting notes. The seller saves the note.',
          sales ? sales.path : 'No official HubSpot note documentation was retrieved. Do not invent a click path.',
          'Use synthetic notes only. Do not write a live customer record during the first check.',
          'If HubSpot permissions or the save step cannot be shown, stay with the current manual notes.',
          'Validation: in a non-production HubSpot record, open the record, prepare a synthetic note, and confirm that the seller saves it. Record the plan, the permission, and whether payment data can be kept out of the draft. Do not invent a menu path if the account screen differs from the retrieved pages.',
        ],
        documented_path: sales,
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
    workflows: workflows(supportPlaybook),
    combined_finance: finance,
    roadmap: plan,
    evidence_and_unresolved: {
      support_sources: supportSources(supportPlaybook),
      sales_sources: salesEvidence?.pages || [],
      sales_retrieval_failures: salesEvidence?.failures || [],
      unresolved: [
        'Current Intercom, Notion, and HubSpot plans are unknown.',
        'Current software spend is unknown.',
        'Support volume is unknown.',
        'Sales-note volume is unknown.',
        'Sales-note HubSpot path is not account-verified.',
        'HubSpot published price was not established from a retrieved pricing page.',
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
      retrieval_cost_usd: 0,
    },
  };
}

module.exports = { composeBlueprint, loadSupportPlaybook, SUPPORT_PACKET };
