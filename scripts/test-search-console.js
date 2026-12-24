'use strict';

/** Search Console sync and reporting, against a throwaway database and a fake Google. No network. */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const dbPath = path.join(os.tmpdir(), `search-console-test-${process.pid}.db`);
process.env.DB_PATH = dbPath;
for (const key of ['GSC_SITE_URL', 'GSC_CREDENTIALS_JSON', 'GA4_CREDENTIALS_JSON', 'GOOGLE_APPLICATION_CREDENTIALS_JSON', 'GOOGLE_APPLICATION_CREDENTIALS', 'GA4_PROPERTY_ID']) delete process.env[key];

const express = require('express');
const { getDatabase } = require('../database');
const { requireAuth } = require('../auth');
const { requireAdmin } = require('../services/adminService');
const gsc = require('../services/searchConsoleService');

const NOW = new Date('2026-12-24T12:00:00Z');
const LAST_FINAL_DAY = '2026-12-21';
const SITE = 'https://www.influzer.ai';

/** 10 clicks a day in the last 28 days and 5 before that. AI results start on 18 May. */
function fakeGoogle({ failAi = false, start = '2026-01-01' } = {}) {
  const calls = [];
  const query = async (body) => {
    calls.push(body);
    if (failAi && body.scope === 'generativeAi') throw new Error('AI scope rejected');
    const rows = [];
    for (let day = body.startDate; day <= body.endDate; day = gsc.addDays(day, 1)) {
      if (day > LAST_FINAL_DAY || day < start) continue;
      const ai = body.scope === 'generativeAi';
      const clicks = ai ? 1 : day >= '2026-11-24' ? 10 : 5;
      const position = ai ? undefined : 8;
      const base = { clicks, impressions: clicks * 10, position };
      if (body.dimensions.length === 1) rows.push({ keys: [day], ...base });
      else if (body.dimensions.length === 2) {
        rows.push({ keys: [day, `${SITE}/mcp/firecrawl`], ...base, clicks: clicks - 1 });
        rows.push({ keys: [day, `${SITE}/`], ...base, clicks: 1, position: ai ? undefined : 2 });
      } else {
        rows.push({ keys: [day, 'mcp directory', `${SITE}/mcp`], clicks, impressions: 90, position: 10 });
        rows.push({ keys: [day, 'mcp directory', `${SITE}/`], clicks: 0, impressions: 10, position: 20 });
      }
    }
    return rows.slice(body.startRow, body.startRow + body.rowLimit);
  };
  return { query, calls };
}

const sql = (db, text, params = []) => new Promise((resolve, reject) => {
  db.db.all(text, params, (err, rows) => (err ? reject(err) : resolve(rows)));
});

async function testSyncAndReport(db) {
  assert.equal((await gsc.getSearchOverview()).hasData, false);

  const first = fakeGoogle();
  const result = await gsc.syncSearchConsole({ query: first.query, now: NOW });
  assert.deepEqual(result.overall, { ok: true, through: LAST_FINAL_DAY });
  assert.deepEqual(result.generativeAi, { ok: true, through: LAST_FINAL_DAY });
  assert.ok(first.calls.every((call) => call.dataState === 'final' && call.type === 'web'));
  const aiCalls = first.calls.filter((call) => call.scope === 'generativeAi');
  assert.ok(aiCalls.every((call) => call.startDate >= '2026-05-18'), 'no AI request before Google has data');
  assert.ok(aiCalls.every((call) => !call.dimensions.includes('query')), 'Google rejects AI data by query');

  const report = await gsc.getSearchOverview({ days: 28 });
  assert.deepEqual(report.period, { start: '2026-11-24', end: LAST_FINAL_DAY, prevStart: '2026-10-27' });
  assert.equal(report.search.totals.clicks, 280);
  assert.equal(report.search.totals.previous.clicks, 140);
  assert.equal(report.search.totals.ctr, 0.1);
  assert.equal(report.search.byDay.length, 28);
  assert.equal(report.search.queries[0].query, 'mcp directory');
  assert.equal(report.search.queries[0].position, 11, 'position is weighted by impressions');
  assert.equal(report.search.pages[0].page, '/mcp/firecrawl');
  assert.deepEqual(report.search.sections.map((row) => row.section), ['/mcp', 'Home']);
  assert.equal(report.ai.totals.clicks, 28);
  assert.equal(report.ai.totals.position, null);

  // The second sync only asks for recent days and does not count any day twice.
  const second = fakeGoogle();
  await gsc.syncSearchConsole({ query: second.query, now: NOW });
  assert.ok(second.calls.every((call) => call.startDate === '2026-12-18'));
  assert.equal((await gsc.getSearchOverview({ days: 28 })).search.totals.clicks, 280);

  // One failing dataset is reported and does not block the other or remove its data.
  await gsc.syncSearchConsole({ query: fakeGoogle({ failAi: true }).query, now: NOW });
  const partial = await gsc.getSearchOverview({ days: 28 });
  assert.equal(partial.sync.ai.lastError, 'AI scope rejected');
  assert.equal(partial.sync.overall.lastError, null);
  assert.equal(partial.ai.totals.clicks, 28);

  // Without a full earlier period there is no comparison, so no invented growth.
  await sql(db, "DELETE FROM search_console_daily WHERE date < '2026-11-10'");
  const short = await gsc.getSearchOverview({ days: 28 });
  assert.equal(short.search.totals.previous, null);
  assert.equal(short.search.pages[0].previous, null);
}

async function testReferrers(db) {
  await sql(db, `CREATE TABLE IF NOT EXISTS page_views (id INTEGER PRIMARY KEY, page TEXT, ip_address TEXT, user_agent TEXT,
    referrer TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
  const chrome = 'Mozilla/5.0 Chrome/140.0 Safari/537.36';
  const visits = [
    ['1.1.1.1', chrome, 'https://chatgpt.com/'],
    ['1.1.1.1', chrome, 'https://www.chatgpt.com/c/1'],
    ['2.2.2.2', chrome, 'https://chatgpt.com'],
    ['3.3.3.3', chrome, 'https://www.google.com/search?q=mcp'],
    ['4.4.4.4', chrome, 'https://www.influzer.ai/mcp'],
    ['5.5.5.5', 'Googlebot/2.1', 'https://spam.example/'],
    ['6.6.6.6', chrome, null],
  ];
  for (const visit of visits) await sql(db, "INSERT INTO page_views (page, ip_address, user_agent, referrer) VALUES ('/', ?, ?, ?)", visit);
  await sql(db, "INSERT INTO page_views (page, ip_address, user_agent, referrer, created_at) VALUES ('/', '7.7.7.7', ?, 'https://old.example/', datetime('now', '-60 days'))", [chrome]);
  const { referrers } = await gsc.getReferrers({ days: 28 });
  assert.deepEqual(referrers, [
    { host: 'chatgpt.com', views: 3, visitors: 2, kind: 'AI assistant' },
    { host: 'google.com', views: 1, visitors: 1, kind: 'Search' },
  ]);
  assert.equal(gsc.referrerKind('gemini.google.com'), 'AI assistant');
  assert.equal(gsc.referrerKind('t.co'), 'Social');
  assert.equal(gsc.referrerKind('notx.com'), 'Other site');
}

function testHelpers() {
  assert.equal(gsc.pacificToday(new Date('2026-12-24T05:00:00Z')), '2026-12-23', 'days follow Pacific time');
  const chunks = gsc.dateChunks('2026-01-01', '2026-03-05');
  assert.equal(chunks.length, 3);
  assert.deepEqual(chunks[2], { startDate: '2026-03-02', endDate: '2026-03-05' });

  const secret = 'not-a-real-key';
  const key = { type: 'service_account', client_email: 'a@example.com', private_key: secret };
  assert.equal(gsc.loadConfig({}).configured, false);
  assert.equal(gsc.loadConfig({ GSC_SITE_URL: 'sc-domain:influzer.ai', GA4_CREDENTIALS_JSON: JSON.stringify(key) }).configured, true);
  const broken = gsc.loadConfig({ GSC_SITE_URL: 'x', GSC_CREDENTIALS_JSON: `{"private_key": ${secret}` });
  assert.equal(broken.configured, false);
  assert.ok(!broken.error.includes(secret), 'a bad key is never echoed');

  const now = Date.parse('2026-12-24T12:00:00Z');
  const row = (dataset, attempt, success) => ({ dataset, last_attempt_at: attempt, last_success_at: success });
  const fresh = '2026-12-24T06:00:00Z';
  const old = '2026-12-23T06:00:00Z';
  assert.equal(gsc.isSyncDue([], now), true);
  assert.equal(gsc.isSyncDue([row('overall', fresh, fresh), row('generativeAi', fresh, fresh)], now), false);
  assert.equal(gsc.isSyncDue([row('overall', old, old), row('generativeAi', old, old)], now), true);
  const justFailed = '2026-12-24T11:00:00Z';
  assert.equal(gsc.isSyncDue([row('overall', justFailed, old), row('generativeAi', justFailed, old)], now), false);
}

async function testAccess(db) {
  const admin = await db.createUser({ email: 'admin@example.com', passwordHash: 'x', provider: 'local', providerId: 'a', name: 'A' });
  const user = await db.createUser({ email: 'user@example.com', passwordHash: 'x', provider: 'local', providerId: 'u', name: 'U' });
  await sql(db, 'UPDATE users SET is_admin = 1 WHERE id = ?', [admin.id]);
  const app = express();
  app.use((req, res, next) => {
    const id = Number(req.headers['x-test-user']) || null;
    req.session = id ? { userId: id } : {};
    if (id) req.user = { id };
    req.isAuthenticated = () => Boolean(id);
    next();
  });
  gsc.registerSearchConsoleAdminRoutes(app, { requireAuth, requireAdmin });
  const server = http.createServer(app);
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const call = (route, id, method = 'GET') => fetch(`http://127.0.0.1:${server.address().port}${route}`, { method, headers: id ? { 'x-test-user': String(id) } : {} });
  try {
    for (const [route, method] of [['/admin/api/search-console', 'GET'], ['/admin/api/referrers', 'GET'], ['/admin/api/google-analytics', 'GET'], ['/admin/api/search-console/sync', 'POST']]) {
      assert.equal((await call(route, null, method)).status, 401, `${route} without login`);
      assert.equal((await call(route, user.id, method)).status, 403, `${route} for a normal user`);
    }
    assert.equal((await (await call('/admin/api/search-console?days=28', admin.id)).json()).hasData, true);
    assert.equal((await (await call('/admin/api/google-analytics', admin.id)).json()).configured, false);
    assert.equal((await call('/admin/api/search-console/sync', admin.id, 'POST')).status, 400, 'sync needs configuration');
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

function cleanup() {
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(`${dbPath}${suffix}`, { force: true });
}

(async () => {
  testHelpers();
  const db = await getDatabase();
  await testSyncAndReport(db);
  await testReferrers(db);
  await testAccess(db);
  console.log('search console ok');
  cleanup();
  process.exit(0);
})().catch((err) => {
  console.error(err);
  cleanup();
  process.exit(1);
});
