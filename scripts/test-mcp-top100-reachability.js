#!/usr/bin/env node
/** Servers that keep failing their probes stay out of the Top 100. */
const assert = require('assert');
const { unreachableSlugs } = require('../services/mcpProbeHistory');
const { pickTop100 } = require('./utils/normalize');

const samples = (...statuses) => statuses.map((status, i) => ({ at: `2026-12-${10 + i}T00:00:00.000Z`, status }));
const row = (slug, source = 'smithery') => ({ slug, name: slug, source, tools: [{ name: 't' }] });
const servers = [
  row('down'), row('back'), row('auth'), row('two-fails'), row('unknown'), row('pinned-down'),
  row('manual-old-errors', 'manual'), row('manual-down', 'manual'),
];
const samplesBySlug = {
  down: samples('ok', 'error', 'unreachable', 'error'),
  back: samples('error', 'error', 'ok'),
  auth: samples('error', 'auth_required', 'auth_required'),
  'two-fails': samples('error', 'error'),
  'pinned-down': samples('error', 'error', 'error'),
  'manual-old-errors': samples('error', 'error', 'error'),
  'manual-down': samples('unreachable', 'unreachable', 'unreachable'),
};

const out = unreachableSlugs(servers, { samplesBySlug });
assert.deepStrictEqual([...out].sort(), ['down', 'manual-down', 'pinned-down']);

const picked = pickTop100(servers, ['pinned-down', 'auth'], 100, { excluded: out }).map((s) => s.slug);
assert.strictEqual(picked[0], 'auth', 'a reachable pin still comes first');
assert.deepStrictEqual([...picked].sort(), ['auth', 'back', 'manual-old-errors', 'two-fails', 'unknown']);
assert.strictEqual(pickTop100(servers, []).length, servers.length, 'nothing is left out by default');

const { getTop100McpServers, getAllMcpServers } = require('../services/mcpDirectoryService');
{
  const down = unreachableSlugs(getAllMcpServers());
  assert.deepStrictEqual(getTop100McpServers().filter((s) => down.has(s.slug)).map((s) => s.slug), []);
}

console.log('top 100 reachability OK');
