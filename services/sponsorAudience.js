'use strict';

/**
 * Audience figures of the sponsor media kit on /mcp/promote, counted from page_views once a day.
 * The last good count is stored with its date. If a count fails or finds a day without visitors, that one stays, so the date shown is always true.
 */

const { getDatabase } = require('../database');
const { getHumanTrafficStats } = require('./mcpListingTrafficService');

const COUNT_EVERY_MS = 24 * 60 * 60 * 1000;
const CHECK_EVERY_MS = 60 * 60 * 1000;
const FIRST_CHECK_MS = 60 * 1000; // after the busiest part of a restart
const METHODOLOGY =
  'Counted once a day from our own page views, without APIs, admin pages and files for machines. Bots are filtered by user agent, and an empty user agent counts as a bot; ' +
  'a bot that poses as a browser, or a visit to a missing page, can still be counted. Unique visitors = distinct IPs. Per day = lowest to highest of the last 7 days. Not GA4 sessions.';

let current = null; // { counted_at, stats }

const run = (db, sql, params = []) => new Promise((resolve, reject) => {
  db.db.run(sql, params, (err) => (err ? reject(err) : resolve()));
});
const get = (db, sql) => new Promise((resolve, reject) => {
  db.db.get(sql, (err, row) => (err ? reject(err) : resolve(row || null)));
});

const ensureTable = (db) => run(db, `CREATE TABLE IF NOT EXISTS sponsor_audience (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  counted_at TEXT NOT NULL,
  stats TEXT NOT NULL
)`);

async function loadStored() {
  const db = await getDatabase();
  await ensureTable(db);
  const row = await get(db, 'SELECT counted_at, stats FROM sponsor_audience WHERE id = 1');
  if (row) current = { counted_at: row.counted_at, stats: JSON.parse(row.stats) };
}

/** Counts again when the last good count is a day old. Returns whether there is a new one. */
async function refreshIfDue({ now = Date.now(), count = getHumanTrafficStats } = {}) {
  if (current && now - Date.parse(current.counted_at) < COUNT_EVERY_MS) return false;
  const stats = await count();
  // A day without anybody means that views were not recorded, not that nobody came.
  if (!stats.visitors_by_day.every(Boolean)) throw new Error('a day without visitors in the last 7 days, so the older figures stay');
  const next = { counted_at: new Date(now).toISOString(), stats };
  const db = await getDatabase();
  await ensureTable(db);
  await run(db, 'INSERT OR REPLACE INTO sponsor_audience (id, counted_at, stats) VALUES (1, ?, ?)', [next.counted_at, JSON.stringify(stats)]);
  current = next;
  return true;
}

function dayRange(visitorsByDay) {
  const low = Math.min(...visitorsByDay).toLocaleString('en-US');
  const high = Math.max(...visitorsByDay).toLocaleString('en-US');
  return low === high ? low : `${low}–${high}`;
}

/** The parts of the media kit that are counted, or null before the first count. */
function getSponsorAudience() {
  if (!current) return null;
  const { stats } = current;
  return {
    as_of: current.counted_at.slice(0, 10),
    methodology: METHODOLOGY,
    audience: {
      human_uv_7d: stats.visitors_7d,
      human_pv_7d: stats.views_7d,
      human_uv_30d: stats.visitors_30d,
      human_pv_30d: stats.views_30d,
      typical_human_uv_per_day: dayRange(stats.visitors_by_day),
      bot_share_raw_7d_pct: stats.bot_share_7d_pct,
    },
  };
}

/** Checks hourly whether a count is due, so a restart neither skips a day nor repeats one. */
function startSponsorAudience() {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      if (!current) await loadStored().catch((err) => console.error('Reading the sponsor audience failed:', err.message));
      await refreshIfDue();
    } catch (err) {
      console.error('Counting the sponsor audience failed:', err.message);
    } finally {
      running = false;
    }
  };
  loadStored().catch((err) => console.error('Reading the sponsor audience failed:', err.message));
  setTimeout(tick, FIRST_CHECK_MS).unref();
  setInterval(tick, CHECK_EVERY_MS).unref();
}

module.exports = { getSponsorAudience, loadStored, refreshIfDue, startSponsorAudience };
