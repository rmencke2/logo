'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const tmpDb = path.join(
  os.tmpdir(),
  `mcp-traffic-test-${process.pid}-${crypto.randomBytes(4).toString('hex')}.db`,
);
process.env.DB_PATH = tmpDb;
delete require.cache[require.resolve('../database')];

const { getDatabase } = require('../database');
const {
  slugFromMcpPage,
  getMissingListingPages,
  getWeeklyListingRanking,
  getHomeTopServersByTraffic,
  getListingViewCounts,
  getDirectoryAudienceStats,
  buildWeeklyCongratsEmail,
  clearTrafficCache,
  weekKey,
} = require('../services/mcpListingTrafficService');
const { findMcpServerBySlug } = require('../services/mcpDirectoryService');

async function insertPageView(db, page, ip, createdAt) {
  await new Promise((resolve, reject) => {
    db.db.run(
      `INSERT INTO page_views (page, user_id, ip_address, country, user_agent, referrer, created_at)
       VALUES (?, NULL, ?, 'Test', 'test-agent', '', ?)`,
      [page, ip, createdAt],
      (err) => (err ? reject(err) : resolve()),
    );
  });
}

async function ensurePageViews(db) {
  await new Promise((resolve, reject) => {
    db.db.run(
      `CREATE TABLE IF NOT EXISTS page_views (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        page TEXT,
        user_id INTEGER,
        ip_address TEXT,
        country TEXT,
        user_agent TEXT,
        referrer TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      (err) => (err ? reject(err) : resolve()),
    );
  });
}

async function main() {
  assert.equal(slugFromMcpPage('/mcp/firecrawl'), 'firecrawl');
  assert.equal(slugFromMcpPage('/mcp/submit'), null);
  assert.equal(slugFromMcpPage('/mcp/discovery/setup'), null);
  assert.equal(slugFromMcpPage('/insights/foo'), null);

  const firecrawl = findMcpServerBySlug('firecrawl');
  const postgres = findMcpServerBySlug('postgres');
  assert.ok(firecrawl && postgres, 'need catalog fixtures');

  const db = await getDatabase();
  await ensurePageViews(db);
  const now = new Date();
  const recent = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000)
    .toISOString()
    .replace('T', ' ')
    .slice(0, 19);
  const old = new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000)
    .toISOString()
    .replace('T', ' ')
    .slice(0, 19);

  // firecrawl: 5 views / 3 uniques
  await insertPageView(db, '/mcp/firecrawl', '1.1.1.1', recent);
  await insertPageView(db, '/mcp/firecrawl', '1.1.1.1', recent);
  await insertPageView(db, '/mcp/firecrawl', '1.1.1.2', recent);
  await insertPageView(db, '/mcp/firecrawl', '1.1.1.3', recent);
  await insertPageView(db, '/mcp/firecrawl', '1.1.1.3', recent);
  // postgres: 2 views
  await insertPageView(db, '/mcp/postgres', '2.2.2.2', recent);
  await insertPageView(db, '/mcp/postgres', '2.2.2.3', recent);
  // noise
  await insertPageView(db, '/mcp/submit', '9.9.9.9', recent);
  await insertPageView(db, '/mcp/firecrawl', '8.8.8.8', old);

  clearTrafficCache();
  const ranked = await getWeeklyListingRanking({ days: 7, limit: 10, useCache: false });
  assert.ok(ranked.length >= 2);
  assert.equal(ranked[0].slug, 'firecrawl');
  assert.equal(ranked[0].views, 5);
  assert.equal(ranked[0].unique_visitors, 3);
  assert.equal(ranked[1].slug, 'postgres');

  await insertPageView(db, '/mcp/kakao-maps', '3.3.3.3', recent);
  await insertPageView(db, '/mcp/kakao-maps', '3.3.3.4', recent);
  await insertPageView(db, '/mcp/xgr-network', '4.4.4.4', recent);
  const missing = await getMissingListingPages({ days: 7, limit: 10 });
  assert.equal(missing.length, 1);
  assert.equal(missing[0].slug, 'kakao-maps');
  assert.equal(missing[0].page, '/mcp/kakao-maps');
  assert.equal(missing[0].views, 2);
  assert.equal(missing[0].visitors, 2);
  assert.equal(missing[0].listingStatus, 'missing');
  assert.equal(findMcpServerBySlug('kakao-maps'), null);

  const home = await getHomeTopServersByTraffic(6, { days: 7 });
  assert.equal(home.items[0].server.slug, 'firecrawl');
  assert.equal(home.items[0].source, 'traffic');
  assert.ok(home.items.length === 6);

  // Counting hour by hour gives the same figures as one query, also at the edges of an hour, and lets other queries in between.
  const one = (sql) => new Promise((resolve, reject) => { db.db.get(sql, (err, row) => (err ? reject(err) : resolve(row))); });
  const at = (ms) => new Date(ms).toISOString().replace('T', ' ').slice(0, 19);
  const start = Date.now();
  for (let i = 0; i < 400; i += 1) {
    const page = ['/', '/mcp/firecrawl', '/mcp/postgres', '/mcp/a/b', '/MCP/firecrawl'][i % 5];
    await insertPageView(db, page, i % 7 ? `10.0.0.${i % 90}` : null, at(start - i * 3600 * 1000 * 1.5 - (i % 3) * 1000));
  }
  await insertPageView(db, '/mcp/firecrawl', '10.9.9.9', at(start + 5000)); // arrives while counting
  const since = at(start - 30 * 86400 * 1000);
  const wanted = await one(`SELECT COUNT(*) AS views, COUNT(DISTINCT ip_address) AS visitors, SUM(page LIKE '/mcp/%' AND page NOT LIKE '/mcp/%/%') AS listing FROM page_views WHERE created_at > '${since}'`);
  await new Promise((resolve, reject) => { // the index of the live database
    db.db.exec('CREATE INDEX IF NOT EXISTS idx_page_views_created ON page_views(created_at); CREATE INDEX IF NOT EXISTS idx_page_views_ip ON page_views(ip_address);', (err) => (err ? reject(err) : resolve()));
  });
  const plans = [];
  const realAll = db.db.all.bind(db.db);
  db.db.all = (sql, params, done) => realAll(`EXPLAIN QUERY PLAN ${sql}`, params, (err, rows) => { plans.push(...(rows || []).map((row) => row.detail)); realAll(sql, params, done); });
  await getDirectoryAudienceStats({ days: 2 });
  await getListingViewCounts({ days: 2 });
  await getWeeklyListingRanking({ days: 2, useCache: false });
  delete db.db.all;
  const reads = plans.filter((plan) => /page_views/.test(plan));
  assert.ok(reads.length >= 144 && reads.every((plan) => /idx_page_views_created/.test(plan)), `every hour is read by time, never the whole table: ${[...new Set(reads)]}`);
  const order = [];
  const [audience] = await Promise.all([
    getDirectoryAudienceStats({ days: 30 }).then((stats) => { order.push('count'); return stats; }),
    new Promise((resolve) => { setImmediate(resolve); }).then(() => one('SELECT 1')).then(() => order.push('page')),
  ]);
  assert.deepEqual(order, ['page', 'count'], 'a page does not wait for the whole count');
  assert.deepEqual([audience.page_views, audience.visitors, audience.listingViews], [wanted.views, wanted.visitors, wanted.listing]);
  const weekSince = at(start - 7 * 86400 * 1000);
  const week = await one(`SELECT COUNT(*) AS views, COUNT(DISTINCT ip_address) AS visitors FROM page_views WHERE created_at > '${weekSince}' AND page = '/mcp/firecrawl'`);
  const weekAnyCase = await one(`SELECT COUNT(*) AS views FROM page_views WHERE created_at > '${weekSince}' AND page LIKE '/mcp/firecrawl'`);
  clearTrafficCache();
  const [top] = await getWeeklyListingRanking({ days: 7, limit: 1 });
  assert.deepEqual([top.page, top.views, top.unique_visitors], ['/mcp/firecrawl', week.views, week.visitors]);
  assert.equal((await getListingViewCounts({ days: 7 })).firecrawl, weekAnyCase.views);

  const email = buildWeeklyCongratsEmail({
    contact: { name: 'Alex', email: 'alex@example.com' },
    server: firecrawl,
    stats: { views: 5, unique_visitors: 3 },
    rank: 1,
    week: weekKey(),
  });
  assert.match(email.subject, /5/);
  assert.match(email.html, /Sponsored/);
  assert.match(email.html, /recipes\/new\?server=firecrawl/);
  assert.match(email.text, /Unique visitors: 3/);

  console.log('MCP listing traffic tests passed');
  await new Promise((resolve) => db.db.close(() => resolve()));
  try {
    fs.unlinkSync(tmpDb);
  } catch {
    /* ignore */
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  try {
    fs.unlinkSync(tmpDb);
  } catch {
    /* ignore */
  }
  process.exit(1);
});
