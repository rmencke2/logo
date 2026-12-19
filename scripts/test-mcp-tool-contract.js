'use strict';

const assert = require('node:assert/strict');
const { TOOL_DEFINITIONS } = require('../services/mcpDiscoveryTools');

const EXPECTED = [
  'search_mcp_servers',
  'get_mcp_server',
  'recommend_mcp_servers',
  'list_mcp_topics',
  'compare_mcp_servers',
  'generate_mcp_config',
  'build_mcp_stack',
  'check_mcp_server_health',
  'generate_mcp_stack_export',
  'submit_mcp_server',
];

const names = TOOL_DEFINITIONS.map((tool) => tool.name);
assert.deepEqual(names, EXPECTED);
for (const tool of TOOL_DEFINITIONS) {
  assert.equal(typeof tool.description, 'string');
  assert.ok(tool.description.length > 20, `${tool.name} description too short`);
  assert.equal(tool.inputSchema.type, 'object');
}

console.log('mcp tool contract ok');
