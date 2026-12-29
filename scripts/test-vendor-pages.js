'use strict';

/** Vendor pages, cross-links between a vendor's listings, the connect panel, and packs and recipes with websites. */

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dbPath = path.join(os.tmpdir(), `vendor-pages-${process.pid}-${Date.now()}.db`);
process.env.DB_PATH = dbPath;

const express = require('express');
const { initializeStaticService } = require('../services/staticService');
const { registerWebmcpRoutes, loadCatalog } = require('../services/webmcpDirectoryService');
const { registerVendorPageRoutes, getVendorView, getRelatedSurfaces, mcpView } = require('../services/vendorPages');
const { loadGraph, listVendorsWithBoth, getSurface } = require('../services/vendorGraphService');
const { buildAllowlistPack, formatAllowlistMarkdown, formatAllowlistCsv, loadAllowlistPacks } = require('../services/mcpAllowlistService');
const { callRouterTool } = require('../services/agentRouter');
const { getConnectClients, MCP_DISCOVERY_ENDPOINT } = require('../data/mcp-discovery-promo');
const recipes = require('../services/mcpRecipeService');
const { getDatabase } = require('../database');
const { dbRun, dbGet } = recipes._internals;

const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const count = (html, text) => html.split(text).length - 1;

async function main() {
  const db = await getDatabase();

  // A database from before this change: the recipe tables exist, the new one does not.
  await recipes.initializeRecipeTables(db);
  await dbRun(db, 'DROP TABLE recipe_revision_sites');
  await dbRun(db, "INSERT INTO users (id, email, name) VALUES (1, 'author@example.com', 'Author')");
  await dbRun(db, "INSERT INTO recipes (id, slug, author_user_id, status, published_revision_id) VALUES (1, 'old-recipe', 1, 'published', 1)");
  await dbRun(db, "INSERT INTO recipe_revisions (id, recipe_id, revision_number, title, summary, use_case, created_by_user_id) VALUES (1, 1, 1, 'An older recipe', 'Made before websites', 'Other', 1)");
  await dbRun(db, "INSERT INTO recipe_revision_servers (revision_id, server_slug) VALUES (1, 'notion')");

  const app = express();
  app.use((req, res, next) => { res.locals.cspNonce = 'n'; next(); });
  initializeStaticService(app);
  await recipes.initializeMcpRecipeService(app);
  registerWebmcpRoutes(app);
  registerVendorPageRoutes(app);
  app.use((err, req, res, _next) => { res.status(err.status || 500).send(err.stack); });
  const server = await new Promise((resolve) => { const it = app.listen(0, '127.0.0.1', () => resolve(it)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  // As a search engine, so a listing page does not probe the server it lists.
  const get = async (url) => {
    const res = await fetch(base + url, { redirect: 'manual', headers: { 'user-agent': 'Googlebot' } });
    return { status: res.status, headers: res.headers, html: await res.text() };
  };

  // --- Vendor pages
  const page = await get('/vendors/stripe.com');
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('x-robots-tag'), null);
  assert.match(page.html, /<link rel="canonical" href="https:\/\/www\.influzer\.ai\/vendors\/stripe\.com"/);
  assert.match(page.html, /href="\/mcp\/stripe"/);
  assert.match(page.html, /href="\/webmcp\/sites\/docs\.stripe\.com"/);
  assert.equal(count(page.html, '<h1'), 1);
  assert.doesNotMatch(page.html, /undefined|\[object Object\]/);

  for (const other of ['docs.stripe.com', 'www.stripe.com', 'STRIPE.com']) {
    const moved = await get(`/vendors/${other}`);
    assert.deepEqual([moved.status, moved.headers.get('location')], [301, '/vendors/stripe.com'], other);
  }
  for (const odd of ['nobody-lists-this.example', 'constructor', '__proto__', '%20', '..%2F..%2Fetc', '%3Cscript%3E', 'a'.repeat(400)]) {
    assert.equal((await get(`/vendors/${odd}`)).status, 404, odd);
  }

  // Search engines get vendors with both kinds, and the sitemap says the same as the pages.
  const both = listVendorsWithBoth();
  assert.ok(both.length > 100);
  const sitemap = locs((await get('/sitemap-vendors.xml')).html);
  assert.deepEqual(sitemap, both.map((domain) => `https://www.influzer.ai/vendors/${domain}`));
  assert.ok(locs((await get('/sitemap.xml')).html).includes('https://www.influzer.ai/sitemap-vendors.xml'));
  for (const domain of both) assert.equal(getVendorView(domain).has_both, true, domain);
  const single = [...loadGraph().byDomain.values()].find((vendor) => vendor.mcp.length === 1 && !vendor.webmcp.length && getVendorView(vendor.domain));
  const thin = await get(`/vendors/${single.domain}`);
  assert.equal(thin.status, 200);
  assert.equal(thin.headers.get('x-robots-tag'), 'noindex, follow');
  assert.match(thin.html, /<meta name="robots" content="noindex, follow"/);
  assert.match(thin.html, /No WebMCP site is listed/);

  // A label never says more than the evidence, and the page agrees with what agents are told.
  for (const domain of both.slice(0, 60)) {
    for (const row of [...getVendorView(domain).mcp, ...getVendorView(domain).webmcp]) {
      const surface = getSurface(row.kind, row.id);
      if (row.evidence_level === 'verified') assert.equal(surface.relationship, 'official');
      assert.equal(/^(Published by (?!the GitHub account)|Site of )[^"]+$/.test(row.publisher), surface.relationship === 'official', `${row.id}: ${row.publisher}`);
      if (row.status === 'Not checked') assert.equal(row.checked_on, '');
    }
  }
  const told = (await callRouterTool('inspect_vendor_surfaces', { vendor_or_domain: 'stripe.com' })).result.structuredContent;
  for (const row of told.mcp) assert.equal(mcpView(row.id).evidence_level, row.evidence_level);
  const largest = [...loadGraph().byDomain.values()].sort((a, b) => b.mcp.length - a.mcp.length)[0];
  const big = getVendorView(largest.domain);
  assert.equal(big.mcp.length, 50);
  assert.match((await get(`/vendors/${largest.domain}`)).html, new RegExp(`The first 50 of ${big.mcp_count}`));

  // Text from a listing is text.
  const site = loadCatalog().byHost.get('docs.stripe.com');
  const name = site.name;
  site.name = '<img src=x onerror=alert(1)>';
  assert.ok((await get('/vendors/stripe.com')).html.includes('&lt;img src=x'));
  assert.ok(!(await get('/mcp/stripe')).html.includes('<img src=x'));
  site.name = name;

  // --- Cross-links
  const mcpPage = await get('/mcp/stripe');
  assert.equal(mcpPage.status, 200);
  assert.match(mcpPage.html, /Also on WebMCP/);
  assert.match(mcpPage.html, /href="\/vendors\/stripe\.com"/);
  assert.match(mcpPage.html, /href="\/webmcp\/sites\/docs\.stripe\.com"/);
  const sitePage = await get('/webmcp/sites/docs.stripe.com');
  assert.equal(sitePage.status, 200);
  assert.match(sitePage.html, /href="\/mcp\/stripe"/);
  assert.match(sitePage.html, /href="\/vendors\/stripe\.com"/);
  assert.equal(getRelatedSurfaces('mcp', single.mcp[0].ref), null, 'nothing to link to');
  assert.equal(getRelatedSurfaces('mcp', 'no-such-server'), null);
  const many = getRelatedSurfaces('mcp', largest.mcp.at(-1).ref);
  assert.equal(many.mcp.length, 4);
  assert.deepEqual(many.mcp.map((row) => row.current), [true, false, false, false], 'this listing first, once');

  // --- Connect panel
  const clients = getConnectClients();
  for (const client of clients) assert.ok(client.code.includes(MCP_DISCOVERY_ENDPOINT), client.id);
  const action = (id) => new URL(clients.find((client) => client.id === id).action.href);
  assert.equal(action('cursor').searchParams.get('name'), 'influzer-discovery');
  assert.deepEqual(JSON.parse(Buffer.from(action('cursor').searchParams.get('config'), 'base64')), { url: MCP_DISCOVERY_ENDPOINT });
  assert.deepEqual(JSON.parse(decodeURIComponent(action('vscode').search.slice(1))), { name: 'influzer-discovery', type: 'http', url: MCP_DISCOVERY_ENDPOINT });
  const withPanel = ['/', '/mcp', '/mcp/stripe', '/webmcp', '/webmcp/sites/docs.stripe.com', '/vendors/stripe.com', '/mcp/allowlist?pack=ops', '/recipes/old-recipe'];
  for (const url of withPanel) {
    const { status, html } = await get(url);
    assert.equal(status, 200, url);
    assert.equal(count(html, 'id="connectDrawer"'), 1, `${url} has one panel`);
    const links = [...html.matchAll(/<a [^>]*data-connect-open[^>]*>/g)].map(([tag]) => tag);
    assert.ok(links.length, `${url} has no link that opens it`);
    // Without JavaScript the link must still lead somewhere useful.
    for (const tag of links) assert.match(tag, /href="[^"]*\/mcp\/discovery\/setup/, url);
    assert.equal(count(html, 'role="tabpanel" id="connect-panel-'), clients.length);
    for (const [, id] of html.matchAll(/aria-controls="(connect-panel-[^"]+)"/g)) assert.equal(count(html, `id="${id}"`), 1);
  }

  // --- Packs with websites
  for (const def of loadAllowlistPacks()) {
    const pack = buildAllowlistPack({ pack: def.id });
    // The catalog changes daily, and a pack leaves out a website that is gone or flagged. Say so, do not fail.
    const missing = (def.sites || []).filter((host) => !pack.browser_sites.some((row) => row.host === host));
    if (missing.length) console.warn(`pack ${def.id} leaves out: ${missing.join(', ')}`);
    for (const host of missing) assert.ok(!loadCatalog().byHost.has(host) || loadCatalog().byHost.get(host).trust?.tier === 'flagged', `${host} is missing without a reason`);
    const domains = def.slugs.map((slug) => getSurface('mcp', slug)?.vendor_domain);
    for (const row of pack.browser_sites) {
      assert.match(row.url, /^https:\/\//);
      assert.ok(domains.includes(getSurface('webmcp', row.host).vendor_domain), `${row.host} is not a site of a vendor in ${def.id}`);
      assert.ok(!JSON.stringify(pack.cursor).includes(row.host), 'a website is not an MCP server');
      assert.ok(!formatAllowlistCsv(pack).includes(row.host));
      assert.ok(formatAllowlistMarkdown(pack).includes(row.url));
      const answer = (await callRouterTool('get_vetted_pack', { pack_slug_or_use_case: def.id })).result.structuredContent;
      assert.ok(answer.browser_sites.some((found) => found.id === row.host));
    }
  }
  assert.ok(loadAllowlistPacks().some((def) => def.sites?.length));
  assert.deepEqual(buildAllowlistPack({}).browser_sites, []);
  assert.match((await get('/mcp/allowlist?pack=ops')).html, /href="\/webmcp\/sites\/radar\.cloudflare\.com"/);

  // --- Recipes with websites
  const old = await recipes.getPublishedRecipeBySlug(db, 'old-recipe');
  assert.deepEqual([old.revision.server_slugs, old.revision.sites], [['notion'], []]);
  assert.match((await get('/recipes/old-recipe')).html, />MCP servers used</);

  const payload = (more) => ({
    title: 'Check internet traffic with Radar', summary: 'Open Radar and ask your agent to filter by country.', use_case: 'Research',
    compatible_clients: ['Other'], blocks: [{ block_type: 'instruction', body: 'Open the site.' }], ...more,
  });
  const problems = (more) => recipes.validateRecipePayload(payload(more)).errors;
  assert.match(problems({}).join(), /at least one MCP server or WebMCP site/);
  assert.match(problems({ server_slugs: ['notion'], site_hosts: ['not-listed.example', '__proto__', 7, null] }).join(), /Remove these websites.*not-listed\.example, __proto__/);
  assert.deepEqual(problems({ server_slugs: ['notion'], site_hosts: [] }), []);
  assert.deepEqual(problems({ server_slugs: ['notion'] }), [], 'a form from before this change still works');
  const flagged = loadCatalog().sites.find((row) => row.trust?.tier === 'flagged');
  if (flagged) assert.match(problems({ site_hosts: [flagged.host] }).join(), /Remove these websites/, 'a flagged site was accepted');

  const hosts = async (id) => (await recipes.getRecipeForAuthor(db, id, 1)).working_revision.site_hosts;
  const draft = await recipes.createRecipe(db, 1, payload({ site_hosts: ['radar.cloudflare.com', 'RADAR.cloudflare.com', 'docs.stripe.com'] }));
  assert.deepEqual(await hosts(draft.id), ['radar.cloudflare.com', 'docs.stripe.com']);
  await recipes.updateRecipeDraft(db, draft.id, 1, payload({ site_hosts: ['docs.stripe.com', 'radar.cloudflare.com'] }));
  assert.deepEqual(await hosts(draft.id), ['docs.stripe.com', 'radar.cloudflare.com'], 'a saved draft keeps the new order');
  await recipes.updateRecipeDraft(db, draft.id, 1, payload({ server_slugs: ['notion'] }));
  assert.deepEqual(await hosts(draft.id), ['docs.stripe.com', 'radar.cloudflare.com'], 'a client that does not know about websites keeps them');
  await recipes.updateRecipeDraft(db, draft.id, 1, payload({ server_slugs: ['cloudflare'], site_hosts: ['radar.cloudflare.com'] }), { submit: true });
  assert.deepEqual(await recipes.listRecipesForSite(db, 'radar.cloudflare.com'), [], 'not public before review');
  await recipes.approvePending(db, draft.id, 1);
  await recipes.setVerification(db, draft.id, 1, { verified: true });
  const { slug } = await dbGet(db, 'SELECT slug FROM recipes WHERE id = ?', [draft.id]);
  assert.equal((await recipes.listPublishedRecipes(db, { site: 'radar.cloudflare.com' })).total, 1);
  assert.equal((await recipes.listPublishedRecipes(db, { site: 'docs.stripe.com' })).total, 0, 'an earlier draft had this site');
  assert.match((await get(`/recipes/${slug}`)).html, /href="\/webmcp\/sites\/radar\.cloudflare\.com"/);
  assert.match((await get('/webmcp/sites/radar.cloudflare.com')).html, new RegExp(`href="/recipes/${slug}"`));
  const mixed = (await callRouterTool('get_vetted_pack', { pack_slug_or_use_case: slug, client_format: 'cursor' })).result.structuredContent;
  assert.equal(mixed.pack.kind, 'recipe');
  assert.deepEqual(mixed.browser_sites.map((row) => row.id), ['radar.cloudflare.com']);
  assert.match((await get('/recipes?site=radar.cloudflare.com')).html, /recipe-pill">radar\.cloudflare\.com</);
  assert.match((await get('/recipes?site=docs.stripe.com')).html, /No published recipes match these filters/);
  // The same for a new revision of a published recipe.
  await recipes.updateRecipeDraft(db, draft.id, 1, payload({ server_slugs: ['notion'], title: 'Radar </script><b>and more' }));
  assert.deepEqual(await hosts(draft.id), ['radar.cloudflare.com']);
  await recipes.updateRecipeDraft(db, draft.id, 1, payload({ server_slugs: ['notion'], title: 'Radar </script><b>and more' }), { submit: true });
  await recipes.approvePending(db, draft.id, 1);
  assert.ok(!(await get(`/recipes/${slug}`)).html.includes('</script><b>'), 'a title ended the JSON-LD script');

  // A site that left the catalog is named, not linked.
  await dbRun(db, "UPDATE recipe_revision_sites SET site_host = 'gone.example' WHERE site_host = 'radar.cloudflare.com'");
  const gone = (await get(`/recipes/${slug}`)).html;
  assert.match(gone, /gone\.example \(no longer listed\)/);
  assert.doesNotMatch(gone, /sites\/gone\.example/);

  server.close();
  console.log('vendor pages ok');
}

main().then(() => 0, (err) => { console.error(err); return 1; }).then((code) => {
  fs.rmSync(dbPath, { force: true });
  process.exit(code);
});
