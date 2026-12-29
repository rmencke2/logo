'use strict';

/**
 * The daily email and the admin traffic numbers read only the page views of their own period.
 * One query over the whole table makes every page wait for minutes on the live server.
 */

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'analytics-queries-'));
process.env.DB_PATH = path.join(tmp, 'test.db');
for (const name of ['ANALYTICS_EMAIL', 'GA4_PROPERTY_ID']) process.env[name] = ''; // no email, no outside service
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));

const { getDatabase } = require('../database');
const analytics = require('../services/analyticsService');

const DAY = 86400000;
const app = { use() {}, get() {}, post() {} };

(async () => {
  await analytics.initializeAnalyticsService(app);
  const { db } = await getDatabase();
  const run = (sql, params = []) => new Promise((resolve, reject) => { db.run(sql, params, (err) => (err ? reject(err) : resolve())); });

  const pages = ['/', '/mcp/one', '/insights/a', '/blog/b', '/api/x', '/admin'];
  const views = Array.from({ length: 600 }, (_, i) => ({
    page: pages[i % pages.length],
    ip: i % 11 ? `10.0.0.${i % 97}` : null,
    ago: (i * DAY) / 12 + DAY / 100, // fifty days
  }));
  await run('BEGIN');
  for (const { page, ip, ago } of views) {
    await run('INSERT INTO page_views (page, ip_address, country, user_agent, utm_source, utm_medium, utm_campaign, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [page, ip, 'IT', 'Mozilla/5.0', 'x', 'y', 'z', new Date(Date.now() - ago).toISOString()]);
  }
  await run('COMMIT');

  const plans = [];
  for (const method of ['get', 'all']) {
    const real = db[method].bind(db);
    const explain = db.all.bind(db);
    db[method] = (sql, ...rest) => explain(`EXPLAIN QUERY PLAN ${sql}`, Array.isArray(rest[0]) ? rest[0] : [], (err, rows) => {
      if (/FROM page_views/.test(sql)) plans.push({ sql, plan: (rows || []).map((row) => row.detail).filter((line) => /page_views/.test(line)).join(' | ') });
      real(sql, ...rest);
    });
  }

  const visitors = (days, counts = () => true) => new Set(views.filter((view) => view.ip && view.ago < days * DAY && counts(view.page)).map((view) => view.ip)).size;
  const site = (page) => !page.startsWith('/api/') && !page.startsWith('/admin');
  const blog = (page) => page.startsWith('/insights/') || page.startsWith('/blog/');

  const callers = {
    email: async () => {
      const data = await analytics.getAnalytics(7);
      assert.deepEqual([data.uniqueVisitors, data.uniqueBlogVisitors], [visitors(7), visitors(7, blog)]);
    },
    header: async () => {
      const data = await analytics.getTrafficSummary();
      assert.deepEqual([data.todayVisitors, data.weekVisitors], [visitors(1, site), visitors(7, site)]);
    },
    traffic: async () => {
      const data = await analytics.getTrafficOverview({ days: 14 });
      assert.deepEqual([data.today, data.week, data.month].map((part) => [part.visitors, part.siteVisitors]), [1, 7, 30].map((days) => [visitors(days), visitors(days, site)]));
    },
  };
  for (const [name, call] of Object.entries(callers)) {
    plans.length = 0;
    await call();
    assert.ok(plans.length >= 3, `${name}: its queries were seen`);
    for (const { sql, plan } of plans) assert.match(plan, /^SEARCH page_views USING (COVERING )?INDEX idx_page_views_created\w* \(created_at>/, `${name} reads the whole table (${plan}): ${sql}`);
    console.log(`${name}: ${plans.length} queries, each reads its own period`);
  }
  console.log('analytics queries ok');
  process.exit(0);
})().catch((err) => { console.error(err); process.exit(1); });
