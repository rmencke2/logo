'use strict';

/**
 * The A/B test of the submit pages. A is the current page, B the new flow.
 * It is off by default. While it is off nobody gets B, no cookie is set and nothing is counted.
 */

const { database, run, get, all } = require('./db');
const { sign, verify, randomId } = require('./tokens');
const { classifyUserAgent } = require('../trafficAudience');

const COOKIE = 'submit_ab';
const COOKIE_MS = 90 * 24 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const MIN_DAYS = 42;
const KEEP_DAYS = 400;
const EVENTS = new Set(['submit_view', 'submit_check_started', 'submit_check_result', 'submit_step2_view', 'submit_completed', 'submit_error', 'submission_approved', 'submission_rejected']);
const WORD = /^[a-z\d_]{1,40}$/;

let state = null; // { on, startedAt }

async function loadState() {
  if (state) return state;
  const db = await database();
  const rows = await all(db, 'SELECT name, value FROM submit_flow_settings');
  const values = Object.fromEntries(rows.map((row) => [row.name, row.value]));
  state = { on: values.on === '1', startedAt: values.started_at || null };
  return state;
}

/** Takes effect with the next page view. */
async function setOn(on, by = '') {
  const db = await database();
  const now = new Date().toISOString();
  const put = (name, value) => run(db, `INSERT INTO submit_flow_settings (name, value, changed_at, changed_by) VALUES (?, ?, ?, ?)
    ON CONFLICT(name) DO UPDATE SET value = excluded.value, changed_at = excluded.changed_at, changed_by = excluded.changed_by`, [name, value, now, by]);
  if (!on && state) state = { ...state, on: false }; // back to A first, also when the database has a problem
  await put('on', on ? '1' : '0');
  if (on) await run(db, 'INSERT OR IGNORE INTO submit_flow_settings (name, value, changed_at, changed_by) VALUES (?, ?, ?, ?)', ['started_at', now, now, by]);
  state = null;
  return loadState();
}

function readCookie(req) {
  const found = String(req.headers.cookie || '').split(/;\s*/).find((part) => part.startsWith(`${COOKIE}=`));
  if (!found) return null;
  let value = found.slice(COOKIE.length + 1);
  try { value = decodeURIComponent(value); } catch { return null; }
  const values = verify(value, 'visitor');
  return values && ['a', 'b'].includes(values.variant) ? { variant: values.variant, visitor: values.visitor || null, qa: Boolean(values.qa) } : null;
}

function writeCookie(res, { variant, visitor, qa }) {
  res.cookie(COOKIE, sign({ kind: 'visitor', variant, ...(qa ? { qa: 1 } : { visitor }) }, COOKIE_MS), {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', ...(qa ? {} : { maxAge: COOKIE_MS }),
  });
}

const isBot = (req) => classifyUserAgent(req.headers['user-agent']) !== 'humans';
const isPrefetch = (req) => /prefetch|prerender/i.test(`${req.headers['sec-purpose'] || ''} ${req.headers.purpose || ''} ${req.headers['x-moz'] || ''}`);

/**
 * Which page this request gets.
 * @param {{ staff?: boolean, random?: () => number }} [options]
 * @returns {Promise<{ variant: 'a'|'b', visitor: string|null, counted: boolean, touched: boolean }>} touched: the answer depends on the visitor
 */
async function assign(req, res, { staff = false, random = () => require('node:crypto').randomInt(2) } = {}) {
  const plain = { variant: 'a', visitor: null, counted: false, touched: false };
  const { on } = await loadState();
  const wanted = String(req.query?.submit_variant || '').toLowerCase();
  if (!on && !staff) return plain;
  if (isBot(req)) return plain;
  if (['a', 'b'].includes(wanted)) {
    writeCookie(res, { variant: wanted, qa: true });
    return { variant: wanted, visitor: null, counted: false, touched: true, qa: true };
  }
  const known = readCookie(req);
  if (known?.qa) return { variant: known.variant, visitor: null, counted: false, touched: true, qa: true };
  if (staff || !on) return { ...plain, touched: true };
  if (known?.visitor) return { variant: known.variant, visitor: known.visitor, counted: true, touched: true };
  if (isPrefetch(req) || req.method !== 'GET') return { ...plain, touched: true };
  const fresh = { variant: random() ? 'b' : 'a', visitor: randomId() };
  writeCookie(res, fresh);
  return { ...fresh, counted: true, touched: true };
}

/** Counts one event. Only fixed words are stored, so nothing a person typed can end up here. Never throws. While the test is off only decisions count. */
async function track(event, { variant, visitor, entry = null, type = null, outcome = null, label = null }) {
  if (!EVENTS.has(event) || !['a', 'b'].includes(variant) || !visitor) return;
  const word = (value) => (WORD.test(String(value || '')) ? value : null);
  try {
    if (!event.startsWith('submission_') && !(await loadState()).on) return;
    await run(await database(), 'INSERT INTO submit_flow_events (at, variant, visitor, event, entry, type, outcome, label) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [new Date().toISOString(), variant, visitor, event, word(entry), word(type), word(outcome), word(label)]);
  } catch (err) { console.error('submit test event not counted:', err.code || err.name); }
}

/** @returns {Promise<string|null>} the reference stored earlier for the same key: a second click or a retry */
async function earlierSubmission(submissionKey) {
  if (!submissionKey) return null;
  return (await get(await database(), 'SELECT reference FROM submit_flow_submissions WHERE submission_key = ?', [submissionKey]))?.reference || null;
}

/** @param {{ listed?: boolean }} submission listed: it was in the directory already, so its approval adds nothing new */
async function rememberSubmission({ listed = false, reference, submissionKey = null, variant, visitor, type, label = null, newsletter = false }) {
  await run(await database(), 'INSERT OR IGNORE INTO submit_flow_submissions (reference, submission_key, variant, visitor, type, label, newsletter, listed, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [reference, submissionKey, variant, (await loadState()).on ? visitor || null : null, type, label, newsletter ? 1 : 0, listed ? 1 : 0, new Date().toISOString()]);
}

/** Called when a reviewer opens a submission. The time until the decision is the review time. */
async function reviewOpened(reference) {
  try { await run(await database(), 'UPDATE submit_flow_submissions SET review_opened_at = ? WHERE reference = ? AND decision IS NULL', [new Date().toISOString(), reference]); } catch { /* a missing number must not stop a review */ }
}

/** Called for every decision in the review queue. Only the first one counts. */
async function recordDecision(reference, status) {
  const decision = { approved: 'approved', dismissed: 'rejected' }[status];
  if (!decision) return;
  try {
    const db = await database();
    const row = await get(db, 'SELECT * FROM submit_flow_submissions WHERE reference = ?', [reference]);
    if (!row || row.decision) return;
    const now = new Date();
    const opened = Date.parse(row.review_opened_at || '');
    const seconds = Number.isNaN(opened) ? null : Math.min(1800, Math.round((now - opened) / 1000));
    const { changes } = await run(db, 'UPDATE submit_flow_submissions SET decision = ?, decided_at = ?, review_seconds = ? WHERE reference = ? AND decision IS NULL', [decision, now.toISOString(), seconds, reference]);
    if (changes) await track(`submission_${decision}`, { variant: row.variant, visitor: row.visitor, type: row.type, label: row.label });
  } catch (err) { console.error('submit test decision not counted:', err.code || err.name); }
}

/** The form of variant A publishes a WebMCP site by itself when its scan finds tools. That is its approval. */
async function syncScans(db) {
  const open = await all(db, "SELECT reference FROM submit_flow_submissions WHERE reference LIKE 'scan-%' AND decision IS NULL");
  if (!open.length) return;
  for (const { reference } of open) {
    const scan = await get(db, 'SELECT status, published FROM webmcp_scans WHERE id = ?', [reference.replace(/^scan-/, '')]).catch(() => null);
    if (['completed', 'failed'].includes(scan?.status)) await recordDecision(reference, scan.published ? 'approved' : 'dismissed');
  }
}

/** Two-sided p-value of a chi-square test with one degree of freedom */
function chiSquareP(x) {
  const z = Math.sqrt(x / 2);
  const t = 1 / (1 + 0.3275911 * z);
  return Math.min(1, Math.max(0, (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z)));
}

function splitHealth(a, b) {
  const total = a + b;
  if (total < 100) return { status: 'early', p: null };
  const p = chiSquareP(((a - total / 2) ** 2 + (b - total / 2) ** 2) / (total / 2));
  return { status: p < 0.001 ? 'drift' : 'ok', p };
}

/** Difference of two shares with a 95% interval (Newcombe, from Wilson intervals). Null when there is nothing to compare. */
function difference(a, b) {
  if (!a.n || !b.n) return null;
  const wilson = ({ x, n }) => {
    const z = 1.96;
    const p = x / n;
    const mid = (p + z * z / (2 * n)) / (1 + z * z / n);
    const half = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / (1 + z * z / n);
    return { p, low: Math.max(0, mid - half), high: Math.min(1, mid + half) };
  };
  const [wa, wb] = [wilson(a), wilson(b)];
  const d = wb.p - wa.p;
  return { value: d, low: d - Math.sqrt((wb.p - wb.low) ** 2 + (wa.high - wa.p) ** 2), high: d + Math.sqrt((wb.high - wb.p) ** 2 + (wa.p - wa.low) ** 2) };
}

const median = (values) => { const sorted = [...values].sort((x, y) => x - y); return sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : null; };

async function report({ now = Date.now() } = {}) {
  const db = await database();
  await syncScans(db);
  await run(db, 'DELETE FROM submit_flow_events WHERE at < ?', [new Date(now - KEEP_DAYS * DAY).toISOString()]);
  const settings = await loadState();
  const since = settings.startedAt || '9999';
  const visitors = await all(db, "SELECT variant, visitor, MIN(at) AS first, entry FROM submit_flow_events WHERE event = 'submit_view' AND at >= ? GROUP BY variant, visitor", [since]);
  const events = await all(db, 'SELECT variant, visitor, event, type, outcome, label, at FROM submit_flow_events WHERE at >= ?', [since]);
  const submissions = await all(db, 'SELECT * FROM submit_flow_submissions WHERE visitor IS NOT NULL AND created_at >= ?', [since]);
  const both = visitors.length - new Set(visitors.map((row) => row.visitor)).size;
  /** One variant, for everyone or for those who first came to one of the two pages */
  const arm = (variant, entry) => {
    const people = visitors.filter((row) => row.variant === variant && (!entry || row.entry === entry));
    const ids = new Set(people.map((row) => row.visitor));
    const mine = events.filter((row) => row.variant === variant && ids.has(row.visitor));
    const sent = submissions.filter((row) => row.variant === variant && ids.has(row.visitor));
    const decided = sent.filter((row) => row.decision);
    const distinct = (rows) => new Set(rows.map((row) => row.visitor)).size;
    const count = (event, extra = () => true) => distinct(mine.filter((row) => row.event === event && extra(row)));
    const tally = (values) => Object.entries(values.reduce((sum, value) => ({ ...sum, [value]: (sum[value] || 0) + 1 }), {})).sort((x, y) => y[1] - x[1]);
    // B sends the owner of a listed server to that listing. A lets them submit it again. Neither adds a listing, so neither counts.
    const fresh = sent.filter((row) => !row.listed);
    return {
      visitors: people.length, checked: count('submit_check_started'), step2: count('submit_step2_view'), errors: count('submit_error'),
      completed: distinct(fresh), approved: distinct(fresh.filter((row) => row.decision === 'approved')),
      alreadyListed: new Set([...sent.filter((row) => row.listed), ...mine.filter((row) => row.outcome === 'already_listed')].map((row) => row.visitor)).size,
      submissions: sent.length, decided: decided.length, approvedSubmissions: decided.filter((row) => row.decision === 'approved').length, waiting: sent.length - decided.length,
      newsletter: distinct(sent.filter((row) => row.newsletter)), reviewSeconds: median(decided.map((row) => row.review_seconds).filter((value) => value !== null)),
      types: [...new Set(sent.map((row) => row.type))].sort().map((type) => ({ type, submissions: sent.filter((row) => row.type === type).length, approved: sent.filter((row) => row.type === type && row.decision === 'approved').length, rejected: sent.filter((row) => row.type === type && row.decision === 'rejected').length })),
      labels: tally(sent.map((row) => row.label || 'none')),
      outcomes: tally(mine.filter((row) => row.event === 'submit_check_result').map((row) => `${row.type}: ${row.outcome}`)),
      errorKinds: tally(mine.filter((row) => row.event === 'submit_error').map((row) => row.outcome || 'other')),
    };
  };
  const compare = (x, y, field) => difference({ x: x[field], n: x.visitors }, { x: y[field], n: y.visitors });
  const pair = (entry) => { const [x, y] = [arm('a', entry), arm('b', entry)]; return { a: x, b: y, compare: { completed: compare(x, y, 'completed'), approved: compare(x, y, 'approved') } }; };
  const start = settings.startedAt ? Date.parse(settings.startedAt) : null;
  const days = start ? Math.floor((now - start) / DAY) : 0;
  const weeks = start ? Array.from({ length: Math.floor(days / 7) + 1 }, (unused, i) => {
    const [from, to] = [new Date(start + i * 7 * DAY).toISOString(), new Date(start + (i + 1) * 7 * DAY).toISOString()];
    const within = (at) => at >= from && at < to;
    const count = (variant) => new Set(submissions.filter((row) => row.variant === variant && !row.listed && within(row.created_at)).map((row) => row.visitor)).size;
    return { week: i + 1, from: from.slice(0, 10), a: { visitors: visitors.filter((row) => row.variant === 'a' && within(row.first)).length, completed: count('a') }, b: { visitors: visitors.filter((row) => row.variant === 'b' && within(row.first)).length, completed: count('b') } };
  }) : [];
  const { a, b } = pair(null);
  return {
    on: settings.on, startedAt: settings.startedAt, days, minDays: MIN_DAYS, endDate: start ? new Date(start + MIN_DAYS * DAY).toISOString().slice(0, 10) : null, readable: days >= MIN_DAYS,
    arms: { a, b }, mcp: pair('mcp'), webmcp: pair('webmcp'), weeks, split: splitHealth(a.visitors, b.visitors), both,
  };
}

module.exports = {
  assign, readCookie, track, setOn, loadState, report, earlierSubmission, rememberSubmission, reviewOpened, recordDecision, splitHealth, difference, isBot,
  COOKIE, MIN_DAYS, resetState: () => { state = null; },
};
