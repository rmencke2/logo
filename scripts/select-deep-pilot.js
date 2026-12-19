'use strict';

/**
 * Phase 5B deep-research sample. Chosen from the Phase 5A 25-listing pilot
 * and published catalog rows. Includes harder retrieval cases, not only
 * products with easy documentation.
 */
const SAMPLE = [
  {
    slug: 'quickbooks',
    bucket: 'accounting',
    businesses: ['harbor-ledger'],
    reason: 'Harbor Ledger stack. Phase 5A documented create_bill; extraction and approval stayed unknown.',
    extra_seeds: [
      'https://quickbooks.intuit.com/pricing/',
      'https://developer.intuit.com/app/developer/qbo/docs/get-started',
    ],
  },
  {
    slug: 'xero',
    bucket: 'accounting',
    businesses: ['harbor-ledger'],
    reason: 'Harbor alternative. Phase 5A official docs were empty and capabilities stayed vendor-declared.',
    extra_seeds: [
      'https://www.xero.com/us/pricing-plans/',
      'https://developer.xero.com/documentation/',
      'https://developer.xero.com/documentation/api/accounting/overview',
      'https://github.com/XeroAPI/xero-mcp-server/blob/main/README.md',
    ],
  },
  {
    slug: 'shopify',
    bucket: 'ecommerce',
    businesses: ['northline-goods'],
    reason: 'Northline stack. Order retrieval stayed vendor-declared in Phase 5A.',
    extra_seeds: [
      'https://www.shopify.com/pricing',
      'https://shopify.dev/docs/api/shopify-mcp',
      'https://shopify.dev/docs/api/shopify-mcp.md',
      'https://shopify.dev/docs/apps/build/orders',
    ],
  },
  {
    slug: 'klaviyo',
    bucket: 'ecommerce',
    businesses: ['northline-goods'],
    reason: 'Northline marketing stack. Needed to test whether campaign tools are narrower than product capabilities.',
    extra_seeds: [
      'https://www.klaviyo.com/pricing',
    ],
  },
  {
    slug: 'gmail',
    bucket: 'communication',
    businesses: ['harbor-ledger', 'fieldnote'],
    reason: 'Used by Harbor and Fieldnote. Draft-without-send is limited approval evidence.',
    extra_seeds: [
      'https://developers.google.com/workspace/gmail/api/guides',
    ],
  },
  {
    slug: 'google-drive',
    bucket: 'professional-services',
    businesses: ['harbor-ledger'],
    reason: 'Harbor filing. Phase 5A left Drive tools vendor-declared.',
    extra_seeds: [
      'https://developers.google.com/workspace/drive/api/guides/about-sdk',
    ],
  },
  {
    slug: 'hubspot',
    bucket: 'professional-services',
    businesses: ['fieldnote'],
    reason: 'Fieldnote CRM notes. Docs URL is a developer homepage, not a capability page.',
    extra_seeds: [
      'https://www.hubspot.com/pricing',
      'https://developers.hubspot.com/docs/api/overview',
    ],
  },
  {
    slug: 'stripe',
    bucket: 'professional-services',
    businesses: ['fieldnote'],
    reason: 'Fieldnote payments. Phase 5A retrieved pages but stored no documentation-supported claims.',
    extra_seeds: [
      'https://stripe.com/pricing',
      'https://docs.stripe.com/mcp',
    ],
  },
  {
    slug: 'intercom',
    bucket: 'communication',
    businesses: ['fieldnote'],
    reason: 'Fieldnote support. Phase 5A stored one homepage price with unknown applicability.',
    extra_seeds: [
      'https://www.intercom.com/pricing',
    ],
  },
  {
    slug: 'zapier',
    bucket: 'automation',
    businesses: ['harbor-ledger', 'northline-goods', 'fieldnote'],
    reason: 'Automation across the three businesses. Phase 5A retrieval failed on redirects.',
    extra_seeds: [
      'https://zapier.com/pricing',
      'https://docs.zapier.com/platform/quickstart/introduction',
    ],
  },
];

const BUDGET = {
  products: 10,
  max_pages_per_product: 8,
  page_budget_ms_per_product: 90000,
  model: 'gpt-6.2-sol',
  max_model_calls_per_product: 2,
  max_cost_usd_per_product: 0.5,
  max_cost_usd_total: 5,
  notes: 'List-price ceiling, not an invoice. Retrieval stays HTTPS-only and does not bypass access controls.',
};

if (require.main === module) {
  console.log(JSON.stringify({ methodology: 'Hand-selected 10 Phase 5A catalog products covering accounting, e-commerce, professional services, communication, and automation, including harder documentation cases.', sample: SAMPLE, budget: BUDGET }, null, 2));
}

module.exports = { SAMPLE, BUDGET };
