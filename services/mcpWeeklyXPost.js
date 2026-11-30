'use strict';

const fs = require('fs');
const path = require('path');
const { getDatabase } = require('../database');
const { findMcpServerBySlug } = require('./mcpDirectoryService');
const { slugFromMcpPage, weekKey } = require('./mcpListingTrafficService');
const { createXPost, xCredentialsFromEnv } = require('./xApi');

const HANDLES_PATH = path.join(__dirname, '..', 'data', 'mcp-x-handles.json');
const PUBLIC_BASE_URL = 'https://www.influzer.ai';
const OWN_LISTING_SLUGS = new Set(['influzer-mcp-discovery']);
const DEFAULT_REPLY_LIMIT = 6;
const MIN_REPLIES = 3;

const HUMAN_SQL = `NOT (
  IFNULL(user_agent,'') LIKE '%bot%'
  OR IFNULL(user_agent,'') LIKE '%Bot%'
  OR IFNULL(user_agent,'') LIKE '%spider%'
  OR IFNULL(user_agent,'') LIKE '%crawler%'
  OR IFNULL(user_agent,'') LIKE '%Headless%'
  OR IFNULL(user_agent,'') LIKE '%python-requests%'
  OR IFNULL(user_agent,'') LIKE '%curl/%'
  OR IFNULL(user_agent,'') LIKE '%wget%'
  OR IFNULL(user_agent,'') LIKE '%Go-http-client%'
)`;

function dbAll(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || [])));
  });
}

function dbGet(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row || null)));
  });
}

function dbRun(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.db.run(sql, params, function onRun(err) {
      if (err) reject(err);
      else resolve({ changes: this.changes });
    });
  });
}

function sinceIso(days = 7) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000)
    .toISOString()
    .replace('T', ' ')
    .slice(0, 19);
}

function formatCount(value) {
  return Number(value || 0).toLocaleString('en-US');
}

function xWeightedLength(text) {
  return String(text || '').replace(/https?:\/\/\S+/g, 'x'.repeat(23)).length;
}

function isWeeklyXSlot(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome',
    weekday: 'short',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const weekday = parts.find((part) => part.type === 'weekday')?.value;
  const hour = parts.find((part) => part.type === 'hour')?.value;
  return weekday === 'Mon' && hour === '09';
}

function loadXHandles(filePath = HANDLES_PATH) {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const source = raw.handles && typeof raw.handles === 'object' ? raw.handles : {};
  const handles = {};
  for (const [slug, username] of Object.entries(source)) {
    const name = String(username || '').trim().replace(/^@/, '');
    if (!/^[A-Za-z0-9_]{1,15}$/.test(name)) continue;
    handles[String(slug).trim().toLowerCase()] = name;
  }
  return handles;
}

function clipName(name) {
  const text = String(name || 'This listing').replace(/\s+/g, ' ').trim();
  if (text.length <= 80) return text;
  return `${text.slice(0, 77)}...`;
}

function leadFor(listing, handle) {
  if (!handle) return clipName(listing.name);
  const compact = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const handleKey = compact(handle);
  const nameKey = compact(listing.name);
  if (nameKey.includes(handleKey) || handleKey.includes(nameKey.slice(0, Math.min(8, nameKey.length)))) {
    return `@${handle}`;
  }
  return `@${handle} ${listing.name}`;
}

function replySentence(rank, lead) {
  if (rank === 1) return `${lead} had the most people open its MCP listing on Influzer this week.`;
  if (rank === 2) return `${lead} was right behind it.`;
  if (rank === 3) return `${lead} was third this week.`;
  return `${lead} was one of the MCP listings people opened most on Influzer this week.`;
}

function listingUrl(baseUrl, slug) {
  return `${baseUrl}/mcp/${encodeURIComponent(slug)}`;
}

function buildWeeklyXThread({ listingsWithHumans, top, handles = {}, baseUrl = PUBLIC_BASE_URL } = {}) {
  const base = String(baseUrl || PUBLIC_BASE_URL).replace(/\/$/, '');
  const main = [
    `${formatCount(listingsWithHumans)} MCP listings on Influzer had at least one human visit this past week. The traffic is spread across the catalog. The busiest listings are in the replies.`,
    '',
    `${base}/mcp`,
  ].join('\n');
  const replies = (top || []).map((listing, index) => {
    const rank = index + 1;
    const handle = handles[listing.slug] || null;
    const text = [replySentence(rank, leadFor(listing, handle)), '', listingUrl(base, listing.slug)].join('\n');
    return { slug: listing.slug, handle, text };
  });
  const texts = [main, ...replies.map((reply) => reply.text)];
  const tooLong = texts.filter((text) => xWeightedLength(text) > 280);
  return { main, replies, texts, tooLong };
}

async function ensureWeeklyXTable(db) {
  await dbRun(
    db,
    `CREATE TABLE IF NOT EXISTS mcp_weekly_x_posts (
      week_key TEXT PRIMARY KEY,
      root_post_id TEXT,
      status TEXT NOT NULL,
      payload TEXT NOT NULL,
      posted_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
  );
}

async function loadHumanListingRows({ days = 7 } = {}) {
  const db = await getDatabase();
  const since = sinceIso(days);
  const rows = await dbAll(
    db,
    `SELECT page,
            SUM(CASE WHEN ${HUMAN_SQL} THEN 1 ELSE 0 END) AS human_views,
            COUNT(DISTINCT CASE WHEN ${HUMAN_SQL} THEN ip_address END) AS human_visitors
     FROM page_views
     WHERE created_at > ?
       AND page LIKE '/mcp/%'
       AND page NOT LIKE '/mcp/%/%'
     GROUP BY page`,
    [since],
  );
  const bySlug = new Map();
  for (const row of rows) {
    const slug = slugFromMcpPage(row.page);
    if (!slug) continue;
    const visitors = Number(row.human_visitors) || 0;
    const views = Number(row.human_views) || 0;
    if (visitors < 1) continue;
    const current = bySlug.get(slug) || { slug, humanVisitors: 0, humanViews: 0 };
    current.humanVisitors += visitors;
    current.humanViews += views;
    bySlug.set(slug, current);
  }
  return [...bySlug.values()];
}

function selectWeeklyXListings(rows, { limit = DEFAULT_REPLY_LIMIT } = {}) {
  const listingsWithHumans = rows.length;
  const top = [];
  const ranked = [...rows].sort(
    (a, b) => b.humanVisitors - a.humanVisitors || b.humanViews - a.humanViews || a.slug.localeCompare(b.slug),
  );
  for (const row of ranked) {
    if (OWN_LISTING_SLUGS.has(row.slug)) continue;
    const server = findMcpServerBySlug(row.slug);
    if (!server || server.hidden) continue;
    top.push({
      slug: row.slug,
      name: server.name,
      humanVisitors: row.humanVisitors,
      humanViews: row.humanViews,
    });
    if (top.length >= limit) break;
  }
  return { listingsWithHumans, top };
}

async function readWeeklyXPost(db, week) {
  return dbGet(db, 'SELECT week_key, root_post_id, status, payload FROM mcp_weekly_x_posts WHERE week_key = ?', [
    week,
  ]);
}

async function saveWeeklyXPost(db, { week, rootPostId, status, payload }) {
  await dbRun(
    db,
    `INSERT INTO mcp_weekly_x_posts (week_key, root_post_id, status, payload, posted_at)
     VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(week_key) DO UPDATE SET
       root_post_id = excluded.root_post_id,
       status = excluded.status,
       payload = excluded.payload,
       posted_at = CURRENT_TIMESTAMP`,
    [week, rootPostId || null, status, JSON.stringify(payload)],
  );
}

async function publishWeeklyXPost({
  days = 7,
  limit = DEFAULT_REPLY_LIMIT,
  dryRun = true,
  force = false,
  baseUrl = PUBLIC_BASE_URL,
  handles = null,
  postImpl = createXPost,
} = {}) {
  const db = await getDatabase();
  await ensureWeeklyXTable(db);
  const week = weekKey();
  const existing = force ? null : await readWeeklyXPost(db, week);
  let payload = existing ? JSON.parse(existing.payload) : null;
  if (!payload) {
    const rows = await loadHumanListingRows({ days });
    const selected = selectWeeklyXListings(rows, { limit });
    if (selected.top.length < MIN_REPLIES) {
      return {
        week,
        status: 'skipped-thin',
        listingsWithHumans: selected.listingsWithHumans,
        top: selected.top,
      };
    }
    const thread = buildWeeklyXThread({
      listingsWithHumans: selected.listingsWithHumans,
      top: selected.top,
      handles: handles || loadXHandles(),
      baseUrl,
    });
    if (thread.tooLong.length) {
      return { week, status: 'skipped-too-long', texts: thread.texts };
    }
    payload = {
      week,
      listingsWithHumans: selected.listingsWithHumans,
      top: selected.top,
      texts: thread.texts,
      ids: [],
    };
  }

  if (dryRun) {
    return {
      week,
      status: existing?.status === 'posted' ? 'skipped-already-posted' : 'dry-run',
      listingsWithHumans: payload.listingsWithHumans,
      top: payload.top,
      texts: payload.texts,
      rootPostId: existing?.root_post_id || null,
    };
  }

  if (existing?.status === 'posted' && (payload.ids || []).length >= payload.texts.length) {
    return { week, status: 'skipped-already-posted', rootPostId: existing.root_post_id, texts: payload.texts };
  }
  if (!xCredentialsFromEnv()) {
    return { week, status: 'skipped-unconfigured', texts: payload.texts, top: payload.top };
  }

  const ids = Array.isArray(payload.ids) ? payload.ids.slice() : [];
  if (!ids[0]) {
    const root = await postImpl({ text: payload.texts[0] });
    ids[0] = root.id;
    payload.ids = ids;
    await saveWeeklyXPost(db, { week, rootPostId: ids[0], status: 'partial', payload });
  }
  for (let index = 1; index < payload.texts.length; index += 1) {
    if (ids[index]) continue;
    const reply = await postImpl({ text: payload.texts[index], replyTo: ids[0] });
    ids[index] = reply.id;
    payload.ids = ids;
    const done = ids.filter(Boolean).length >= payload.texts.length;
    await saveWeeklyXPost(db, {
      week,
      rootPostId: ids[0],
      status: done ? 'posted' : 'partial',
      payload,
    });
  }
  return { week, status: 'posted', rootPostId: ids[0], ids, texts: payload.texts };
}

module.exports = {
  PUBLIC_BASE_URL,
  OWN_LISTING_SLUGS,
  DEFAULT_REPLY_LIMIT,
  formatCount,
  xWeightedLength,
  isWeeklyXSlot,
  loadXHandles,
  leadFor,
  buildWeeklyXThread,
  selectWeeklyXListings,
  loadHumanListingRows,
  publishWeeklyXPost,
  ensureWeeklyXTable,
};
