'use strict';

/**
 * Google Search Console data for the admin Search tab.
 *
 * Copies finalized search performance into SQLite once a day and reads the tab from there. Search Console keeps about
 * 16 months, so the local copy is also the long-term history. Read-only scope; nothing is ever written to Google.
 */

const fs = require('fs');
const { getDatabase } = require('../database');

const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const API_BASE = 'https://www.googleapis.com/webmasters/v3/sites';
const SITE_HOST = 'www.influzer.ai';

const PAGE_SIZE = 25000; // the API's maximum rowLimit
const MAX_PAGES = 20;
const CHUNK_DAYS = 30;
const TOTALS_BACKFILL_DAYS = 480;
const DETAIL_BACKFILL_DAYS = 190; // covers the 90-day view plus the 90 days before it
const REFETCH_DAYS = 3;
const AI_DATA_START = '2026-05-18'; // first day Google reports generative AI performance

const SYNC_EVERY_MS = 20 * 60 * 60 * 1000;
const RETRY_AFTER_MS = 3 * 60 * 60 * 1000;

const OVERALL = 'overall';
const AI = 'generativeAi';

/* ---------- dates (Search Console days are Pacific time) ---------- */

function addDays(day, count) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

function pacificToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

function dateChunks(start, end, size = CHUNK_DAYS) {
  const chunks = [];
  for (let from = start; from <= end; from = addDays(from, size)) {
    const to = addDays(from, size - 1);
    chunks.push({ startDate: from, endDate: to < end ? to : end });
  }
  return chunks;
}

/* ---------- configuration ---------- */

/** Uses its own key when set, otherwise the service account that Google Analytics already uses. */
function loadConfig(env = process.env) {
  const siteUrl = String(env.GSC_SITE_URL || '').trim();
  if (!siteUrl) return { configured: false, error: 'Set GSC_SITE_URL to the Search Console property.' };

  const inline = env.GSC_CREDENTIALS_JSON || env.GA4_CREDENTIALS_JSON || env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  const file = String(env.GOOGLE_APPLICATION_CREDENTIALS || '').trim();
  if (!inline && !file) {
    return { configured: false, error: 'Set GSC_CREDENTIALS_JSON or GOOGLE_APPLICATION_CREDENTIALS to a service account key.' };
  }

  let credentials;
  try {
    credentials = JSON.parse(inline || fs.readFileSync(file, 'utf8'));
  } catch {
    // The parser's message can quote the key, so it is not repeated here.
    return { configured: false, error: 'The Google service account key could not be read as JSON.' };
  }
  if (credentials?.type !== 'service_account' || !credentials.client_email || !credentials.private_key) {
    return { configured: false, error: 'The Google key must be a service account key, not an OAuth client file.' };
  }
  return { configured: true, siteUrl, credentials };
}

/* ---------- Google API ---------- */

function describeApiError(status, message) {
  if (status === 401) return 'Google rejected the service account key.';
  if (status === 403) {
    return `Google denied access. Check that the Search Console API is enabled and that the service account is a user on the property. (${message})`;
  }
  if (status === 404) return 'Google does not know this property. GSC_SITE_URL must match Search Console exactly.';
  return `Search Console returned ${status}: ${message}`;
}

function createClient({ siteUrl, credentials }) {
  const { JWT } = require('google-auth-library');
  const auth = new JWT({ email: credentials.client_email, key: credentials.private_key, scopes: [SCOPE] });
  const url = `${API_BASE}/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;

  return async function query(body) {
    const { token } = await auth.getAccessToken();
    for (let attempt = 0; ; attempt += 1) {
      const res = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(60000),
      });
      if (res.ok) return (await res.json()).rows || [];
      const retryable = res.status === 429 || res.status >= 500;
      if (retryable && attempt < 2) {
        await new Promise((resolve) => { setTimeout(resolve, 2000 * (attempt + 1)); });
        continue;
      }
      const payload = await res.json().catch(() => ({}));
      const message = String(payload?.error?.message || 'no details').slice(0, 300);
      throw new Error(describeApiError(res.status, message));
    }
  };
}

/** Yields pages of rows, so a long backfill never sits in memory at once. */
async function* fetchRows(query, { start, end, dimensions, scope }) {
  for (const chunk of dateChunks(start, end)) {
    for (let page = 0; ; page += 1) {
      if (page === MAX_PAGES) throw new Error(`Search Console returned more rows than expected for ${chunk.startDate}.`);
      const rows = await query({
        ...chunk, dimensions, scope, type: 'web', dataState: 'final', rowLimit: PAGE_SIZE, startRow: page * PAGE_SIZE,
      });
      if (rows.length) yield rows;
      if (rows.length < PAGE_SIZE) break;
    }
  }
}

/* ---------- storage ---------- */

function run(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.db.run(sql, params, (err) => (err ? reject(err) : resolve()));
  });
}

function all(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || [])));
  });
}

async function get(db, sql, params = []) {
  return (await all(db, sql, params))[0] || null;
}

async function ensureTables(db) {
  await run(db, `CREATE TABLE IF NOT EXISTS search_console_daily (
    scope TEXT NOT NULL, date TEXT NOT NULL,
    clicks INTEGER NOT NULL, impressions INTEGER NOT NULL, position REAL,
    PRIMARY KEY (scope, date)
  ) WITHOUT ROWID`);
  await run(db, `CREATE TABLE IF NOT EXISTS search_console_pages (
    scope TEXT NOT NULL, date TEXT NOT NULL, page TEXT NOT NULL,
    clicks INTEGER NOT NULL, impressions INTEGER NOT NULL, position REAL,
    PRIMARY KEY (scope, date, page)
  ) WITHOUT ROWID`);
  await run(db, `CREATE TABLE IF NOT EXISTS search_console_queries (
    date TEXT NOT NULL, query TEXT NOT NULL, page TEXT NOT NULL,
    clicks INTEGER NOT NULL, impressions INTEGER NOT NULL, position REAL,
    PRIMARY KEY (date, query, page)
  ) WITHOUT ROWID`);
  await run(db, `CREATE TABLE IF NOT EXISTS search_console_sync (
    dataset TEXT PRIMARY KEY, synced_through TEXT,
    last_attempt_at TEXT, last_success_at TEXT, last_error TEXT
  )`);
}

/**
 * Upserts in multi-row statements. No transaction on purpose: the app shares one SQLite connection, so BEGIN here would
 * also capture other requests' writes. A sync that stops halfway is safe because the next one fetches the same days.
 */
async function saveRows(db, table, columns, rows) {
  const placeholders = `(${columns.map(() => '?').join(',')})`;
  for (let i = 0; i < rows.length; i += 100) {
    const batch = rows.slice(i, i + 100);
    await run(
      db,
      `INSERT OR REPLACE INTO ${table} (${columns.join(',')}) VALUES ${batch.map(() => placeholders).join(',')}`,
      batch.flat(),
    );
  }
}

const METRICS = ['clicks', 'impressions', 'position'];
const metricValues = (row) => [
  Math.round(row.clicks || 0),
  Math.round(row.impressions || 0),
  Number.isFinite(row.position) ? row.position : null,
];

/* ---------- sync ---------- */

async function syncDataset(db, query, scope, end) {
  const state = await get(db, 'SELECT synced_through FROM search_console_sync WHERE dataset = ?', [scope]);
  const resume = state?.synced_through ? addDays(state.synced_through, -REFETCH_DAYS) : null;
  const startFor = (backfillDays) => {
    const start = resume || addDays(end, -backfillDays);
    return scope === AI && start < AI_DATA_START ? AI_DATA_START : start;
  };

  for await (const rows of fetchRows(query, { start: startFor(TOTALS_BACKFILL_DAYS), end, dimensions: ['date'], scope })) {
    await saveRows(db, 'search_console_daily', ['scope', 'date', ...METRICS],
      rows.map((row) => [scope, row.keys[0], ...metricValues(row)]));
  }
  for await (const rows of fetchRows(query, { start: startFor(DETAIL_BACKFILL_DAYS), end, dimensions: ['date', 'page'], scope })) {
    await saveRows(db, 'search_console_pages', ['scope', 'date', 'page', ...METRICS],
      rows.map((row) => [scope, row.keys[0], row.keys[1], ...metricValues(row)]));
  }
  // Google does not report search queries for generative AI results.
  if (scope === OVERALL) {
    for await (const rows of fetchRows(query, { start: startFor(DETAIL_BACKFILL_DAYS), end, dimensions: ['date', 'query', 'page'], scope })) {
      await saveRows(db, 'search_console_queries', ['date', 'query', 'page', ...METRICS],
        rows.map((row) => [...row.keys, ...metricValues(row)]));
    }
  }

  // Both datasets are finalized on the same days, so the last day with any search data is the end point for both.
  const last = await get(db, 'SELECT MAX(date) AS day FROM search_console_daily WHERE scope = ?', [OVERALL]);
  return last?.day || null;
}

let running = null;

/** Never rejects: failures are stored per dataset and shown in the tab. */
async function runSync({ query, now }) {
  const db = await getDatabase();
  await ensureTables(db);
  const end = addDays(pacificToday(now), -1);
  const results = {};
  for (const scope of [OVERALL, AI]) {
    const attemptedAt = new Date().toISOString();
    await run(db, `INSERT INTO search_console_sync (dataset, last_attempt_at) VALUES (?, ?)
      ON CONFLICT(dataset) DO UPDATE SET last_attempt_at = excluded.last_attempt_at`, [scope, attemptedAt]);
    try {
      const through = await syncDataset(db, query, scope, end);
      await run(db, `UPDATE search_console_sync SET synced_through = ?, last_success_at = ?, last_error = NULL WHERE dataset = ?`,
        [through, new Date().toISOString(), scope]);
      results[scope] = { ok: true, through };
    } catch (err) {
      const message = String(err.message || 'Sync failed').slice(0, 500);
      console.error(`Search Console sync failed (${scope}):`, message);
      await run(db, 'UPDATE search_console_sync SET last_error = ? WHERE dataset = ?', [message, scope]);
      results[scope] = { ok: false, error: message };
    }
  }
  return results;
}

/** One sync at a time; a second caller gets the one already running. */
function syncSearchConsole({ query, now = new Date() } = {}) {
  if (running) return running;
  let client = query;
  if (!client) {
    const config = loadConfig();
    if (!config.configured) return Promise.reject(new Error(config.error));
    client = createClient(config);
  }
  running = runSync({ query: client, now }).finally(() => { running = null; });
  return running;
}

function isSyncDue(rows, now = Date.now()) {
  return [OVERALL, AI].some((scope) => {
    const row = rows.find((item) => item.dataset === scope);
    if (!row?.last_attempt_at) return true;
    if (now - Date.parse(row.last_attempt_at) < RETRY_AFTER_MS) return false;
    return !row.last_success_at || now - Date.parse(row.last_success_at) >= SYNC_EVERY_MS;
  });
}

/** Checks hourly whether a sync is due, so a restart neither skips a day nor repeats one. */
function startSearchConsoleSync() {
  const config = loadConfig();
  if (!config.configured) {
    console.log('Search Console sync is off:', config.error);
    return;
  }
  const tick = async () => {
    try {
      const db = await getDatabase();
      await ensureTables(db);
      if (isSyncDue(await all(db, 'SELECT * FROM search_console_sync'))) await syncSearchConsole();
    } catch (err) {
      console.error('Search Console sync check failed:', err.message);
    }
  };
  setTimeout(tick, 5 * 60 * 1000).unref();
  setInterval(tick, 60 * 60 * 1000).unref();
}

/* ---------- reading ---------- */

function sectionOf(pageUrl) {
  let url;
  try { url = new URL(pageUrl); } catch { return 'Other'; }
  const first = url.pathname.split('/')[1];
  if (!first) return 'Home';
  return ['mcp', 'webmcp', 'insights', 'news', 'recipes'].includes(first) ? `/${first}` : 'Other';
}

function shortPage(pageUrl) {
  try {
    const url = new URL(pageUrl);
    return url.host === SITE_HOST ? `${url.pathname}${url.search}` : pageUrl;
  } catch {
    return pageUrl;
  }
}

/** Sums for the period and the one before it. Position is weighted by impressions, as Search Console does. */
const PERIOD_SUMS = `
  SUM(CASE WHEN date >= $start THEN clicks ELSE 0 END) AS clicks,
  SUM(CASE WHEN date >= $start THEN impressions ELSE 0 END) AS impressions,
  SUM(CASE WHEN date >= $start THEN position * impressions END)
    / NULLIF(SUM(CASE WHEN date >= $start AND position IS NOT NULL THEN impressions END), 0) AS position,
  SUM(CASE WHEN date < $start THEN clicks ELSE 0 END) AS prevClicks,
  SUM(CASE WHEN date < $start THEN impressions ELSE 0 END) AS prevImpressions,
  SUM(CASE WHEN date < $start THEN position * impressions END)
    / NULLIF(SUM(CASE WHEN date < $start AND position IS NOT NULL THEN impressions END), 0) AS prevPosition`;

function toMetrics(clicks, impressions, position) {
  return {
    clicks: clicks || 0,
    impressions: impressions || 0,
    ctr: impressions ? clicks / impressions : null,
    position: position ?? null,
  };
}

function withPrevious(row, hasPrevious) {
  return {
    ...toMetrics(row?.clicks, row?.impressions, row?.position),
    previous: hasPrevious ? toMetrics(row?.prevClicks, row?.prevImpressions, row?.prevPosition) : null,
  };
}

function fillDays(rows, start, end) {
  const byDate = new Map(rows.map((row) => [row.date, row]));
  const days = [];
  for (let day = start; day <= end; day = addDays(day, 1)) {
    days.push({ day, clicks: byDate.get(day)?.clicks || 0, impressions: byDate.get(day)?.impressions || 0 });
  }
  return days;
}

async function scopeReport(db, scope, { start, end, prevStart }) {
  const range = { $scope: scope, $start: start, $end: end, $prev: prevStart };
  const first = await get(db, 'SELECT MIN(date) AS day FROM search_console_daily WHERE scope = ?', [scope]);
  // Without full data for the earlier period, a comparison would show growth that did not happen.
  const hasPrevious = scope === AI ? prevStart >= AI_DATA_START : Boolean(first?.day && first.day <= prevStart);

  const totals = await get(db, `SELECT ${PERIOD_SUMS} FROM search_console_daily
    WHERE scope = $scope AND date BETWEEN $prev AND $end`, range);
  const daily = await all(db, `SELECT date, clicks, impressions FROM search_console_daily
    WHERE scope = ? AND date BETWEEN ? AND ?`, [scope, start, end]);
  const pages = await all(db, `SELECT page, ${PERIOD_SUMS} FROM search_console_pages
    WHERE scope = $scope AND date BETWEEN $prev AND $end
    GROUP BY page ORDER BY clicks DESC, impressions DESC`, range);

  const sections = new Map();
  for (const page of pages) {
    const name = sectionOf(page.page);
    const sum = sections.get(name) || { clicks: 0, impressions: 0, prevClicks: 0, prevImpressions: 0 };
    for (const key of Object.keys(sum)) sum[key] += page[key] || 0;
    sections.set(name, sum);
  }

  return {
    totals: withPrevious(totals, hasPrevious),
    byDay: fillDays(daily, start, end),
    pages: pages.filter((row) => row.impressions > 0).slice(0, 50)
      .map((row) => ({ page: shortPage(row.page), ...withPrevious(row, hasPrevious) })),
    sections: [...sections]
      .map(([section, sum]) => ({ section, ...withPrevious(sum, hasPrevious) }))
      .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions),
  };
}

async function getSearchOverview({ days = 28 } = {}) {
  const windowDays = Math.max(7, Math.min(90, Math.trunc(Number(days)) || 28));
  const config = loadConfig();
  const db = await getDatabase();
  await ensureTables(db);
  const states = await all(db, 'SELECT * FROM search_console_sync');
  const stateOf = (scope) => {
    const row = states.find((item) => item.dataset === scope);
    return { lastSuccessAt: row?.last_success_at || null, lastError: row?.last_error || null };
  };
  const base = {
    configured: config.configured,
    setupError: config.configured ? null : config.error,
    syncing: Boolean(running),
    sync: { overall: stateOf(OVERALL), ai: stateOf(AI) },
    days: windowDays,
  };

  const last = await get(db, 'SELECT MAX(date) AS day FROM search_console_daily WHERE scope = ?', [OVERALL]);
  if (!last?.day) return { ...base, hasData: false };

  const end = last.day;
  const start = addDays(end, -(windowDays - 1));
  const period = { start, end, prevStart: addDays(start, -windowDays) };
  const search = await scopeReport(db, OVERALL, period);
  const queries = await all(db, `SELECT query, ${PERIOD_SUMS} FROM search_console_queries
    WHERE date BETWEEN $prev AND $end
    GROUP BY query HAVING SUM(CASE WHEN date >= $start THEN impressions ELSE 0 END) > 0
    ORDER BY clicks DESC, impressions DESC LIMIT 50`, { $start: start, $end: end, $prev: period.prevStart });

  return {
    ...base,
    hasData: true,
    period,
    search: { ...search, queries: queries.map((row) => ({ query: row.query, ...withPrevious(row, Boolean(search.totals.previous)) })) },
    ai: base.sync.ai.lastSuccessAt ? await scopeReport(db, AI, period) : null,
  };
}

/* ---------- referrers, from the site's own visit log ---------- */

const AI_HOSTS = /(^|\.)(chatgpt\.com|chat\.openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com|copilot\.com|grok\.com|you\.com|phind\.com|chat\.mistral\.ai|chat\.deepseek\.com|kagi\.com)$/;
const SEARCH_HOSTS = /^(google\.[a-z.]+|news\.google\.com|com\.google\.android\.googlequicksearchbox|([a-z]+\.)?bing\.com|duckduckgo\.com|([a-z]+\.)*search\.yahoo\.com|yandex\.[a-z.]+|ya\.ru|baidu\.com|m\.baidu\.com|ecosia\.org|search\.brave\.com|startpage\.com|qwant\.com)$/;
const SOCIAL_HOSTS = /(^|\.)(t\.co|x\.com|twitter\.com|linkedin\.com|lnkd\.in|reddit\.com|facebook\.com|instagram\.com|threads\.net|threads\.com|bsky\.app|youtube\.com|news\.ycombinator\.com|producthunt\.com|com\.linkedin\.android|com\.reddit\.frontpage)$/;

function referrerKind(host) {
  if (AI_HOSTS.test(host)) return 'AI assistant';
  if (SEARCH_HOSTS.test(host)) return 'Search';
  if (SOCIAL_HOSTS.test(host)) return 'Social';
  return 'Other site';
}

async function getReferrers({ days = 28 } = {}) {
  const windowDays = Math.max(7, Math.min(90, Math.trunc(Number(days)) || 28));
  const { AUDIENCE_CASE_SQL } = require('./trafficAudience');
  const db = await getDatabase();
  const rows = await all(db, `
    WITH visits AS (
      SELECT lower(substr(referrer, instr(referrer, '://') + 3)) AS rest, ip_address
      FROM page_views
      WHERE created_at >= datetime('now', ?) AND instr(referrer, '://') > 0 AND (${AUDIENCE_CASE_SQL}) = 'humans'
    ), hosts AS (
      SELECT CASE WHEN instr(rest, '/') > 0 THEN substr(rest, 1, instr(rest, '/') - 1) ELSE rest END AS host, ip_address
      FROM visits
    ), named AS (
      SELECT CASE WHEN host LIKE 'www.%' THEN substr(host, 5) ELSE host END AS host, ip_address FROM hosts
    )
    SELECT host, COUNT(*) AS views, COUNT(DISTINCT ip_address) AS visitors
    FROM named
    WHERE host != '' AND host != 'influzer.ai' AND host NOT LIKE '%.influzer.ai'
      AND host NOT LIKE 'localhost%' AND host NOT LIKE '127.0.0.1%'
    GROUP BY host ORDER BY visitors DESC, views DESC LIMIT 30`, [`-${windowDays} days`]);
  return { days: windowDays, referrers: rows.map((row) => ({ ...row, kind: referrerKind(row.host) })) };
}

/* ---------- admin routes ---------- */

function registerSearchConsoleAdminRoutes(app, { requireAuth, requireAdmin }) {
  const respond = (label, load) => async (req, res) => {
    try {
      res.json(await load(req));
    } catch (err) {
      console.error(`${label} failed:`, err.message);
      res.status(500).json({ error: `${label} failed` });
    }
  };

  app.get('/admin/api/search-console', requireAuth, requireAdmin,
    respond('Loading search data', (req) => getSearchOverview({ days: req.query.days })));
  app.get('/admin/api/referrers', requireAuth, requireAdmin,
    respond('Loading referrers', (req) => getReferrers({ days: req.query.days })));
  app.get('/admin/api/google-analytics', requireAuth, requireAdmin,
    respond('Loading Google Analytics', (req) => {
      const days = Math.max(7, Math.min(90, Math.trunc(Number(req.query.days)) || 28));
      return require('./analyticsService').fetchGaReport(days, { channels: true });
    }));

  // A first sync can take minutes, so this answers at once and the tab polls for the result.
  app.post('/admin/api/search-console/sync', requireAuth, requireAdmin, (req, res) => {
    const config = loadConfig();
    if (!config.configured) return res.status(400).json({ error: config.error });
    syncSearchConsole().catch((err) => console.error('Search Console sync failed:', err.message));
    return res.status(202).json({ started: true });
  });
}

module.exports = {
  registerSearchConsoleAdminRoutes,
  startSearchConsoleSync,
  syncSearchConsole,
  getSearchOverview,
  getReferrers,
  loadConfig,
  isSyncDue,
  dateChunks,
  pacificToday,
  addDays,
  referrerKind,
  sectionOf,
};
