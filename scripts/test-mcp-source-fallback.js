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
for (const source of ['awesome-mcp', 'mcpservers-org', 'official-registry']) {
  assert.ok(fetcher.includes(`keep('${source}',`), `${source} is protected`);
  assert.ok(fetcher.includes(`source: '${source}'`), `${source} matches the fetcher's source value`);
}

// Listings on hosting that has ended do not come back: not from a source, the last catalog or the discovered file.
const { isEndedAddress, withoutEndedHosts } = require('../services/mcpEndedHosts');
for (const url of ['https://brave.run.tools', 'https://a--b.run.tools/mcp', 'https://server.smithery.ai/@a/b/mcp', 'https://RUN.TOOLS./x']) {
  assert.ok(isEndedAddress(url), url);
}
for (const url of ['https://rerun.tools/mcp', 'https://run.tools.example.com/mcp', 'https://smithery.ai/servers/a/b', 'https://x.example/run.tools', '', undefined]) {
  assert.ok(!isEndedAddress(url), String(url));
}
const mixed = [
  row('ended', { mcp_endpoint: 'https://ended.run.tools' }),
  row('ended-registry', { source: 'official-registry', docs_url: 'https://server.smithery.ai/@a/b/mcp' }),
  row('moved', { mcp_endpoint: 'https://moved.example/mcp', docs_url: 'https://server.smithery.ai/@a/c/mcp' }),
  row('local', { docs_url: 'https://github.com/a/d' }),
];
assert.deepStrictEqual(withoutEndedHosts(mixed).map((s) => s.slug), ['moved', 'local'], 'a new address or no address stays');
for (const guarded of [
  'withoutEndedHosts(loadDiscoveredOverlay())',
  'withSourceFallback(source, withoutEndedHosts(rows), previousLive)',
  "previousLive.filter((server) => server.source === 'smithery')",
]) assert.ok(fetcher.includes(guarded), `the refresh uses ${guarded}`);

// The catalog files have no such listing left, and each page that was sent elsewhere arrives at a listing.
const catalogRows = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, '../data', name), 'utf8')).servers;
for (const file of ['servers-generated.json', 'mcp-servers-discovered.json', 'mcp-servers-manual.json']) {
  const rows = catalogRows(file);
  assert.strictEqual(withoutEndedHosts(rows).length, rows.length, `${file} has no address on ended hosting`);
}
const { mcpSlugAlias } = require('../services/mcpSlugAliases');
const { isRemoteServer } = require('../utils/mcpBranding');
const bySlug = new Map(catalogRows('servers-generated.json').map((s) => [s.slug, s]));
const decided = fs.readFileSync(path.join(__dirname, '../docs/server-page/smithery-changes.csv'), 'utf8').split('\n')
  .map((line) => line.split(',')).filter((cells) => cells.at(-3) === 'redirect').map((cells) => cells[0]);
assert.strictEqual(decided.length, 54);
for (const slug of decided) assert.ok(!bySlug.has(slug) && mcpSlugAlias(slug), `${slug} is a redirect`);

// A listing that now runs on the user's computer is not called remote, and a new registry row does not take its page.
const local = row('local', { transport: 'stdio', github_url: 'https://github.com/a/local' });
assert.strictEqual(isRemoteServer(local), false);
assert.deepStrictEqual(dedupeServers([local, { ...local, slug: 'io-a-local', id: 'io-a-local', source: 'official-registry', description: 'A longer description.' }]).map((s) => s.slug), ['local']);

// Glama's API terms do not allow its data in a competing directory (docs/decisions/0014).
for (const file of ['fetch-servers.js', '../services/mcpExternalSources.js', '../data/mcp-external-sources.json']) {
  assert.ok(!/glama/i.test(fs.readFileSync(path.join(__dirname, file), 'utf8')), `${file} does not use Glama`);
}

console.log('source fallback OK');
