'use strict';

/** The header marks the current section, for people and for screen readers, and keeps every menu item. */

const assert = require('node:assert/strict');
const path = require('path');
const ejs = require('ejs');

const partial = (name) => path.join(__dirname, '..', 'views', 'partials', `${name}.ejs`);
const MENU = ['MCP Servers', 'Check server', 'WebMCP', 'Recipes', 'Our MCP', 'Insights', 'Briefs'];

async function main() {
  for (const header of ['home-header', 'site-header']) {
    const current = async (navPath) => {
      const html = await ejs.renderFile(partial(header), { navPath, cspNonce: 'n' });
      const links = [...html.matchAll(/<a href="[^"]+" class="(?:home-nav__link|site-header-link)( is-active)?"( aria-current="page")?>([^<]+)<\/a>/g)];
      assert.deepEqual(links.map((link) => link[3]), MENU, `${header} keeps its menu`);
      for (const link of links) assert.equal(Boolean(link[1]), Boolean(link[2]), `${header} ${navPath}: colour and aria-current agree`);
      return links.filter((link) => link[2]).map((link) => link[3]);
    };
    for (const page of ['/webmcp', '/webmcp/tools', '/webmcp/sites/reloadium.com']) assert.deepEqual(await current(page), ['WebMCP'], `${header} ${page}`);
    for (const page of ['/mcp', '/mcp/asana']) assert.deepEqual(await current(page), ['MCP Servers'], `${header} ${page}`);
    assert.deepEqual(await current('/mcp/check'), ['Check server']);
    assert.deepEqual(await current('/'), []);
  }
  console.log('header section ok');
}

main().catch((err) => { console.error(err); process.exit(1); });
