'use strict';

/**
 * The A/B test of the English homepage. A is the page as it was, B the simpler one.
 *
 *   off     everyone gets A. No cookie, no script, nothing is counted. This is the default.
 *   count   everyone gets A and real browsers are counted. It gives today's rate, so that the test gets the right length.
 *   test    half of the visitors get B.
 *
 * A visitor counts only when their browser ran the page's script, because many bots call themselves Chrome.
 * The cookie belongs to one run. A new run draws again, so people counted before the test are split too.
 */

const { database, run, get, all } = require('./db');
const { sign, verify, randomId } = require('../submitFlow/tokens');
const submitTest = require('../submitFlow/experiment');
const { classifyUserAgent } = require('../trafficAudience');

const COOKIE = 'home_ab';
const DAY = 24 * 60 * 60 * 1000;
const COOKIE_MS = 90 * DAY;
const KEEP_DAYS = 400;
const MIN_DAYS = 14;
const BASELINE_DAYS = 7;
/** The smallest difference worth acting on: 5 points. Agreed with the owner on 30 Dec 2026. */
const SMALLEST_DIFFERENCE = 0.05;
/** Used when A was not counted first: the higher estimate for 16 to 30 Dec 2026, bots included. */
const ESTIMATED_RATE = 0.144;
const MODES = ['off', 'count', 'test'];

/** Every event, with the only details it may carry. */
const EVENTS = {
  home_view: [],
  home_search: [],
  // Voice input of the search box, on the homepage and on /search. Never what was said.
  voice_started: [],
  voice_submitted: [],
  voice_error: ['not-allowed', 'service-not-allowed', 'no-speech', 'audio-capture', 'network', 'other'],
  home_listing_open: ['mcp', 'webmcp'],
  home_ai_connect: ['claude', 'chatgpt', 'cursor', 'vscode', 'setup'],
  home_submit_start: ['mcp', 'webmcp', 'form'],
  home_browse: ['mcp', 'webmcp', 'job'], // opened a directory. Not useful by itself, but A leads people to it to search there
  home_sponsor_view: [],
  home_sponsor_click: ['sold', 'open'],
  home_ai_plan_click: [],
  newsletter_signup: [],
};
const USEFUL = ['home_search', 'home_listing_open', 'home_ai_connect', 'home_submit_start'];

let state = null;

async function loadState() {
  if (state) return state;
  const rows = await all(await database(), 'SELECT name, value FROM home_test_settings');
  const values = Object.fromEntries(rows.map((row) => [row.name, row.value]));
  state = {
    mode: MODES.includes(values.mode) ? values.mode : 'off',
    countRun: values.count_run || null, testRun: values.test_run || null, // the run is the moment it started
    planned: Number(values.planned) || null, baseRate: values.base_rate ? Number(values.base_rate) : null, stoppedAt: values.stopped_at || null,
  };
  return state;
}

const currentRun = ({ mode, countRun, testRun }) => ({ count: countRun, test: testRun })[mode] || null;

/** Visitors needed for each version, to see a difference of d */
const sampleSize = (p, d = SMALLEST_DIFFERENCE) => Math.ceil((16 * p * (1 - p)) / d ** 2);

/**
 * Takes effect with the next page view.
 * @param {'off'|'count'|'test'} mode
 * @param {{ fresh?: boolean, by?: string }} [options] fresh: start again from zero. Otherwise a stopped run goes on.
 */
async function setMode(mode, { fresh = false, by = '' } = {}) {
  if (!MODES.includes(mode)) throw new Error('Unknown mode');
  // Back to A first, also when the database has a problem.
  if (mode === 'off') state = { countRun: null, testRun: null, planned: null, baseRate: null, stoppedAt: null, ...state, mode };
  const db = await database();
  const now = new Date().toISOString();
  const put = (name, value) => run(db, `INSERT INTO home_test_settings (name, value, changed_at, changed_by) VALUES (?, ?, ?, ?)
    ON CONFLICT(name) DO UPDATE SET value = excluded.value, changed_at = excluded.changed_at, changed_by = excluded.changed_by`, [name, String(value), now, by]);
  if (mode === 'off') {
    const was = (await get(db, "SELECT value FROM home_test_settings WHERE name = 'mode'"))?.value || 'off';
    await put('mode', 'off');
    if (was !== 'off') await put('stopped_at', now);
  } else {
    const before = await loadState();
    if (mode === 'count' && (fresh || !before.countRun)) await put('count_run', now);
    if (mode === 'test' && (fresh || !before.testRun)) {
      const base = before.countRun ? await arm(db, before.countRun, 'a') : null;
      const rate = base?.visitors >= 100 ? base.useful / base.visitors : ESTIMATED_RATE;
      await put('base_rate', rate);
      await put('planned', Math.max(100, sampleSize(rate)));
      await put('test_run', now);
    }
    await put('mode', mode);
  }
  state = null;
  return loadState();
}

function readCookie(req) {
  const found = String(req.headers.cookie || '').split(/;\s*/).find((part) => part.startsWith(`${COOKIE}=`));
  if (!found) return null;
  let value = found.slice(COOKIE.length + 1);
  try { value = decodeURIComponent(value); } catch { return null; }
  const values = verify(value, 'home');
  if (!values || !['a', 'b'].includes(values.variant)) return null;
  return values.qa ? { variant: values.variant, qa: true } : { variant: values.variant, visitor: String(values.visitor || ''), run: String(values.run || '') };
}

function writeCookie(res, { variant, visitor, run: id, qa }) {
  res.cookie(COOKIE, sign({ kind: 'home', variant, ...(qa ? { qa: 1 } : { visitor, run: id }) }, COOKIE_MS), {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', ...(qa ? {} : { maxAge: COOKIE_MS }),
  });
}

const isBot = (req) => classifyUserAgent(req.headers['user-agent']) !== 'humans';
const isPrefetch = (req) => /prefetch|prerender/i.test(`${req.headers['sec-purpose'] || ''} ${req.headers.purpose || ''} ${req.headers['x-moz'] || ''}`);
const deviceOf = (req) => (/Mobi|Android|iPhone|iPad/i.test(String(req.headers['user-agent'] || '')) ? 'mobile' : 'desktop');

async function isStaff(req) {
  const hasLogin = req.session?.userId || req.user || req.isAuthenticated?.();
  return hasLogin ? require('../../utils/rateLimitBypass').shouldBypassRateLimit(req) : false;
}

/**
 * Which homepage this request gets.
 * @param {{ random?: () => number, staff?: (req: object) => Promise<boolean> }} [options]
 * @returns {Promise<{ variant: 'a'|'b', counted: boolean, touched: boolean }>} touched: the answer depends on the visitor
 */
async function assign(req, res, { random = () => require('node:crypto').randomInt(2), staff = isStaff } = {}) {
  const plain = { variant: 'a', counted: false, touched: false };
  const now = await loadState();
  if (isBot(req)) return { ...plain, touched: now.mode !== 'off' };
  const wanted = String(req.query?.home_variant || '').toLowerCase();
  const known = readCookie(req);
  if (now.mode === 'off' && !wanted && !known?.qa) return plain;
  const team = await staff(req);
  const mayChoose = team || now.mode === 'test';
  const other = { ...plain, touched: true };
  if (['a', 'b'].includes(wanted) && mayChoose) {
    writeCookie(res, { variant: wanted, qa: true });
    return { ...other, variant: wanted };
  }
  if (known?.qa && mayChoose) return { ...other, variant: known.variant };
  if (team || now.mode === 'off') return other;
  const id = currentRun(now);
  if (known?.visitor && known.run === id) return { ...other, variant: known.variant, counted: true };
  if (known?.qa) return other;
  if (isPrefetch(req) || req.method !== 'GET') return other;
  const variant = now.mode === 'test' && random() ? 'b' : 'a';
  writeCookie(res, { variant, visitor: randomId(), run: id });
  return { ...other, variant, counted: true };
}

/** The visitor behind a later request, or null when it does not count. */
async function whoIs(req, { staff = isStaff } = {}) {
  const known = readCookie(req);
  if (!known?.visitor || isBot(req)) return null; // most requests: the database is not asked
  const now = await loadState();
  if (now.mode === 'off' || known.run !== currentRun(now) || await staff(req)) return null;
  return known;
}

/** Counts one event of a visitor. Unknown words are refused. @returns {Promise<boolean>} */
async function track(req, event, detail = null, options) {
  if (!Object.hasOwn(EVENTS, event) || (detail && !EVENTS[event].includes(detail))) return false;
  const who = await whoIs(req, options);
  if (!who) return false;
  await run(await database(), 'INSERT INTO home_test_events (at, run, variant, visitor, event, detail, device) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [new Date().toISOString(), who.run, who.variant, who.visitor, event, detail || null, deviceOf(req)]);
  return true;
}

const LIMITS = { lcp: 120000, inp: 60000, cls: 10000 };
/** How fast the page was. cls is times 1000. There is no visitor in this table. */
async function trackSpeed(req, values, options) {
  const read = (name) => { const n = Number(values?.[name]); return values?.[name] !== undefined && values[name] !== '' && Number.isFinite(n) && n >= 0 ? Math.min(LIMITS[name], Math.round(n)) : null; };
  const [lcp, inp, cls] = ['lcp', 'inp', 'cls'].map(read);
  if (lcp === null && inp === null && cls === null) return false;
  const who = await whoIs(req, options);
  if (!who) return false;
  await run(await database(), 'INSERT INTO home_test_speed (at, run, variant, device, lcp, inp, cls) VALUES (?, ?, ?, ?, ?, ?, ?)', [new Date().toISOString(), who.run, who.variant, deviceOf(req), lcp, inp, cls]);
  return true;
}

/** Remembers which homepage came before a submission or an order. Never throws: a missing number must not stop either. */
async function rememberOutcome(req, kind, reference, options) {
  if (!['submission', 'order'].includes(kind) || !reference) return;
  try {
    const who = await whoIs(req, options);
    if (!who) return;
    await run(await database(), 'INSERT OR IGNORE INTO home_test_outcomes (kind, reference, at, run, variant, visitor, submit_variant) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [kind, String(reference).slice(0, 200), new Date().toISOString(), who.run, who.variant, who.visitor, kind === 'submission' ? submitTest.readCookie(req)?.variant || null : null]);
  } catch (err) { console.error('home test outcome not counted:', err.code || err.name); }
}

/** One version in numbers. Only visitors with a home_view count, so a later event without a page view adds nobody. */
async function arm(db, id, variant, device = null) {
  const only = device ? ' AND device = ?' : '';
  const values = [id, variant, ...(device ? [device] : [])];
  const seen = `SELECT DISTINCT visitor FROM home_test_events WHERE run = ? AND variant = ? AND event = 'home_view'${only}`;
  const visitors = (await get(db, `SELECT COUNT(*) AS n FROM (${seen})`, values)).n;
  const rows = await all(db, `SELECT event, detail, COUNT(DISTINCT visitor) AS n FROM home_test_events WHERE run = ? AND variant = ? AND visitor IN (${seen}) GROUP BY event, detail`, [id, variant, ...values]);
  const each = await all(db, `SELECT event, COUNT(DISTINCT visitor) AS n FROM home_test_events WHERE run = ? AND variant = ? AND visitor IN (${seen}) GROUP BY event`, [id, variant, ...values]);
  const useful = (await get(db, `SELECT COUNT(DISTINCT visitor) AS n FROM home_test_events WHERE run = ? AND variant = ? AND event IN (${USEFUL.map(() => '?').join(', ')}) AND visitor IN (${seen})`, [id, variant, ...USEFUL, ...values])).n;
  const outcomes = await all(db, `SELECT kind, reference, visitor, submit_variant FROM home_test_outcomes WHERE run = ? AND variant = ? AND visitor IN (${seen})`, [id, variant, ...values]);
  const submissions = outcomes.filter((row) => row.kind === 'submission');
  const orders = outcomes.filter((row) => row.kind === 'order').map((row) => row.reference);
  let paid = 0;
  if (orders.length) {
    // The table belongs to the $49 offer and is missing where that offer was never on.
    paid = (await get(db, `SELECT COUNT(*) AS n FROM business_blueprint_orders WHERE payment_state = 'paid' AND reference IN (${orders.map(() => '?').join(', ')})`, orders).catch(() => ({ n: null }))).n;
  }
  return {
    visitors, useful, events: Object.fromEntries(Object.keys(EVENTS).map((event) => [event, each.find((row) => row.event === event)?.n || 0])),
    details: rows.filter((row) => row.detail).map((row) => ({ event: row.event, detail: row.detail, n: row.n })),
    submissions: submissions.length, submitted: new Set(submissions.map((row) => row.visitor)).size,
    submitVersions: { a: submissions.filter((row) => row.submit_variant === 'a').length, b: submissions.filter((row) => row.submit_variant === 'b').length, none: submissions.filter((row) => !row.submit_variant).length },
    orders: orders.length, paid,
  };
}

/** The value that three of four page views stay under, as Google does it */
const p75 = (values) => { const sorted = values.filter((value) => value !== null).sort((x, y) => x - y); return sorted.length ? sorted[Math.ceil(sorted.length * 0.75) - 1] : null; };
async function speed(db, id, variant, device) {
  const rows = await all(db, 'SELECT lcp, inp, cls FROM home_test_speed WHERE run = ? AND variant = ? AND device = ?', [id, variant, device]);
  const cls = p75(rows.map((row) => row.cls));
  return { n: rows.length, lcp: p75(rows.map((row) => row.lcp)), inp: p75(rows.map((row) => row.inp)), cls: cls === null ? null : cls / 1000 };
}

/** Removes counts older than the policy says. */
async function clean(now = Date.now()) {
  const db = await database();
  const old = new Date(now - KEEP_DAYS * DAY).toISOString();
  for (const table of ['home_test_events', 'home_test_speed', 'home_test_outcomes']) await run(db, `DELETE FROM ${table} WHERE at < ?`, [old]);
}

async function report({ now = Date.now() } = {}) {
  const db = await database();
  await clean(now);
  const settings = await loadState();
  // Days with visitors, so that a stopped test does not get older. The first day is not a full one.
  const daysOf = async (id) => Math.max(0, (await get(db, "SELECT COUNT(DISTINCT substr(at, 1, 10)) AS n FROM home_test_events WHERE run = ? AND event = 'home_view'", [id])).n - 1);
  const base = settings.countRun ? await arm(db, settings.countRun, 'a') : null;
  const baseline = base && { since: settings.countRun, days: await daysOf(settings.countRun), minDays: BASELINE_DAYS, ...base, rate: base.visitors ? base.useful / base.visitors : null };
  if (baseline?.rate) Object.assign(baseline, { planned: Math.max(100, sampleSize(baseline.rate)) });
  const out = { mode: settings.mode, stoppedAt: settings.stoppedAt, baseline, test: null, useful: USEFUL, difference: SMALLEST_DIFFERENCE };
  if (!settings.testRun) return out;
  const { splitHealth, difference } = submitTest;
  const id = settings.testRun;
  const compare = (a, b, x, y) => difference({ x, n: a.visitors }, { x: y, n: b.visitors });
  const parts = [];
  for (const device of [null, 'desktop', 'mobile']) {
    const [a, b] = [await arm(db, id, 'a', device), await arm(db, id, 'b', device)];
    parts.push({
      device: device || 'all', a, b, split: splitHealth(a.visitors, b.visitors),
      compare: { useful: compare(a, b, a.useful, b.useful), submitted: compare(a, b, a.submitted, b.submitted), ...Object.fromEntries(Object.keys(EVENTS).filter((event) => event !== 'home_view').map((event) => [event, compare(a, b, a.events[event], b.events[event])])) },
      speed: device ? { a: await speed(db, id, 'a', device), b: await speed(db, id, 'b', device) } : null,
    });
  }
  const both = (await get(db, 'SELECT COUNT(*) AS n FROM (SELECT visitor FROM home_test_events WHERE run = ? GROUP BY visitor HAVING COUNT(DISTINCT variant) > 1)', [id])).n;
  const days = await daysOf(id);
  const [{ a, b }] = parts;
  out.test = { since: id, days, minDays: MIN_DAYS, planned: settings.planned, baseRate: settings.baseRate, parts, both, readable: days >= MIN_DAYS && Math.min(a.visitors, b.visitors) >= settings.planned };
  return out;
}

module.exports = {
  assign, whoIs, readCookie, track, trackSpeed, rememberOutcome, setMode, loadState, report, clean, sampleSize, isBot, isStaff, deviceOf,
  COOKIE, EVENTS, USEFUL, MODES, MIN_DAYS, BASELINE_DAYS, resetState: () => { state = null; },
};
