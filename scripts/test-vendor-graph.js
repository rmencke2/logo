#!/usr/bin/env node
'use strict';

/** Vendor linking, capability tags, the committed graph file, and the read API. No network. */

const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const { vendorDomain } = require('../services/vendorGraph/domain');
const { linkMcpServer, linkWebmcpSite } = require('../services/vendorGraph/links');
const { compile, tagListing, matchCapabilities, tokens } = require('../services/vendorGraph/capabilities');
const { buildVendorGraph } = require('../services/vendorGraph/build');
const { describePublisher } = require('../services/mcpPublisher');
const store = require('../services/vendorGraph/store');
const { shrunk } = require('./build-vendor-graph');

const rules = store.readRules();
const capabilities = store.readCapabilities();
const compiled = compile(capabilities);

// --- Domains
const domains = {
  'https://mcp.linear.app/mcp': 'linear.app',
  'www.stripe.com': 'stripe.com',
  'https://shop.example.co.uk/x': 'example.co.uk',
  'https://a.example.com.au': 'example.com.au',
  'https://one.vercel.app': 'one.vercel.app',
  'https://two.vercel.app': 'two.vercel.app',
  'https://x.y.workers.dev/mcp': 'y.workers.dev',
  'https://brave.run.tools': 'brave.run.tools', // only our own list knows this platform
  'https://run.tools/x': '',
  'https://developers.notion.so': 'notion.com',
  'https://vercel.app': '',
  'https://203.0.113.7/mcp': '',
  'https://[2001:db8::1]/mcp': '',
  'http://localhost:3000': '',
  'https://intranet.corp-internal': '',
  'react-chess': '',
  'https://gmailmcp.googleapis.com/mcp': 'google.com',
  'https://{tenant}.example.com/mcp': '',
  'ftp://example.com': '',
  'https://example.com.evil.net': 'evil.net',
  'https://constructor/': '',
  '': '',
};
for (const [input, expected] of Object.entries(domains)) assert.equal(vendorDomain(input, rules), expected, input);
assert.equal(vendorDomain(null, rules), '');

// --- MCP links
const registry = (slug, endpoint, extra = {}) => ({ slug, id: slug, source: 'official-registry', official: true, mcp_endpoint: endpoint, ...extra });
const byVendor = (name, basis = 'domain') => describePublisher({ basis, publisher: name });
const mcp = (row, publisher) => linkMcpServer(row, rules, publisher);

assert.deepEqual(mcp(registry('com-example-tools', 'https://mcp.example.com'), byVendor('example.com')), {
  domain: 'example.com', relationship: 'official', link_basis: 'registry_namespace', link_confidence: 'high',
});
// A name alone finds the vendor. Only the publisher rules say that the vendor made it.
assert.deepEqual(mcp(registry('com-example-tools', 'https://mcp.example.com')), {
  domain: 'example.com', relationship: 'unknown', link_basis: 'registry_namespace', link_confidence: 'high',
});
assert.equal(mcp(registry('com-example-tools', 'https://mcp.example.com'), byVendor('example.com', 'vendor_name')).relationship, 'unknown');
// A proven publisher finds its vendor page without an address, and over the docs of somebody else.
assert.equal(mcp({ slug: 'cli', source: 'discovered', docs_url: 'https://docs.other.com' }, byVendor('www.example.com')).domain, 'example.com');
assert.equal(mcp({ slug: 'g', source: 'manual', mcp_endpoint: 'https://gmailmcp.googleapis.com/mcp/v1' }, byVendor('gmailmcp.googleapis.com', 'vendor_address')).domain, 'google.com');
assert.deepEqual([mcp({ slug: 'playwright-mcp' }, byVendor('microsoft.com', 'vendor_github'))].map((l) => [l.domain, l.relationship])[0], ['playwright.dev', 'official']);
// The registry import marks every row official. Somebody's GitHub name on a domain proves nothing.
assert.equal(mcp(registry('io-github-someone-tools', 'https://mcp.example.com')).relationship, 'unknown');
// com.example must not vouch for com.exam, nor for an evil lookalike.
assert.equal(mcp(registry('com-example-tools', 'https://exam.com')).relationship, 'unknown');
assert.equal(mcp(registry('com-example-tools', 'https://example.com.evil.net')).domain, 'evil.net');
// Only the registry checks names, so the same slug from another source is no evidence.
assert.equal(mcp(registry('com-example-tools', 'https://example.com', { source: 'awesome-mcp' })).relationship, 'unknown');
// Code and package hosts never become the vendor.
assert.equal(mcp({ slug: 'w', source: 'awesome-mcp', docs_url: 'https://github.com/a/w' }), null);
assert.equal(mcp({ slug: 'w', source: 'manual', official: true, docs_url: 'https://www.npmjs.com/package/w' }), null);
// A docs link alone is for review, unless we marked the listing official ourselves.
assert.deepEqual(mcp({ slug: 'w', source: 'awesome-mcp', docs_url: 'https://docs.example.com' }), { review: 'docs_link_only', domain: 'example.com' });
assert.equal(mcp({ slug: 'w', source: 'manual', official: true, docs_url: 'https://docs.example.com' }).relationship, 'unknown', 'a submitter can tick official');
assert.equal(mcp({ slug: 'w', source: 'manual', official: true, mcp_endpoint: 'https://mcp.apify.com/?tools=a/b' }), null);
// A platform's own server, and a name that still uses the vendor's old domain.
assert.equal(mcp(registry('ai-chipp-build', 'https://build.chipp.ai/mcp')).domain, 'chipp.ai');
assert.equal(mcp(registry('com-someone-bot', 'https://bot.chipp.ai/mcp')).domain, 'bot.chipp.ai');
assert.equal(mcp(registry('dev-shopify-x', 'https://x.shopify.dev'), byVendor('shopify.dev')).domain, 'shopify.com');
// Other publishers' servers on a marketplace are not the marketplace's.
assert.equal(mcp(registry('com-someone-scraper', 'https://mcp.apify.com/?a=1')), null);
assert.equal(mcp(registry('com-apify-server', 'https://mcp.apify.com')).domain, 'apify.com');
// Overrides win, and object built-ins are not overrides.
assert.equal(mcp({ slug: 'amazon-selling-partner', source: 'manual', docs_url: 'https://other.example.com' }).domain, 'amazon.com');
assert.equal(mcp({ slug: 'constructor', source: 'manual' }), null);

// --- Who published it: the words, and the stored form
const label = (stored, more) => describePublisher(stored, more).label;
assert.equal(label(null), 'Publisher not confirmed');
assert.equal(label({ basis: 'no_registry_record' }, { runsOn: 'mem0.ai' }), 'Runs on mem0.ai · publisher not confirmed');
assert.equal(label({ basis: 'vendor_name', publisher: 'adctrl.ai', uses_name: 'google' }), 'Published by adctrl.ai · uses the name "google"');
assert.equal(label({ basis: 'github', publisher: 'bob', uses_name: 'stripe' }), 'Published by the GitHub account bob · uses the name "stripe"');
assert.equal(label({ basis: 'vendor_address', publisher: 'mcp.stripe.com' }), 'Published by stripe.com');
for (const basis of ['not_proven', 'shared_host', 'other_address']) assert.equal(label({ basis, publisher: 'stripe.com', uses_name: 'stripe' }), 'Publisher not confirmed', 'a claim is not a publisher');
assert.equal(describePublisher({ basis: 'vendor_name', publisher: 'a.b', uses_name: 'google' }).official, false);

// --- WebMCP links
const site = (host, extra = {}) => linkWebmcpSite({ host, ...extra }, rules);
assert.equal(site('docs.stripe.com').domain, 'stripe.com');
assert.deepEqual(site('buy.stripe.com'), { review: 'content_may_be_a_customers', domain: 'stripe.com' });
assert.equal(site('react-chess'), null);
assert.equal(site('someone.github.io').domain, 'someone.github.io');
assert.equal(site('mcp-app-x.example.com', { entity_type: 'mcp_app_webmcp' }), null);

// --- Capabilities
const ids = (listing) => tagListing(listing, compiled).map((tag) => `${tag.id}:${tag.basis}`);
assert.deepEqual(ids({ tools: [{ name: 'searchFlights' }] }), ['flight-search:tools']);
assert.deepEqual(ids({ tools: [{ name: 'search_flights' }] }), ['flight-search:tools']);
assert.deepEqual(ids({ description: 'Search flights worldwide' }), ['flight-search:description']);
assert.deepEqual(ids({ tools: [{ name: 'verify_answer_receipt' }] }), []);
assert.deepEqual(ids({ tools: [{ name: 'clear_canvas' }, { name: 'new_item' }] }), [], 'canvas is not Canva, new is not news');
assert.deepEqual(ids({ tools: [{ name: 'inspect_image_c2pa', description: 'Reads the edit history' }] }), []);
assert.deepEqual(ids({ tools: [{ name: 'get_mall_news' }, { name: 'find_winter_deals' }] }), []);
assert.deepEqual(ids({ tools: ['get_invoice', null, {}] }), ['invoices:tools']);
assert.deepEqual(ids({}), []);
assert.deepEqual(tokens('listCompanies'), ['list', 'company']);
const wants = (query) => matchCapabilities(query, compiled)[0]?.id;
assert.equal(wants('flight search'), 'flight-search');
assert.equal(wants('CRM updates'), 'crm');
assert.equal(wants('invoice lookup'), 'invoices');
assert.equal(wants('zzz'), undefined);
assert.equal(wants(null), undefined);
assert.equal(new Set(capabilities.map((cap) => cap.id)).size, capabilities.length, 'capability ids are unique');
for (const cap of capabilities) {
  assert.match(cap.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.equal(wants(`${cap.things[0]} ${cap.actions?.[0] || ''}`) !== undefined, true, `${cap.id} can be found`);
}

// --- Build
const input = {
  servers: [registry('com-example-b', 'https://example.com/b'), registry('com-example-a', 'https://example.com/a'), { slug: 'alone', source: 'awesome-mcp', tools: [{ name: 'get_invoice' }] }],
  sites: [{ host: 'app.example.com' }, { host: 'gone.example.com', published: false }],
  rules, capabilities,
};
const graph = buildVendorGraph(input);
assert.equal(graph.stats.vendors_with_both, 1);
assert.deepEqual(graph.vendors[0].mcp.map((s) => s.ref), ['com-example-a', 'com-example-b']);
assert.deepEqual(graph.vendors[0].webmcp.map((s) => s.ref), ['app.example.com'], 'an unpublished site stays out');
assert.deepEqual(graph.unlinked.map((s) => s.ref), ['alone']);
const known = buildVendorGraph({ ...input, publisherOf: (slug) => (slug === 'com-example-a' ? { basis: 'domain', publisher: 'example.com' } : null) });
assert.deepEqual(known.vendors[0].mcp.map((s) => [s.relationship, s.publisher?.publisher]), [['official', 'example.com'], ['unknown', undefined]]);
assert.equal(known.stats.mcp_official, 1);
const again = buildVendorGraph({ ...input, servers: [...input.servers].reverse() });
assert.equal(store.serializeGraph(again), store.serializeGraph(graph), 'input order does not change the file');
assert.deepEqual(JSON.parse(store.serializeGraph(graph)).vendors, graph.vendors);
assert.deepEqual(JSON.parse(store.serializeGraph({ vendors: [], unlinked: [], stats: {} })).vendors, []);
assert.deepEqual(shrunk({ mcp_linked: 100, webmcp_linked: 100 }, { mcp_linked: 79, webmcp_linked: 81 }), ['mcp_linked']);
assert.deepEqual(shrunk(null, { mcp_linked: 1, webmcp_linked: 1 }), []);

// --- Memory: production restarts at 1000 MB, so the graph may add 25 MB at most
function memoryOfGraph() {
  const { execFileSync } = require('node:child_process');
  const code = `
    const s = require('./services/vendorGraphService');
    require('./services/mcpDirectoryService').getAllMcpServers(); require('./services/webmcpDirectoryService').loadCatalog();
    gc(); const before = process.memoryUsage().heapUsed; s.loadGraph(); gc();
    process.stdout.write('BYTES=' + (process.memoryUsage().heapUsed - before)); process.exit();`;
  const out = execFileSync(process.execPath, ['--expose-gc', '-e', code], { cwd: `${__dirname}/..`, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  return Number(/BYTES=(-?\d+)/.exec(out)[1]) / 1e6;
}

// --- The API, on a small graph over whatever the catalogs hold today, so a catalog refresh cannot break this test
async function api() {
  const service = require('../services/vendorGraphService');
  const servers = require('../services/mcpDirectoryService').getAllMcpServers().slice(0, 5).map((s) => s.slug);
  const hosts = require('../services/webmcpDirectoryService').loadCatalog().sites.slice(0, 2).map((s) => s.host);
  const surface = (ref) => ({ ref, relationship: 'official', link_basis: 'manual', link_confidence: 'high', capabilities: [{ id: 'flight-search', basis: 'tools', tool: 'search_flights' }] });
  const committed = store.readGraph();
  store.readGraph = () => ({
    stats: null,
    vendors: [
      { domain: 'example.com', mcp: ['0-removed-listing', ...servers].map(surface), webmcp: ['removed.example.com', ...hosts].map(surface) },
      { domain: 'gone.com', mcp: [surface('another-removed-listing')], webmcp: [] },
      { domain: 'chipp.ai', mcp: [], webmcp: [surface(hosts[0])] },
    ],
    unlinked: [],
  });
  service.clearVendorGraphCache();
  const app = express();
  service.registerVendorGraphRoutes(app);
  const server = http.createServer(app);
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  const get = async (path) => {
    const res = await fetch(base + path);
    return { status: res.status, body: await res.json() };
  };
  try {
    const vendor = (await get('/vendors/example.com')).body;
    assert.deepEqual([vendor.mcp_count, vendor.webmcp_count], [5, 2], 'removed listings are left out');
    assert.equal(vendor.mcp[0].requires_browser_session, false);
    assert.equal(vendor.webmcp[0].requires_browser_session, true);
    assert.match(vendor.webmcp[0].surface_type, /^webmcp_/);
    for (const path of ['/vendors/docs.example.com', `/vendors?mcp=${servers[0]}`, `/vendors?webmcp=${hosts[1]}`]) assert.deepEqual((await get(path)).body, vendor, path);
    assert.equal((await get('/vendors/chipp.ai')).body.domain, 'chipp.ai', 'a platform is a vendor too');
    assert.equal((await get('/vendors/gone.com')).status, 404);
    for (const path of ['/vendors/nobody.example', '/vendors/%00', '/vendors/__proto__', '/vendors?mcp=__proto__', '/capabilities/constructor']) {
      assert.equal((await get(path)).status, 404, path);
    }
    for (const path of ['/vendors', '/vendors?mcp=a&webmcp=b', '/vendors?mcp[x]=1']) assert.equal((await get(path)).status, 400, path);

    assert.equal((await get('/capabilities')).body.capabilities.length, capabilities.length);
    assert.equal((await get('/capabilities?q=flight%20search')).body.capabilities[0].id, 'flight-search');
    const flights = (await get('/capabilities/flight-search?limit=3')).body;
    assert.deepEqual([flights.mcp.total, flights.mcp.results.length], [5, 3], 'a full page and an honest total');
    assert.equal(flights.webmcp.results.length, 2 + 1, 'both kinds side by side');
    assert.ok(flights.mcp.results.every((row) => row.kind === 'mcp') && flights.webmcp.results.every((row) => row.kind === 'webmcp'));
    const next = (await get('/capabilities/flight-search?limit=3&offset=3')).body;
    assert.ok(!next.mcp.results.some((row) => flights.mcp.results.some((first) => first.slug === row.slug)));
    assert.equal((await get('/capabilities/flight-search?limit=9999&offset=-4')).body.limit, 25);
  } finally {
    server.close();
  }

  const refs = (kind) => committed.vendors.flatMap((v) => v[kind].map((s) => s.ref));
  assert.ok(committed.vendors.length > 1000, 'the committed graph is there');
  for (const kind of ['mcp', 'webmcp']) assert.equal(refs(kind).length, new Set(refs(kind)).size, `one vendor per listing: ${kind}`);
}

api().then(() => {
  const mb = memoryOfGraph();
  assert.ok(mb < 25, `the graph takes ${mb.toFixed(1)} MB`);
  console.log(`vendor graph ok (${mb.toFixed(1)} MB)`);
  process.exit(0);
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
