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
  assert.ok(resolved.listed >= 90, `expected near-complete coverage, listed=${resolved.listed}`);
  assert.equal(resolved.total, 100);

  const top25 = resolved.servers.filter((r) => r.rank <= 25);
  assert.equal(top25.length, 25);
  for (const row of top25) {
    assert.equal(row.status, 'listed', `Top 25 gap at #${row.rank} ${row.service}`);
    assert.ok(row.slug);
    assert.ok(findMcpServerBySlug(row.slug));
  }

  for (const slug of [
    'slack',
    'zendesk',
    'intercom',
    'servicenow',
    'workday',
    'tableau',
    'okta',
    'databricks',
    'docusign',
    'posthog',
  ]) {
    assert.ok(findMcpServerBySlug(slug), `missing ${slug}`);
  }

  const intentionalMissing = resolved.servers.filter((r) => r.status === 'missing');
  for (const row of intentionalMissing) {
    assert.ok(
      /linkedin|sap/i.test(row.service),
      `unexpected missing #${row.rank} ${row.service}`,
    );
  }

  assert.equal(isReservedMcpPath('business'), true);

  console.log(
    `MCP business Top 100 tests passed (listed=${resolved.listed}, missing=${resolved.missing})`,
  );
}

main();
