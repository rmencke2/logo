'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { filterSiteRecords, filterToolRecords } = require('../services/webmcpDirectoryService');
const {
  CATEGORY_SLUG,
  CATEGORY_NAME,
  V030_PLATFORM_SUPPORT,
  defaultPlatformSupport,
  normalizeMcpAppListing,
  extractRegisteredTools,
  ensureMcpAppCategory,
  validateMcpAppSubmission,
} = require('../services/webmcp/mcpApps');
const { buildOfficialListings, mergeListings } = require('../services/webmcp/mcpAppIngest');
const { acceptMcpAppSubmission } = require('../services/webmcp/mcpAppSubmissions');
const {
  parseWebmcpPlatformSupport,
  extractHeadingSection,
  buildObservation,
  diffObservations,
} = require('../services/webmcp/openaiWebmcpMonitor');

const SPEC_TABLE = `
## Platform Support

| Feature                                                       | Desktop                             | Web                                    | iOS                                            | Android                                        |
| ------------------------------------------------------------- | ----------------------------------- | -------------------------------------- | ---------------------------------------------- | ---------------------------------------------- |
| [Tab label](#tab-label)                                       | Supported                           | Supported                              | Not supported                                  | Not supported                                  |
| [WebMCP](#webmcp)                                             | Supported                           | Not supported                          | Not supported                                  | Not supported                                  |
| [Extended forms](#openai-form-elicitation)                    | Supported                           | [Supported*](#openai-form-elicitation) | Not supported                                  | Not supported                                  |

### WebMCP

Agents can discover and call tools that expanded MCP Apps register through [\`document.modelContext\`](https://webmachinelearning.github.io/webmcp/).

## \`ui/message\` Extensions
`;

function flippedSpec(which) {
  return SPEC_TABLE.replace(
    '| [WebMCP](#webmcp)                                             | Supported                           | Not supported                          | Not supported                                  | Not supported                                  |',
    which === 'web'
      ? '| [WebMCP](#webmcp)                                             | Supported                           | Supported                              | Not supported                                  | Not supported                                  |'
      : '| [WebMCP](#webmcp)                                             | Supported                           | Not supported                          | Supported                                      | Not supported                                  |',
  );
}

function testSchemaDefaults() {
  const listing = normalizeMcpAppListing({
    name: 'Example App',
    source_url: 'https://github.com/example/app',
    tools: [{
      name: 'lookup',
      description: 'Look up a record',
      tool_surface: 'webmcp_ui_tools',
      inputSchema: { type: 'object', properties: {} },
    }],
    webmcp_api_versions: ['document.modelContext'],
  });
  assert.strictEqual(listing.category, CATEGORY_NAME);
  assert.strictEqual(listing.category_slug, CATEGORY_SLUG);
  assert.strictEqual(listing.entity_type, 'mcp_app_webmcp');
  assert.deepStrictEqual(listing.platform_support, V030_PLATFORM_SUPPORT);
  assert.deepStrictEqual(listing.host_platforms, ['chatgpt-desktop']);
  assert.deepStrictEqual(listing.tool_surfaces, ['webmcp_ui_tools']);
  assert.strictEqual(listing.verification_status, 'unverified');
  assert.strictEqual(listing.tools[0].tool_surface, 'webmcp_ui_tools');
  assert.strictEqual(listing.sdk_version, null);
  assert.deepStrictEqual(defaultPlatformSupport({ web: 'supported', desktop: 'nope' }), {
    desktop: 'supported',
    web: 'supported',
    ios: 'unsupported',
    android: 'unsupported',
  });
}

function testFilters() {
  const plugin = normalizeMcpAppListing({
    name: 'Bits',
    entity_type: 'chatgpt_plugin_webmcp',
    source_url: 'https://github.com/openai/mcp-extensions/tree/main/plugins/bits-and-bolts',
    verification_status: 'verified',
    sdk_version: '@openai/mcp-extensions@0.3.0',
    webmcp_api_versions: ['document.modelContext'],
    tools: [
      { name: 'read_view', description: 'Read', tool_surface: 'webmcp_ui_tools', kind: 'answer' },
      { name: 'cad.browse', description: 'Browse', tool_surface: 'server_mcp_tools', kind: 'act' },
    ],
  });
  const website = {
    host: 'example.com',
    name: 'Example',
    category: 'Commerce',
    category_slug: 'commerce',
    site_type: 'live',
    verification_status: 'unverified',
    tool_count: 1,
    tools: [{ name: 'search', description: 'Search', kind: 'answer', implementation_type: 'imperative' }],
    webmcp_api_versions: ['document.modelContext'],
  };
  const sites = [website, plugin];
  const categoryHits = filterSiteRecords(sites, { category: CATEGORY_SLUG });
  assert.strictEqual(categoryHits.length, 1);
  assert.strictEqual(categoryHits[0].host, plugin.host);
  const desktopHits = filterSiteRecords(sites, { platform: 'chatgpt-desktop' });
  assert.strictEqual(desktopHits.length, 1);
  const webHits = filterSiteRecords(sites, { platform: 'chatgpt-web' });
  assert.strictEqual(webHits.length, 0);
  const uiTools = filterToolRecords(sites, { category: CATEGORY_SLUG, tool_surface: 'webmcp_ui_tools' });
  assert.deepStrictEqual(uiTools.map((tool) => tool.name), ['read_view']);
  assert.strictEqual(uiTools[0].tool_surface, 'webmcp_ui_tools');
  const serverTools = filterToolRecords(sites, { tool_surface: 'server_mcp_tools' });
  assert.deepStrictEqual(serverTools.map((tool) => tool.name), ['cad.browse']);
  const categories = ensureMcpAppCategory([{ slug: 'commerce', name: 'Commerce', site_count: 1, tool_count: 1 }], sites);
  const entry = categories.find((category) => category.slug === CATEGORY_SLUG);
  assert.strictEqual(entry.name, CATEGORY_NAME);
  assert.strictEqual(entry.site_count, 1);
  assert.strictEqual(entry.tool_count, 2);
}

function testToolExtraction() {
  const source = `
  document.modelContext?.registerTool({
    name: "read_view",
    description: "Read the current part, camera, zoom, and unsaved edits.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    async execute() {
      return "{}";
    },
  });
  server.registerTool(
    "cad.browse",
    {
      description: "Open the full Parts Library.",
      inputSchema: z.object({}),
    },
    async () => view({ page: "library" }),
  );
  `;
  const tools = extractRegisteredTools(source);
  assert.strictEqual(tools.length, 2);
  assert.strictEqual(tools[0].name, 'read_view');
  assert.strictEqual(tools[0].tool_surface, 'webmcp_ui_tools');
  assert.strictEqual(tools[0].inputSchema.type, 'object');
  assert.strictEqual(tools[0].annotations.readOnlyHint, true);
  assert.strictEqual(tools[1].name, 'cad.browse');
  assert.strictEqual(tools[1].tool_surface, 'server_mcp_tools');
  assert.strictEqual(tools[1].inputSchema['x-schema-source'], 'zod');
}

function testPlatformParserAndDiff() {
  const current = parseWebmcpPlatformSupport(SPEC_TABLE);
  assert.deepStrictEqual(current, {
    desktop: 'supported',
    web: 'unsupported',
    ios: 'unsupported',
    android: 'unsupported',
  });
  assert.ok(extractHeadingSection(SPEC_TABLE, 'WebMCP').includes('document.modelContext'));
  const base = buildObservation({
    spec: SPEC_TABLE,
    changelog: '## 0.3.0\n\nNo WebMCP notes.\n',
    packageJson: { name: '@openai/mcp-extensions', version: '0.3.0' },
    docs: { status: 404 },
    extensionsIndex: { status: 200, mentions_webmcp_path: false },
    llmsTxt: [{ url: 'https://developers.openai.com/llms.txt', status: 200, mentions_webmcp_path: false }],
  });
  assert.strictEqual(base.docs.live, false);
  assert.strictEqual(base.sdk_version, '0.3.0');
  assert.deepStrictEqual(diffObservations(null, base), []);

  const web = buildObservation({
    spec: flippedSpec('web'),
    changelog: '## 0.3.0\n\nNo WebMCP notes.\n',
    docs: { status: 404 },
  });
  const webAlerts = diffObservations(base, web);
  assert.ok(webAlerts.some((alert) => alert.type === 'platform_support' && alert.platform === 'web' && alert.to === 'supported'));
  assert.ok(!webAlerts.some((alert) => alert.platform === 'ios'));

  const ios = buildObservation({
    spec: flippedSpec('ios'),
    changelog: '## 0.3.0\n\nNo WebMCP notes.\n',
    docs: { status: 404 },
  });
  const iosAlerts = diffObservations(base, ios);
  assert.ok(iosAlerts.some((alert) => alert.type === 'platform_support' && alert.platform === 'ios' && alert.from === 'unsupported' && alert.to === 'supported'));

  const withSection = buildObservation({
    spec: SPEC_TABLE,
    changelog: '## 0.4.0\n\n### WebMCP\n\nAdded window.toolManager registration.\n',
    docs: { status: 200 },
    llmsTxt: [{ url: 'https://developers.openai.com/llms.txt', status: 200, mentions_webmcp_path: true }],
  });
  const published = diffObservations(base, withSection);
  assert.ok(published.some((alert) => alert.type === 'webmcp_capabilities' && alert.source === 'changelog'));
  assert.ok(published.some((alert) => alert.type === 'docs_published' && alert.via === 'docs_page' && alert.status === 200));
  assert.ok(published.some((alert) => alert.type === 'docs_published' && alert.via === 'llms_txt'));
  assert.ok(!published.some((alert) => alert.type === 'webmcp_capabilities' && alert.source === 'spec'));
}

function testIngestIdempotency() {
  const listings = buildOfficialListings({
    readme: 'Install [Bits & Bolts Remote](https://chatgpt.com/plugins/plugin_example).',
    spec: SPEC_TABLE,
    packageJson: { name: '@openai/mcp-extensions', version: '0.3.0' },
    files: [{
      path: 'plugins/bits-and-bolts/README.md',
      text: 'Bits & Bolts shows MCP App extensions.',
    }, {
      path: 'plugins/bits-and-bolts/package.json',
      text: '{ "dependencies": { "@openai/mcp-extensions": "workspace:*" } }',
    }, {
      path: 'plugins/bits-and-bolts/src/app/controller.ts',
      text: 'document.modelContext?.registerTool({ name: "read_view", description: "Read the view.", inputSchema: { type: "object", properties: {} } });',
    }],
  });
  assert.strictEqual(listings.length, 2);
  const bits = listings.find((listing) => listing.name === 'Bits & Bolts');
  assert.strictEqual(bits.entity_type, 'chatgpt_plugin_webmcp');
  assert.strictEqual(bits.verification_status, 'verified');
  assert.strictEqual(bits.canonical_url, 'https://chatgpt.com/plugins/plugin_example');
  assert.ok(bits.host.includes('bits-and-bolts'));
  assert.notStrictEqual(bits.host, listings[0].host);
  assert.strictEqual(bits.description, 'Bits & Bolts shows MCP App extensions.');
  assert.deepStrictEqual(bits.platform_support, V030_PLATFORM_SUPPORT);
  assert.ok(bits.tools.some((tool) => tool.name === 'read_view' && tool.tool_surface === 'webmcp_ui_tools'));
  const indexed = new Set(['example.com']);
  const first = mergeListings([], listings, indexed);
  assert.strictEqual(first.report.added, 2);
  const second = mergeListings(first.listings, listings, indexed);
  assert.strictEqual(second.report.added, 0);
  assert.strictEqual(second.report.updated, 0);
  assert.strictEqual(second.listings.length, 2);
  const duplicateSite = normalizeMcpAppListing({
    name: 'Already indexed',
    source_url: 'https://example.com/plugin',
    canonical_url: 'https://example.com/',
  });
  const skipped = mergeListings(first.listings, [duplicateSite], indexed);
  assert.strictEqual(skipped.report.skipped_indexed, 1);
  assert.strictEqual(skipped.listings.length, 2);
}

async function testSubmission() {
  assert.throws(() => validateMcpAppSubmission({ name: '', source_url: 'https://github.com/example/app' }), /name is required/);
  assert.throws(() => validateMcpAppSubmission({ name: 'App', source_url: 'http://github.com/example/app' }), /https/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-app-sub-'));
  const filePath = path.join(dir, 'mcp-apps.jsonl');
  const honeypot = await acceptMcpAppSubmission({
    name: 'Bot',
    source_url: 'https://github.com/example/app',
    company_website: 'https://spam.example',
  }, { filePath, assertUrl: async () => {} });
  assert.strictEqual(honeypot.ignored, true);
  assert.strictEqual(fs.existsSync(filePath), false);
  const saved = await acceptMcpAppSubmission({
    name: 'Cabinets',
    source_url: 'https://github.com/example/cabinets',
    entity_type: 'chatgpt_plugin_webmcp',
    sdk_version: '@openai/mcp-extensions@0.3.0',
  }, { filePath, assertUrl: async () => {} });
  assert.strictEqual(saved.submission.published, false);
  assert.strictEqual(saved.submission.verification_status, 'unverified');
  assert.strictEqual(saved.submission.category, CATEGORY_SLUG);
  const lines = fs.readFileSync(filePath, 'utf8').trim().split('\n');
  assert.strictEqual(lines.length, 1);
  const again = await acceptMcpAppSubmission({
    name: 'Cabinets',
    source_url: 'https://github.com/example/cabinets',
  }, { filePath, assertUrl: async () => {} });
  assert.notStrictEqual(again.submission.id, saved.submission.id);
}

async function main() {
  testSchemaDefaults();
  testFilters();
  testToolExtraction();
  testPlatformParserAndDiff();
  testIngestIdempotency();
  await testSubmission();
  console.log('webmcp mcp app tests ok');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
