#!/usr/bin/env node
/** A catalog source that comes back empty must not wipe its listings. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { withSourceFallback } = require('./utils/source-fallback');
const { dedupeServers } = require('./utils/normalize');

const row = (slug, extra = {}) => ({ slug, id: slug, name: slug, source: 'smithery', tools: [], ...extra });
const tool = { name: 'search', description: 'Search' };
const previous = [
  ...Array.from({ length: 10 }, (_, i) =>
    row(`s${i}`, { tools: [tool], mcp_endpoint: `https://s${i}.example/mcp` })),
  row('other', { source: 'official-registry' }),
];
const run = (fetched, prev = previous, env = {}) => withSourceFallback('smithery', fetched, prev, { env });

const empty = run([]);
assert.strictEqual(empty.kept, 10);
assert.ok(empty.servers.every((s) => s.source === 'smithery'), 'only rows of the failed source are kept');
const merged = dedupeServers(empty.servers);
assert.strictEqual(merged.length, 10);
assert.strictEqual(merged[0].mcp_endpoint, 'https://s0.example/mcp', 'endpoint survives the merge');
assert.strictEqual(merged[0].tools.length, 1, 'tools survive the merge');

// A fetch that broke part-way: new rows are added, known rows keep their tools, nothing is doubled.
const partial = run([row('s0'), row('new')]);
assert.strictEqual(partial.kept, 9);
assert.deepStrictEqual(partial.servers.map((s) => s.slug).sort(), ['new', ...previous.slice(0, 10).map((s) => s.slug)]);
assert.strictEqual(partial.servers.find((s) => s.slug === 's0').tools.length, 1);

// Normal runs, including normal shrinkage, are left alone.
const five = previous.slice(0, 5);
assert.deepStrictEqual(run(five), { servers: five, kept: 0 });
assert.deepStrictEqual(run([], []), { servers: [], kept: 0 });
assert.deepStrictEqual(run([], previous, { CATALOG_ACCEPT_SOURCE_DROP: 'glama, smithery' }), { servers: [], kept: 0 });
assert.strictEqual(run([], previous, { CATALOG_ACCEPT_SOURCE_DROP: 'glama' }).kept, 10);

// Every remote source in the refresh goes through the fallback.
const fetcher = fs.readFileSync(path.join(__dirname, 'fetch-servers.js'), 'utf8');
for (const source of ['smithery', 'awesome-mcp', 'mcpservers-org', 'official-registry']) {
  assert.ok(fetcher.includes(`keep('${source}',`), `${source} is protected`);
  assert.ok(fetcher.includes(`source: '${source}'`), `${source} matches the fetcher's source value`);
}

// Glama's API terms do not allow its data in a competing directory (docs/decisions/0014).
for (const file of ['fetch-servers.js', '../services/mcpExternalSources.js', '../data/mcp-external-sources.json']) {
  assert.ok(!/glama/i.test(fs.readFileSync(path.join(__dirname, file), 'utf8')), `${file} does not use Glama`);
}

console.log('source fallback OK');
