'use strict';

const { discoverOpportunities } = require('../assessmentEngine/opportunities');
const { playbookFinance } = require('../playbook/finance');

function portfolio(profile) {
  const discovered = discoverOpportunities(profile);
  const items = (discovered.priority || []).map((item) => {
    const workflow = (profile.workflows || []).find((entry) => entry.id === item.id);
    const confirmed = item.kind === 'confirmed' && workflow;
    const finance = confirmed ? playbookFinance(profile, item.id) : null;
    const depth = item.id === 'support-drafts'
      ? 'detailed_playbook'
      : item.id === 'sales-notes'
        ? 'exploratory'
        : 'held_hypothesis';
    return {
      id: item.id,
      title: item.title,
      kind: confirmed ? 'confirmed' : 'hypothesis',
      hypothesis_label: confirmed ? null : 'Hypothesis, not a confirmed customer fact',
      business_relevance: confirmed ? workflow.statement : item.hypothesis,
      confirmed_facts: confirmed
        ? [
          workflow.statement,
          `${workflow.people} people`,
          `${workflow.hours_per_week} hours a week${workflow.hours_are_total ? ' total' : ' each'}`,
          `$${workflow.hourly_rate_usd} an hour`,
        ]
        : ['Stripe is on the stated stack.', 'The profile forbids payment data in prompts and automatic refunds.'],
      potential_value: finance
        ? {
          weekly_labor_usd: finance.weekly_labor_usd,
          base_monthly_capacity_usd: finance.recoverable_capacity.find((row) => row.id === 'base')?.monthly_usd ?? null,
          capacity_is_not_cash: true,
        }
        : { weekly_labor_usd: null, base_monthly_capacity_usd: null, note: 'No hours or rate were stated. No value figure is invented.' },
      implementation_feasibility: item.id === 'support-drafts'
        ? 'Saved playbook evidence supports a no-purchase Intercom and Notion dry run. Account behavior is untested.'
        : item.id === 'sales-notes'
          ? 'The workload is confirmed. Official note-saving evidence and the HubSpot account path still need validation.'
          : 'Not ready. Confirm whether anyone actually leaves Intercom to look up a Stripe plan before any lookup pilot.',
      required_effort: item.id === 'support-drafts'
        ? 'Support lead plus one agent for a controlled dry run.'
        : item.id === 'sales-notes'
          ? 'Sales lead records the HubSpot plan and times one normal note rewrite. No build until permissions and seller save are shown.'
          : 'Owner confirmation first. No build until the missing facts are recorded.',
      cost: 'No purchase is authorized. Current plan and current spend are unknown.',
      dependencies: item.id === 'support-drafts'
        ? ['Approved article allowlist', 'A person sends every reply', 'Copilot stays off for the first dry run']
        : item.id === 'sales-notes'
          ? ['Seller saves the note', 'HubSpot plan and note permissions unknown']
          : ['Customer confirmation that the lookup workload exists', 'Payment data stays out of prompts'],
      evidence_strength: item.id === 'support-drafts'
        ? 'Saved support playbook and official Intercom and Notion pages'
        : item.id === 'sales-notes'
          ? 'Confirmed workload. HubSpot pages were retrieved, and the seller-save path is still unverified in the account.'
          : 'Stack hypothesis only',
      risk_and_oversight: item.id === 'billing-lookup'
        ? 'Do not call Stripe refund tools. Keep payment data out of prompts.'
        : 'A person remains on every send or save.',
      priority_rank: item.id === 'support-drafts' ? 1 : item.id === 'sales-notes' ? 2 : 3,
      depth,
    };
  });
  return items.sort((a, b) => a.priority_rank - b.priority_rank);
}

module.exports = { portfolio };
