'use strict';

const assert = require('node:assert/strict');
const {
  TOOL_DEFINITIONS,
  handleToolCall,
  searchMcpServers,
  textSummary,
} = require('../services/mcpDiscoveryTools');
const {
  serverUiCapabilities,
  listUiResources,
  readUiResource,
  WORKBENCH_URI,
  RESOURCE_MIME_TYPE,
  UI_EXTENSION_ID,
} = require('../services/mcpDiscoveryApps');

async function main() {
  const caps = serverUiCapabilities();
  assert.ok(caps.tools);
  assert.ok(caps.resources);
  assert.ok(caps.extensions[UI_EXTENSION_ID].mimeTypes.includes(RESOURCE_MIME_TYPE));

  const listed = listUiResources();
  assert.ok(listed.resources.some((r) => r.uri === WORKBENCH_URI));
  assert.equal(listed.resources[0].mimeType, RESOURCE_MIME_TYPE);

  const resource = readUiResource(WORKBENCH_URI);
  assert.ok(resource.contents[0].text.includes('<!DOCTYPE html>'));
  assert.ok(resource.contents[0].text.includes('Influzer'));
  assert.equal(resource.contents[0].mimeType, RESOURCE_MIME_TYPE);
  assert.ok(resource.contents[0]._meta.ui.csp);
  assert.ok(resource.contents[0]._meta['openai/widgetCSP']);

  const names = TOOL_DEFINITIONS.map((t) => t.name);
  for (const required of [
    'search_mcp_servers',
    'get_mcp_server',
    'recommend_mcp_servers',
    'list_mcp_topics',
    'compare_mcp_servers',
    'generate_mcp_config',
    'build_mcp_stack',
    'check_mcp_server_health',
    'generate_mcp_stack_export',
  ]) {
    assert.ok(names.includes(required), `missing tool ${required}`);
  }

  for (const tool of TOOL_DEFINITIONS) {
    if (tool.name === 'submit_mcp_server') {
      assert.equal(tool.annotations.readOnlyHint, false);
      assert.equal(tool.annotations.destructiveHint, false);
      assert.equal(tool.annotations.idempotentHint, true);
      assert.equal(tool.annotations.openWorldHint, true);
      assert.match(tool.description, /human review/i);
      assert.match(tool.description, /Nothing is published automatically/);
    } else {
      assert.equal(tool.annotations.readOnlyHint, true);
    }
    assert.equal(tool._meta.ui.resourceUri, WORKBENCH_URI);
    assert.equal(tool._meta['openai/outputTemplate'], WORKBENCH_URI);
    assert.equal(tool._meta['openai/widgetAccessible'], true);
  }

  const search = searchMcpServers({ query: 'github', limit: 3 });
  assert.ok(Array.isArray(search.servers));
  assert.ok(search.servers.length >= 1);

  const searchResult = await handleToolCall('search_mcp_servers', { query: 'github', limit: 3 });
  assert.ok(searchResult.content[0].type === 'text');
  assert.ok(searchResult.content[0].text.length > 10);
  assert.ok(searchResult.content[0].text.length < 2000, 'text summary should stay compact');
  assert.ok(searchResult.structuredContent);
  assert.ok(Array.isArray(searchResult.structuredContent.servers));
  assert.notEqual(
    searchResult.content[0].text.trim().startsWith('{'),
    true,
    'non-UI clients should get a prose/summary line, not raw JSON dump',
  );

  const compare = await handleToolCall('compare_mcp_servers', {
    slugs: ['github', 'playwright-mcp'],
  });
  assert.equal(compare.structuredContent.view, 'compare');
  assert.ok(Array.isArray(compare.structuredContent.missing_fields));
  assert.ok(compare.structuredContent.servers.length >= 1);
  for (const row of compare.structuredContent.servers) {
    assert.ok(row.license === 'not_in_catalog' || typeof row.license === 'string');
    assert.ok(row.last_commit === 'not_in_catalog' || typeof row.last_commit === 'string');
  }

  const config = await handleToolCall('generate_mcp_config', {
    slug: 'influzer-mcp-discovery',
    client: 'cursor',
  });
  assert.equal(config.structuredContent.view, 'config');
  assert.ok(config.structuredContent.clients.cursor.code.includes('influzer.ai/mcp/discovery'));
  assert.ok(!/sk-[a-zA-Z0-9]{10,}/.test(config.structuredContent.code || ''));

  const health = await handleToolCall('check_mcp_server_health', {
    slug: 'influzer-mcp-discovery',
  });
  assert.equal(health.structuredContent.view, 'health');
  assert.ok(['probed_ok', 'probed_failing', 'not_probed'].includes(health.structuredContent.probe_state));
  assert.ok(health.structuredContent.probe_reason);
  assert.ok(
    health.structuredContent.last_commit === 'not_in_catalog' ||
      typeof health.structuredContent.last_commit === 'string',
  );
  assert.equal(health.structuredContent.safety_badge ?? null, null);

  const stack = await handleToolCall('build_mcp_stack', {
    goal: 'browser automation for QA',
    limit: 3,
  });
  assert.equal(stack.structuredContent.view, 'stack');
  assert.ok(stack.structuredContent.recommendation);

  const exported = await handleToolCall('generate_mcp_stack_export', {
    slugs: ['influzer-mcp-discovery'],
    client: 'cursor',
    goal: 'directory search',
  });
  assert.equal(exported.structuredContent.view, 'export');
  assert.ok(exported.structuredContent.config.includes('mcpServers'));
  assert.ok(exported.structuredContent.readme.includes('Not a safe-to-install'));

  assert.match(textSummary({ error: 'boom' }), /Error: boom/);

  // Unknown resource
  assert.equal(readUiResource('ui://nope'), null);

  console.log('mcp discovery apps tests passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
