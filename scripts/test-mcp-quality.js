'use strict';

const assert = require('node:assert/strict');
const {
  computeQualitySignals,
  qualityRankBoost,
  summarizeQuality,
  scoreToolDescriptionUsability,
} = require('./utils/mcp-quality');

function main() {
  const ready = computeQualitySignals(
    {
      slug: 'github',
      transport: 'http',
      tools: [
        { name: 'list_issues', description: 'List issues' },
        { name: 'create_issue', description: 'Create issue' },
      ],
      official: true,
      source: 'manual',
      mcp_endpoint: 'https://example.com/mcp',
    },
    {
      endpoint_status: 'ok',
      validation_method: 'live_mcp',
      validated_at: '2026-09-16T00:00:00.000Z',
      tool_count: 2,
    },
  );
  assert.equal(ready.demoware_tier, 'ready');
  assert.equal(ready.live_status, 'live_ok');
  assert.equal(ready.auth_gate, 'none_detected');
  // The daily check never replaces the tools of a listing added by hand, so they were not read live.
  assert.equal(ready.tools_source, 'catalog');
  assert.equal(ready.safety_badge, null);
  assert.ok(typeof ready.tool_desc_score === 'number');
  assert.equal(ready.tool_desc_usable, true);
  assert.ok(ready.badges.some((b) => b.label === 'Ready surface'));
  assert.ok(ready.badges.some((b) => b.label === 'Live OK'));
  assert.ok(qualityRankBoost(ready) > 0);
  assert.equal(ready.tool_desc_usable, true);

  const weakTools = scoreToolDescriptionUsability([
    { name: 'x', description: '' },
    { name: 'x', description: '' },
  ]);
  assert.ok(weakTools.tool_desc_flags.includes('empty_descriptions'));
  assert.ok(weakTools.tool_desc_flags.includes('duplicate_names'));
  assert.equal(weakTools.tool_desc_usable, false);

  const weakListing = computeQualitySignals(
    {
      slug: 'weak-desc',
      transport: 'http',
      tools: [
        { name: 'x', description: '' },
        { name: 'x', description: '' },
      ],
      mcp_endpoint: 'https://example.com/mcp',
    },
    { endpoint_status: 'ok', validation_method: 'live_mcp', validated_at: '2026-09-16T00:00:00.000Z' },
  );
  assert.equal(weakListing.tool_desc_usable, false);
  assert.ok(weakListing.badges.some((b) => b.key === 'weak_tool_desc' || b.kind === 'caution'));
  assert.ok(qualityRankBoost(weakListing) < qualityRankBoost(ready));

  const sprawl = computeQualitySignals(
    {
      slug: 'openapi-dump',
      transport: 'http',
      tools: Array.from({ length: 45 }, (_, i) => ({
        name: `get_resource_${i}`,
        description: `Get resource ${i} from the upstream REST API`,
      })),
      mcp_endpoint: 'https://example.com/mcp',
    },
    { endpoint_status: 'ok', validation_method: 'live_mcp', validated_at: '2026-09-16T00:00:00.000Z' },
  );
  assert.ok(sprawl.badges.some((b) => b.key === 'large_tool_surface'));
  assert.ok(qualityRankBoost(sprawl) < qualityRankBoost(ready));

  const auth = computeQualitySignals(
    {
      slug: 'sheets',
      transport: 'http',
      tools: [{ name: 'read', description: 'Read sheet' }, { name: 'write', description: 'Write' }],
      mcp_endpoint: 'https://example.com/mcp',
    },
    { endpoint_status: 'auth_required', validation_method: 'live_mcp+smithery_fallback' },
  );
  assert.equal(auth.live_status, 'auth_required');
  assert.equal(auth.auth_gate, 'required');
  assert.equal(auth.demoware_tier, 'ready');
  assert.ok(auth.badges.some((b) => b.kind === 'auth'));

  const thin = computeQualitySignals(
    {
      slug: 'corpusiq-stub',
      transport: 'unknown',
      tools: [],
      docs_url: 'https://example.com/docs',
      mcp_endpoint: 'https://mcp.example.com/mcp',
    },
    null,
  );
  assert.equal(thin.demoware_tier, 'thin');
  assert.equal(thin.live_status, 'not_probed');
  assert.equal(thin.tools_source, 'none');
  assert.ok(qualityRankBoost(thin) < 0);

  const local = computeQualitySignals(
    { slug: 'fs', transport: 'stdio', tools: [{ name: 'read_file', description: 'Read' }] },
    null,
  );
  assert.equal(local.live_status, 'local_unprobed');
  assert.equal(local.demoware_tier, 'indexed');

  const stdioWithDocs = computeQualitySignals(
    {
      slug: 'firecrawl-like',
      transport: 'stdio',
      tools: [{ name: 'scrape_url' }],
      docs_url: 'https://docs.example.com',
      primary_url: 'https://docs.example.com',
    },
    null,
  );
  assert.equal(stdioWithDocs.live_status, 'local_unprobed');

  const failed = computeQualitySignals(
    { slug: 'down', transport: 'http', mcp_endpoint: 'https://example.com/mcp', tools: [{ name: 'x' }] },
    { endpoint_status: 'failed' },
  );
  assert.equal(failed.live_status, 'unreachable');

  const unverified = computeQualitySignals(
    { slug: 'mystery', transport: 'unknown', tools: [] },
    null,
  );
  assert.equal(unverified.demoware_tier, 'unverified');

  const summary = summarizeQuality(ready);
  assert.equal(summary.safety_badge, null);
  assert.equal(summary.demoware_tier, 'ready');
  assert.equal(summary.tool_desc_usable, true);
  assert.ok(summary.tool_desc_label);

  const { top100RankScore } = require('./utils/normalize');
  const few = top100RankScore({ tools: Array.from({ length: 5 }, (_, i) => ({ name: `t${i}` })) });
  const many = top100RankScore({ tools: Array.from({ length: 80 }, (_, i) => ({ name: `t${i}` })) });
  assert.ok(few > many, 'more tools must not outrank a focused surface in Top 100 score');

  // Join against real validation state for a known probed slug when present
  const {
    clearMcpCache,
    findMcpServerBySlug,
    getMcpCatalogPayload,
  } = require('../services/mcpDirectoryService');
  clearMcpCache();
  const payload = getMcpCatalogPayload('top');
  assert.ok(payload.servers.length > 0);
  assert.ok(payload.servers[0].quality);
  assert.equal(payload.servers[0].quality.safety_badge, null);
  assert.ok(payload.quality_counts);
  assert.ok(typeof payload.quality_counts.tools_indexed === 'number');

  const filtered = getMcpCatalogPayload('top', { quality: 'indexed' });
  assert.ok(filtered.servers.every((s) => s.quality.tools_indexed));

  const sample = findMcpServerBySlug(payload.servers[0].slug);
  assert.ok(sample.quality);
  assert.ok(sample.quality.demoware_tier_label);

  console.log('MCP quality layer tests passed');
}

main();

// Pairs of descriptions: same words in another order, 17 of 20 words shared, 16 of 20, and unrelated.
{
  const { scoreToolDescriptionUsability } = require('./utils/mcp-quality');
  const words = (from, to) => Array.from({ length: to - from }, (_, i) => `word${from + i}`);
  const pairs = (a, b) => scoreToolDescriptionUsability([
    { name: 'a', description: a.join(' ') },
    { name: 'b', description: b.join(' ') },
  ]).near_identical_desc_pairs;
  assert.equal(pairs(words(0, 20), words(0, 20).reverse()), 1);
  assert.equal(pairs(words(0, 20), words(3, 20)), 1);
  assert.equal(pairs(words(0, 20), words(4, 20)), 0);
  assert.equal(pairs(words(0, 20), words(30, 50)), 0);
}
