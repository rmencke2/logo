#!/usr/bin/env node
'use strict';

/**
 * The page of one MCP server in real Chrome: nothing scrolls sideways at any width, and each click is counted once.
 * Needs Chrome, so it is not part of verify-native.sh. With SHOTS=<folder> it also saves screenshots.
 */

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DB_PATH = path.join(os.tmpdir(), `server-page-browser-${process.pid}-${Date.now()}.db`);

const express = require('express');
const puppeteer = require('puppeteer-core');
// The scanner only knows where Chrome is on Linux. It reads this setting when it loads.
const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const chosenChrome = process.env.WEBMCP_CHROME_PATH || process.env.CHROME_PATH
  || (fs.existsSync(MAC_CHROME) ? MAC_CHROME : '');
if (chosenChrome) process.env.WEBMCP_CHROME_PATH = chosenChrome;
const { CHROME_PATH } = require('../services/webmcp/scanner');
const { getAllMcpServers } = require('../services/mcpDirectoryService');
const { initializeStaticService } = require('../services/staticService');
const recipes = require('../services/mcpRecipeService');
const { getDatabase } = require('../database');

const GLUED = 'list_resumesread_resumecreate_resume'.repeat(12);
const WIDTHS = [320, 390, 640, 768, 901, 1024, 1280, 1600];

/** One real listing for each kind of page. A repaired listing keeps its place here: the first one gets a glued name. */
function pickListings() {
  const all = getAllMcpServers();
  const find = (name, test) => {
    const listing = all.find(test);
    assert.ok(listing, name);
    return [name, listing];
  };
  const tools = (listing) => listing.tools?.length || 0;
  const longest = (field) => [...all].sort((a, b) => String(b[field] || '').length - String(a[field] || '').length)[0];
  const glued = all.find((listing) => listing.slug === 'reactive-resume');
  // In place: the page builds its own copy of the listing around the same list
  glued.tools.splice(0, Infinity, { name: GLUED, description: `https://example.com/${'a'.repeat(300)}` });
  return [
    ['one glued tool', glued],
    ['most tools', [...all].sort((a, b) => tools(b) - tools(a))[0]],
    ['longest name', longest('name')],
    ['longest address', longest('mcp_endpoint')],
    ['longest install command', longest('install_command')],
    find('working', (listing) => listing.quality?.live_status === 'live_ok' && tools(listing)),
    find('not responding', (listing) => listing.quality?.live_status === 'unreachable'),
    find('not checked, no tools', (listing) => listing.quality?.live_status === 'not_probed' && !tools(listing)),
    find('local, no command', (listing) => listing.quality?.live_status === 'local_unprobed' && !listing.install_command),
    find('no GitHub link', (listing) => !listing.github_url),
    find('claimed', (listing) => listing.owner_user_id),
    find('with pricing', (listing) => listing.pricing),
  ];
}

async function startSite(port = 0) {
  await recipes.initializeRecipeTables(await getDatabase());
  const app = express();
  app.use((req, res, next) => { res.locals.cspNonce = 'n'; next(); });
  app.use(express.static(path.join(__dirname, '../public')));
  initializeStaticService(app);
  const server = await new Promise((resolve) => { const it = app.listen(port, '127.0.0.1', () => resolve(it)); });
  return { server, base: `http://127.0.0.1:${server.address().port}` };
}

async function main() {
  const { server, base } = await startSite();
  const browser = await puppeteer.launch({ executablePath: CHROME_PATH, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1)'); // so the page does not probe the server it lists
    await page.setRequestInterception(true);
    page.on('request', (request) => (request.url().startsWith(base) || request.url().startsWith('data:') ? request.continue() : request.abort()));

    for (const [kind, listing] of pickListings()) {
      await page.goto(`${base}/mcp/${encodeURIComponent(listing.slug)}`, { waitUntil: 'load' });
      if (kind === 'one glued tool') assert.ok((await page.content()).includes(GLUED), 'the page shows the long name');
      const pageTabs = await page.$$eval('[data-page-tab]', (list) => list.map((tab) => tab.id));
      for (const width of WIDTHS) {
        await page.setViewport({ width, height: 900 });
        for (const id of pageTabs) {
          const seen = await page.evaluate((tab) => {
            document.getElementById(tab).click();
            document.querySelectorAll('details').forEach((el) => { el.open = true; });
            const shown = [...document.querySelectorAll('.sp-panel')].filter((el) => el.getClientRects().length).map((el) => el.id);
            const limit = document.documentElement.clientWidth;
            const wide = [...document.querySelectorAll('main *, .sp-newsletter *')].filter((el) => el.getClientRects().length && el.getBoundingClientRect().right > limit + 1);
            return { shown, limit, scroll: document.documentElement.scrollWidth, wide: wide.slice(0, 3).map((el) => `${el.tagName}.${el.className}`) };
          }, id);
          const where = `${kind} (${listing.slug}) at ${width}px, ${id}`;
          assert.deepEqual(seen.shown, [id.replace('tab-', '')], where);
          assert.ok(seen.scroll <= seen.limit, `${where}: scrolls to ${seen.scroll}px`);
          assert.deepEqual(seen.wide, [], `${where}: outside the screen`);
          if (process.env.SHOTS && [320, 1280].includes(width)) {
            await page.screenshot({ path: path.join(process.env.SHOTS, `${kind.replace(/\W+/g, '-')}-${id}-${width}.png`), fullPage: true });
          }
        }
        await page.evaluate(() => document.getElementById('tab-overview').click());
        // Every client tab, because each shows other text
        const tabs = await page.$$eval('[data-install-tab]', (list) => list.map((tab) => tab.getAttribute('data-install-tab')));
        for (const tab of tabs.length ? tabs : [null]) {
          const seen = await page.evaluate((id) => {
            if (id) document.querySelector(`[data-install-tab="${id}"]`).click();
            const limit = document.documentElement.clientWidth;
            const wide = [...document.querySelectorAll('main *')].filter((el) => el.getClientRects().length && el.getBoundingClientRect().right > limit + 1);
            return { limit, scroll: document.documentElement.scrollWidth, wide: wide.slice(0, 3).map((el) => `${el.tagName}.${el.className}`) };
          }, tab);
          const where = `${kind} (${listing.slug}) at ${width}px, ${tab || 'no'} tab`;
          assert.ok(seen.scroll <= seen.limit, `${where}: scrolls to ${seen.scroll}px`);
          assert.deepEqual(seen.wide, [], `${where}: outside the screen`);
        }
      }
    }

    // Links to a tab, keyboard, and the page without JavaScript
    await page.setViewport({ width: 1280, height: 900 });
    const shown = () => page.$$eval('.sp-panel', (list) => list.filter((el) => el.getClientRects().length).map((el) => el.id));
    // Scrolls there first, as a person would: the fixed top bar can cover a button, and then the click lands on the bar
    const click = async (selector) => {
      const covered = await page.$eval(selector, (el) => {
        document.documentElement.style.scrollBehavior = 'auto';
        el.scrollIntoView({ block: 'center' });
        const box = el.getBoundingClientRect();
        const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return el.contains(top) ? '' : String(top && top.outerHTML).slice(0, 120);
      });
      assert.equal(covered, '', `${selector} is covered`);
      await page.click(selector);
    };
    const eleven = getAllMcpServers().find((listing) => listing.tools?.length > 4 && listing.mcp_endpoint);
    await page.goto(`${base}/mcp/${eleven.slug}#status`, { waitUntil: 'load' });
    assert.deepEqual(await shown(), ['status']);
    await page.focus('#tab-status');
    await page.keyboard.press('ArrowRight');
    assert.deepEqual(await shown(), ['overview'], 'the arrow key goes round');
    await page.keyboard.press('End');
    assert.deepEqual(await shown(), ['status']);
    await click('.sp-connect');
    assert.deepEqual(await shown(), ['overview']);
    await click('a[href="#tools"]:not([data-page-tab])');
    assert.deepEqual(await shown(), ['tools']);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'tab-tools');
    await click('#tab-overview');
    await click('[data-show-more]');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.installTab), 'claude-code');
    await click('a[href="#newsletter"]');
    assert.equal(await page.$eval('#newsletter', (el) => el.open), true);
    await page.setJavaScriptEnabled(false);
    await page.goto(`${base}/mcp/${eleven.slug}`, { waitUntil: 'load' });
    assert.deepEqual(await shown(), ['overview', 'tools', 'status'], 'without JavaScript everything is visible');
    await page.setJavaScriptEnabled(true);

    // Clicks
    await page.goto(`${base}/mcp/reactive-resume`, { waitUntil: 'load' });
    await page.setViewport({ width: 1280, height: 900 });
    const events = await page.evaluate(async () => {
      const seen = [];
      window.gtag = (...args) => seen.push(args);
      document.addEventListener('click', (event) => { if (event.target.closest('a')) event.preventDefault(); });
      for (const el of document.querySelectorAll('[data-track]')) el.click();
      document.querySelector('h1').click();
      window.gtag = undefined; // delete does nothing: the tag is declared as a function
      document.querySelector('[data-track="claim_click"]').click(); // a blocked tag must not break the page
      return { seen, marked: document.querySelectorAll('[data-track]').length };
    });
    assert.equal(events.seen.length, events.marked);
    for (const [type, name, data] of events.seen) {
      assert.equal(type, 'event');
      assert.match(name, /^listing_(connect_open|connect_copy|badge_copy|claim_click|promote_click|sponsor_click|github_click|docs_click)$/);
      assert.deepEqual([data.listing, data.layout], ['reactive-resume', '2']);
      if (name === 'listing_connect_copy') assert.ok(data.from, 'a copy says where it was made');
    }
    console.log('MCP server page browser tests passed');
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(process.env.DB_PATH, { force: true });
  }
}

module.exports = { pickListings, startSite, WIDTHS };
if (require.main === module) main().then(() => process.exit(0), (err) => { console.error(err); process.exit(1); });
