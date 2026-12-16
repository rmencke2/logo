'use strict';

const assert = require('node:assert/strict');
const { loadStartHereConfig, getStartHereServers } = require('../data/mcp-start-here');
const { clearMcpCache, findMcpServerBySlug } = require('../services/mcpDirectoryService');

function main() {
  const config = loadStartHereConfig();
  assert.ok(config.items.length >= 8, 'Start here needs a real shortlist');
  assert.ok(config.headline);
  assert.match(config.blurb, /not a SAFE badge|not a safe/i);

  clearMcpCache();
  const resolved = getStartHereServers({ findBySlug: findMcpServerBySlug, limit: 12 });
  assert.ok(resolved.servers.length >= 8, `expected resolved picks, got ${resolved.servers.length}`);
  for (const row of resolved.servers) {
    assert.ok(row.slug);
    assert.ok(row.name);
    assert.ok(row.why || row.shortDesc);
    assert.ok(row.job);
  }
  assert.ok(resolved.servers.some((s) => s.slug === 'influzer-mcp-discovery'));
  assert.ok(resolved.servers.some((s) => s.slug === 'github'));
  assert.ok(resolved.servers.some((s) => s.slug === 'slack'));
  assert.ok(resolved.servers.some((s) => s.slug === 'gmail'));
  assert.ok(!resolved.servers.some((s) => !findMcpServerBySlug(s.slug)));

  console.log('MCP Start here tests passed');
}

main();
