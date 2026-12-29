'use strict';

/** Check results, drafts and suggestions. Everything here expires by itself. */

const { database, run, get, all } = require('./db');
const { randomId, hash } = require('./tokens');
const { line } = require('./text');

const DAY = 24 * 60 * 60 * 1000;
const CHECK_MS = DAY;
const DRAFT_MS = 7 * DAY;
const SUGGESTION_MS = 30 * DAY;
const MAX_OPEN_PER_LISTING = 10;

const TOPICS = Object.freeze({ address: 'Wrong or changed address', tools: 'Tools are out of date', description: 'Name, description or category', gone: 'It no longer exists', other: 'Something else' });

async function purge(db, now = Date.now()) {
  for (const table of ['checks', 'drafts', 'suggestions']) await run(db, `DELETE FROM submit_flow_${table} WHERE expires_at <= ?`, [now]);
}

/** @param {object} check a result of ours, without any key */
async function saveCheck(check) {
  const db = await database();
  await purge(db);
  const id = randomId(18);
  const json = JSON.stringify(check);
  if (json.length > 500000) throw Object.assign(new Error('Check too large'), { code: 'TOO_LARGE' });
  await run(db, 'INSERT INTO submit_flow_checks (id, created_at, expires_at, check_json) VALUES (?, ?, ?, ?)', [id, Date.now(), Date.now() + CHECK_MS, json]);
  return id;
}

async function readCheck(id) {
  if (!/^[\da-f]{36}$/.test(String(id || ''))) return null;
  const row = await get(await database(), 'SELECT * FROM submit_flow_checks WHERE id = ? AND expires_at > ?', [id, Date.now()]);
  return row ? { ...JSON.parse(row.check_json), scanId: row.scan_id || null } : null;
}

async function setScan(id, scanId) {
  await run(await database(), 'UPDATE submit_flow_checks SET scan_id = ? WHERE id = ?', [scanId, id]);
}

/** @returns {Promise<string>} the token for the link. Only its hash is stored. */
async function saveDraft({ email, visitor, draft }) {
  const db = await database();
  await purge(db);
  const token = randomId(32);
  // One draft for each address: a new one replaces the old one.
  await run(db, 'DELETE FROM submit_flow_drafts WHERE email_hash = ?', [hash(email)]);
  await run(db, 'INSERT INTO submit_flow_drafts (token_hash, email_hash, visitor, created_at, expires_at, draft_json) VALUES (?, ?, ?, ?, ?, ?)', [hash(token), hash(email), visitor || null, Date.now(), Date.now() + DRAFT_MS, JSON.stringify(draft)]);
  return token;
}

async function readDraft(token) {
  if (!/^[\da-f]{64}$/.test(String(token || ''))) return null;
  const row = await get(await database(), 'SELECT visitor, draft_json FROM submit_flow_drafts WHERE token_hash = ? AND expires_at > ?', [hash(token), Date.now()]);
  return row ? { visitor: row.visitor, draft: JSON.parse(row.draft_json) } : null;
}

async function deleteDraft(token) {
  await run(await database(), 'DELETE FROM submit_flow_drafts WHERE token_hash = ?', [hash(token)]);
}

/** The same remark again only raises its count. A listing keeps a few open remarks, so the queue stays short. */
async function addSuggestion({ kind, slug, topic, note }) {
  const db = await database();
  await purge(db);
  const text = line(note, 500);
  const same = hash(text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim());
  const { changes } = await run(db, 'UPDATE submit_flow_suggestions SET times = times + 1 WHERE kind = ? AND slug = ? AND topic = ? AND note_hash = ?', [kind, slug, topic, same]);
  if (changes) return;
  const { n } = await get(db, "SELECT COUNT(*) AS n FROM submit_flow_suggestions WHERE kind = ? AND slug = ? AND status = 'open'", [kind, slug]);
  if (n >= MAX_OPEN_PER_LISTING) return;
  await run(db, 'INSERT INTO submit_flow_suggestions (kind, slug, topic, note, note_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [kind, slug, topic, text, same, Date.now(), Date.now() + SUGGESTION_MS]);
}

/** Open suggestions, grouped by listing, the most reported first. */
async function listSuggestions() {
  const db = await database();
  await purge(db);
  const rows = await all(db, "SELECT * FROM submit_flow_suggestions WHERE status = 'open' ORDER BY created_at");
  const groups = new Map();
  for (const row of rows) {
    const id = `${row.kind}|${row.slug}`;
    const group = groups.get(id) || { kind: row.kind, slug: row.slug, times: 0, notes: [] };
    group.times += row.times;
    group.notes.push({ topic: TOPICS[row.topic] || row.topic, note: row.note, times: row.times, at: new Date(row.created_at).toISOString().slice(0, 10), expires: new Date(row.expires_at).toISOString().slice(0, 10) });
    groups.set(id, group);
  }
  return [...groups.values()].sort((a, b) => b.times - a.times);
}

async function closeSuggestions({ kind, slug }) {
  await run(await database(), "UPDATE submit_flow_suggestions SET status = 'closed' WHERE kind = ? AND slug = ?", [kind, slug]);
}

module.exports = { saveCheck, readCheck, setScan, saveDraft, readDraft, deleteDraft, addSuggestion, listSuggestions, closeSuggestions, purge, TOPICS };
