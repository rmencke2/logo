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
    assert.ok(row.featured_facts, `Top 25 missing featured facts at #${row.rank}`);
    assert.ok(
      row.access === 'read_only' || row.access === 'read_write',
      `Top 25 access at #${row.rank}: ${row.access}`,
    );
    assert.ok(row.access_label, `Top 25 access_label at #${row.rank}`);
    assert.ok(row.auth, `Top 25 auth at #${row.rank}`);
    assert.ok(row.auth_label, `Top 25 auth_label at #${row.rank}`);
    assert.ok(row.docs_url, `Top 25 docs_url at #${row.rank}`);
    assert.match(row.docs_url, /^https:\/\//, `Top 25 docs_url scheme at #${row.rank}`);
  }

  const gmail = top25.find((r) => r.slug === 'gmail');
  assert.ok(gmail);
  assert.equal(gmail.access, 'read_write');
  assert.equal(gmail.auth, 'oauth');
  assert.equal(gmail.official, 'official_ga');
  assert.equal(gmail.readiness, 'production');

  const ga4 = top25.find((r) => /analytics|ga4/i.test(r.slug) || /Analytics/i.test(r.service));
  assert.ok(ga4, 'expected GA4 in Top 25');
  assert.equal(ga4.access, 'read_only');
  assert.equal(ga4.official, 'official_oss');

  for (const row of resolved.servers) {
    assert.ok(row.official, `missing official at #${row.rank}`);
    assert.ok(row.official_label, `missing official_label at #${row.rank}`);
    assert.ok(row.readiness, `missing readiness at #${row.rank}`);
    assert.ok(row.readiness_label, `missing readiness_label at #${row.rank}`);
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
