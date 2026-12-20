'use strict';

function technologyStrategy(profile, supportPlaybook) {
  const rows = supportPlaybook?.deliverable_completeness?.commercial_rows || [];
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
    ],
    duplicate_subscriptions: [
      'Do not buy another helpdesk, CRM, or knowledge tool for these pilots.',
      'Intercom, Notion, and HubSpot published prices are references for the current stack, not purchase recommendations.',
    ],
    overlapping_capabilities: [
      'Intercom Copilot and Notion AI can both draft. Neither is required for the first dry run.',
      'Fin automatic answers overlap the human-send rule and stay off.',
    ],
    conflicting_recommendations: [
      'The support playbook leaves Copilot off for the first dry run. The blueprint keeps that decision.',
      'A later Stripe lookup would conflict with the payment-data prohibition unless the response fields are confirmed first.',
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
    published_references: rows.map((row) => ({
      product: row.product,
      plans: row.plans,
      add_ons: row.add_ons || [],
      trial: row.trial || null,
      billing_period: row.billing_period || null,
      source_url: row.source_url,
      note: row.note,
    })),
    coherent_stack: 'Intercom plus Notion for support drafts, HubSpot for sales notes, Stripe unchanged, Slack and GitHub unused in the first pilots.',
  };
}

module.exports = { technologyStrategy };
