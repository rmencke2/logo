'use strict';

/**
 * Counts for the listing-owner programme: badge views, badge clicks, claims and
 * alert sign-ups. Views and clicks are kept as daily totals per listing and
 * source site. No IP address, user agent or full URL is stored.
 */

const { getDatabase } = require('../database');
const { BADGE_UTM_SOURCE } = require('./mcpHandshakeBadge');

const TARGETS = { claims: 500, linkingSites: 200, by: '2027-03-31' };
const LINK_WINDOW_DAYS = 30;
const GITHUB = 'github.com';
const UNKNOWN = 'unknown';
/** The source comes from a request header, so one caller must not be able to add endless rows. */
const MAX_NEW_SOURCES_PER_DAY = 500;
const OWN_HOST = /(^|\.)influzer\.ai$/;
const BOT = /bot\b|crawler|spider|slurp|bingpreview|inspectiontool/i;

function run(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.db.run(sql, params, function onRun(err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

function all(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || [])));
  });
}

let tableReady = null;
function ensureTable() {
  if (!tableReady) {
    tableReady = getDatabase()
      .then((db) => run(
        db,
        `CREATE TABLE IF NOT EXISTS mcp_badge_daily (
          day TEXT NOT NULL,
          slug TEXT NOT NULL,
          event TEXT NOT NULL,
          source TEXT NOT NULL,
          count INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (day, slug, event, source)
        )`,
      ))
      .catch((err) => {
        tableReady = null;
        throw err;
      });
  }
  return tableReady;
}

function header(req, name) {
  return String(req?.headers?.[name] || '');
}

/**
 * The site showing the badge. GitHub loads README images through its own proxy,
 * which names itself but not the repository. Null for our own pages.
 */
function sourceSite(req) {
  if (/github-camo/i.test(header(req, 'user-agent'))) return GITHUB;
  let host = '';
  try {
    host = new URL(header(req, 'referer')).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return UNKNOWN;
  }
  if (OWN_HOST.test(host)) return null;
  // Real public hostnames only: no IP addresses, localhost or made-up single words.
  return host.length <= 100 && /^[a-z0-9.-]+\.[a-z][a-z0-9-]+$/.test(host) ? host : UNKNOWN;
}

let sourcesToday = { day: '', seen: new Set() };
function limitSources(day, source) {
  if (source === GITHUB || source === UNKNOWN) return source;
  if (sourcesToday.day !== day) sourcesToday = { day, seen: new Set() };
  if (sourcesToday.seen.has(source)) return source;
  if (sourcesToday.seen.size >= MAX_NEW_SOURCES_PER_DAY) return UNKNOWN;
  sourcesToday.seen.add(source);
  return source;
}

async function count(event, req, slug, now = new Date()) {
  const site = sourceSite(req);
  if (!slug || site === null) return false;
  const day = now.toISOString().slice(0, 10);
  await ensureTable();
  await run(
    await getDatabase(),
    `INSERT INTO mcp_badge_daily (day, slug, event, source, count) VALUES (?, ?, ?, ?, 1)
     ON CONFLICT(day, slug, event, source) DO UPDATE SET count = count + 1`,
    [day, slug, event, limitSources(day, site)],
  );
  return true;
}

/** Counting must never slow down or break the badge or the page. */
function quietly(promise) {
  return promise.catch((err) => {
    console.error('Badge count failed:', err.message || err);
    return false;
  });
}

function recordBadgeView(req, slug, now) {
  return quietly(count('view', req, slug, now));
}

/** Call on every listing page view. Only visits from a badge link are counted. */
function recordBadgeClick(req, slug, now) {
  if (req?.query?.utm_source !== BADGE_UTM_SOURCE || BOT.test(header(req, 'user-agent'))) {
    return Promise.resolve(false);
  }
  return quietly(count('click', req, slug, now));
}

function daysAgo(now, days) {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function getOwnerGrowth({ days = 30, now = new Date(), claims } = {}) {
  const windowDays = Math.min(365, Math.max(1, Number(days) || 30));
  const since = daysAgo(now, windowDays - 1);
  await ensureTable();
  const db = await getDatabase();

  const totals = { view: 0, click: 0 };
  for (const row of await all(
    db,
    'SELECT event, SUM(count) AS total FROM mcp_badge_daily WHERE day >= ? GROUP BY event',
    [since],
  )) totals[row.event] = Number(row.total) || 0;

  const linked = await all(
    db,
    `SELECT DISTINCT CASE WHEN source = ? THEN 'github:' || slug ELSE source END AS site
     FROM mcp_badge_daily WHERE event = 'view' AND source <> ? AND day >= ?`,
    [GITHUB, UNKNOWN, daysAgo(now, LINK_WINDOW_DAYS - 1)],
  );

  const topListings = await all(
    db,
    `SELECT slug,
            SUM(CASE WHEN event = 'view' THEN count ELSE 0 END) AS views,
            SUM(CASE WHEN event = 'click' THEN count ELSE 0 END) AS clicks
     FROM mcp_badge_daily WHERE day >= ? GROUP BY slug ORDER BY views DESC, slug LIMIT 20`,
    [since],
  );

  const allClaims = claims || require('./mcpListingClaimService').listClaims();
  const approved = allClaims.filter((claim) => claim.status === 'approved');
  const { countAlertSignups } = require('./mcpOwnerAlertService');

  return {
    days: windowDays,
    badgeViews: totals.view,
    badgeClicks: totals.click,
    linkingSites: linked.length,
    linkingSitesNote:
      `Estimate for the last ${LINK_WINDOW_DAYS} days: each listing whose badge was loaded through GitHub, plus each other website that loaded a badge. GitHub does not say which repository.`,
    claims: {
      total: new Set(approved.map((claim) => claim.slug)).size,
      inWindow: new Set(
        approved
          .filter((claim) => String(claim.reviewedAt || claim.createdAt || '').slice(0, 10) >= since)
          .map((claim) => claim.slug),
      ).size,
      pending: allClaims.filter((claim) => claim.status === 'pending').length,
    },
    alerts: await countAlertSignups(),
    targets: TARGETS,
    topListings,
  };
}

function registerOwnerGrowthAdminRoutes(app, requireAdmin) {
  const { requireAuth } = require('../auth');
  app.get('/admin/api/mcp/owner-growth', requireAuth, requireAdmin, async (req, res) => {
    try {
      res.json(await getOwnerGrowth({ days: req.query.days }));
    } catch (err) {
      console.error('Owner growth counts failed:', err);
      res.status(500).json({ error: 'Failed to load owner counts' });
    }
  });
}

module.exports = {
  TARGETS,
  MAX_NEW_SOURCES_PER_DAY,
  sourceSite,
  recordBadgeView,
  recordBadgeClick,
  getOwnerGrowth,
  registerOwnerGrowthAdminRoutes,
};
