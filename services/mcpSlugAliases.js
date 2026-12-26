'use strict';

/** Old or guessed slugs that a person here decided belong to a listing. */
const MCP_SLUG_ALIASES = {
  'xgr-network': 'xgr-mcp',
  'xgr-network-mcp': 'xgr-mcp',
  'https-mcp-xgr-network-mcp': 'xgr-mcp',
  'mcp-xgr-network-mcp': 'xgr-mcp',
  macaly: 'macaly-cloud',
  'macaly-com': 'macaly-cloud',
  'com-agentxhq-agentx': 'agentx',
  'com-agentxhq-agentx-mcp': 'agentx',
  'dev-agentseo-www-agentseo-mcp': 'agentseo',
  'com-mostrecommendedbooks-books': 'most-recommended-books',
  'com-transcriptfetch-youtube-transcripts': 'transcriptfetch',
  'email-palisade-palisade': 'palisade-dmarc-agent',
  'ai-taskfolk-mcp': 'taskfolk',
  'com-easygroupflights-easygroupflights': 'easygroupflights-mcp',
  'ai-lamdis-exchange': 'lamdis-exchange',
  'io-github-changchinfu-mcp-gauge': 'truth-bear-gauge',
  'io-github-akzar1el-mcp-trendpulse': 'mcp-trendpulse',
  'io-github-akzar1el-mcp-geo': 'digestseo-geo-mcp',
  'cc-yapapp-yap': 'yap-mcp',
  'ai-eximagent-eximagent': 'eximagent',
  'com-botsrated-botsrated': 'botsrated',
  'ai-connectmachine-connectmachine': 'connectmachine',
  'ai-screenweaver-screenweaver': 'screenweaver',
  'com-callmemcp-call-me': 'callmemcp',
  'com-aiagentcycle-aiagentcycle': 'aiagentcycle',
  'com-geonode-mcp': 'geonode-mcp-server',
  'retro-diffusion-retro-diffusion-mcp': 'ai-retrodiffusion-pixel-art',
  'ambix-ai-ambix-ai': 'ai-ambix-ambix',
  ga4: 'google-analytics',
  'google-analytics-4': 'google-analytics',
  powerbi: 'power-bi',
  'power-bi-fabric': 'power-bi',
  'quickbooks-online': 'quickbooks',
  qbo: 'quickbooks',
  'sharepoint-onedrive': 'sharepoint',
  'microsoft-sharepoint': 'sharepoint',
  postgresql: 'postgres',
  entra: 'entra-id',
  'microsoft-entra': 'entra-id',
  'microsoft-entra-id': 'entra-id',
  'microsoft-entra-id-mcp-server': 'entra-id',
  dynamics: 'dynamics-365',
  'dynamics365': 'dynamics-365',
  'ms-dynamics': 'dynamics-365',
  'zoho': 'zoho-crm',
  'zoho-one': 'zoho-crm',
  gsc: 'google-search-console',
  'search-console': 'google-search-console',
  falcon: 'crowdstrike',
  'amazon-sp': 'amazon-selling-partner',
  'selling-partner': 'amazon-selling-partner',
};

function mcpSlugAlias(slug) {
  const key = String(slug || '').trim().toLowerCase();
  return MCP_SLUG_ALIASES[key] || null;
}

module.exports = { mcpSlugAlias };
