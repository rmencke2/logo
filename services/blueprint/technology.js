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

function technologyStrategy(profile, supportPlaybook, salesPlaybook) {
  const rows = [...commercialRows(supportPlaybook), ...commercialRows(salesPlaybook)];
  const seen = new Set();
  const published = rows.filter((row) => {
    const key = `${row.product}|${row.source_url}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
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
    published_references: published,
    comparison_tables: {
      support: supportPlaybook?.product_comparisons || supportPlaybook?.deliverable_completeness?.comparison_rows || [],
      sales_notes: salesPlaybook?.product_comparisons || salesPlaybook?.deliverable_completeness?.comparison_rows || [],
    },
    coherent_stack: 'Intercom plus Notion for support drafts, HubSpot for sales notes, Stripe unchanged, Slack and GitHub unused in the first pilots. No new meeting-note purchase is recommended.',
  };
}

module.exports = { technologyStrategy };
