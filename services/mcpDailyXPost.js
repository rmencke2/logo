'use strict';

const fs = require('fs');
const path = require('path');
const { getDatabase } = require('../database');
const { createXPost, xCredentialsFromEnv } = require('./xApi');
const { loadXHandles, xWeightedLength, PUBLIC_BASE_URL } = require('./mcpWeeklyXPost');

const MANUAL_PATH = path.join(__dirname, '..', 'data', 'mcp-servers-manual.json');
const SKIP_SLUGS = new Set(['influzer-mcp-discovery']);
const HASHTAG = '#MCP';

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

function dbRun(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.db.run(sql, params, function onRun(err) {
      if (err) reject(err);
      else resolve({ changes: this.changes });
    });
  });
}

function romeParts(date = new Date()) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
}

function romeDayKey(date = new Date()) {
  const parts = romeParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

function isDailyXSlot(date = new Date()) {
  const hour = romeParts(date).find((part) => part.type === 'hour')?.value;
  return hour === '15';
}

function clipSentence(description) {
  const text = String(description || '').replace(/\s+/g, ' ').trim();
  const sentence = text.split(/(?<=[.!?])\s/)[0] || text;
  if (sentence.length <= 180) return sentence;
  return `${sentence.slice(0, 177).trim()}...`;
}

function eligibleManualServers(servers) {
  return (servers || []).filter((server) => {
    if (!server || server.hidden) return false;
    const slug = String(server.slug || '').trim().toLowerCase();
    const name = String(server.name || '').trim();
    const description = String(server.description || '').trim();
    if (!slug || !name || description.length < 40) return false;
    if (SKIP_SLUGS.has(slug)) return false;
    return true;
  }).map((server) => ({
    slug: String(server.slug).trim().toLowerCase(),
    name: String(server.name).trim(),
    description: String(server.description).trim(),
    category: server.category || '',
  }));
}

function loadManualServers(filePath = MANUAL_PATH) {
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  return eligibleManualServers(Array.isArray(data.servers) ? data.servers : []);
}

function hashDay(dayKey) {
  let hash = 0;
  for (const char of String(dayKey || '')) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  return hash;
}

function pickDailyListing(servers, history, dayKey) {
  const pool = eligibleManualServers(servers);
  if (!pool.length) return null;
  const lastDay = new Map();
  for (const row of history || []) {
    const slug = String(row.slug || '').toLowerCase();
    const day = String(row.day_key || '');
    if (!slug || !day) continue;
    if (!lastDay.has(slug) || day > lastDay.get(slug)) lastDay.set(slug, day);
  }
  const fresh = pool.filter((server) => !lastDay.has(server.slug));
  if (fresh.length) {
    const ordered = [...fresh].sort((a, b) => a.slug.localeCompare(b.slug));
    return ordered[hashDay(dayKey) % ordered.length];
  }
  return [...pool].sort(
    (a, b) => lastDay.get(a.slug).localeCompare(lastDay.get(b.slug)) || a.slug.localeCompare(b.slug),
  )[0];
}

function listingUrl(baseUrl, slug) {
  return `${String(baseUrl || PUBLIC_BASE_URL).replace(/\/$/, '')}/mcp/${encodeURIComponent(slug)}`;
}

function buildDailyXPost(listing, baseUrl = PUBLIC_BASE_URL) {
  const url = listingUrl(baseUrl, listing.slug);
  const sentence = clipSentence(listing.description);
  let text = `${listing.name} is on Influzer. ${sentence}\n\n${url}\n\n${HASHTAG}`;
  if (xWeightedLength(text) > 280) {
    text = `${listing.name} is on Influzer.\n\n${url}\n\n${HASHTAG}`;
  }
  return { text, url };
}

function buildDailyComment(listing, handle) {
  const name = listing.name;
  if (handle) return `@${handle} ${name} is listed on Influzer with its tools and setup.`;
  return `${name} is listed on Influzer with its tools and setup.`;
}

function postStatusUrl(postId) {
  return `https://x.com/i/web/status/${postId}`;
}

async function ensureDailyXTable(db) {
  await dbRun(
    db,
    `CREATE TABLE IF NOT EXISTS mcp_daily_x_posts (
      day_key TEXT PRIMARY KEY,
      slug TEXT NOT NULL,
      post_id TEXT,
      post_url TEXT,
      comment_text TEXT,
      status TEXT NOT NULL,
      emailed INTEGER DEFAULT 0,
      posted_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
  );
}

async function readDailyPost(db, dayKey) {
  return dbGet(db, 'SELECT * FROM mcp_daily_x_posts WHERE day_key = ?', [dayKey]);
}

async function saveDailyPost(db, row) {
  await dbRun(
    db,
    `INSERT INTO mcp_daily_x_posts
      (day_key, slug, post_id, post_url, comment_text, status, emailed, posted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(day_key) DO UPDATE SET
       slug = excluded.slug,
       post_id = excluded.post_id,
       post_url = excluded.post_url,
       comment_text = excluded.comment_text,
       status = excluded.status,
       emailed = excluded.emailed,
       posted_at = CURRENT_TIMESTAMP`,
    [row.dayKey, row.slug, row.postId || null, row.postUrl || null, row.commentText || '', row.status, row.emailed ? 1 : 0],
  );
}

async function recentHistory(db) {
  return dbAll(db, 'SELECT day_key, slug FROM mcp_daily_x_posts WHERE status = ?', ['posted']);
}

async function sendDailyNotice({ to, listing, postUrl, commentText }) {
  const { deliverEmail, getFromAddress, isEmailConfigured } = require('../emailService');
  if (!isEmailConfigured()) return { emailed: false, reason: 'email-not-configured' };
  const subject = `Influzer post is up: ${listing.name}`;
  const text = [
    `${listing.name} was posted.`,
    '',
    postUrl,
    '',
    'Comment to paste when you want:',
    commentText,
  ].join('\n');
  const html = `<p><a href="${postUrl}">${listing.name} is up on X</a></p><p>Comment to paste when you want:</p><p>${commentText.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`;
  const info = await deliverEmail({
    from: getFromAddress(),
    to,
    subject,
    text,
    html,
  });
  return { emailed: true, messageId: info.messageId };
}

async function publishDailyXPost({
  dryRun = true,
  force = false,
  baseUrl = PUBLIC_BASE_URL,
  notifyEmail = process.env.X_POST_NOTIFY_EMAIL || 'mencke@gmail.com',
  postImpl = createXPost,
  now = new Date(),
} = {}) {
  const db = await getDatabase();
  await ensureDailyXTable(db);
  const dayKey = romeDayKey(now);
  const existing = force ? null : await readDailyPost(db, dayKey);
  if (existing && existing.status === 'posted') {
    return {
      dayKey,
      status: 'skipped-already-posted',
      slug: existing.slug,
      postUrl: existing.post_url,
      commentText: existing.comment_text,
    };
  }

  const listing = pickDailyListing(loadManualServers(), await recentHistory(db), dayKey);
  if (!listing) return { dayKey, status: 'skipped-none' };
  const handles = loadXHandles();
  const post = buildDailyXPost(listing, baseUrl);
  const commentText = buildDailyComment(listing, handles[listing.slug] || null);
  if (xWeightedLength(post.text) > 280) {
    return { dayKey, status: 'skipped-too-long', slug: listing.slug, text: post.text };
  }
  if (dryRun) {
    return { dayKey, status: 'dry-run', slug: listing.slug, text: post.text, commentText, url: post.url };
  }
  if (!xCredentialsFromEnv()) {
    return { dayKey, status: 'skipped-unconfigured', slug: listing.slug, text: post.text, commentText };
  }

  const created = await postImpl({ text: post.text });
  const postUrl = postStatusUrl(created.id);
  await saveDailyPost(db, {
    dayKey,
    slug: listing.slug,
    postId: created.id,
    postUrl,
    commentText,
    status: 'posted',
    emailed: false,
  });
  let emailed = false;
  try {
    const notice = await sendDailyNotice({ to: notifyEmail, listing, postUrl, commentText });
    emailed = Boolean(notice.emailed);
    if (emailed) {
      await saveDailyPost(db, {
        dayKey,
        slug: listing.slug,
        postId: created.id,
        postUrl,
        commentText,
        status: 'posted',
        emailed: true,
      });
    }
  } catch (error) {
    console.error('Daily X notice failed:', error.message || error);
  }
  return { dayKey, status: 'posted', slug: listing.slug, postId: created.id, postUrl, commentText, emailed };
}

module.exports = {
  HASHTAG,
  romeDayKey,
  isDailyXSlot,
  eligibleManualServers,
  pickDailyListing,
  buildDailyXPost,
  buildDailyComment,
  postStatusUrl,
  publishDailyXPost,
};
