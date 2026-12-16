'use strict';

const assert = require('node:assert/strict');
const {
  loadBusinessTop100Config,
  getBusinessTop100Servers,
} = require('../data/mcp-business-top100');
const { clearMcpCache, findMcpServerBySlug } = require('../services/mcpDirectoryService');
const { isReservedMcpPath } = require('../services/mcpSubmissionService');

function main() {
  const config = loadBusinessTop100Config();
  assert.ok(config.items.length === 100, `expected 100 ranks, got ${config.items.length}`);
  assert.match(config.description, /business/i);

  clearMcpCache();
  const resolved = getBusinessTop100Servers({ findBySlug: findMcpServerBySlug, limit: 100 });
  assert.ok(resolved.listed >= 25, `expected strong Top 25 coverage, listed=${resolved.listed}`);
  assert.equal(resolved.total, 100);

  const top25 = resolved.servers.filter((r) => r.rank <= 25);
  assert.equal(top25.length, 25);
  for (const row of top25) {
    assert.equal(row.status, 'listed', `Top 25 gap at #${row.rank} ${row.service}`);
    assert.ok(row.slug);
    assert.ok(findMcpServerBySlug(row.slug));
  }

  assert.ok(findMcpServerBySlug('slack'));
  assert.ok(findMcpServerBySlug('google-analytics'));
  assert.ok(findMcpServerBySlug('power-bi'));
  assert.ok(findMcpServerBySlug('quickbooks'));
  assert.ok(findMcpServerBySlug('zoom'));
  assert.ok(findMcpServerBySlug('sharepoint'));
  assert.ok(findMcpServerBySlug('filesystem'));
  assert.ok(findMcpServerBySlug('brave-search'));

  assert.equal(isReservedMcpPath('business'), true);

  console.log(
    `MCP business Top 100 tests passed (listed=${resolved.listed}, missing=${resolved.missing})`,
  );
}

main();
