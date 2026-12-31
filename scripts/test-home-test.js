'use strict';

/**
 * The homepage A/B test: who gets which page, what is counted, every state of page B, the combined search and the pre-filled submit page.
 * No network. The database is a temporary file.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'home-test-'));
process.env.DB_PATH = path.join(dir, 'test.db');
process.env.MCP_PROMOTE_REQUESTS_PATH = path.join(dir, 'sponsors.json');
process.env.SESSION_SECRET = 'a-test-secret-that-is-only-used-here';
process.env.BUSINESS_BETA = '1';
process.env.BUSINESS_BLUEPRINT = '1';
process.env.BUSINESS_BETA_CTA = '1';
delete process.env.BUSINESS_BLUEPRINT_HOME_TEST;
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));

const express = require('express');
const ejs = require('ejs');
const root = path.join(__dirname, '..');
const experiment = require('../services/homeTest/experiment');
const submitTest = require('../services/submitFlow/experiment');
const { database, run, get, all } = require('../services/homeTest/db');
const { missing } = require('../services/homeTest/admin');
const { homeB, statusWords } = require('../services/homeTest/page');
const { searchBoth, registerSiteSearch, clean } = require('../services/siteSearch');

const PERSON = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const isB = (html) => html.includes('Give your AI the right tools');
const linksOf = (html) => new Set([...html.matchAll(/\shref="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&')).filter((href) => !/\.(css|svg|png|xml|md)(\?|$)|fonts\./.test(href) || href.includes('rss.xml')));
const servers = [];
let staff = false;

async function start(build) {
  const app = express();
  app.use(express.json(), express.urlencoded({ extended: false }));
  app.use((req, res, next) => { res.locals.cspNonce = 'n'; req.session = { csrfToken: 't', ...(staff ? { userId: 1 } : {}) }; next(); });
  await build(app);
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  servers.push(server);
  const base = `http://127.0.0.1:${server.address().port}`;
  return async (url, { cookie = '', agent = PERSON, ...options } = {}) => {
    const res = await fetch(base + url, { redirect: 'manual', ...options, headers: { 'user-agent': agent, ...(cookie ? { cookie } : {}), ...options.headers } });
    return { status: res.status, headers: res.headers, html: await res.text(), cookie: res.headers.getSetCookie().map((c) => c.split(';')[0]).find((c) => c.startsWith('home_ab=')) || '', rawCookie: res.headers.getSetCookie().join('\n') };
  };
}
const events = async () => all(await database(), 'SELECT * FROM home_test_events ORDER BY id');
const wipe = async () => { for (const table of ['home_test_events', 'home_test_speed', 'home_test_outcomes', 'home_test_settings']) await run(await database(), `DELETE FROM ${table}`); experiment.resetState(); };

const checks = [];
const check = (name, work) => checks.push([name, work]);

async function main() {
  const { getDatabase } = require('../database');
  await require('../services/mcpRecipeService').initializeRecipeTables(await getDatabase());
  await run((await getDatabase()).db, "INSERT INTO users (id, email, is_admin) VALUES (1, 'staff@example.test', 1)");
  const quiet = console.error;
  console.error = (...args) => { if (!/page_views/.test(args.join(' '))) quiet(...args); }; // this database has no traffic table
  const site = await start((app) => {
    require('../services/homeTest/routes').registerHomeTest(app, { staff: async () => staff });
    app.post('/api/mcp/submit', (req, res) => (req.body.bad ? res.status(400).json({ error: 'no' }) : res.json({ ok: true, reference: req.body.ref })));
    app.post('/api/webmcp/v1/scans', (req, res) => res.json({ scan: { id: 'abc' } }));
    app.post('/api/newsletter/subscribe', (req, res) => { res.locals.newSubscriber = !req.body.old; res.json({ success: true, message: "You're in!" }); });
    require('../services/homeTest/admin').registerHomeTestAdmin(app, { requireAuth: (req, res, next) => (staff ? next() : res.status(401).end()), requireAdmin: (req, res, next) => next() });
    require('../services/staticService').initializeStaticService(app);
  });
  const say = (query, options) => site(`/api/home-test/event?${query}`, { method: 'POST', ...options });

  let pageA = '';
  let pageB = '';

  check('off: everyone gets A, no cookie, no script, nothing counted, also with ?home_variant=b', async () => {
    for (const url of ['/', '/?home_variant=b']) {
      const res = await site(url);
      assert.equal(res.status, 200);
      assert.ok(!isB(res.html) && !res.html.includes('home-test.js') && !res.rawCookie.includes('home_ab'));
      assert.match(res.headers.get('cache-control'), /no-store/);
    }
    await say('event=home_view');
    assert.equal((await events()).length, 0);
    const res = await site('/');
    assert.equal(res.headers.get('cache-control'), 'no-cache, no-store, must-revalidate');
    pageA = res.html;
  });

  check('counting: everyone gets A with the script, and a visit counts only when the script ran', async () => {
    await experiment.setMode('count');
    const first = await site('/');
    assert.ok(!isB(first.html) && first.html.includes('/js/home-test.js') && first.cookie);
    assert.match(first.rawCookie, /HttpOnly/);
    assert.match(first.rawCookie, /SameSite=Lax/i);
    assert.equal(first.html.replace(/<script[^>]*home-test\.js[^>]*><\/script>/, '').replace(/\s+/g, ' '), pageA.replace(/\s+/g, ' '), 'A only gets one script more');
    assert.equal((await events()).length, 0, 'opening the page is not a visit yet');
    assert.equal((await say('event=home_view', { cookie: first.cookie })).status, 204);
    assert.equal((await events()).length, 1);
    await say('event=home_view'); // no cookie
    await say('event=home_view', { cookie: `${first.cookie}x` }); // changed
    assert.equal((await events()).length, 1);
  });

  check('test: people counted before are drawn again, sticky, near 50/50, and never cached together', async () => {
    const old = (await site('/')).cookie;
    await experiment.setMode('test');
    const again = await site('/', { cookie: old });
    assert.ok(again.cookie && again.cookie !== old, 'a new run gives a new cookie');
    const got = { a: 0, b: 0 };
    const seen = [];
    for (let i = 0; i < 400; i += 1) {
      const res = { headers: {}, cookie(name, value) { this.value = value; } };
      const req = { method: 'GET', query: {}, headers: { 'user-agent': PERSON } };
      const given = await experiment.assign(req, res, { staff: async () => false });
      got[given.variant] += 1;
      if (i < 40) seen.push([given.variant, res.value]);
    }
    assert.ok(Math.abs(got.a - 200) < 60, `split ${got.a}/${got.b}`); // 6 standard deviations
    for (const [variant, value] of seen) {
      for (let i = 0; i < 3; i += 1) assert.equal((await experiment.assign({ method: 'GET', query: {}, headers: { 'user-agent': PERSON, cookie: `home_ab=${encodeURIComponent(value)}` } }, { cookie() { throw new Error('no new cookie'); } }, { staff: async () => false })).variant, variant);
    }
    const open = async (variant) => { for (let i = 0; i < 60; i += 1) { const res = await site('/'); if (isB(res.html) === (variant === 'b')) return res; } throw new Error(`never got ${variant}`); };
    const [a, b] = [await open('a'), await open('b')];
    for (const res of [a, b]) {
      assert.match(res.headers.get('cache-control'), /private.*no-store/);
      assert.match(res.headers.get('vary'), /Cookie/);
      assert.ok(res.html.includes('/js/home-test.js'));
      const back = await site('/', { cookie: res.cookie });
      assert.equal(isB(back.html), isB(res.html));
      assert.equal(back.cookie, '');
    }
    pageB = b.html;
    assert.equal(a.html.replace(/<script[^>]*home-test\.js[^>]*><\/script>/, '').replace(/\s+/g, ' '), pageA.replace(/\s+/g, ' '), 'A is unchanged in the test');
  });

  check('search engines, AI crawlers and other bots always get A, without a cookie', async () => {
    for (const agent of ['Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)', 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)', 'Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)', 'Mozilla/5.0 (compatible; PerplexityBot/1.0)', 'curl/8.7.1', '']) {
      for (let i = 0; i < 4; i += 1) {
        const res = await site('/?home_variant=b', { agent });
        assert.ok(!isB(res.html) && !res.cookie && !res.html.includes('home-test.js'), agent);
        assert.match(res.headers.get('vary'), /User-Agent/);
      }
    }
  });

  check('QA and staff can look at both and are not counted; prefetching sets nothing', async () => {
    const before = (await events()).length;
    for (const variant of ['a', 'b']) {
      const res = await site(`/?home_variant=${variant}`);
      assert.equal(isB(res.html), variant === 'b');
      assert.ok(!res.html.includes('home-test.js'));
      assert.equal(isB((await site('/', { cookie: res.cookie })).html), variant === 'b', 'stays while testing');
      await say('event=home_view', { cookie: res.cookie });
    }
    const person = (await site('/')).cookie;
    staff = true;
    const own = await site('/');
    assert.ok(!isB(own.html) && !own.cookie);
    await say('event=home_view', { cookie: person });
    staff = false;
    assert.equal((await events()).length, before);
    const ahead = await site('/', { headers: { 'sec-purpose': 'prefetch' } });
    assert.ok(!ahead.cookie && !isB(ahead.html));
  });

  check('only fixed words are stored, never what somebody typed', async () => {
    await wipe();
    await experiment.setMode('test');
    const { cookie } = await site('/');
    for (const query of ['event=home_search', 'event=home_listing_open&detail=mcp', 'event=home_ai_connect&detail=claude', 'event=voice_started', 'event=voice_submitted', 'event=voice_error&detail=network', 'event=home_speed&lcp=812.4&inp=40&cls=12']) assert.equal((await say(query, { cookie })).status, 204);
    for (const query of ['event=home_search&detail=my+secret+search', 'event=home_listing_open&detail=me@example.com', 'event=typed+text', 'event=newsletter_signup', 'event=constructor', 'event=home_view&event=home_view', 'event=home_speed&lcp=x', 'event=voice_submitted&detail=send+an+email', 'event=voice_error&detail=something+else', 'event=home_speed&lcp=&inp=&cls=', '']) assert.equal((await say(query, { cookie })).status, 204);
    assert.equal((await say('event=home_view', { cookie, headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
    const rows = await events();
    assert.deepEqual(rows.map((row) => [row.event, row.detail]), [['home_search', null], ['home_listing_open', 'mcp'], ['home_ai_connect', 'claude'], ['voice_started', null], ['voice_submitted', null], ['voice_error', 'network']]);
    assert.deepEqual(Object.keys(rows[0]).sort(), ['at', 'detail', 'device', 'event', 'id', 'run', 'variant', 'visitor'].sort());
    const speed = await all(await database(), 'SELECT * FROM home_test_speed');
    assert.equal(speed.length, 1);
    assert.equal(speed[0].lcp, 812);
    assert.ok(!('visitor' in speed[0]));
  });

  check('submissions, orders and signups belong to the homepage that was seen', async () => {
    await wipe();
    await experiment.setMode('test');
    await submitTest.setOn(true);
    const { cookie } = await site('/');
    const { variant, visitor } = experiment.readCookie({ headers: { cookie } });
    let submitCookie = '';
    await submitTest.assign({ method: 'GET', query: {}, headers: { 'user-agent': PERSON } }, { cookie(name, value) { submitCookie = `${name}=${encodeURIComponent(value)}`; } });
    const { variant: submitVariant } = submitTest.readCookie({ headers: { cookie: submitCookie } });
    const post = (url, body, jar) => site(url, { method: 'POST', cookie: jar, body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
    await say('event=home_view', { cookie });
    await post('/api/mcp/submit', { ref: 'MCP-1' }, `${cookie}; ${submitCookie}`);
    await post('/api/mcp/submit', { bad: 1, ref: 'MCP-2' }, cookie);
    await post('/api/mcp/submit', { ref: 'MCP-3' }, ''); // never saw the homepage
    await post('/api/webmcp/v1/scans', {}, cookie);
    await post('/api/newsletter/subscribe', {}, cookie);
    await post('/api/newsletter/subscribe', { old: 1 }, cookie);
    await experiment.rememberOutcome({ headers: { cookie, 'user-agent': PERSON } }, 'order', 'BP-1');
    await new Promise((resolve) => { setTimeout(resolve, 100); });
    const rows = await all(await database(), 'SELECT kind, reference, variant, visitor, submit_variant FROM home_test_outcomes ORDER BY reference');
    assert.deepEqual(rows, [
      { kind: 'order', reference: 'BP-1', variant, visitor, submit_variant: null }, { kind: 'submission', reference: 'MCP-1', variant, visitor, submit_variant: submitVariant }, { kind: 'submission', reference: 'scan-abc', variant, visitor, submit_variant: null },
    ]);
    assert.equal((await events()).filter((row) => row.event === 'newsletter_signup').length, 1);
    await require('../services/businessBeta/db').applyBusinessBetaSchema(await database());
    const [arm] = (await experiment.report()).test.parts;
    assert.deepEqual([arm[variant].visitors, arm[variant].submissions, arm[variant].submitted, arm[variant].orders, arm[variant].paid], [1, 2, 1, 1, 0]);
    await submitTest.setOn(false);
  });

  check('the report counts each visitor once, splits by device and warns when the split drifts', async () => {
    await wipe();
    await experiment.setMode('count');
    const add = async (id, variant, visitor, event, device = 'desktop') => run(await database(), 'INSERT INTO home_test_events (at, run, variant, visitor, event, device) VALUES (?, ?, ?, ?, ?, ?)', [new Date().toISOString(), id, variant, visitor, event, device]);
    const { countRun } = await experiment.loadState();
    for (let i = 0; i < 100; i += 1) { await add(countRun, 'a', `c${i}`, 'home_view'); if (i < 20) { await add(countRun, 'a', `c${i}`, 'home_search'); await add(countRun, 'a', `c${i}`, 'home_submit_start'); } }
    assert.equal((await experiment.report()).baseline.rate, 0.2);
    await experiment.setMode('test');
    const { testRun, planned, baseRate } = await experiment.loadState();
    assert.deepEqual([planned, baseRate], [1024, 0.2]);
    for (let i = 0; i < 150; i += 1) await add(testRun, 'a', `a${i}`, 'home_view', i % 3 ? 'desktop' : 'mobile');
    for (let i = 0; i < 60; i += 1) { await add(testRun, 'b', `b${i}`, 'home_view'); if (i < 30) { await add(testRun, 'b', `b${i}`, 'home_search'); await add(testRun, 'b', `b${i}`, 'home_search'); } }
    await add(testRun, 'b', 'ghost', 'home_search'); // no page view: not a visitor
    const { test } = await experiment.report();
    const [everyone, desktop, mobile] = test.parts;
    assert.deepEqual([everyone.a.visitors, everyone.b.visitors, everyone.b.useful, everyone.b.events.home_search, desktop.a.visitors, mobile.a.visitors, mobile.b.visitors], [150, 60, 30, 30, 100, 50, 0]);
    assert.equal(everyone.split.status, 'drift');
    assert.equal(test.readable, false);
    assert.ok(everyone.compare.useful.low > 0);
    assert.equal(test.both, 0);
    // Stopping keeps the run, going on continues it, starting again uses a new one.
    await experiment.setMode('off');
    assert.ok(!isB((await site('/')).html));
    await experiment.setMode('test');
    assert.equal((await experiment.loadState()).testRun, testRun);
    await new Promise((resolve) => { setTimeout(resolve, 5); });
    await experiment.setMode('test', { fresh: true });
    assert.notEqual((await experiment.loadState()).testRun, testRun);
  });

  check('one network cannot invent visitors without end, and stopped days do not count', async () => {
    await wipe();
    await experiment.setMode('test');
    const codes = [];
    for (let i = 0; i < 70; i += 1) {
      const { cookie } = await site('/');
      codes.push((await say('event=home_view', { cookie })).status);
    }
    assert.ok(codes.includes(429));
    assert.ok((await events()).filter((row) => row.event === 'home_view').length <= 60);
    await wipe();
    const start = new Date(Date.now() - 30 * 86400000).toISOString();
    await experiment.setMode('test', { fresh: true });
    await run(await database(), "UPDATE home_test_settings SET value = ? WHERE name = 'test_run'", [start]);
    experiment.resetState();
    for (const ago of [30, 29, 28, 1, 0]) await run(await database(), "INSERT INTO home_test_events (at, run, variant, visitor, event, device) VALUES (?, ?, 'a', ?, 'home_view', 'desktop')", [new Date(Date.now() - ago * 86400000).toISOString(), start, `v${ago}`]);
    assert.equal((await experiment.report()).test.days, 4);
    await experiment.clean(Date.now() + 399 * 86400000);
    assert.equal((await events()).length, 1);
  });

  check('off works when the database does not', async () => {
    await wipe();
    await experiment.setMode('test');
    const db = await database();
    const { run: write } = db;
    db.run = (sql, values, done) => done(new Error('disk full'));
    try { await assert.rejects(experiment.setMode('off'), /disk full/); } finally { db.run = write; }
    assert.equal((await experiment.loadState()).mode, 'off');
  });

  check('the switch is for admins, needs a token, and refuses while the wording test runs', async () => {
    await wipe();
    const flip = (body) => site('/admin/home-test/switch', { method: 'POST', body: new URLSearchParams(body), headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    assert.equal((await flip({ mode: 'test', _csrf: 't' })).status, 401);
    staff = true;
    assert.equal((await flip({ mode: 'test' })).status, 403);
    assert.equal((await flip({ mode: 'x', _csrf: 't' })).status, 400);
    process.env.BUSINESS_BLUEPRINT_HOME_TEST = '1';
    assert.equal((await flip({ mode: 'test', _csrf: 't' })).status, 409);
    assert.equal((await flip({ mode: 'count', _csrf: 't' })).status, 409);
    assert.match((await site('/admin/home-test')).html, /wording test of the \$49 block is still running/);
    staff = false;
    await experiment.setMode('test');
    for (let i = 0; i < 8; i += 1) { const seen = await site('/'); assert.ok(!isB(seen.html)); assert.ok(!seen.html.includes('home-test.js'), 'paused while the wording test runs'); }
    staff = true;
    assert.equal((await flip({ mode: 'off', _csrf: 't' })).status, 303, 'off always works');
    delete process.env.BUSINESS_BLUEPRINT_HOME_TEST;
    assert.deepEqual(missing({}), []);
    for (const mode of ['count', 'test', 'off']) {
      assert.equal((await flip({ mode, _csrf: 't', ...(mode === 'test' ? { fresh: '1' } : {}) })).status, 303);
      assert.equal((await experiment.loadState()).mode, mode);
      const page = await site('/admin/home-test');
      assert.equal(page.status, 200);
      assert.ok(page.html.includes({ count: 'Counting.', test: 'The test is on.', off: 'Off.' }[mode]));
    }
    staff = false;
  });

  check('a broken database gives A, not an error', async () => {
    const real = experiment.assign;
    experiment.assign = async () => { throw new Error('down'); };
    const { error } = console; console.error = () => {};
    const res = await site('/');
    experiment.assign = real; console.error = error;
    assert.ok(res.status === 200 && !isB(res.html) && !res.html.includes('home-test.js'));
  });

  check('A and B have the same title, description, canonical address and structured data', async () => {
    const head = (html) => [html.match(/<title>.*?<\/title>/)[0], html.match(/<meta name="description"[^>]*>/)[0], html.match(/<link rel="canonical"[^>]*>/)[0], ...html.match(/<meta property="og:[^>]*>/g), JSON.stringify(JSON.parse(html.match(/<script[^>]*ld\+json">([\s\S]*?)<\/script>/)[1]))];
    assert.deepEqual(head(pageB), head(pageA));
    assert.ok(!/<meta name="robots"/.test(pageB));
  });

  check('B shows real data, one blue button, labels, and no claim about tracking', async () => {
    assert.match(pageB, /[\d,]+ MCP servers · [\d,]+ WebMCP sites/);
    assert.equal((pageB.match(/class="hb-row hb-row--mcp/g) || []).length, 6);
    assert.equal((pageB.match(/class="hb-row hb-row--webmcp/g) || []).length, 6);
    assert.equal((pageB.match(/is-first/g) || []).length, 6);
    assert.equal((pageB.match(/<h1/g) || []).length, 1);
    assert.match(pageB, /href="\/business-assessment\?from=home-b">Get your AI plan, \$49</);
    assert.equal((pageB.match(/Promote · \$249\/mo/g) || []).length, 2);
    for (const id of ['hbSearch', 'homeAddInput', 'newsletterEmail']) assert.ok(pageB.includes(`for="${id}"`));
    assert.ok(!/no tracking/i.test(pageB) && !/no tracking/i.test(pageA));
    const field = pageB.match(/<input[^>]*id="homeAddInput"[^>]*>/)[0];
    assert.ok(!/\sname=/.test(field), 'no name, so it never gets into an address');
    for (const url of ['https://claude.ai/plugins/', 'https://chatgpt.com/plugins/', 'https://www.influzer.ai/mcp/discovery/setup?ref=home&amp;client=cursor']) assert.ok(pageA.includes(url) && pageB.includes(url), url);
  });

  check('every page homepage A links to is on B, except the ones on the list for the owner', async () => {
    const plain = (set) => new Set([...set].map((href) => href.replace('https://www.influzer.ai', '')).map((href) => href.replace(/\?ref=home&client=cursor$/, '').replace(/^\/business-assessment\?.*/, '/business-assessment')));
    const [a, b] = [plain(linksOf(pageA)), plain(linksOf(pageB))];
    const gone = [...a].filter((href) => !b.has(href)).sort();
    const known = require('../docs/homepage/links.json').not_linked_in_b;
    const open = gone.filter((href) => !known.some((entry) => (entry.pattern ? new RegExp(entry.pattern).test(href) : entry.href === href)));
    assert.deepEqual(open, [], 'not on B and not on the list');
    const { findMcpServerBySlug } = require('../services/mcpDirectoryService');
    for (const href of gone.filter((link) => /^\/mcp\/[a-z0-9-]+$/.test(link))) assert.ok(findMcpServerBySlug(href.slice(5)), `${href} is a section, not a listing`);
  });

  const SOURCES = {
    preview: () => ({ siteCount: 2, featuredSites: [{ name: 'one.test', slug: 'one.test', tool_count: 1 }] }), picks: () => [{ slug: 'x', name: 'X', job: 'Email' }], findServer: () => null, serverCount: () => 1500,
    sponsors: () => ({ items: [{ open: true, href: '/mcp/promote' }, { open: true, href: '/mcp/promote' }], price_usd: 249 }), connect: () => ({ installs: [], setupUrl: '/mcp/discovery/setup' }), posts: () => [], plan: () => ({ price: '$49' }),
  };
  const draw = (change) => {
    const page = homeB({ ...SOURCES, ...change });
    return ejs.renderFile(path.join(root, 'views/home-b.ejs'), { page, seo: { pageTitle: 't', metaDescription: 'd', metaKeywords: 'k', ogImage: 'i' }, jsonLd: {}, homeTestScript: false, assetVersion: '1', cspNonce: 'n' });
  };
  const down = () => { throw new Error('down'); };

  check('states of B: every source down, both ads sold, one sold, none to show, long names, few rows, few insights', async () => {
    const { error } = console; console.error = () => {};
    const broken = await draw(Object.fromEntries(Object.keys(SOURCES).map((name) => [name, down])));
    console.error = error;
    assert.ok(isB(broken) && broken.includes('action="/search"') && broken.includes('id="homeAdd"') && broken.includes('Browse the full directory') && broken.includes('All insights'));
    assert.ok(!broken.includes('hb-counts') && !broken.includes('Start here') && !broken.includes('Sponsored') && !broken.includes('Get your AI plan') && !/undefined|NaN|null/.test(broken.replace(/<script[\s\S]*?<\/script>/g, '')));
    const long = 'A'.repeat(180);
    const sold = (name, external = true) => ({ open: false, name, blurb: '<b>bold</b> text', href: external ? 'https://sponsor.example/' : '/mcp/slack', external, rel: external ? 'sponsored noopener' : undefined });
    const two = await draw({ sponsors: () => ({ items: [sold('Acme'), sold(long, false)], price_usd: 249 }) });
    assert.equal((two.match(/rel="sponsored noopener"/g) || []).length, 2);
    assert.ok(two.includes('Sponsored</h2>') && two.includes(long) && !two.includes('Promote · $249') && !two.includes('<b>bold'));
    const one = await draw({ sponsors: () => ({ items: [sold('Acme'), { open: true, href: '/mcp/promote' }], price_usd: 249 }) });
    assert.equal((one.match(/Promote · \$249\/mo/g) || []).length, 1);
    const waiting = await draw({ sponsors: () => ({ items: [], price_usd: 249 }) });
    assert.ok(!waiting.includes('Sponsored</h2>') && waiting.includes('Get your AI plan, $49'));
    const few = await draw({ posts: () => [{ slug: 'p', title: 'Post one', date: '2026-01-01' }], sites: 0 });
    assert.equal((few.match(/<li class="hb-row/g) || []).length, 2);
    assert.ok(few.includes('Post one') && few.includes('1 tool listed') && few.includes('1,500 MCP servers · 2 WebMCP sites'));
    const oneKind = await draw({ preview: () => null });
    assert.ok(!oneKind.includes('type="radio"') && oneKind.includes('is-first') && oneKind.includes('1,500 MCP servers<'));
    const newest = homeB({ ...SOURCES, posts: () => [{ date: '2025-01-01', slug: 'featured' }, { date: '2026-03-01', slug: 'n1' }, { date: '2026-02-01', slug: 'n2' }] });
    assert.deepEqual(newest.posts.map((post) => post.slug), ['n1', 'n2']);
  });

  check('a status is shown only when we measured it in the last two days', () => {
    const now = Date.parse('2026-12-30T12:00:00Z');
    const server = (status, at) => ({ quality: { live_status: status, probed_at: at } });
    assert.equal(statusWords(server('live_ok', '2026-12-30T08:00:00Z'), now), 'Working');
    assert.equal(statusWords(server('auth_required', '2026-12-30T08:00:00Z'), now), 'Sign-in needed');
    for (const old of [server('live_ok', '2026-12-20T08:00:00Z'), server('live_ok', ''), server('not_probed', '2026-12-30T08:00:00Z'), {}, null]) assert.equal(statusWords(old, now), '');
  });

  check('search: both directories, nothing found, empty, one down, both down, and nothing for analytics', async () => {
    const found = await site('/search?q=send+an+email');
    assert.equal(found.status, 200);
    assert.ok(found.html.includes('MCP servers <span') && found.html.includes('WebMCP sites <span') && found.html.includes('/webmcp?q=send%20email'));
    assert.match(found.headers.get('x-robots-tag'), /noindex/);
    assert.ok(found.html.includes('name="robots" content="noindex') && !/googletagmanager|gtag/.test(found.html));
    assert.match((await site('/search?q=zzzqqqxx')).html, /Nothing found for “zzzqqqxx”/);
    for (const url of ['/search', '/search?q=', '/search?q=%20%20', '/search?q[a]=1', '/search?q=a&q=b']) { const empty = await site(url); assert.equal(empty.status, 200); assert.ok(empty.html.includes('Type a task')); }
    assert.ok((await site(`/search?q=${encodeURIComponent('<script>alert(1)</script>"')}`)).html.includes('&lt;script&gt;alert(1)'));
    assert.equal(clean('x'.repeat(500)).length, 200);
    const row = { total: 1, corrected: '', more: '/x', rows: [{ name: 'Row', href: '/mcp/row', text: '', line: '' }] };
    const { error } = console; console.error = () => {};
    const half = await start((app) => { app.set('view engine', 'ejs'); app.set('views', path.join(root, 'views')); registerSiteSearch(app, { assetVersion: () => '1', find: { servers: () => row, sites: down } }); });
    const none = await start((app) => { app.set('view engine', 'ejs'); app.set('views', path.join(root, 'views')); registerSiteSearch(app, { assetVersion: () => '1', find: { servers: down, sites: down } }); });
    const [one, zero] = [await half('/search?q=x'), await none('/search?q=x')];
    console.error = error;
    assert.ok(one.status === 200 && one.html.includes('Row') && one.html.includes('This search is not available right now'));
    assert.ok(zero.status === 503 && zero.html.includes('Search is not available right now'));
    assert.equal(searchBoth('reloadium.com').sites.rows[0].name, 'reloadium.com');
  });

  check('analytics gets no search text from any page', async () => {
    const code = fs.readFileSync(path.join(root, 'views/partials/ga.ejs'), 'utf8').match(/<script nonce="<%= cspNonce %>">([\s\S]*)<\/script>/)[1];
    const visit = (search, times = 1) => {
      const place = { origin: 'https://www.influzer.ai', pathname: '/mcp', search };
      const go = (state, title, url) => { place.search = new URL(url, 'https://x.test').search; };
      const window = { dataLayer: [] };
      const history = { pushState: go, replaceState: go };
      for (let i = 0; i < times; i += 1) new Function('window', 'location', 'history', 'dataLayer', 'URLSearchParams', code)(window, place, history, window.dataLayer, URLSearchParams);
      return { history, off: () => window['ga-disable-G-Q8WMQQWLT7'], sent: window.dataLayer.map((args) => [...args]).filter((args) => args[0] === 'config').map((args) => args[2].page_location) };
    };
    for (const search of ['?q=my+secret', '?category=x&url=https://a.b', '?email=me@example.com', '?utm_source=x&Q=a']) assert.equal(visit(search).off(), true, search);
    const plain = visit('?utm_source=x&gclid=1&category=y&redirect=%2Fmcp%3Fq%3Da', 2); // two copies of the tag, as on the homepage
    assert.equal(plain.off(), false);
    assert.deepEqual(plain.sent, Array(2).fill('https://www.influzer.ai/mcp?utm_source=x&gclid=1'));
    plain.history.replaceState(null, '', '/mcp?q=typed');
    plain.history.pushState(null, '', '/mcp');
    assert.equal(plain.off(), true, 'stays off, because the search would be sent as the page before');
    assert.equal(visit('?q=').off(), false);
  });

  check('the restart script of the submit test moves one date and only when asked', async () => {
    const { restart } = require('./restart-submit-test');
    const db = await database();
    await submitTest.setOn(true);
    assert.match((await restart({ apply: true })).message, /Switch it off/);
    await submitTest.setOn(false);
    const value = async () => (await get(db, "SELECT value FROM submit_flow_settings WHERE name = 'started_at'")).value;
    const before = await value();
    assert.equal((await restart()).changed, false);
    assert.equal(await value(), before);
    assert.equal((await restart({ apply: true, now: new Date('2027-01-05T10:00:00Z') })).changed, true);
    assert.equal(await value(), '2027-01-05T10:00:00.000Z');
  });

  let failed = 0;
  for (const [name, work] of checks) {
    try { await work(); console.log(`ok   ${name}`); } catch (err) { failed += 1; console.log(`FAIL ${name}\n${err.stack}`); }
  }
  servers.forEach((server) => server.close());
  console.log(failed ? `${failed} failed` : 'home test: all passed');
  process.exit(failed ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });
