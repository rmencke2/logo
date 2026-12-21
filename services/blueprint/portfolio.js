'use strict';

const { discoverOpportunities } = require('../assessmentEngine/opportunities');
const { playbookFinance } = require('../playbook/finance');

const MATERIALITY_SHARE = 0.2;

function isFieldnote(profile) {
  return profile?.id === 'fieldnote' || profile?.company_name === 'Fieldnote';
}

function laborLine(workflow) {
  if (!workflow) return [];
  return [
    workflow.statement,
    `${workflow.people} people`,
    `${workflow.hours_per_week} hours a week${workflow.hours_are_total ? ' total' : ' each'}`,
    `$${workflow.hourly_rate_usd} an hour`,
  ];
}

function materialityRule() {
  return {
    threshold: MATERIALITY_SHARE,
    status: 'approved_default',
    exceptions: ['strategically_important', 'inexpensive_quick_win'],
    note: 'A confirmed opportunity at or above 20% of combined confirmed base capacity receives a detailed playbook. Strategically important opportunities and inexpensive quick wins may also receive depth. This rule does not invent value or force a purchase.',
  };
}

function fieldnotePortfolio(profile, options = {}) {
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
        ? laborLine(workflow)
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
      materiality_rule: materialityRule(),
    };
  });
}

// A confirmed reply workload already covers the "similar emails" hypothesis. Listing both counts the same work twice.
const REPLY_WORKLOADS = new Set(['order-status', 'shipment-status', 'support-drafts']);

function overlapsConfirmed(item, profile) {
  return item.id === 'client-email-draft' && item.kind !== 'confirmed'
    && (profile.workflows || []).some((workflow) => REPLY_WORKLOADS.has(workflow.id));
}

function portfolio(profile, options = {}) {
  if (isFieldnote(profile) && !options.forceGeneric) return fieldnotePortfolio(profile, options);
  const discovered = discoverOpportunities(profile);
  const detailedIds = new Set(options.detailedIds || (profile.workflows || []).map((item) => item.id));
  const playbooks = options.playbooks || {};
  const items = (discovered.priority || []).filter((item) => !overlapsConfirmed(item, profile)).map((item, index) => {
    const workflow = (profile.workflows || []).find((entry) => entry.id === item.id);
    const confirmed = item.kind === 'confirmed' && workflow;
    const finance = confirmed ? playbookFinance(profile, item.id) : null;
    const playbook = playbooks[item.id] || playbooks[item.id.replace(/-/g, '_')] || null;
    const depth = detailedIds.has(item.id) && playbook
      ? 'detailed_playbook'
      : confirmed
        ? (detailedIds.has(item.id) ? 'detailed_playbook' : 'exploratory')
        : 'held_hypothesis';
    const base = finance?.recoverable_capacity?.find((row) => row.id === 'base')?.monthly_usd ?? null;
    return {
      id: item.id,
      title: item.title,
      kind: confirmed ? 'confirmed' : 'hypothesis',
      hypothesis_label: confirmed ? null : 'Hypothesis, not a confirmed customer fact',
      business_relevance: confirmed ? workflow.statement : item.hypothesis,
      confirmed_facts: confirmed ? laborLine(workflow) : ['The customer did not confirm this workload. No hours or value were invented.'],
      potential_value: finance
        ? {
          weekly_labor_usd: finance.weekly_labor_usd,
          base_monthly_capacity_usd: base,
          capacity_is_not_cash: true,
        }
        : { weekly_labor_usd: null, base_monthly_capacity_usd: null, note: 'No hours or rate were stated. No value figure is invented.' },
      implementation_feasibility: playbook
        ? 'Conditional. Official pages describe the path. Nobody has tested it on this account.'
        : confirmed
          ? 'Confirmed workload. Account behavior is untested. Keep the recommendation conditional.'
          : 'Not ready. Confirm whether the hypothesized workload exists before any pilot.',
      required_effort: confirmed
        ? 'Record the current plan and permissions, time the current work, and run a supervised dry run before any assisted pilot.'
        : 'Owner confirmation first. No build until the missing facts are recorded.',
      cost: 'No purchase is authorized. Current plan and current spend are unknown.',
      dependencies: confirmed
        ? ['Current plan recorded or left unknown', 'Human gate preserved', 'No purchase from this blueprint']
        : ['Customer confirmation that the hypothesized workload exists'],
      evidence_strength: playbook
        ? 'Saved playbook and official pages. Documentation is not account proof.'
        : confirmed
          ? 'Confirmed profile facts. Official research is required before a product recommendation.'
          : 'Stack or industry hypothesis only',
      risk_and_oversight: confirmed
        ? 'A person remains on the consequential action.'
        : 'Do not start this hypothesis until the customer confirms it.',
      priority_rank: confirmed ? index + 1 : 90 + index,
      depth: confirmed && detailedIds.has(item.id) ? 'detailed_playbook' : depth,
    };
  });
  const ranked = items.sort((a, b) => {
    const aValue = a.potential_value?.base_monthly_capacity_usd || 0;
    const bValue = b.potential_value?.base_monthly_capacity_usd || 0;
    if (a.kind !== b.kind) return a.kind === 'confirmed' ? -1 : 1;
    return bValue - aValue || a.id.localeCompare(b.id);
  }).map((item, index) => ({ ...item, priority_rank: index + 1 }));
  const confirmedValue = ranked
    .filter((item) => item.kind === 'confirmed')
    .reduce((sum, item) => sum + (item.potential_value?.base_monthly_capacity_usd || 0), 0);
  return ranked.map((item) => {
    const share = confirmedValue && item.potential_value?.base_monthly_capacity_usd != null
      ? item.potential_value.base_monthly_capacity_usd / confirmedValue
      : null;
    const material = share != null && share >= MATERIALITY_SHARE;
    return {
      ...item,
      modeled_value_share: share == null ? null : Number(share.toFixed(4)),
      material,
      depth: item.kind === 'confirmed' && (material || item.depth === 'detailed_playbook')
        ? 'detailed_playbook'
        : item.depth,
      materiality_rule: materialityRule(),
    };
  });
}

function completenessFailures(record) {
  const failures = [];
  const items = record.opportunity_portfolio || [];
  for (const item of items.filter((entry) => entry.material)) {
    if (item.depth !== 'detailed_playbook') failures.push(`${item.id} is material and lacks a detailed playbook`);
  }
  for (const item of items.filter((entry) => entry.depth === 'detailed_playbook')) {
    const chapter = record.playbooks?.[item.id] || record.playbooks?.[item.id.replace(/-/g, '_')] || {};
    if (!(chapter.comparison_rows || []).length) failures.push(`${item.id} comparison table missing`);
    if (!(chapter.commercial_rows || []).length && !(chapter.documented_path)) failures.push(`${item.id} commercial rows missing`);
    if (!(chapter.configuration_steps || []).length && !chapter.documented_path) failures.push(`${item.id} setup instructions missing`);
    if (!(record.workflows || []).some((graph) => graph.id === item.id && (graph.current || graph.proposed))) {
      failures.push(`${item.id} workflow graph missing`);
    }
  }
  const toolkitFiles = record.toolkit_files || [];
  if (record.company_name === 'Fieldnote' && toolkitFiles.length) {
    if (!toolkitFiles.some((name) => /note-prompt/.test(name))) failures.push('sales-note prompt missing from toolkit');
    if (!toolkitFiles.some((name) => /support-response-prompt|response-prompt/.test(name))) failures.push('support prompt missing from toolkit');
  }
  return failures;
}

module.exports = { portfolio, completenessFailures, MATERIALITY_SHARE };
