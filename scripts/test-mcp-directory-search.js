#!/usr/bin/env node
/**
 * Search on /mcp and /mcp/all: it covers the full catalog, ranks the obvious server first,
 * and never ends in an empty Top 100 when the server is listed.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildIndex, rank, correctQuery, editDistance, searchDirectory } = require('../services/mcpSearchService');
const { getAllMcpServers, getTop100McpServers } = require('../services/mcpDirectoryService');
const { renderResultRows, renderCategoryPills } = require('../public/js/mcp-cards');

const server = (slug, name, extra = {}) => ({ slug, name, description: '', category: 'Dev Tools', tools: [], stars: 0, ...extra });
const fixtures = [
  server('slack', 'Slack', { stars: 900, category: 'Communication', tools: [{ name: 'post_message' }] }),
  server('gmail', 'Gmail', { stars: 500, category: 'Communication', tools: [{ name: 'send_email' }] }),
  server('email-kit', 'Email Kit', { description: 'Send newsletters' }),
  // Outside the Top 100, with no stars: the search that failed on the site.
  server('ion7', 'Ion7', { tools: [{ name: 'create_project', description: 'Initialize an application' }] }),
  server('google-drive', 'Google Drive'),
  server('github', 'GitHub', { stars: 2000, description: 'Repos and issues' }),
  server('sender', 'Resend Tools', { description: 'Transactional mail' }),
  server('cafe', 'Café Finder'),
  server('stripe', 'Stripe', { description: 'Payments', stars: 100 }),
  server('stripe-clone', 'Payments Stripe Helper Thing', { description: 'x' }),
];
const idx = buildIndex(fixtures, new Set(['slack', 'gmail', 'github', 'stripe']));
const slugs = (q) => rank(idx, q).map((hit) => fixtures[hit.id].slug);

assert.deepEqual(slugs('ion7'), ['ion7']);
assert.deepEqual(slugs('ION7 '), ['ion7']);
assert.equal(slugs('ion')[0], 'ion7', 'results appear while the name is being typed');
assert.deepEqual(slugs('ion7 mcp server'), ['ion7'], 'filler words do not hide the server');
assert.equal(slugs('googledrive')[0], 'google-drive');
assert.equal(slugs('git hub')[0], 'github');
assert.equal(slugs('hub')[0], 'github');
assert.equal(slugs('cafe')[0], 'cafe', 'accents do not matter');
assert.equal(slugs('stripe payments')[0], 'stripe', 'the well-known server comes first');
assert.equal(slugs('send email')[0], 'gmail', 'a tool name counts');
assert.deepEqual(slugs('slack stripe'), [], 'every word must match');
assert.deepEqual(slugs('initialize'), ['ion7'], 'tool descriptions are searched too');
for (const odd of ['', '   ', '!!!', '<script>', '(((', '\\', 'constructor', '__proto__']) assert.deepEqual(slugs(odd), [], JSON.stringify(odd));

assert.equal(correctQuery(idx, 'slak'), 'slack');
assert.equal(correctQuery(idx, 'gihtub'), 'github', 'swapped letters are one mistake');
assert.equal(correctQuery(idx, 'zzqqxx'), null);
assert.equal(editDistance('abc', 'abc', 1), 0);
assert.ok(editDistance('kitten', 'sitting', 2) > 2);

// Same rules on the real catalog.
const top = new Set(getTop100McpServers().map((s) => s.slug));
const names = new Map();
for (const s of getAllMcpServers()) names.set(s.name.toLowerCase(), (names.get(s.name.toLowerCase()) || 0) + 1);
const outside = getAllMcpServers().filter((s) => !top.has(s.slug) && /^[a-z0-9]{6,}$/i.test(s.name) && names.get(s.name.toLowerCase()) === 1);
assert.ok(outside.length > 50);
for (let i = 0; i < 50; i += 1) {
  const wanted = outside[Math.floor((i * outside.length) / 50)];
  const found = searchDirectory({ q: wanted.name }, { scope: 'top' });
  assert.equal(found.scope, 'all');
  assert.ok(found.servers.slice(0, 5).some((s) => s.slug === wanted.slug), `searching "${wanted.name}" on /mcp must find ${wanted.slug}`);
}
for (const [q, slug] of [['github', 'github'], ['slack', 'slack'], ['postgres', 'postgres'], ['notion', 'notion']]) {
  assert.equal(searchDirectory({ q }).servers[0].slug, slug);
}

// Without a search /mcp stays the Top 100, until filters leave nothing in it.
const browse = searchDirectory({}, { scope: 'top' });
assert.equal(browse.scope, 'top');
assert.equal(browse.total, top.size);
const missing = getAllMcpServers().find((s) => {
  const inTop = searchDirectory({ category: s.category, status: s.quality.live_status, quality: s.quality.demoware_tier }, { scope: 'top' });
  return inTop.widened;
});
assert.ok(missing, 'some filter combination exists only outside the Top 100');
const widened = searchDirectory({ category: missing.category, status: missing.quality.live_status, quality: missing.quality.demoware_tier }, { scope: 'top' });
assert.equal(widened.scope, 'all');
assert.ok(widened.total > 0);

// Pages of results do not repeat or skip.
const first = searchDirectory({ q: 'github', limit: 10 });
const second = searchDirectory({ q: 'github', limit: 10, offset: 10 });
const both = searchDirectory({ q: 'github', limit: 20 });
assert.deepEqual([...first.servers, ...second.servers].map((s) => s.slug), both.servers.map((s) => s.slug));
assert.ok(searchDirectory({ limit: 9999 }, { scope: 'all' }).servers.length <= 60);
assert.equal(searchDirectory({ q: ['github', 'x'] }).state.q, 'github');
assert.ok(searchDirectory({ q: 'a'.repeat(5000) }).state.q.length <= 120);

// Counts per category add up, and choosing one keeps the others visible.
const all = searchDirectory({ q: 'postgres' });
assert.equal(all.categories.reduce((sum, c) => sum + c.count, 0), all.total);
const databases = searchDirectory({ q: 'postgres', category: 'Databases' });
assert.equal(databases.total, all.categories.find((c) => c.name === 'Databases').count);
assert.equal(databases.categories.length, all.categories.length);

// A selected category does not hide a listed server.
const moved = searchDirectory({ q: 'postgres', category: 'Design' });
assert.equal(moved.left_category, 'Design');
assert.equal(moved.total, all.total);

// Listings are written by other people.
const hostile = renderResultRows([{ slug: 'a"b', name: '<img src=x onerror=alert(1)>', description: '"><script>x</script>', category: '<b>', transport: 'Remote', matched_tools: ['<i>send'], tile: [] }], ['img', 'script', 'send']);
assert.doesNotMatch(hostile, /<img|<script|<i>|<b>/);
assert.match(renderResultRows([{ slug: 'x', name: 'Resend send', description: '', transport: 'Remote' }], ['send']), /Resend <mark>send<\/mark>/);
assert.doesNotMatch(renderCategoryPills({ state: { q: '"><script>', category: 'All' }, categories: [], total_any_category: 1 }, '/mcp'), /<script/);

// The category links on the homepage lead somewhere.
const homeCategories = fs.readFileSync(path.join(__dirname, '../services/staticService.js'), 'utf8').match(/categories: \[([^\]]+)\]/)[1].match(/'[^']+'/g);
assert.ok(homeCategories.length >= 3);
for (const name of homeCategories) assert.ok(searchDirectory({ q: name.slice(1, -1).toLowerCase() }).total > 5, name);

// A list that starts past the end starts over, and an old ?tools=1 link lists the same as "Show more" continues.
assert.equal(searchDirectory({ offset: 5000 }, { scope: 'top' }).offset, 0);
assert.equal(searchDirectory({ tools: '1' }, { scope: 'all' }).total, searchDirectory({}, { scope: 'all' }).total);

const started = Date.now();
for (const q of ['github', 'web scraping', 'zzqqxx', 'c', 'send email']) searchDirectory({ q });
assert.ok(Date.now() - started < 1000, 'five searches took too long');

const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'views/mcp-index.ejs'), 'utf8');
assert.doesNotMatch(page, /inlineCatalogJson/, 'the catalog must not be embedded in the page: it was 38 MB');
assert.ok(page.indexOf('id="mcpResults"') < page.indexOf('partials/mcp-start-here'), 'results come before promotions');

console.log('mcp directory search OK');
