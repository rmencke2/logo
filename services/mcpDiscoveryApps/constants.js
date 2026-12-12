'use strict';

/** MCP Apps extension id (SEP-1865). */
const UI_EXTENSION_ID = 'io.modelcontextprotocol/ui';

/** Required MIME for MCP App HTML resources. */
const RESOURCE_MIME_TYPE = 'text/html;profile=mcp-app';

const WORKBENCH_URI = 'ui://influzer-discovery/workbench.html';

/**
 * Minimal CSP — self-contained HTML (inline script/style only).
 * No external script/CDN domains. Images from Influzer logos only if needed later.
 */
const WORKBENCH_CSP = {
  connectDomains: [],
  resourceDomains: ['https://www.influzer.ai'],
  frameDomains: [],
  baseUriDomains: [],
};

const UI_RESOURCE_META = {
  ui: {
    csp: WORKBENCH_CSP,
    prefersBorder: true,
  },
  // ChatGPT openExternal allowlist (legacy key still required for redirects).
  'openai/widgetCSP': {
    connect_domains: [],
    resource_domains: ['https://www.influzer.ai'],
    redirect_domains: ['https://www.influzer.ai'],
  },
  'openai/widgetPrefersBorder': true,
  'openai/widgetDescription':
    'Influzer MCP Discovery workbench — explore, compare, and copy install configs for MCP servers.',
};

module.exports = {
  UI_EXTENSION_ID,
  RESOURCE_MIME_TYPE,
  WORKBENCH_URI,
  WORKBENCH_CSP,
  UI_RESOURCE_META,
};
