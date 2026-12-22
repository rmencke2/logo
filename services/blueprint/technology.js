'use strict';

function commercialRows(playbook) {
  return (playbook?.deliverable_completeness?.commercial_rows || playbook?.commercial_information?.rows || []).map((row) => ({
    product: row.product,
    plans: row.plans,
    add_ons: row.add_ons || [],
    trial: row.trial || null,
    billing_period: row.billing_period || null,
    source_url: row.source_url,
    note: row.note,
  }));
}

function publishedFromPlaybooks(playbooks) {
  const rows = Object.values(playbooks || {}).filter(Boolean).flatMap((playbook) => commercialRows(playbook));
  const seen = new Set();
  return rows.filter((row) => {
    const key = `${row.product}|${row.source_url}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function fieldnoteTechnology(profile, supportPlaybook, salesPlaybook) {
  const published = publishedFromPlaybooks({ support: supportPlaybook, sales: salesPlaybook });
  const held = (salesPlaybook?.commercial_information?.published_references || [])
    .filter((row) => /fireflies|otter|gong/i.test(row.product || ''))
    .map((row) => ({
      product: row.product,
      plans: [row.figures],
      add_ons: [],
      trial: null,
      billing_period: null,
      source_url: null,
      note: 'Held comparison reference. Not a purchase recommendation.',
    }));
  return {
    reuse_existing_software: [
      'Intercom Inbox for support drafts. No second helpdesk.',
      'Notion for approved page lookup. No new knowledge base.',
      'HubSpot for sales notes. No second CRM.',
      'Stripe stays the billing system. No lookup connector in the first pilots.',
      'Slack and GitHub stay out of the first support and sales pilots.',
    ],
    shared_integrations: [
      'Support drafts may read approved Notion pages. Sales notes must not inherit that allowlist automatically.',
      'Do not connect GitHub or a whole Notion workspace to the first support pilot.',
      'HubSpot MCP or Breeze may be evaluated later only as a restricted lookup. Neither is required for the first note dry run.',
    ],
    duplicate_subscriptions: [
      'Do not buy another helpdesk, CRM, knowledge tool, or meeting-note product for these pilots.',
      'Intercom, Notion, and HubSpot published prices are references for the current stack, not purchase recommendations.',
    ],
    overlapping_capabilities: [
      'Intercom Copilot and Notion AI can both draft. Neither is required for the first dry run.',
      'Fin automatic answers overlap the human-send rule and stay off.',
      'Breeze Assistant, HubSpot MCP, Fireflies, Otter, and Gong overlap note drafting. They stay conditional or held until the HubSpot seller-save path is tested.',
    ],
    conflicting_recommendations: [
      'The support playbook leaves Copilot off for the first dry run. The blueprint keeps that decision.',
      'A later Stripe lookup would conflict with the payment-data prohibition unless the response fields are confirmed first.',
      'A meeting-note product would add a second capture system. Fieldnote already has HubSpot, and the profile does not state that sales conversations happen in Slack.',
    ],
    technical_dependencies: [
      'Support pilot depends on an approved article allowlist and a person who can send.',
      'Sales-note pilot depends on HubSpot note permissions and a seller who saves the note.',
      'Current plans for Intercom, Notion, and HubSpot are unknown.',
    ],
    consolidation: 'Keep the current stack. Consolidate work onto Intercom, Notion, and HubSpot rather than adding tools.',
    budget: {
      ceiling_monthly_usd: profile.budget_monthly_usd ?? null,
      recommended_new_spend_monthly_usd: 0,
      note: 'The $2,000 ceiling is for new software. These pilots recommend $0 of new software. Current spend is unknown.',
    },
    published_references: [...published, ...held],
    comparison_tables: {
      support: supportPlaybook?.product_comparisons || supportPlaybook?.deliverable_completeness?.comparison_rows || [],
      sales_notes: salesPlaybook?.product_comparisons || salesPlaybook?.deliverable_completeness?.comparison_rows || [],
    },
    coherent_stack: 'Intercom plus Notion for support drafts, HubSpot for sales notes, Stripe unchanged, Slack and GitHub unused in the first pilots. No new meeting-note purchase is recommended.',
  };
}

function technologyStrategy(profile, playbooksOrSupport, salesPlaybook) {
  const fieldnote = !profile || profile.id === 'fieldnote' || profile.company_name === 'Fieldnote';
  if (fieldnote && (salesPlaybook !== undefined || playbooksOrSupport?.opportunity_id || playbooksOrSupport?.schema_version)) {
    return fieldnoteTechnology(profile, playbooksOrSupport, salesPlaybook);
  }
  const playbooks = playbooksOrSupport && !playbooksOrSupport.schema_version && !playbooksOrSupport.opportunity_id
    ? playbooksOrSupport
    : { support: playbooksOrSupport, sales_notes: salesPlaybook };
  const chapters = Object.values(playbooks).filter(Boolean);
  const published = publishedFromPlaybooks(playbooks);
  const stack = (profile.stack || []).map((item) => item.name);
  const comparisons = {};
  for (const [id, playbook] of Object.entries(playbooks)) {
    if (!playbook) continue;
    comparisons[id] = playbook.product_comparisons || playbook.deliverable_completeness?.comparison_rows || [];
  }
  return {
    reuse_existing_software: stack.map((name) => `${name} stays on the current stack unless an official restriction blocks the confirmed workflow.`),
    shared_integrations: [
      'Reuse the named current software before adding a connector.',
      'Do not treat a retrieved official page as proof that this customer account can use the feature.',
    ],
    duplicate_subscriptions: [
      'Do not buy a second system of record for a confirmed workflow in the first pilots.',
      'Published prices are references, not purchase recommendations.',
    ],
    overlapping_capabilities: chapters.flatMap((playbook) => (playbook.alternatives || []).map((item) => `${item.option || item.path}: ${item.tradeoff || item.use || ''}`)).slice(0, 8),
    conflicting_recommendations: [
      'A preferred conditional target is not production authorization.',
      'A documented restriction is not overridden by a positive capability claim.',
      'The improved manual baseline is a control. It is not the AI solution.',
    ],
    technical_dependencies: [
      'Each confirmed pilot depends on recorded or still-unknown plan and permission facts.',
      'Current plans remain unknown unless the customer stated them.',
    ],
    consolidation: `Keep the current stack: ${stack.join(', ') || 'none named'}.`,
    budget: {
      ceiling_monthly_usd: profile.budget_monthly_usd ?? null,
      recommended_new_spend_monthly_usd: 0,
      note: `The ${profile.budget_monthly_usd == null ? 'unstated' : `$${profile.budget_monthly_usd}`} ceiling is for new software. These pilots recommend $0 of new software. Current spend is unknown.`,
    },
    published_references: published,
    comparison_tables: comparisons,
    coherent_stack: `${stack.join(', ') || 'The named current software'} remain the starting systems. No new software purchase is recommended.`,
  };
}

module.exports = { technologyStrategy };
