#!/usr/bin/env node
/** The daily validator must probe manual listings that have an HTTPS endpoint. */
const assert = require('assert');
const { withManualEndpoints, selectTargets } = require('./validate-mcp-catalog');
const { validateServer } = require('./utils/mcp-validator');

const servers = [
  { slug: 'remote', source: 'manual', tools: [] },
  { slug: 'local', source: 'manual', tools: [] },
  { slug: 'hidden', source: 'manual', tools: [] },
  { slug: 'own-url', source: 'manual', tools: [], mcp_endpoint: 'https://kept.example/mcp' },
  { slug: 'registry', source: 'official-registry', tools: [] },
];
const manual = [
  { slug: 'remote', mcp_endpoint: 'https://remote.example/mcp' },
  { slug: 'local' },
  { slug: 'hidden', hidden: true, mcp_endpoint: 'https://hidden.example/mcp' },
  { slug: 'own-url', mcp_endpoint: 'https://other.example/mcp' },
  { slug: 'registry', mcp_endpoint: 'https://registry.example/mcp' },
];

const merged = withManualEndpoints(servers, manual);
const bySlug = Object.fromEntries(merged.map((s) => [s.slug, s]));
assert.strictEqual(bySlug.remote.mcp_endpoint, 'https://remote.example/mcp');
assert.strictEqual(bySlug.local.mcp_endpoint, undefined);
assert.strictEqual(bySlug.hidden.mcp_endpoint, undefined, 'hidden listings are not probed');
assert.strictEqual(bySlug['own-url'].mcp_endpoint, 'https://kept.example/mcp');
assert.strictEqual(bySlug.registry.mcp_endpoint, undefined, 'only manual rows take the manual URL');
assert.strictEqual(servers[0].mcp_endpoint, undefined, 'the catalog rows are not changed');

const targets = selectTargets(merged, { liveOnly: true, limit: 0 }).map((s) => s.slug);
assert.deepStrictEqual(targets, ['remote', 'own-url']);

(async () => {
  const seen = [];
  const result = await validateServer(bySlug.remote, {
    fetchLiveMcpTools: async (url) => {
      seen.push(url);
      return { status: 'ok', tools: [] };
    },
  });
  assert.deepStrictEqual(seen, ['https://remote.example/mcp']);
  assert.strictEqual(result.endpointStatus, 'ok');
  console.log('validate targets OK');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
