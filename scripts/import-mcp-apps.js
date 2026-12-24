'use strict';

/**
 * Seed ChatGPT plugin / MCP App listings from openai/mcp-extensions.
 *
 *   node scripts/import-mcp-apps.js
 *   node scripts/import-mcp-apps.js --apply
 *
 * Without --apply the catalog file is left unchanged.
 */

const fs = require('fs');
const path = require('path');
const { runMcpAppIngest } = require('../services/webmcp/mcpAppIngest');

const { SITES_GZ_PATH } = require('../services/webmcp/catalogStore');

const ROOT = path.join(__dirname, '..');
const APPS_PATH = path.join(ROOT, 'data', 'webmcp-mcp-apps.json');
const SITES_PATH = SITES_GZ_PATH;

function summarize(document) {
  return {
    generated_at: document.generated_at,
    wrote: document.wrote === true,
    sdk_version: document.sdk_version,
    github_discovery: document.github_discovery,
    report: document.report,
    listings: (document.listings || []).map((listing) => ({
      host: listing.host,
      name: listing.name,
      entity_type: listing.entity_type,
      category: listing.category_slug,
      verification_status: listing.verification_status,
      sdk_version: listing.sdk_version,
      platform_support: listing.platform_support,
      host_platforms: listing.host_platforms,
      webmcp_api_versions: listing.webmcp_api_versions,
      tool_surfaces: listing.tool_surfaces,
      ui_tools: (listing.tools || []).filter((tool) => tool.tool_surface === 'webmcp_ui_tools').map((tool) => tool.name),
      server_tools: (listing.tools || []).filter((tool) => tool.tool_surface === 'server_mcp_tools').map((tool) => tool.name),
      source_url: listing.source_url,
    })),
  };
}

async function main() {
  const apply = process.argv.includes('--apply');
  const document = await runMcpAppIngest({
    apply,
    appsPath: APPS_PATH,
    sitesPath: SITES_PATH,
  });
  const summary = summarize(document);
  const outDir = process.env.WEBMCP_ARTIFACT_DIR || '/opt/cursor/artifacts';
  try {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'mcp-apps-ingest.json'), `${JSON.stringify(summary, null, 2)}\n`);
  } catch (error) {
    console.error(`artifact write skipped: ${error.message}`);
  }
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((error) => {
  console.error(error && error.stack ? error.stack : error);
  process.exit(1);
});
