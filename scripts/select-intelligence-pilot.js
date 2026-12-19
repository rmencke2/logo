'use strict';

/**
 * Bounded Phase 5A pilot selection. Population is the published in-repo catalog.
 * Live submission files are gitignored and were not available in this environment.
 */
const SAMPLE = [
  { slug: 'quickbooks', bucket: 'official-mcp-accounting', source: 'manual' },
  { slug: 'xero', bucket: 'official-mcp-accounting', source: 'generated+top100' },
  { slug: 'stripe', bucket: 'official-mcp-payments', source: 'manual' },
  { slug: 'shopify', bucket: 'official-mcp-ecommerce', source: 'manual' },
  { slug: 'klaviyo', bucket: 'official-mcp-ecommerce', source: 'manual' },
  { slug: 'hubspot', bucket: 'official-mcp-crm', source: 'manual' },
  { slug: 'salesforce', bucket: 'official-mcp-crm', source: 'manual' },
  { slug: 'gmail', bucket: 'official-mcp-communication', source: 'manual' },
  { slug: 'google-drive', bucket: 'official-mcp-files', source: 'manual' },
  { slug: 'slack', bucket: 'official-mcp-communication', source: 'manual' },
  { slug: 'intercom', bucket: 'official-mcp-support', source: 'manual' },
  { slug: 'notion', bucket: 'official-mcp-knowledge', source: 'manual' },
  { slug: 'github', bucket: 'official-mcp-engineering', source: 'manual' },
  { slug: 'netsuite', bucket: 'official-mcp-accounting', source: 'manual' },
  { slug: 'n8n', bucket: 'official-mcp-automation', source: 'manual' },
  { slug: 'zapier', bucket: 'community-or-partner-mcp', source: 'manual' },
  { slug: 'google-search-console', bucket: 'community-mcp-with-docs', source: 'manual' },
  { slug: 'qovia', bucket: 'community-mcp-with-docs', source: 'manual' },
  { slug: 'invoice-payment-id-validator', bucket: 'community-mcp-poor-docs', source: 'manual' },
  { slug: 'cassette', bucket: 'mcp-missing-docs', source: 'manual' },
  { slug: 'camdentools.com', bucket: 'webmcp-commerce', source: 'webmcp' },
  { slug: '4over4.com', bucket: 'webmcp-commerce', source: 'webmcp' },
  { slug: 'econsor.de', bucket: 'webmcp-productivity', source: 'webmcp' },
  { slug: 'bahi.naklitechie.com', bucket: 'webmcp-finance', source: 'webmcp' },
  { slug: 'mcp-app-openai-mcp-extensions-plugins-bits-and-bolts', bucket: 'mcp-app', source: 'mcp-apps' },
];

if (require.main === module) {
  console.log(JSON.stringify({
    methodology: 'Hand-selected 25 published catalog rows covering official and community MCP, WebMCP, one MCP App, mixed documentation quality, and the three assessment stacks. Live submission inbox files were unavailable.',
    count: SAMPLE.length,
    sample: SAMPLE,
  }, null, 2));
}

module.exports = { SAMPLE };
