'use strict';

const { discoverOpportunities } = require('../assessmentEngine/opportunities');
const { playbookFinance } = require('../playbook/finance');

const MATERIALITY_SHARE = 0.2;

function portfolio(profile, options = {}) {
  const discovered = discoverOpportunities(profile);
  const detailedIds = new Set(options.detailedIds || ['support-drafts', 'sales-notes']);
  const items = (discovered.priority || []).map((item) => {
    const workflow = (profile.workflows || []).find((entry) => entry.id === item.id);
    const confirmed = item.kind === 'confirmed' && workflow;
    const finance = confirmed ? playbookFinance(profile, item.id) : null;
    const depth = detailedIds.has(item.id)
      ? 'detailed_playbook'
      : confirmed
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
        ? 'Saved playbook evidence supports an Intercom and Notion drafting path. Account behavior is untested. Copilot stays off until isolation is shown.'
        : item.id === 'sales-notes'
          ? 'HubSpot documentation supports a seller-saved note. Restricted lookup and AI drafting stay conditional until the account is tested.'
          : 'Not ready. Confirm whether anyone actually leaves Intercom to look up a Stripe plan before any lookup pilot.',
      required_effort: item.id === 'support-drafts'
        ? 'Support lead plus one agent for a controlled dry run, then a restricted drafting pilot if the gates pass.'
        : item.id === 'sales-notes'
          ? 'Sales lead records the HubSpot plan, times one note rewrite, and runs the synthetic note cases before any live draft.'
          : 'Owner confirmation first. No build until the missing facts are recorded.',
      cost: 'No purchase is authorized. Current plan and current spend are unknown.',
      dependencies: item.id === 'support-drafts'
        ? ['Approved article allowlist', 'A person sends every reply', 'Copilot stays off until source isolation is shown']
        : item.id === 'sales-notes'
          ? ['Seller saves the note', 'HubSpot plan and note permissions unknown', 'Payment data stays out of the draft']
          : ['Customer confirmation that the lookup workload exists', 'Payment data stays out of prompts'],
      evidence_strength: item.id === 'support-drafts'
        ? 'Saved support playbook and official Intercom and Notion pages'
        : item.id === 'sales-notes'
          ? 'Confirmed workload plus retrieved HubSpot note, permission, Breeze, MCP, and published Smart CRM pages. Account behavior is unverified.'
          : 'Stack hypothesis only',
      risk_and_oversight: item.id === 'billing-lookup'
        ? 'Do not call Stripe refund tools. Keep payment data out of prompts.'
        : 'A person remains on every send or save.',
      priority_rank: item.id === 'support-drafts' ? 1 : item.id === 'sales-notes' ? 2 : 3,
      depth,
    };
  });
  const ranked = items.sort((a, b) => a.priority_rank - b.priority_rank);
  const confirmedValue = ranked
    .filter((item) => item.kind === 'confirmed')
    .reduce((sum, item) => sum + (item.potential_value?.base_monthly_capacity_usd || 0), 0);
  return ranked.map((item) => {
    const share = confirmedValue && item.potential_value?.base_monthly_capacity_usd != null
      ? item.potential_value.base_monthly_capacity_usd / confirmedValue
      : null;
    return {
      ...item,
      modeled_value_share: share == null ? null : Number(share.toFixed(4)),
      material: share != null && share >= MATERIALITY_SHARE,
      materiality_rule: {
        threshold: MATERIALITY_SHARE,
        status: 'proposed_pending_owner_approval',
        note: 'A confirmed opportunity at or above 20% of combined confirmed base capacity receives a detailed playbook. This rule does not invent value or force a purchase.',
      },
    };
  });
}

function completenessFailures(record) {
  const failures = [];
  const items = record.opportunity_portfolio || [];
  for (const item of items.filter((entry) => entry.material)) {
    if (item.depth !== 'detailed_playbook') failures.push(`${item.id} is material and lacks a detailed playbook`);
  }
  const support = record.playbooks?.support_drafts || {};
  const sales = record.playbooks?.sales_notes || {};
  if (!(support.comparison_rows || []).length) failures.push('support comparison table missing');
  if (!(support.commercial_rows || []).length) failures.push('support commercial rows missing');
  if (!(support.configuration_steps || []).length) failures.push('support setup instructions missing');
  if (!(sales.comparison_rows || []).length) failures.push('sales-note comparison table missing');
  if (!(sales.commercial_rows || []).length) failures.push('sales-note commercial rows missing');
  if (!(sales.configuration_steps || []).length && !sales.documented_path) failures.push('sales-note setup instructions missing');
  if (!(record.workflows || []).some((graph) => graph.id === 'support-drafts' && (graph.current || graph.proposed))) {
    failures.push('support workflow graph missing');
  }
  if (!(record.workflows || []).some((graph) => graph.id === 'sales-notes' && (graph.current || graph.proposed))) {
    failures.push('sales-note workflow graph missing');
  }
  const toolkitFiles = record.toolkit_files || [];
  if (toolkitFiles.length && !toolkitFiles.some((name) => /note-prompt/.test(name))) failures.push('sales-note prompt missing from toolkit');
  if (toolkitFiles.length && !toolkitFiles.some((name) => /support-response-prompt|response-prompt/.test(name))) failures.push('support prompt missing from toolkit');
  return failures;
}

module.exports = { portfolio, completenessFailures, MATERIALITY_SHARE };
