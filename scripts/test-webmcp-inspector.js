'use strict';

/** /webmcp/sites/:host: every listed tool opens itself, and tools and findings are described correctly. */

const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

// The page reads recipes. Use an empty database, never the local one.
process.env.DB_PATH = path.join(os.tmpdir(), `webmcp-inspector-${process.pid}-${Date.now()}.db`);

const express = require('express');
const { toolQueries, findToolIndex } = require('../services/webmcp/toolLinks');
const { buildSitePage, toolKind, areaName, summarize, exampleInput, toolPageHref } = require('../services/webmcp/sitePage');
const { applyTrust } = require('../services/webmcp/webmcpScorer');
const { siteStates } = require('./fixtures/webmcp-site-states');
const { loadCatalog, findSiteByHost, listTools, registerWebmcpRoutes, sitePageLocals } = require('../services/webmcpDirectoryService');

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

// What a tool does. Sensitive wins over a read-only hint; a destructive hint always counts.
assert.equal(toolKind({ kind: 'act', annotations: { readOnlyHint: true } }), 'reads');
assert.equal(toolKind({ kind: 'transact', annotations: { readOnlyHint: true } }), 'sensitive');
assert.equal(toolKind({ kind: 'answer', annotations: { destructiveHint: true } }), 'sensitive');
assert.equal(toolKind({ kind: 'answer' }), 'reads');
assert.equal(toolKind({ kind: 'answer', annotations: { readOnlyHint: false } }), 'changes');
assert.equal(toolKind({ kind: 'act' }), 'changes');
assert.equal(toolKind({}), 'changes');

assert.equal(areaName('/reloadium-trip-planner/', 'reloadium.com'), 'Trip planner');
assert.equal(areaName('/', 'a.com'), 'Home page');
assert.equal(areaName(null, 'a.com'), 'Page not recorded');
assert.equal(areaName('/x/%E0%A4%A', 'a.com'), '/x/%E0%A4%A');

const long = `Finds places, e.g. Rome. ${'More words here. '.repeat(20)}`;
assert.equal(summarize(long), 'Finds places, e.g. Rome.');
assert.equal(summarize('Short. Kept whole.'), 'Short. Kept whole.');
assert.ok(summarize('word '.repeat(100)).length <= 171);

// Example inputs cover the required inputs, and ignore names the schema does not define.
const schema = { properties: { a: { type: 'integer', minimum: 2 }, b: { enum: ['x', 'y'] }, c: { type: 'string' } } };
assert.deepEqual(exampleInput({ input_schema: schema, required: ['a', 'b', 'toString'] }), { a: 2, b: 'x' });
assert.deepEqual(exampleInput({ input_schema: schema }), { a: 2, b: 'x', c: '<c>' });

// Only plain web pages on the listed site get a link.
const onSite = { canonical_url: 'https://a.com/' };
assert.equal(toolPageHref({ page_url: '/map?x=1' }, onSite), 'https://a.com/map?x=1');
for (const page_url of ['', 'https://b.com/', '//b.com/x', 'javascript:alert(1)', '/items/{id}', '/items/:id']) {
  assert.equal(toolPageHref({ page_url }, onSite), null, page_url);
}
assert.equal(toolPageHref({ page_url: '/', tool_surface: 'server_mcp_tools' }, onSite), null);

// Tools that share a name keep their own score.
const twins = applyTrust({
  host: 'a.com',
  tools: [
    { name: 'go', description: 'Opens a page.', kind: 'answer', annotations: { readOnlyHint: true }, input_schema: { type: 'object', properties: {}, required: [] } },
    { name: 'go', description: '', kind: 'act', input_schema: {} },
  ],
}).tools;
assert.ok(!twins[0].trust.findings.some((f) => f.code === 'FIELD_EMPTY'));
assert.ok(twins[1].trust.findings.some((f) => f.code === 'FIELD_EMPTY'));

// Inputs given as alternatives are not reported as "none", and keep their findings.
const options = buildSitePage(applyTrust({
  host: 'a.com', canonical_url: 'https://a.com/', tools: [{ name: 'go', description: 'Go.', input_schema: { type: 'object', properties: {}, oneOf: [{}] } }],
}), 0);
assert.equal(options.tool.otherInputs, true);
assert.ok(options.issues.some((issue) => issue.key === 'required'));

// Requiring an input that is never defined is a real gap, even with no inputs listed.
const undefinedInput = buildSitePage(applyTrust({
  host: 'a.com', canonical_url: 'https://a.com/', tools: [{ name: 'go', description: 'Go.', input_schema: { type: 'object', properties: {}, required: ['id'] } }],
}), 0);
assert.ok(undefinedInput.issues.some((issue) => issue.key === 'required'));

// Every site: the list holds each tool once, and counts agree with what the filters will show.
for (const { host } of loadCatalog().sites) {
  const entry = findSiteByHost(host); // the full record, as the page loads it
  const page = buildSitePage(entry, 0);
  entry.tools.forEach((tool, i) => assert.doesNotThrow(() => buildSitePage({ ...entry, tools: [tool] }, 0), `${host} ${i}`));
  const raw = (code) => entry.tools.filter((t) => t.trust.findings.some((f) => f.code === code)).length;
  const shown = (key) => (page.issues.find((issue) => issue.key === key) || { count: 0 }).count;
  assert.equal(shown('undo'), raw('DESTRUCTIVE_HINT_MISSING'), host);
  assert.equal(shown('inputdesc'), raw('SCHEMA_PROPERTY_DESCRIPTION'), host);
  const rows = page.areas.flatMap((area) => area.tools);
  assert.equal(rows.length, entry.tools.length, entry.host);
  assert.equal(page.kinds.reduce((sum, kind) => sum + kind.count, 0), rows.length, entry.host);
  for (const issue of page.issues) {
    assert.equal(rows.filter((row) => row.issueKeys.split(' ').includes(issue.key)).length, issue.count, `${entry.host} ${issue.key}`);
  }
}

// The menu and dark mode handlers must load once: twice would toggle them back.
for (const file of [...fs.readdirSync(views).filter((f) => /^webmcp-.*\.ejs$/.test(f)), 'crawl-index.ejs']) {
  const source = fs.readFileSync(path.join(views, file), 'utf8');
  assert.equal(source.split('/js/registry.js').length - 1, 1, `${file} loads registry.js once`);
}

/** Each state of the brief, on an invented site. */
async function testStates(app) {
  const render = (state, query) => new Promise((resolve, reject) => {
    app.render('webmcp-site', { cspNonce: 'n', assetVersion: 'v', connectClients: null, navPath: '/webmcp', ...sitePageLocals(state.site, { ...state, query }) },
      (err, html) => (err ? reject(err) : resolve(html)));
  });
  const states = siteStates();
  const pages = {};
  for (const [name, state] of Object.entries(states)) {
    const html = await render(state);
    pages[name] = html;
    assert.equal((html.match(/class="sp-connect"/g) || []).length, 1, `${name}: one solid button`);
    assert.doesNotMatch(html, />\s*(undefined|null|NaN)\s*</, name);
    assert.ok(html.includes(`Tools (${state.site.tools.length})`), name);
  }
  assert.match(pages['no-score'], /No score yet/);
  assert.doesNotMatch(pages['no-score'], /What the site could improve/);
  assert.match(pages['no-tools'], /No tools listed for this site/);
  assert.doesNotMatch(pages['no-tools'], /id="toolFinder"/);
  assert.match(pages['one-tool'], />See the tool</);
  assert.doesNotMatch(pages['one-tool'], /weakest tool/);
  assert.match(pages['hundreds-of-tools'], /id="toolFinder"/);
  assert.match(pages['hundreds-of-tools'], /data-show-areas/);
  assert.doesNotMatch(pages['no-description'], /class="sp-lead"/);
  assert.match(pages['no-description'], /The site gives no description/);
  assert.match(pages['not-responding'], /sp-pill--down">Not responding/);
  assert.doesNotMatch(pages['one-tool'], /Not responding/);
  assert.match(pages.claimed, /This listing has an owner/);
  assert.doesNotMatch(pages.claimed, /Claim this listing/);
  assert.match(pages['one-tool'], /data-track="claim_click" rel="nofollow" href="\/webmcp\/claim\/one-tool\.example"/);
  assert.match(pages['also-on-mcp'], /Also on MCP[\s\S]*Example MCP[\s\S]*3 tools · Working on 29 Dec 2026/);
  assert.doesNotMatch(pages['one-tool'], /Also on MCP/);

  // A link to a tool in the part of a long list that starts closed still shows it.
  const deep = await render(states['hundreds-of-tools'], { tool: 'tool_299' });
  const row = deep.match(/<li class="ws-tool is-open" id="inspector"[^>]*>/)[0];
  assert.doesNotMatch(row, /data-more/);
  const area = deep.slice(0, deep.indexOf(row)).match(/<section class="ws-area"[^>]*>/g).pop();
  assert.doesNotMatch(area, /data-more/);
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
  const openTools = (html) => html.match(/<li class="ws-tool is-open"/g) || [];
  const selectedTab = (html) => html.match(/id="tab-(\w+)"[^>]*aria-selected="true"/)[1];

  try {
    const host = loadCatalog().sites.find((s) => new Set(s.tools.map((t) => t.name)).size < s.tools.length).host;
    const site = findSiteByHost(host);
    const hrefs = toolQueries(site.tools);
    const repeat = hrefs.findIndex((href) => href.endsWith('&n=2'));

    const first = await get(`/webmcp/sites/${host}`);
    assert.equal(first.status, 200);
    assert.equal(openTools(first.html).length, 1);
    assert.equal(selectedTab(first.html), 'overview');
    assert.match(first.html, /src="\/js\/webmcp-inspector\.js/);
    assert.ok(first.html.includes(`href="${hrefs[repeat].replace('&', '&amp;')}#inspector"`));

    const second = await get(`/webmcp/sites/${host}${hrefs[repeat]}`);
    assert.equal(openTools(second.html).length, 1, 'only the chosen repeat is open');
    assert.ok(second.html.includes(`href="${hrefs[repeat].replace('&', '&amp;')}#inspector" aria-expanded="true"`));
    assert.equal(selectedTab(second.html), 'tools', 'an old tool link opens the Tools tab');
    for (const page of [first, second]) assert.equal(page.html.split('id="inspector"').length - 1, 1);
    assert.match(second.html, /<li class="ws-tool is-open" id="inspector"/, 'the browser jumps to the opened tool');

    const missing = await get(`/webmcp/sites/${host}?tool=no-such-tool-here`);
    assert.equal(missing.status, 200);
    assert.match(missing.html, /Tool not found/);
    assert.equal(openTools(missing.html).length, 0);
    assert.equal(selectedTab(missing.html), 'tools');

    // All tools and all three tabs are in the server's HTML, and the head keeps its texts.
    assert.equal((first.html.match(/class="ws-tool[ "]/g) || []).length, site.tools.length);
    for (const id of ['overview', 'tools', 'quality']) assert.match(first.html, new RegExp(`role="tabpanel" id="${id}"`));
    assert.ok(first.html.includes(`<link rel="canonical" href="https://www.influzer.ai/webmcp/sites/${host}" />`));
    assert.match(first.html, /WebMCP Tools, Schemas &amp; Agent Capabilities \| Influzer\.ai<\/title>/);
    assert.match(first.html, /<meta name="description" content="Inspect the WebMCP tools exposed by /);

    await testStates(app);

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
