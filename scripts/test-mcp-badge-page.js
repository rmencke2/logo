'use strict';

/** /mcp/badge: finding a listing from what an owner pastes, and never repeating a pasted key. */

const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const net = require('net');
const os = require('os');
const path = require('path');

const historyPath = path.join(os.tmpdir(), `mcp-badge-page-${process.pid}.json`);
process.env.MCP_PROBE_HISTORY_PATH = historyPath;
fs.writeFileSync(historyPath, '{"samples":{}}');
process.on('exit', () => fs.rmSync(historyPath, { force: true }));

const express = require('express');
const directory = require('../services/mcpDirectoryService');

const row = (slug, extra) => ({ slug, name: slug, transport: 'http', tools: [], ...extra });
let catalog = [
  row('acme-mail', { name: 'Acme Mail', github_url: 'https://github.com/Acme/Mail-MCP', mcp_endpoint: 'https://mcp.acme.test/mcp/' }),
  row('mono-a', { github_url: 'https://github.com/mono/servers/tree/main/a', mcp_endpoint: 'https://a.mono.test/mcp' }),
  row('mono-b', { github_url: 'https://github.com/mono/servers.git' }),
  row('io-github-jane-notes', { name: 'Jane <b>Notes</b>', mcp_endpoint: 'https://notes.jane.test/mcp' }),
  row('jane-notes', { name: 'Somebody else' }),
  row('io-github-zed-north-tools', { github_url: 'https://github.com/zed-north/tools', mcp_endpoint: 'https://zed.test/mcp' }),
  row('linear', { name: 'Linear', mcp_endpoint: 'https://linear.test/mcp' }),
  row('app-linear', { name: 'Linear', mcp_endpoint: 'https://linear2.test/mcp' }),
  row('shared-one', { mcp_endpoint: 'https://twins.test/mcp?team=1' }),
  row('shared-two', { mcp_endpoint: 'https://twins.test/mcp?team=2' }),
  row('same-one', { mcp_endpoint: 'https://same.test/mcp' }),
  row('same-two', { mcp_endpoint: 'https://same.test/mcp' }),
  ...Array.from({ length: 30 }, (_, i) => row(`tenant-${i}`, { mcp_endpoint: `https://platform.test/t${i}/mcp` })),
];
directory.getAllMcpServers = () => catalog;
directory.findMcpServerBySlug = (slug) => catalog.find((s) => s.slug === String(slug).trim().toLowerCase()) || null;
directory.findMcpServersByEndpoint = () => [];

// Any outbound connection from a lookup is a bug. Only this test's own server is allowed.
let ownPort = 0;
const outbound = [];
const realConnect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function connect(...args) {
  const target = Array.isArray(args[0]) ? args[0][0] : args[0];
  const port = Number(target?.port ?? target);
  if (port !== ownPort) {
    outbound.push(port);
    throw new Error(`outbound connection to port ${port}`);
  }
  return realConnect.apply(this, args);
};

const { findListings } = require('../services/mcpBadgeFinder');
const { registerMcpProbeRoutes } = require('../services/mcpProbeService');
const { mountBodyParsers } = require('../middleware/bodyParsers');
const { isReservedMcpPath } = require('../services/mcpSubmissionService');

const slugs = (text) => findListings(text).servers.map((s) => s.slug);

function testLookup() {
  for (const text of [
    'acme/mail-mcp', 'Acme/Mail-MCP', 'https://github.com/acme/mail-mcp', 'github.com/acme/mail-mcp/',
    'https://github.com/acme/mail-mcp/blob/main/README.md', 'https://github.com/acme/mail-mcp.git',
    'git+https://github.com/acme/mail-mcp.git', 'git@github.com:acme/mail-mcp.git', 'ssh://git@github.com/acme/mail-mcp.git',
    'https://mcp.acme.test/mcp', 'https://mcp.acme.test/mcp/', 'mcp.acme.test/mcp', ' https://MCP.acme.test/mcp ',
    'acme-mail', 'Acme Mail', 'https://www.influzer.ai/mcp/acme-mail?utm_source=readme-badge',
  ]) assert.deepEqual(slugs(text), ['acme-mail'], text);

  assert.deepEqual(slugs('mono/servers'), ['mono-a', 'mono-b']);
  assert.deepEqual(slugs('io.github.jane/notes'), ['io-github-jane-notes']);
  assert.equal(findListings('io.github.jane/notes').matchedBy, 'similar');
  assert.equal(findListings('jane/notes').matchedBy, 'similar');
  assert.deepEqual(slugs('zed/north-tools'), [], 'a listing with another repository is not a match');
  assert.deepEqual(slugs('https://api.github.com/repos/acme/mail-mcp'), []);
  assert.deepEqual(slugs('https://notgithub.com/acme/mail-mcp'), [], 'only github.com itself');
  assert.deepEqual(slugs('linear'), ['linear', 'app-linear'], 'every listing with that name');
  const before = catalog;
  catalog = [...catalog, row('brand-new', { github_url: 'https://github.com/new/server' })];
  assert.deepEqual(slugs('new/server'), ['brand-new'], 'a reloaded catalog is used');
  catalog = before;
  assert.deepEqual(slugs('jane/notes'), ['io-github-jane-notes'], 'a repository never matches another listing by its slug');
  assert.deepEqual(slugs('https://twins.test/mcp?team=2'), ['shared-two'], 'the query tells two servers apart');
  assert.equal(findListings('https://twins.test/other').matchedBy, 'host');
  assert.equal(findListings('https://mcp.acme.test/mcp?team=9').matchedBy, 'host', 'another query may be another server');
  assert.deepEqual(slugs(findListings('https://same.test/mcp').query), ['same-one', 'same-two'], 'the redirect finds the same listings');
  for (const text of ['', ' ', 'nobody/nothing', 'https://nobody.test/mcp', 'https://', '%%%', 'a'.repeat(5000), null, undefined, ['x'], { a: 1 }]) {
    assert.deepEqual(slugs(text), [], String(text).slice(0, 30));
  }
}

function testNothingSecretIsRepeated() {
  for (const text of [
    'https://nobody.test/s/SECRET/mcp', 'https://mcp.acme.test/mcp?api_key=SECRET', 'https://user:SECRET@nobody.test/mcp',
    'https://mcp.acme.test/mcp#SECRET', 'nobody.test/SECRET', 'SECRET', 'Bearer SECRET', 'mcp.acme.test/mcp?key=SECRET',
    'https://SECRET@github.com/acme/mail-mcp', 'https://platform.test/SECRET/mcp',
    'https://notgithub.com/s/SECRET/mcp', 'https://gist.github.com/me/SECRET', 'https://github.com/me/SECRET',
    'eyJhbGci.eyJzdWIi.SECRET', 'SG.xxx.SECRET', 'wJalrXUtnFEMI/SECRET', 'git@github.com:me/SECRET.git', 'https://SECRET.test','io.github.me/SECRET',
  ]) assert.ok(!/secret/i.test(findListings(text).query), text);
}

async function testPage() {
  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  app.use((req, res, next) => { res.locals.cspNonce = 'n'; next(); });
  mountBodyParsers(app);
  registerMcpProbeRoutes(app);
  app.get('/mcp/:slug', (req, res) => res.status(404).send('listing route'));
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  ownPort = server.address().port;
  const base = `http://127.0.0.1:${server.address().port}/mcp/badge`;
  const page = async (q) => {
    const res = await fetch(q === undefined ? base : `${base}?q=${encodeURIComponent(q)}`);
    assert.equal(res.status, 200);
    return { res, html: await res.text() };
  };
  const post = async (q) => (await fetch(base, { method: 'POST', body: new URLSearchParams({ q }), redirect: 'manual' }));

  try {
    const empty = await page();
    assert.match(empty.res.headers.get('cache-control'), /public/);
    assert.equal(empty.res.headers.get('x-robots-tag'), null);
    assert.ok(!empty.html.includes('id="result"'));
    assert.match(empty.html, /<form[^>]+method="post"/);

    const found = await page('acme/mail-mcp');
    assert.equal(found.res.headers.get('x-robots-tag'), 'noindex');
    assert.match(found.res.headers.get('cache-control'), /no-store/);
    assert.ok(found.html.includes('[![MCP server status](https://www.influzer.ai/api/v1/probe/badge?slug=acme-mail)](https://www.influzer.ai/mcp/acme-mail?utm_source=readme-badge)'));
    assert.ok(found.html.includes('slug=acme-mail&amp;preview=1'), 'our own page is not counted as a badge view');
    assert.ok(found.html.includes('/mcp/claim/acme-mail'));

    const mono = await page('mono/servers');
    assert.ok(mono.html.includes('2 matching servers'));
    assert.ok(mono.html.includes('no public web address'));
    assert.ok(!mono.html.includes('badge?slug=mono-b'), 'no badge without a web address');

    const evil = await page('jane/notes');
    assert.ok(evil.html.includes('Is this your server?'));
    assert.ok(evil.html.includes('similar name'));
    assert.ok(!evil.html.includes('Your badge'));
    const host = await page('https://mcp.acme.test/other');
    assert.ok(host.html.includes('Is this your server?'));
    assert.match(host.html, /list that exact address/);
    assert.ok(!host.html.includes('Your badge'));
    assert.ok(found.html.includes('Your badge'));
    assert.ok(!evil.html.includes('<b>Notes</b>'), 'names are escaped');
    const script = await page('"><script>alert(1)</script>');
    assert.ok(!script.html.includes('<script>alert'));

    const none = await page('nobody/nothing');
    assert.match(none.html, /We don(?:'|&#39;)t list this server yet/);
    assert.ok(none.html.includes('/mcp/submit'));
    const many = await page('https://platform.test/x');
    assert.match(many.html, /Many servers share this host/);
    assert.ok(!many.html.includes('tenant-0'));
    assert.equal((await fetch(`${base}?q=a&q=b`)).status, 200);

    const sent = await post('https://nobody.test/s/SECRET/mcp?key=SECRET');
    assert.equal(sent.status, 303);
    assert.equal(sent.headers.get('location'), '/mcp/badge?q=-#result');
    assert.equal((await post('acme/mail-mcp')).headers.get('location'), '/mcp/badge?server=acme-mail#result');
    assert.equal((await post('jane/notes')).headers.get('location'), '/mcp/badge?q=jane%2Fnotes#result', 'a guess stays a guess after the redirect');
    assert.equal((await post('https://linear.test/mcp')).headers.get('location'), '/mcp/badge?server=linear#result');
    const one = await (await fetch(`${base}?server=linear`)).text();
    assert.ok(one.includes('Your badge') && !one.includes('app-linear'));
    assert.match(await (await fetch(`${base}?server=nope`)).text(), /found no listing/);
    assert.ok((await post(`https://github.com/a/${'€'.repeat(1900)}`)).headers.get('location').length < 100);
    assert.equal((await post('')).headers.get('location'), '/mcp/badge?q=-#result');
    assert.equal((await fetch(base, { method: 'POST', redirect: 'manual' })).status, 303);
  } finally {
    server.close();
  }
}

(async () => {
  testLookup();
  testNothingSecretIsRepeated();
  await testPage();
  assert.deepEqual(outbound, [], 'a lookup never contacts the pasted address');
  assert.equal(isReservedMcpPath('badge'), true);
  console.log('mcp badge page ok');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
