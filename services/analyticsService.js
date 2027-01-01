// ================================
//  Analytics Service
// ================================

const { getDatabase } = require('../database');
const { requireAuth } = require('../auth');
const { requireAdmin } = require('./adminService');
const { clientErrorMessage } = require('../utils/safeError');
const { getClientIp } = require('../utils/clientIp');
const {
  ensureMcpDiscoveryAnalyticsTables,
  getMcpDiscoveryAnalytics,
} = require('./mcpDiscoveryAnalytics');
const { normalizeUtm, extractUtms } = require('./utmHelpers');
const { AUDIENCE_CASE_SQL } = require('./trafficAudience');
const nodemailer = require('nodemailer');
const https = require('https');
const fs = require('fs');

// Simple IP to country lookup cache
const ipCountryCache = new Map();

/**
 * Get country from IP address using free ip-api.com service
 */
async function getCountryFromIP(ip) {
  // Skip local/private IPs
  if (!ip || ip === '::1' || ip === '127.0.0.1' || ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.')) {
    return 'Local';
  }

  // Check cache first
  if (ipCountryCache.has(ip)) {
    return ipCountryCache.get(ip);
  }

  try {
    const country = await new Promise((resolve, reject) => {
      const req = https.get(`https://ip-api.com/json/${ip}?fields=country,countryCode`, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            resolve(json.country || 'Unknown');
          } catch {
            resolve('Unknown');
          }
        });
      });
      req.on('error', () => resolve('Unknown'));
      req.setTimeout(2000, () => {
        req.destroy();
        resolve('Unknown');
      });
    });

    // Cache for 24 hours (max 10000 entries)
    if (ipCountryCache.size > 10000) {
      const firstKey = ipCountryCache.keys().next().value;
      ipCountryCache.delete(firstKey);
    }
    ipCountryCache.set(ip, country);

    return country;
  } catch {
    return 'Unknown';
  }
}

// Create email transporter (reuse config from emailService)
function createTransporter() {
  if (process.env.EMAIL_SERVICE === 'gmail' && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }

  if (process.env.SMTP_HOST) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  return null;
}

/**
 * Format a Date as YYYY-MM-DD in local time (server TZ).
 */
function formatGaDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseGaCredentialsJson(rawJson, sourceLabel) {
  try {
    return { credentials: JSON.parse(rawJson) };
  } catch (error) {
    return {
      error: `Could not parse GA4 credentials from ${sourceLabel}: ${error.message}`,
    };
  }
}

function loadGaCredentials(propertyId) {
  const credentialsJson =
    process.env.GA4_CREDENTIALS_JSON ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  const credentialsPath = String(process.env.GOOGLE_APPLICATION_CREDENTIALS || '').trim();

  let parsed;
  if (credentialsJson) {
    parsed = parseGaCredentialsJson(credentialsJson.trim(), 'GA4_CREDENTIALS_JSON');
  } else if (credentialsPath) {
    if (!fs.existsSync(credentialsPath)) {
      return { error: `Credentials file not found: ${credentialsPath}` };
    }

    parsed = parseGaCredentialsJson(fs.readFileSync(credentialsPath, 'utf8'), credentialsPath);
  } else {
    return {
      error: 'Set GA4_PROPERTY_ID and GOOGLE_APPLICATION_CREDENTIALS to enable GA metrics.',
    };
  }

  if (parsed.error) {
    return parsed;
  }

  const { credentials } = parsed;
  if (credentials?.installed || credentials?.web) {
    return {
      error: `GA4 Data API requires a service account JSON key, not an OAuth client_secret JSON file. Create a service account, grant it Viewer access to GA4 property ${propertyId}, and set GOOGLE_APPLICATION_CREDENTIALS to that key file.`,
    };
  }

  if (
    credentials?.type !== 'service_account' ||
    !credentials.client_email ||
    !credentials.private_key
  ) {
    return {
      error: 'GA4 credentials JSON must be a service account key with client_email and private_key.',
    };
  }

  return { credentials };
}

/**
 * Fetch human traffic from GA4 Data API (service account).
 * Requires GA4_PROPERTY_ID plus service account credentials.
 * Soft-fails so the daily email still sends if GA is misconfigured.
 * `channels` adds sessions per channel group, which only the admin Search tab needs.
 */
async function fetchGaReport(days = 1, { channels: withChannels = false } = {}) {
  const propertyId = String(process.env.GA4_PROPERTY_ID || '').trim();

  if (!propertyId) {
    return {
      configured: false,
      error: 'Set GA4_PROPERTY_ID to enable GA metrics.',
    };
  }

  try {
    const loadedCredentials = loadGaCredentials(propertyId);
    if (loadedCredentials.error) {
      return { configured: false, error: loadedCredentials.error };
    }

    const { BetaAnalyticsDataClient } = require('@google-analytics/data');
    const client = new BetaAnalyticsDataClient({
      credentials: loadedCredentials.credentials,
      projectId: loadedCredentials.credentials.project_id,
    });

    const end = new Date();
    end.setHours(0, 0, 0, 0);
    end.setDate(end.getDate() - 1); // yesterday
    const start = new Date(end);
    start.setDate(start.getDate() - (Math.max(1, days) - 1));
    const startDate = formatGaDate(start);
    const endDate = formatGaDate(end);

    const property = `properties/${propertyId}`;

    const [summary] = await client.runReport({
      property,
      dateRanges: [{ startDate, endDate }],
      metrics: [
        { name: 'activeUsers' },
        { name: 'newUsers' },
        { name: 'sessions' },
        { name: 'screenPageViews' },
      ],
    });

    const metricValues = summary.rows?.[0]?.metricValues || [];
    const activeUsers = Number(metricValues[0]?.value || 0);
    const newUsers = Number(metricValues[1]?.value || 0);
    const sessions = Number(metricValues[2]?.value || 0);
    const pageViews = Number(metricValues[3]?.value || 0);

    const [pages] = await client.runReport({
      property,
      dateRanges: [{ startDate, endDate }],
      dimensions: [{ name: 'pagePath' }],
      metrics: [{ name: 'screenPageViews' }],
      orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
      limit: 10,
    });

    const topPages = (pages.rows || []).map((row) => ({
      path: row.dimensionValues?.[0]?.value || '/',
      views: Number(row.metricValues?.[0]?.value || 0),
    }));

    let channels;
    if (withChannels) {
      const [report] = await client.runReport({
        property,
        dateRanges: [{ startDate, endDate }],
        dimensions: [{ name: 'sessionDefaultChannelGroup' }],
        metrics: [{ name: 'sessions' }, { name: 'activeUsers' }],
        orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
        limit: 15,
      });
      channels = (report.rows || []).map((row) => ({
        channel: row.dimensionValues?.[0]?.value || '(other)',
        sessions: Number(row.metricValues?.[0]?.value || 0),
        users: Number(row.metricValues?.[1]?.value || 0),
      }));
    }

    return {
      configured: true,
      startDate,
      endDate,
      channels,
      activeUsers,
      newUsers,
      sessions,
      pageViews,
      topPages,
    };
  } catch (error) {
    console.error('GA4 report failed:', error.message);
    return {
      configured: true,
      error: clientErrorMessage(error, 'Analytics report failed'),
    };
  }
}

/**
 * Initialize analytics tables in database
 */
async function initializeAnalyticsTables(db) {
  return new Promise((resolve, reject) => {
    db.db.serialize(() => {
      // Service analytics table - tracks each service call
      db.db.run(`
        CREATE TABLE IF NOT EXISTS service_analytics (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          service_name TEXT NOT NULL,
          user_id INTEGER,
          ip_address TEXT,
          success BOOLEAN DEFAULT 1,
          error_message TEXT,
          duration_ms INTEGER,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
        )
      `);

      // Page views table - tracks website visitors
      db.db.run(`
        CREATE TABLE IF NOT EXISTS page_views (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          page TEXT NOT NULL,
          user_id INTEGER,
          ip_address TEXT,
          country TEXT,
          user_agent TEXT,
          referrer TEXT,
          utm_source TEXT,
          utm_medium TEXT,
          utm_campaign TEXT,
          utm_content TEXT,
          utm_term TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
        )
      `);

      // Add columns if they don't exist (for existing databases)
      db.db.run(`ALTER TABLE page_views ADD COLUMN country TEXT`, () => {});
      db.db.run(`ALTER TABLE page_views ADD COLUMN utm_source TEXT`, () => {});
      db.db.run(`ALTER TABLE page_views ADD COLUMN utm_medium TEXT`, () => {});
      db.db.run(`ALTER TABLE page_views ADD COLUMN utm_campaign TEXT`, () => {});
      db.db.run(`ALTER TABLE page_views ADD COLUMN utm_content TEXT`, () => {});
      db.db.run(`ALTER TABLE page_views ADD COLUMN utm_term TEXT`, () => {});

      // Indexes for performance
      db.db.run('CREATE INDEX IF NOT EXISTS idx_service_analytics_service ON service_analytics(service_name)');
      db.db.run('CREATE INDEX IF NOT EXISTS idx_service_analytics_created ON service_analytics(created_at)');
      db.db.run('CREATE INDEX IF NOT EXISTS idx_page_views_created ON page_views(created_at)');
      db.db.run('CREATE INDEX IF NOT EXISTS idx_page_views_ip ON page_views(ip_address)');
      db.db.run('CREATE INDEX IF NOT EXISTS idx_page_views_utm_source ON page_views(utm_source)');
      db.db.run('CREATE INDEX IF NOT EXISTS idx_page_views_utm_campaign ON page_views(utm_campaign)');

      resolve();
    });
  });
}

/** Exclude APIs, health, and crawler noise from “site” traffic panels. */
const SITE_TRAFFIC_SQL = `
  page NOT LIKE '/api/%'
  AND page NOT LIKE '/admin%'
  AND page NOT LIKE '/.well-known/%'
  AND page NOT IN ('/robots.txt', '/healthz', '/health', '/favicon.ico', '/sitemap.xml')
`;

function dbGet(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row || null)));
  });
}

function dbAll(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || [])));
  });
}

/**
 * Log a page view
 */
async function logPageView(page, userId, ipAddress, userAgent, referrer, country = null, utms = {}) {
  const db = await getDatabase();
  const source = utms.utm_source || null;
  const medium = utms.utm_medium || null;
  const campaign = utms.utm_campaign || null;
  const content = utms.utm_content || null;
  const term = utms.utm_term || null;
  return new Promise((resolve, reject) => {
    db.db.run(
      `INSERT INTO page_views
        (page, user_id, ip_address, country, user_agent, referrer, utm_source, utm_medium, utm_campaign, utm_content, utm_term)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [page, userId, ipAddress, country, userAgent, referrer, source, medium, campaign, content, term],
      (err) => {
        if (err) reject(err);
        else resolve();
      }
    );
  });
}

/**
 * Lightweight visitor counts for the admin header (must stay fast).
 */
async function getTrafficSummary() {
  const db = await getDatabase();
  const since1 = new Date(Date.now() - 1 * 86400000).toISOString();
  const since7 = new Date(Date.now() - 7 * 86400000).toISOString();

  async function siteWindow(since) {
    const site = await dbGet(
      db,
      `SELECT COUNT(*) AS views, COUNT(DISTINCT ip_address) AS visitors
       FROM page_views
       WHERE created_at > ? AND (${SITE_TRAFFIC_SQL})`,
      [since],
    );
    return {
      siteViews: Number(site?.views) || 0,
      siteVisitors: Number(site?.visitors) || 0,
    };
  }

  const today = await siteWindow(since1);
  const week = await siteWindow(since7);
  const since14 = new Date(Date.now() - 14 * 86400000).toISOString();
  const byDay = await dbAll(
    db,
    `SELECT date(created_at) AS day,
            COUNT(*) AS views,
            COUNT(DISTINCT ip_address) AS visitors
     FROM page_views
     WHERE created_at > ? AND (${SITE_TRAFFIC_SQL})
     GROUP BY date(created_at)
     ORDER BY day ASC`,
    [since14],
  );
  return {
    todayVisitors: today.siteVisitors,
    todayViews: today.siteViews,
    weekVisitors: week.siteVisitors,
    weekViews: week.siteViews,
    byDay: byDay.map((row) => ({
      day: row.day,
      views: Number(row.views) || 0,
      visitors: Number(row.visitors) || 0,
    })),
  };
}

/**
 * Admin traffic overview: day/week/month + UTM breakdown from page_views.
 */
async function getTrafficOverview({ days = 14 } = {}) {
  const db = await getDatabase();
  const windowDays = Math.max(1, Math.min(90, Number(days) || 14));
  const sinceWindow = new Date(Date.now() - windowDays * 86400000).toISOString();
  const since1 = new Date(Date.now() - 1 * 86400000).toISOString();
  const since7 = new Date(Date.now() - 7 * 86400000).toISOString();
  const since30 = new Date(Date.now() - 30 * 86400000).toISOString();

  async function windowStats(since) {
    const raw = await dbGet(
      db,
      `SELECT COUNT(*) AS views, COUNT(DISTINCT ip_address) AS visitors
       FROM page_views WHERE created_at > ?`,
      [since],
    );
    const site = await dbGet(
      db,
      `SELECT COUNT(*) AS views, COUNT(DISTINCT ip_address) AS visitors
       FROM page_views
       WHERE created_at > ? AND (${SITE_TRAFFIC_SQL})`,
      [since],
    );
    return {
      views: Number(raw?.views) || 0,
      visitors: Number(raw?.visitors) || 0,
      siteViews: Number(site?.views) || 0,
      siteVisitors: Number(site?.visitors) || 0,
    };
  }

  // Sequential on purpose: sqlite3 is single-connection; parallel Promise.all
  // just queues work and still blocks the admin request for longer.
  const today = await windowStats(since1);
  const week = await windowStats(since7);
  const month = await windowStats(since30);

  const byDay = await dbAll(
    db,
    `SELECT date(created_at) AS day,
            COUNT(*) AS views,
            COUNT(DISTINCT ip_address) AS visitors
     FROM page_views
     WHERE created_at > ? AND (${SITE_TRAFFIC_SQL})
     GROUP BY date(created_at)
     ORDER BY day ASC`,
    [sinceWindow],
  );

  const topPages = await dbAll(
    db,
    `SELECT page,
            COUNT(*) AS views,
            COUNT(DISTINCT ip_address) AS visitors
     FROM page_views
     WHERE created_at > ? AND (${SITE_TRAFFIC_SQL})
     GROUP BY page
     ORDER BY views DESC
     LIMIT 20`,
    [since7],
  );

  const utmSources = await dbAll(
    db,
    `SELECT COALESCE(NULLIF(utm_source, ''), '(none)') AS key,
            COUNT(*) AS views,
            COUNT(DISTINCT ip_address) AS visitors
     FROM page_views
     WHERE created_at > ? AND (${SITE_TRAFFIC_SQL})
     GROUP BY key
     ORDER BY views DESC
     LIMIT 25`,
    [since7],
  );

  const utmCampaigns = await dbAll(
    db,
    `SELECT COALESCE(NULLIF(utm_campaign, ''), '(none)') AS key,
            COALESCE(NULLIF(utm_source, ''), '(none)') AS source,
            COUNT(*) AS views,
            COUNT(DISTINCT ip_address) AS visitors
     FROM page_views
     WHERE created_at > ?
       AND (${SITE_TRAFFIC_SQL})
       AND utm_campaign IS NOT NULL
       AND utm_campaign != ''
     GROUP BY key, source
     ORDER BY views DESC
     LIMIT 25`,
    [since7],
  );

  const utmMediums = await dbAll(
    db,
    `SELECT COALESCE(NULLIF(utm_medium, ''), '(none)') AS key,
            COUNT(*) AS views,
            COUNT(DISTINCT ip_address) AS visitors
     FROM page_views
     WHERE created_at > ?
       AND (${SITE_TRAFFIC_SQL})
       AND utm_medium IS NOT NULL
       AND utm_medium != ''
     GROUP BY key
     ORDER BY views DESC
     LIMIT 15`,
    [since7],
  );

  async function audienceSplit(since) {
    const rows = await dbAll(
      db,
      `SELECT ${AUDIENCE_CASE_SQL} AS kind,
              COUNT(*) AS views,
              COUNT(DISTINCT ip_address) AS visitors
       FROM page_views
       WHERE created_at > ?
       GROUP BY kind`,
      [since],
    );
    const empty = { views: 0, visitors: 0, viewsShare: 0, visitorsShare: 0 };
    const byKind = {
      humans: { ...empty },
      seo_bots: { ...empty },
      agents: { ...empty },
      other: { ...empty },
    };
    let totalViews = 0;
    let totalVisitors = 0;
    for (const row of rows) {
      const kind = byKind[row.kind] ? row.kind : 'other';
      const views = Number(row.views) || 0;
      const visitors = Number(row.visitors) || 0;
      byKind[kind].views += views;
      byKind[kind].visitors += visitors;
      totalViews += views;
      totalVisitors += visitors;
    }
    for (const kind of Object.keys(byKind)) {
      byKind[kind].viewsShare = totalViews
        ? Math.round((byKind[kind].views / totalViews) * 1000) / 10
        : 0;
      byKind[kind].visitorsShare = totalVisitors
        ? Math.round((byKind[kind].visitors / totalVisitors) * 1000) / 10
        : 0;
    }
    return {
      totalViews,
      totalVisitors,
      ...byKind,
    };
  }

  // One audience scan for the selected window (was 3 full scans and ~20s+).
  const audienceWindow = await audienceSplit(sinceWindow);

  const { getMissingListingPages, listingPageStatus } = require('./mcpListingTrafficService');
  const missingListings = await getMissingListingPages({ days: 7, limit: 25 });

  const topAgentUas = await dbAll(
    db,
    `SELECT COALESCE(NULLIF(user_agent, ''), '(empty)') AS userAgent,
            COUNT(*) AS views,
            COUNT(DISTINCT ip_address) AS visitors
     FROM page_views
     WHERE created_at > ?
       AND (${AUDIENCE_CASE_SQL}) = 'agents'
     GROUP BY userAgent
     ORDER BY views DESC
     LIMIT 12`,
    [sinceWindow],
  );

  return {
    days: windowDays,
    today,
    week,
    month,
    audience: {
      days: windowDays,
      week: audienceWindow,
      note:
        'UA heuristics: humans = browser-like; seo_bots = classic crawlers; agents = AI/LLM/catalog scrapers. Spoofed Chrome UAs can still land in humans.',
      topAgents: topAgentUas.map((row) => ({
        userAgent: String(row.userAgent || '').slice(0, 180),
        views: Number(row.views) || 0,
        visitors: Number(row.visitors) || 0,
      })),
    },
    byDay: byDay.map((row) => ({
      day: row.day,
      views: Number(row.views) || 0,
      visitors: Number(row.visitors) || 0,
    })),
    topPages: topPages.map((row) => ({
      page: row.page,
      views: Number(row.views) || 0,
      visitors: Number(row.visitors) || 0,
      listingStatus: listingPageStatus(row.page),
    })),
    missingListings,
    utm: {
      sources: utmSources.map((row) => ({
        key: row.key,
        views: Number(row.views) || 0,
        visitors: Number(row.visitors) || 0,
      })),
      campaigns: utmCampaigns.map((row) => ({
        key: row.key,
        source: row.source,
        views: Number(row.views) || 0,
        visitors: Number(row.visitors) || 0,
      })),
      mediums: utmMediums.map((row) => ({
        key: row.key,
        views: Number(row.views) || 0,
        visitors: Number(row.visitors) || 0,
      })),
    },
  };
}

/**
 * Log a service call (success or failure)
 */
async function logServiceCall(serviceName, userId, ipAddress, success, errorMessage = null, durationMs = null) {
  const db = await getDatabase();
  return new Promise((resolve, reject) => {
    db.db.run(
      'INSERT INTO service_analytics (service_name, user_id, ip_address, success, error_message, duration_ms) VALUES (?, ?, ?, ?, ?, ?)',
      [serviceName, userId, ipAddress, success ? 1 : 0, errorMessage, durationMs],
      (err) => {
        if (err) reject(err);
        else resolve();
      }
    );
  });
}

/**
 * Get analytics data for a time period
 */
async function getAnalytics(days = 1) {
  const db = await getDatabase();
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const analytics = {};

  // 1. Unique visitors (by IP)
  // The "+" matters when this is the only count: without it SQLite reads the whole table in the order of its
  // address index, and every page waits. That froze the site for minutes a day.
  analytics.uniqueVisitors = await new Promise((resolve, reject) => {
    db.db.get(
      'SELECT COUNT(DISTINCT +ip_address) as count FROM page_views WHERE created_at > ?',
      [since],
      (err, row) => {
        if (err) reject(err);
        else resolve(row?.count || 0);
      }
    );
  });

  // 2. Total page views
  analytics.totalPageViews = await new Promise((resolve, reject) => {
    db.db.get(
      'SELECT COUNT(*) as count FROM page_views WHERE created_at > ?',
      [since],
      (err, row) => {
        if (err) reject(err);
        else resolve(row?.count || 0);
      }
    );
  });

  // 3. New sign-ups
  analytics.newSignups = await new Promise((resolve, reject) => {
    db.db.get(
      'SELECT COUNT(*) as count FROM users WHERE created_at > ?',
      [since],
      (err, row) => {
        if (err) reject(err);
        else resolve(row?.count || 0);
      }
    );
  });

  // 4. Total users
  analytics.totalUsers = await db.getUserCount();

  // 5. Service usage breakdown
  analytics.serviceUsage = await new Promise((resolve, reject) => {
    db.db.all(
      `SELECT service_name,
              COUNT(*) as total_calls,
              SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) as successful,
              SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END) as failed,
              AVG(duration_ms) as avg_duration_ms
       FROM service_analytics
       WHERE created_at > ?
       GROUP BY service_name
       ORDER BY total_calls DESC`,
      [since],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      }
    );
  });

  // 6. Total successful services
  analytics.totalSuccessful = await new Promise((resolve, reject) => {
    db.db.get(
      'SELECT COUNT(*) as count FROM service_analytics WHERE success = 1 AND created_at > ?',
      [since],
      (err, row) => {
        if (err) reject(err);
        else resolve(row?.count || 0);
      }
    );
  });

  // 7. Total failed services
  analytics.totalFailed = await new Promise((resolve, reject) => {
    db.db.get(
      'SELECT COUNT(*) as count FROM service_analytics WHERE success = 0 AND created_at > ?',
      [since],
      (err, row) => {
        if (err) reject(err);
        else resolve(row?.count || 0);
      }
    );
  });

  // 8. Recent errors (for recommendations)
  analytics.recentErrors = await new Promise((resolve, reject) => {
    db.db.all(
      `SELECT service_name, error_message, COUNT(*) as count
       FROM service_analytics
       WHERE success = 0 AND created_at > ?
       GROUP BY service_name, error_message
       ORDER BY count DESC
       LIMIT 10`,
      [since],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      }
    );
  });

  // 9. Top pages
  analytics.topPages = await new Promise((resolve, reject) => {
    db.db.all(
      `SELECT page, COUNT(*) as views
       FROM page_views
       WHERE created_at > ?
       GROUP BY page
       ORDER BY views DESC
       LIMIT 10`,
      [since],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      }
    );
  });

  // 10. Visitors by country
  analytics.visitorsByCountry = await new Promise((resolve, reject) => {
    db.db.all(
      `SELECT country, COUNT(DISTINCT ip_address) as visitors
       FROM page_views
       WHERE created_at > ? AND country IS NOT NULL AND country != ''
       GROUP BY country
       ORDER BY visitors DESC
       LIMIT 15`,
      [since],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      }
    );
  });

  // 11. Total blog page views
  analytics.totalBlogPageViews = await new Promise((resolve, reject) => {
    db.db.get(
      `SELECT COUNT(*) as count
       FROM page_views
       WHERE created_at > ?
         AND (page LIKE '/insights/%' OR page LIKE '/blog/%')`,
      [since],
      (err, row) => {
        if (err) reject(err);
        else resolve(row?.count || 0);
      }
    );
  });

  // 12. Unique blog visitors (by IP)
  analytics.uniqueBlogVisitors = await new Promise((resolve, reject) => {
    db.db.get(
      `SELECT COUNT(DISTINCT +ip_address) as count
       FROM page_views
       WHERE created_at > ?
         AND (page LIKE '/insights/%' OR page LIKE '/blog/%')`,
      [since],
      (err, row) => {
        if (err) reject(err);
        else resolve(row?.count || 0);
      }
    );
  });

  // 13. Top blog posts
  analytics.topBlogPosts = await new Promise((resolve, reject) => {
    db.db.all(
      `SELECT page, COUNT(*) as views
       FROM page_views
       WHERE created_at > ?
         AND (page LIKE '/insights/%' OR page LIKE '/blog/%')
       GROUP BY page
       ORDER BY views DESC
       LIMIT 10`,
      [since],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      }
    );
  });

  // 14. Blog engagement totals
  analytics.blogEngagement = {
    comments: 0,
    likes: 0,
    dislikes: 0,
  };
  try {
    analytics.blogEngagement.comments = await new Promise((resolve, reject) => {
      db.db.get(
        `SELECT COUNT(*) as count
         FROM blog_comments
         WHERE created_at > ?`,
        [since],
        (err, row) => {
          if (err) reject(err);
          else resolve(row?.count || 0);
        },
      );
    });
  } catch {
    analytics.blogEngagement.comments = 0;
  }
  try {
    const reactionTotals = await new Promise((resolve, reject) => {
      db.db.get(
        `SELECT
          SUM(CASE WHEN reaction = 'up' THEN 1 ELSE 0 END) as likes,
          SUM(CASE WHEN reaction = 'down' THEN 1 ELSE 0 END) as dislikes
         FROM blog_reactions
         WHERE updated_at > ?`,
        [since],
        (err, row) => {
          if (err) reject(err);
          else
            resolve({
              likes: row?.likes || 0,
              dislikes: row?.dislikes || 0,
            });
        },
      );
    });
    analytics.blogEngagement.likes = reactionTotals.likes;
    analytics.blogEngagement.dislikes = reactionTotals.dislikes;
  } catch {
    analytics.blogEngagement.likes = 0;
    analytics.blogEngagement.dislikes = 0;
  }

  // 15. Most commented blog posts
  try {
    analytics.topCommentedBlogPosts = await new Promise((resolve, reject) => {
      db.db.all(
        `SELECT slug, COUNT(*) as comments
         FROM blog_comments
         WHERE created_at > ?
         GROUP BY slug
         ORDER BY comments DESC
         LIMIT 10`,
        [since],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        },
      );
    });
  } catch {
    analytics.topCommentedBlogPosts = [];
  }

  // 16. Newsletter subscribers
  analytics.newsletter = {
    newSubscribers: 0,
    totalSubscribers: 0,
    sources: [],
  };
  try {
    analytics.newsletter.newSubscribers = await new Promise((resolve, reject) => {
      db.db.get(
        `SELECT COUNT(*) as count
         FROM newsletter_subscribers
         WHERE created_at > ? AND status = 'active'`,
        [since],
        (err, row) => {
          if (err) reject(err);
          else resolve(row?.count || 0);
        },
      );
    });
    analytics.newsletter.totalSubscribers = await new Promise((resolve, reject) => {
      db.db.get(
        `SELECT COUNT(*) as count
         FROM newsletter_subscribers
         WHERE status = 'active'`,
        (err, row) => {
          if (err) reject(err);
          else resolve(row?.count || 0);
        },
      );
    });
    analytics.newsletter.sources = await new Promise((resolve, reject) => {
      db.db.all(
        `SELECT source, COUNT(*) as count
         FROM newsletter_subscribers
         WHERE created_at > ? AND status = 'active'
         GROUP BY source
         ORDER BY count DESC
         LIMIT 10`,
        [since],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        },
      );
    });
  } catch {
    analytics.newsletter.newSubscribers = 0;
    analytics.newsletter.totalSubscribers = 0;
    analytics.newsletter.sources = [];
  }

  analytics.ga = await fetchGaReport(days);

  try {
    analytics.mcpDiscovery = await getMcpDiscoveryAnalytics(days);
  } catch {
    analytics.mcpDiscovery = null;
  }

  return analytics;
}

/**
 * Generate recommendations based on analytics
 */
function generateRecommendations(analytics) {
  const recommendations = [];

  // Check failure rate
  const totalCalls = analytics.totalSuccessful + analytics.totalFailed;
  if (totalCalls > 0) {
    const failureRate = (analytics.totalFailed / totalCalls) * 100;
    if (failureRate > 10) {
      recommendations.push(`High failure rate (${failureRate.toFixed(1)}%). Review error logs for common issues.`);
    }
  }

  // Check for specific service issues
  analytics.serviceUsage.forEach(service => {
    const serviceFailureRate = (service.failed / service.total_calls) * 100;
    if (serviceFailureRate > 20) {
      recommendations.push(`${service.service_name} has ${serviceFailureRate.toFixed(1)}% failure rate. Investigate issues.`);
    }
    if (service.avg_duration_ms > 10000) {
      recommendations.push(`${service.service_name} is slow (avg ${(service.avg_duration_ms/1000).toFixed(1)}s). Consider optimization.`);
    }
  });

  // Check for common errors
  analytics.recentErrors.forEach(error => {
    if (error.count >= 5) {
      recommendations.push(`Recurring error in ${error.service_name}: "${error.error_message}" (${error.count} times)`);
    }
  });

  // Check conversion
  if (analytics.uniqueVisitors > 0 && analytics.newSignups > 0) {
    const conversionRate = (analytics.newSignups / analytics.uniqueVisitors) * 100;
    if (conversionRate < 2) {
      recommendations.push(`Low conversion rate (${conversionRate.toFixed(2)}%). Consider improving signup flow.`);
    } else if (conversionRate > 5) {
      recommendations.push(`Good conversion rate (${conversionRate.toFixed(2)}%). Keep up the good work!`);
    }
  }

  const mcp = analytics.mcpDiscovery;
  if (mcp && mcp.totalCalls > 0) {
    const mcpFailRate = (mcp.failedCalls / mcp.totalCalls) * 100;
    if (mcpFailRate > 20) {
      recommendations.push(
        `MCP Discovery has a ${mcpFailRate.toFixed(1)}% failure rate (${mcp.failedCalls}/${mcp.totalCalls}). Check recent errors.`,
      );
    }
  }

  if (recommendations.length === 0) {
    recommendations.push('All systems running smoothly. No immediate action required.');
  }

  return recommendations;
}

/**
 * Send analytics email report
 */
async function sendAnalyticsEmail(recipientEmail, days = 1) {
  const transporter = createTransporter();
  if (!transporter) {
    console.log('No email configuration found. Logging analytics to console instead.');
    const analytics = await getAnalytics(days);
    console.log('Analytics Report:', JSON.stringify(analytics, null, 2));
    return { success: false, reason: 'No email configured' };
  }

  const analytics = await getAnalytics(days);
  const recommendations = generateRecommendations(analytics);

  const periodLabel = days === 1 ? 'Daily' : `Last ${days} Days`;
  const dateStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  // Build service usage table rows
  const serviceRows = analytics.serviceUsage.map(s => `
    <tr>
      <td style="padding: 8px; border-bottom: 1px solid #eee;">${s.service_name}</td>
      <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${s.total_calls}</td>
      <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center; color: #10a37f;">${s.successful}</td>
      <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center; color: #d32f2f;">${s.failed}</td>
      <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${s.avg_duration_ms ? (s.avg_duration_ms/1000).toFixed(2) + 's' : '-'}</td>
    </tr>
  `).join('');

  // Build recommendations list
  const recommendationsList = recommendations.map(r => `<li style="margin-bottom: 8px;">${r}</li>`).join('');

  // Build country table rows
  const countryRows = analytics.visitorsByCountry.map(c => `
    <tr>
      <td style="padding: 6px 8px; border-bottom: 1px solid #eee;">${c.country || 'Unknown'}</td>
      <td style="padding: 6px 8px; border-bottom: 1px solid #eee; text-align: center;">${c.visitors}</td>
    </tr>
  `).join('');

  // Build top blog posts rows
  const blogRows = (analytics.topBlogPosts || []).map((b) => `
    <tr>
      <td style="padding: 6px 8px; border-bottom: 1px solid #eee;">
        <a href="https://www.influzer.ai${b.page}" style="color:#0d8a6a;text-decoration:none;">${b.page}</a>
      </td>
      <td style="padding: 6px 8px; border-bottom: 1px solid #eee; text-align: center;">${b.views}</td>
    </tr>
  `).join('');

  const commentedRows = (analytics.topCommentedBlogPosts || []).map((c) => `
    <tr>
      <td style="padding: 6px 8px; border-bottom: 1px solid #eee;">
        <a href="https://www.influzer.ai/insights/${c.slug}" style="color:#0d8a6a;text-decoration:none;">${c.slug}</a>
      </td>
      <td style="padding: 6px 8px; border-bottom: 1px solid #eee; text-align: center;">${c.comments}</td>
    </tr>
  `).join('');

  const newsletterSourceRows = (analytics.newsletter?.sources || []).map((s) => `
    <tr>
      <td style="padding: 6px 8px; border-bottom: 1px solid #eee;">${s.source || 'site'}</td>
      <td style="padding: 6px 8px; border-bottom: 1px solid #eee; text-align: center;">${s.count}</td>
    </tr>
  `).join('');

  let fromAddress = process.env.EMAIL_FROM || 'analytics@influzer.ai';
  if (process.env.EMAIL_SERVICE === 'gmail' && process.env.EMAIL_USER) {
    fromAddress = process.env.EMAIL_USER;
  }

  const mailOptions = {
    from: fromAddress,
    to: recipientEmail,
    subject: `Influzer.ai ${periodLabel} Analytics Report - ${dateStr}`,
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; background: #f5f5f5; }
            .container { max-width: 700px; margin: 0 auto; padding: 20px; background: white; border-radius: 8px; }
            .header { background: linear-gradient(135deg, #10a37f, #0d8a6a); color: white; padding: 20px; border-radius: 8px 8px 0 0; margin: -20px -20px 20px -20px; }
            .stat-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin: 20px 0; }
            .stat-box { background: #f8f9fa; padding: 15px; border-radius: 8px; text-align: center; }
            .stat-number { font-size: 28px; font-weight: bold; color: #10a37f; }
            .stat-label { font-size: 12px; color: #666; text-transform: uppercase; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th { background: #f8f9fa; padding: 10px; text-align: left; font-weight: 600; }
            .section { margin: 30px 0; }
            .section-title { font-size: 18px; font-weight: 600; border-bottom: 2px solid #10a37f; padding-bottom: 8px; margin-bottom: 15px; }
            .recommendations { background: #fff8e1; padding: 15px; border-radius: 8px; border-left: 4px solid #ffc107; }
            .success { color: #10a37f; }
            .error { color: #d32f2f; }
            .footer { margin-top: 30px; font-size: 12px; color: #666; text-align: center; border-top: 1px solid #eee; padding-top: 20px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1 style="margin: 0;">Influzer.ai Analytics</h1>
              <p style="margin: 5px 0 0 0; opacity: 0.9;">${periodLabel} Report - ${dateStr}</p>
            </div>

            <div class="section">
              <div class="section-title">Overview</div>
              <div class="stat-grid">
                <div class="stat-box">
                  <div class="stat-number">${analytics.uniqueVisitors}</div>
                  <div class="stat-label">Unique Visitors</div>
                </div>
                <div class="stat-box">
                  <div class="stat-number">${analytics.newSignups}</div>
                  <div class="stat-label">New Sign-ups</div>
                </div>
                <div class="stat-box">
                  <div class="stat-number success">${analytics.totalSuccessful}</div>
                  <div class="stat-label">Successful Services</div>
                </div>
                <div class="stat-box">
                  <div class="stat-number error">${analytics.totalFailed}</div>
                  <div class="stat-label">Failed Services</div>
                </div>
              </div>
              <p style="text-align: center; color: #666;">Total Users: ${analytics.totalUsers} | Total Page Views: ${analytics.totalPageViews} <span style="opacity:.7">(server IPs — includes bots)</span></p>
            </div>

            <div class="section">
              <div class="section-title">Google Analytics (humans)</div>
              ${analytics.ga && analytics.ga.configured && !analytics.ga.error ? `
              <p style="color:#666;font-size:13px;margin:0 0 12px;">
                ${analytics.ga.startDate === analytics.ga.endDate
                  ? `Calendar day ${analytics.ga.endDate}`
                  : `${analytics.ga.startDate} → ${analytics.ga.endDate}`}
                · Measurement via GA4 property ${process.env.GA4_PROPERTY_ID || ''}
              </p>
              <div class="stat-grid">
                <div class="stat-box">
                  <div class="stat-number">${analytics.ga.activeUsers}</div>
                  <div class="stat-label">Active Users</div>
                </div>
                <div class="stat-box">
                  <div class="stat-number">${analytics.ga.newUsers}</div>
                  <div class="stat-label">New Users</div>
                </div>
                <div class="stat-box">
                  <div class="stat-number">${analytics.ga.sessions}</div>
                  <div class="stat-label">Sessions</div>
                </div>
                <div class="stat-box">
                  <div class="stat-number">${analytics.ga.pageViews}</div>
                  <div class="stat-label">Page Views</div>
                </div>
              </div>
              ${(analytics.ga.topPages || []).length ? `
              <table style="margin-top:12px;">
                <thead>
                  <tr>
                    <th>Top pages (GA)</th>
                    <th style="text-align:center;">Views</th>
                  </tr>
                </thead>
                <tbody>
                  ${analytics.ga.topPages.map((p) => `
                    <tr>
                      <td style="padding:6px 8px;border-bottom:1px solid #eee;">${p.path}</td>
                      <td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:center;">${p.views}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>` : ''}
              ` : `
              <p style="color:#666;">
                ${analytics.ga?.error
                  ? `GA not available: ${analytics.ga.error}`
                  : 'GA not configured. Set GA4_PROPERTY_ID and GOOGLE_APPLICATION_CREDENTIALS on the server.'}
              </p>
              `}
            </div>

            <div class="section">
              <div class="section-title">Service Usage Breakdown</div>
              ${analytics.serviceUsage.length > 0 ? `
              <table>
                <thead>
                  <tr>
                    <th>Service</th>
                    <th style="text-align: center;">Total</th>
                    <th style="text-align: center;">Success</th>
                    <th style="text-align: center;">Failed</th>
                    <th style="text-align: center;">Avg Time</th>
                  </tr>
                </thead>
                <tbody>
                  ${serviceRows}
                </tbody>
              </table>
              ` : '<p style="color: #666;">No service usage data available for this period.</p>'}
            </div>

            <div class="section">
              <div class="section-title">MCP Discovery</div>
              ${analytics.mcpDiscovery && analytics.mcpDiscovery.totalCalls > 0 ? `
              <p style="color:#666;font-size:13px;margin:0 0 12px;">
                JSON-RPC calls to /mcp/discovery (initialize, tools/list, tools/call, ping).
              </p>
              <div class="stat-grid">
                <div class="stat-box">
                  <div class="stat-number">${analytics.mcpDiscovery.totalCalls}</div>
                  <div class="stat-label">RPC Calls</div>
                </div>
                <div class="stat-box">
                  <div class="stat-number">${analytics.mcpDiscovery.toolCalls}</div>
                  <div class="stat-label">Tool Calls</div>
                </div>
                <div class="stat-box">
                  <div class="stat-number">${analytics.mcpDiscovery.uniqueIps}</div>
                  <div class="stat-label">Unique IPs</div>
                </div>
                <div class="stat-box">
                  <div class="stat-number error">${analytics.mcpDiscovery.failedCalls}</div>
                  <div class="stat-label">Failed</div>
                </div>
              </div>
              ${(analytics.mcpDiscovery.byTool || []).length ? `
              <table>
                <thead>
                  <tr>
                    <th>Tool</th>
                    <th style="text-align:center;">Calls</th>
                    <th style="text-align:center;">Failed</th>
                  </tr>
                </thead>
                <tbody>
                  ${analytics.mcpDiscovery.byTool.map((t) => `
                    <tr>
                      <td style="padding:6px 8px;border-bottom:1px solid #eee;">${t.toolName}</td>
                      <td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:center;">${t.calls}</td>
                      <td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:center;">${t.failed}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>` : ''}
              ` : '<p style="color: #666;">No MCP Discovery calls recorded for this period.</p>'}
            </div>

            <div class="section">
              <div class="section-title">Visitors by Country</div>
              ${analytics.visitorsByCountry.length > 0 ? `
              <table>
                <thead>
                  <tr>
                    <th>Country</th>
                    <th style="text-align: center;">Visitors</th>
                  </tr>
                </thead>
                <tbody>
                  ${countryRows}
                </tbody>
              </table>
              ` : '<p style="color: #666;">No country data available yet.</p>'}
            </div>

            <div class="section">
              <div class="section-title">Blog Traffic</div>
              <p style="text-align: center; color: #666; margin: 0 0 12px 0;">
                Total Blog Views: ${analytics.totalBlogPageViews || 0} | Unique Blog Visitors: ${analytics.uniqueBlogVisitors || 0}
              </p>
              ${analytics.topBlogPosts && analytics.topBlogPosts.length > 0 ? `
              <table>
                <thead>
                  <tr>
                    <th>Blog Page</th>
                    <th style="text-align: center;">Views</th>
                  </tr>
                </thead>
                <tbody>
                  ${blogRows}
                </tbody>
              </table>
              ` : '<p style="color: #666;">No blog traffic data available for this period.</p>'}
              <p style="text-align: center; color: #666; margin: 4px 0 12px 0;">
                Comments: ${analytics.blogEngagement?.comments || 0} | Likes: ${analytics.blogEngagement?.likes || 0} | Dislikes: ${analytics.blogEngagement?.dislikes || 0}
              </p>
              ${analytics.topCommentedBlogPosts && analytics.topCommentedBlogPosts.length > 0 ? `
              <table>
                <thead>
                  <tr>
                    <th>Most Commented (Slug)</th>
                    <th style="text-align: center;">Comments</th>
                  </tr>
                </thead>
                <tbody>
                  ${commentedRows}
                </tbody>
              </table>
              ` : '<p style="color: #666;">No blog comments recorded for this period.</p>'}
            </div>

            <div class="section">
              <div class="section-title">Newsletter Growth</div>
              <div class="stat-grid">
                <div class="stat-box">
                  <div class="stat-number">${analytics.newsletter?.newSubscribers || 0}</div>
                  <div class="stat-label">New Subscribers</div>
                </div>
                <div class="stat-box">
                  <div class="stat-number">${analytics.newsletter?.totalSubscribers || 0}</div>
                  <div class="stat-label">Total Active Subscribers</div>
                </div>
              </div>
              ${(analytics.newsletter?.sources || []).length > 0 ? `
              <table>
                <thead>
                  <tr>
                    <th>Source</th>
                    <th style="text-align: center;">Subscribers</th>
                  </tr>
                </thead>
                <tbody>
                  ${newsletterSourceRows}
                </tbody>
              </table>
              ` : '<p style="color: #666;">No newsletter signup source data for this period.</p>'}
            </div>

            <div class="section">
              <div class="section-title">Recommendations</div>
              <div class="recommendations">
                <ul style="margin: 0; padding-left: 20px;">
                  ${recommendationsList}
                </ul>
              </div>
            </div>

            <div class="footer">
              <p>This is an automated report from Influzer.ai</p>
              <p>Generated at ${new Date().toISOString()}</p>
            </div>
          </div>
        </body>
      </html>
    `,
    text: `
Influzer.ai ${periodLabel} Analytics Report - ${dateStr}

OVERVIEW
========
Unique Visitors: ${analytics.uniqueVisitors}
New Sign-ups: ${analytics.newSignups}
Total Users: ${analytics.totalUsers}
Total Page Views: ${analytics.totalPageViews} (server IPs — includes bots)
Successful Services: ${analytics.totalSuccessful}
Failed Services: ${analytics.totalFailed}

GOOGLE ANALYTICS (HUMANS)
=========================
${analytics.ga && analytics.ga.configured && !analytics.ga.error
  ? `Period: ${analytics.ga.startDate} → ${analytics.ga.endDate}
Active Users: ${analytics.ga.activeUsers}
New Users: ${analytics.ga.newUsers}
Sessions: ${analytics.ga.sessions}
Page Views: ${analytics.ga.pageViews}
Top pages:
${(analytics.ga.topPages || []).map((p) => `${p.path}: ${p.views}`).join('\n') || '(none)'}`
  : (analytics.ga?.error || 'Not configured')}

SERVICE USAGE
=============
${analytics.serviceUsage.map(s => `${s.service_name}: ${s.total_calls} total (${s.successful} success, ${s.failed} failed)`).join('\n')}

MCP DISCOVERY
=============
${analytics.mcpDiscovery && analytics.mcpDiscovery.totalCalls
  ? `RPC calls: ${analytics.mcpDiscovery.totalCalls}
Tool calls: ${analytics.mcpDiscovery.toolCalls}
Unique IPs: ${analytics.mcpDiscovery.uniqueIps}
Failed: ${analytics.mcpDiscovery.failedCalls}
${(analytics.mcpDiscovery.byTool || []).map((t) => `${t.toolName}: ${t.calls}`).join('\n') || 'No tool calls yet.'}`
  : 'No MCP Discovery calls recorded for this period.'}

VISITORS BY COUNTRY
===================
${analytics.visitorsByCountry.map(c => `${c.country || 'Unknown'}: ${c.visitors} visitors`).join('\n') || 'No country data available yet.'}

BLOG TRAFFIC
============
Total Blog Views: ${analytics.totalBlogPageViews || 0}
Unique Blog Visitors: ${analytics.uniqueBlogVisitors || 0}
${(analytics.topBlogPosts || []).map(b => `${b.page}: ${b.views} views`).join('\n') || 'No blog traffic data available yet.'}
Comments: ${analytics.blogEngagement?.comments || 0}
Likes: ${analytics.blogEngagement?.likes || 0}
Dislikes: ${analytics.blogEngagement?.dislikes || 0}
${(analytics.topCommentedBlogPosts || []).map(c => `${c.slug}: ${c.comments} comments`).join('\n') || 'No blog comments recorded for this period.'}

NEWSLETTER GROWTH
=================
New Subscribers: ${analytics.newsletter?.newSubscribers || 0}
Total Active Subscribers: ${analytics.newsletter?.totalSubscribers || 0}
${(analytics.newsletter?.sources || []).map(s => `${s.source || 'site'}: ${s.count} subscribers`).join('\n') || 'No newsletter signup source data for this period.'}

RECOMMENDATIONS
===============
${recommendations.map(r => `- ${r}`).join('\n')}

---
This is an automated report from Influzer.ai
Generated at ${new Date().toISOString()}
    `,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('Analytics email sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Error sending analytics email:', error);
    throw error;
  }
}

/**
 * Middleware to track page views
 */
function trackPageViews(app) {
  app.use(async (req, res, next) => {
    // Only track GET requests to HTML pages
    // A README badge is an image on someone else's page, not a page view here.
    if (req.method === 'GET' && !req.path.endsWith('/probe/badge') && !req.path.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|eot|map)$/)) {
      try {
        const userId = req.user?.id || req.session?.userId || null;
        const ipAddress = getClientIp(req);
        const userAgent = req.headers['user-agent'];
        const referrer = req.headers['referer'] || req.headers['referrer'];
        const utms = extractUtms(req.query || {});

        // Fire and forget - don't slow down requests
        (async () => {
          try {
            const country = await getCountryFromIP(ipAddress);
            await logPageView(req.path, userId, ipAddress, userAgent, referrer, country, utms);
          } catch {
            // Silently ignore
          }
        })();
      } catch (e) {
        // Silently ignore tracking errors
      }
    }
    next();
  });
}

/**
 * Create middleware to wrap service endpoints with analytics tracking
 */
function trackService(serviceName) {
  return async (req, res, next) => {
    const startTime = Date.now();
    const userId = req.user?.id || req.session?.userId || null;
    const ipAddress = getClientIp(req);

    // Store original end function
    const originalEnd = res.end;
    const originalJson = res.json;

    // Override json to capture response
    res.json = function(data) {
      const duration = Date.now() - startTime;
      const success = res.statusCode >= 200 && res.statusCode < 400;
      const errorMessage = !success && data?.error ? data.error : null;

      // Log the service call (fire and forget)
      logServiceCall(serviceName, userId, ipAddress, success, errorMessage, duration).catch(() => {});

      return originalJson.call(this, data);
    };

    // Override end for non-JSON responses
    res.end = function(chunk, encoding) {
      const duration = Date.now() - startTime;
      const success = res.statusCode >= 200 && res.statusCode < 400;

      // Only log if json wasn't already called
      if (!res._analyticsLogged) {
        res._analyticsLogged = true;
        logServiceCall(serviceName, userId, ipAddress, success, null, duration).catch(() => {});
      }

      return originalEnd.call(this, chunk, encoding);
    };

    next();
  };
}

/**
 * Schedule daily analytics email
 */
let dailyEmailInterval = null;

function scheduleDailyEmail(recipientEmail, hour = 8) {
  // Clear any existing interval
  if (dailyEmailInterval) {
    clearInterval(dailyEmailInterval);
  }

  const checkAndSend = async () => {
    const now = new Date();
    if (now.getHours() === hour && now.getMinutes() === 0) {
      try {
        await sendAnalyticsEmail(recipientEmail, 1);
        console.log('Daily analytics email sent');
      } catch (error) {
        console.error('Failed to send daily analytics email:', error);
      }
    }
  };

  // Check every minute
  dailyEmailInterval = setInterval(checkAndSend, 60 * 1000);

  console.log(`Daily analytics email scheduled for ${hour}:00 to ${recipientEmail}`);
}

/**
 * Initialize analytics service
 */
async function initializeAnalyticsService(app) {
  const db = await getDatabase();

  // Create analytics tables
  await initializeAnalyticsTables(db);
  await ensureMcpDiscoveryAnalyticsTables();

  // Track page views
  trackPageViews(app);

  // API endpoint to manually trigger analytics email (admin only)
  app.post('/api/analytics/send-report', requireAuth, requireAdmin, async (req, res) => {
    try {
      const recipientEmail = process.env.ANALYTICS_EMAIL || process.env.EMAIL_USER;
      if (!recipientEmail) {
        return res.status(400).json({ error: 'No recipient email configured. Set ANALYTICS_EMAIL in .env' });
      }

      const days = parseInt(req.body?.days) || 1;
      await sendAnalyticsEmail(recipientEmail, days);
      res.json({ success: true, message: `Analytics report sent to ${recipientEmail}` });
    } catch (error) {
      res.status(500).json({ error: clientErrorMessage(error, 'Request failed') });
    }
  });

  // API endpoint to get analytics data (admin only)
  app.get('/api/analytics/data', requireAuth, requireAdmin, async (req, res) => {
    try {
      const days = parseInt(req.query?.days) || 1;
      const analytics = await getAnalytics(days);
      const recommendations = generateRecommendations(analytics);
      res.json({ ...analytics, recommendations });
    } catch (error) {
      res.status(500).json({ error: clientErrorMessage(error, 'Request failed') });
    }
  });

  // API endpoint to get blog traffic only (admin only)
  app.get('/api/analytics/blog-posts', requireAuth, requireAdmin, async (req, res) => {
    try {
      const days = parseInt(req.query?.days) || 1;
      const analytics = await getAnalytics(days);
      res.json({
        days,
        totalBlogPageViews: analytics.totalBlogPageViews || 0,
        uniqueBlogVisitors: analytics.uniqueBlogVisitors || 0,
        topBlogPosts: analytics.topBlogPosts || [],
      });
    } catch (error) {
      res.status(500).json({ error: clientErrorMessage(error, 'Request failed') });
    }
  });

  // Schedule daily email if configured
  const analyticsEmail = process.env.ANALYTICS_EMAIL;
  const emailHour = parseInt(process.env.ANALYTICS_EMAIL_HOUR) || 8;

  if (analyticsEmail) {
    scheduleDailyEmail(analyticsEmail, emailHour);
  }

  console.log('Analytics service initialized');
}

module.exports = {
  initializeAnalyticsService,
  fetchGaReport,
  logPageView,
  logServiceCall,
  getAnalytics,
  getTrafficSummary,
  getTrafficOverview,
  extractUtms,
  normalizeUtm,
  sendAnalyticsEmail,
  trackService,
  scheduleDailyEmail,
};
