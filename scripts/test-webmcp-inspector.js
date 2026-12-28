'use strict';

/** /webmcp/sites/:host tool inspector: every listed tool opens itself, and the header script loads. */

const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

// The page reads recipes. Use an empty database, never the local one.
process.env.DB_PATH = path.join(os.tmpdir(), `webmcp-inspector-${process.pid}-${Date.now()}.db`);

const express = require('express');
const { toolQueries, findToolIndex } = require('../services/webmcp/toolLinks');
const { loadCatalog, findSiteByHost, listTools, registerWebmcpRoutes } = require('../services/webmcpDirectoryService');

const queryOf = (href) => Object.fromEntries(new URLSearchParams(href));
const views = path.join(__dirname, '..', 'views');

// Repeated names get their own link. The first keeps the original one.
const tools = [{ name: 'map' }, { name: 'a b&c' }, { name: 'map' }, { name: 'map' }];
assert.deepEqual(toolQueries(tools), ['?tool=map', '?tool=a+b%26c', '?tool=map&n=2', '?tool=map&n=3']);
toolQueries(tools).forEach((href, i) => assert.equal(findToolIndex(tools, queryOf(href)), i));
assert.equal(findToolIndex(tools, {}), 0);
assert.equal(findToolIndex([], {}), -1);
assert.equal(findToolIndex(tools, { tool: 'gone' }), -1);
for (const n of ['4', '0', 'x', '1.5']) assert.equal(findToolIndex(tools, { tool: 'map', n }), -1, n);
assert.equal(findToolIndex(tools, { tool: ['map', 'map'] }), -1);

// Across the real catalog, each tool link leads back to the same tool.
for (const site of loadCatalog().sites) {
  const hrefs = toolQueries(site.tools);
  assert.equal(new Set(hrefs).size, hrefs.length, site.host);
  hrefs.forEach((href, i) => assert.equal(findToolIndex(site.tools, queryOf(href)), i, `${site.host}${href}`));
}

// The menu and dark mode handlers must load once: twice would toggle them back.
for (const file of [...fs.readdirSync(views).filter((f) => /^webmcp-.*\.ejs$/.test(f)), 'crawl-index.ejs']) {
  const source = fs.readFileSync(path.join(views, file), 'utf8');
  assert.equal(source.split('/js/registry.js').length - 1, 1, `${file} loads registry.js once`);
}

async function main() {
  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', views);
  app.use((req, res, next) => { res.locals.cspNonce = 'n'; next(); });
  registerWebmcpRoutes(app);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const get = async (url) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${url}`);
    return { status: res.status, html: await res.text() };
  };
  const activeLinks = (html) => html.match(/<a class="is-active" aria-current="true"/g) || [];

  try {
    const host = loadCatalog().sites.find((s) => new Set(s.tools.map((t) => t.name)).size < s.tools.length).host;
    const site = findSiteByHost(host);
    const hrefs = toolQueries(site.tools);
    const repeat = hrefs.findIndex((href) => href.endsWith('&n=2'));

    const first = await get(`/webmcp/sites/${host}`);
    assert.equal(first.status, 200);
    assert.equal(activeLinks(first.html).length, 1);
    assert.match(first.html, /src="\/js\/webmcp-inspector\.js/);
    assert.ok(first.html.includes(`href="${hrefs[repeat].replace('&', '&amp;')}#inspector"`));

    const second = await get(`/webmcp/sites/${host}${hrefs[repeat]}`);
    assert.equal(activeLinks(second.html).length, 1, 'only the chosen repeat is highlighted');
    assert.ok(second.html.includes(`<a class="is-active" aria-current="true" href="${hrefs[repeat].replace('&', '&amp;')}#inspector"`));

    const missing = await get(`/webmcp/sites/${host}?tool=no-such-tool-here`);
    assert.equal(missing.status, 200);
    assert.match(missing.html, /Tool not found/);
    assert.equal(activeLinks(missing.html).length, 0);

    // Search results link to the same tool the site page opens, and API rows gain no fields.
    const search = await get(`/webmcp/tools?site=${host}&limit=100&page=${Math.floor(repeat / 100) + 1}`);
    assert.ok(search.html.includes(`/webmcp/sites/${host}${hrefs[repeat].replace('&', '&amp;')}#inspector`));
    const row = listTools({ site: host })[0];
    for (const key of ['n', 'href', 'path', 'site', 'tool', 'tools']) assert.equal(key in row, false, key);
  } finally {
    server.close();
    fs.rmSync(process.env.DB_PATH, { force: true });
  }
  console.log('webmcp inspector: ok');
}

main().then(() => process.exit(0), (err) => { console.error(err); process.exit(1); });
