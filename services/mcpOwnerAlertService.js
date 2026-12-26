'use strict';

/**
 * Outage emails for verified listing owners who asked for them.
 *
 * Reads stored check results only. One failed check is never an outage: it takes
 * FAILED_CHECKS in a row, spread over MIN_OUTAGE_MS, and one more live check right
 * before the email. "Needs login" counts as an answer. Each outage gets at most one
 * "down" email and one "working again" email.
 */

const crypto = require('crypto');
const { getDatabase } = require('../database');
const { endpointToLive } = require('./mcpHandshakeDiffService');
const { checkTime, isRecentCheck } = require('./mcpHandshakeBadge');

const FAILED_CHECKS = Math.max(2, Number(process.env.MCP_ALERT_FAILED_CHECKS) || 2);
/** Anyone can trigger extra checks from the site, so several within minutes must not add up. */
const MIN_OUTAGE_MS = 12 * 60 * 60 * 1000;
/** Waits of 1, 3, 9 and 27 hours between attempts, so a mail outage of a day does not lose the alert. */
const MAX_SEND_ATTEMPTS = 5;
const retryWaitMs = (attempts) => 3 ** (attempts - 1) * 60 * 60 * 1000;
/** A "responding again" email later than this is no longer news. */
const RECOVERY_KEEP_MS = 7 * 24 * 60 * 60 * 1000;
const RUN_EVERY_MS = 60 * 60 * 1000;
const OWN_CHECK_EVERY_MS = 23 * 60 * 60 * 1000;
const FIRST_RUN_MS = 2 * 60 * 1000;

function run(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.db.run(sql, params, function onRun(err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

function get(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row || null)));
  });
}

function all(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || [])));
  });
}

let tablesReady = null;
async function alertDb() {
  const db = await getDatabase();
  if (!tablesReady) {
    tablesReady = (async () => {
      await run(db, `CREATE TABLE IF NOT EXISTS mcp_alert_subscriptions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        slug TEXT NOT NULL,
        token TEXT NOT NULL UNIQUE,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        last_check_at TEXT NOT NULL,
        fail_count INTEGER NOT NULL DEFAULT 0,
        first_fail_at TEXT,
        outage_at TEXT,
        outage_emailed INTEGER NOT NULL DEFAULT 0,
        recovered_outage_at TEXT,
        recovered_at TEXT,
        UNIQUE (user_id, slug)
      )`);
      await run(db, `CREATE TABLE IF NOT EXISTS mcp_alert_emails (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subscription_id INTEGER NOT NULL,
        kind TEXT NOT NULL,
        outage_at TEXT NOT NULL,
        status TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 1,
        message_id TEXT,
        tried_at TEXT NOT NULL,
        UNIQUE (subscription_id, kind, outage_at)
      )`);
    })().catch((err) => {
      tablesReady = null;
      throw err;
    });
  }
  await tablesReady;
  return db;
}

/**
 * Apply stored checks that are newer than the last one seen.
 * Pure: takes the saved outage state and returns the next one.
 */
function advance(state, samples, now = Date.now()) {
  const next = { ...state };
  const fresh = (samples || [])
    .map((sample) => ({ status: endpointToLive(sample?.status) || sample?.status, at: checkTime(sample?.at, now) }))
    .filter((sample) => sample.at !== null && sample.at > Date.parse(state.last_check_at))
    .sort((a, b) => a.at - b.at);

  for (const { status, at } of fresh) {
    const iso = new Date(at).toISOString();
    if (status === 'unreachable') {
      next.fail_count += 1;
      next.first_fail_at = next.first_fail_at || iso;
      if (!next.outage_at && next.fail_count >= FAILED_CHECKS && at - Date.parse(next.first_fail_at) >= MIN_OUTAGE_MS) {
        // Down again before the "responding again" email went out: for the owner it is
        // still the outage they know about, so it continues without another email.
        next.outage_at = next.recovered_outage_at || next.first_fail_at;
        next.outage_emailed = next.recovered_outage_at ? 1 : 0;
        next.recovered_outage_at = null;
        next.recovered_at = null;
      }
    } else if (status === 'live_ok' || status === 'auth_required') {
      if (next.outage_at && next.outage_emailed) {
        next.recovered_outage_at = next.outage_at;
        next.recovered_at = iso;
      } else if (next.recovered_outage_at && next.fail_count) {
        next.recovered_at = iso;
      }
      next.outage_at = null;
      next.outage_emailed = 0;
      next.fail_count = 0;
      next.first_fail_at = null;
    } else {
      continue; // no result: neither a failure nor a recovery
    }
    next.last_check_at = iso;
  }
  return next;
}

const STATE_FIELDS = [
  'last_check_at', 'fail_count', 'first_fail_at', 'outage_at', 'outage_emailed', 'recovered_outage_at', 'recovered_at',
];

function saveState(db, id, state) {
  return run(
    db,
    `UPDATE mcp_alert_subscriptions SET ${STATE_FIELDS.map((field) => `${field} = ?`).join(', ')} WHERE id = ?`,
    [...STATE_FIELDS.map((field) => state[field]), id],
  );
}

/** The listing that a slug leads to today: a stored slug can be from before a rename or a merge. */
function currentSlug(slug) {
  return require('./mcpDirectoryService').findMcpServerBySlug(slug)?.slug || slug;
}

/**
 * Owner of the listing now, with an approved claim behind it. A listing that was
 * only submitted from an account has an owner too, but nobody proved anything.
 * The claim can be under an older slug of the same listing.
 */
function isVerifiedOwner(userId, slug, { claims, manual, resolve = currentSlug } = {}) {
  const row = manual !== undefined ? manual : require('./mcpCatalogAdminService').findManualServer(slug);
  if (!row || row.hidden || Number(row.owner_user_id) !== Number(userId)) return false;
  return (claims || require('./mcpListingClaimService').listClaims()).some(
    (claim) => claim.status === 'approved' && Number(claim.userId) === Number(userId)
      && (claim.slug === slug || row.previous_slugs?.some((old) => old.slug === claim.slug) || resolve(claim.slug) === slug),
  );
}

function canReceiveEmail(user) {
  return Boolean(user?.email && !user.is_blocked && (user.email_verified || user.provider !== 'local'));
}

async function setAlert(userId, slug, enabled, now = new Date()) {
  const db = await alertDb();
  const at = now.toISOString();
  // Sign-ups under older slugs of this listing count as this one, so there is one email per outage.
  const listing = currentSlug(slug);
  const active = (await all(db, 'SELECT id, slug FROM mcp_alert_subscriptions WHERE user_id = ? AND active = 1', [userId]))
    .filter((sub) => sub.slug === slug || currentSlug(sub.slug) === listing);
  if (!enabled) {
    for (const sub of active) {
      await run(db, 'UPDATE mcp_alert_subscriptions SET active = 0, updated_at = ? WHERE id = ?', [at, sub.id]);
    }
    return { enabled: false };
  }
  if (active.length) return { enabled: true };
  // Turning alerts on starts from a clean slate: earlier failures are not news to the owner.
  // Doing it twice changes nothing, so a double click cannot reset a running outage.
  await run(
    db,
    `INSERT INTO mcp_alert_subscriptions (user_id, slug, token, created_at, updated_at, last_check_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, slug) DO UPDATE SET
       active = 1, updated_at = excluded.updated_at, last_check_at = excluded.last_check_at,
       fail_count = 0, first_fail_at = NULL, outage_at = NULL, outage_emailed = 0,
       recovered_outage_at = NULL, recovered_at = NULL
     WHERE active = 0`,
    [userId, slug, crypto.randomBytes(32).toString('hex'), at, at, at],
  );
  return { enabled: true };
}

async function activeAlertSlugs(userId) {
  const db = await alertDb();
  const rows = await all(db, 'SELECT slug FROM mcp_alert_subscriptions WHERE user_id = ? AND active = 1', [userId]);
  return new Set(rows.flatMap((row) => [row.slug, currentSlug(row.slug)]));
}

async function countAlertSignups() {
  const db = await alertDb();
  const row = await get(db, 'SELECT COUNT(*) AS total, COALESCE(SUM(active), 0) AS active FROM mcp_alert_subscriptions');
  return { signups: Number(row.total), active: Number(row.active) };
}

async function findByToken(token) {
  if (!/^[a-f0-9]{64}$/.test(String(token || ''))) return null;
  return get(await alertDb(), 'SELECT * FROM mcp_alert_subscriptions WHERE token = ?', [token]);
}

async function unsubscribe(token, now = new Date()) {
  const row = await findByToken(token);
  if (!row) return null;
  await setAlert(row.user_id, row.slug, false, now);
  return row;
}

/** Where one email stands: due now, wait for the next attempt, given up, or settled (sent, or lost in a crash). */
async function emailTurn(db, sub, kind, outageAt, now) {
  const row = await get(
    db,
    'SELECT status, attempts, tried_at FROM mcp_alert_emails WHERE subscription_id = ? AND kind = ? AND outage_at = ?',
    [sub.id, kind, outageAt],
  );
  if (!row) return 'due';
  if (row.status !== 'failed') return 'settled';
  if (row.attempts >= MAX_SEND_ATTEMPTS) return 'given_up';
  return now - Date.parse(row.tried_at) >= retryWaitMs(row.attempts) ? 'due' : 'wait';
}

/**
 * Send one email at most once per outage. The row is written before sending, so a
 * crash in between loses that email instead of repeating it. A reported failure is retried.
 * @returns {Promise<boolean>} true when nothing more has to be sent
 */
async function sendOnce(db, sub, kind, outageAt, send, now) {
  const at = new Date(now).toISOString();
  const claimed = await run(
    db,
    `INSERT INTO mcp_alert_emails (subscription_id, kind, outage_at, status, tried_at)
     VALUES (?, ?, ?, 'sending', ?)
     ON CONFLICT(subscription_id, kind, outage_at) DO UPDATE SET status = 'sending', attempts = attempts + 1, tried_at = excluded.tried_at
     WHERE status = 'failed' AND attempts < ?`,
    [sub.id, kind, outageAt, at, MAX_SEND_ATTEMPTS],
  );
  if (!claimed.changes) {
    const row = await get(
      db,
      'SELECT status FROM mcp_alert_emails WHERE subscription_id = ? AND kind = ? AND outage_at = ?',
      [sub.id, kind, outageAt],
    );
    return row?.status !== 'failed';
  }
  const finish = (status, messageId) => run(
    db,
    'UPDATE mcp_alert_emails SET status = ?, message_id = ? WHERE subscription_id = ? AND kind = ? AND outage_at = ?',
    [status, messageId || null, sub.id, kind, outageAt],
  );
  let info;
  try {
    info = await send(`mcp-alert-${sub.id}-${kind}-${outageAt}`);
  } catch (err) {
    console.error(`MCP alert email failed (${kind}, ${sub.slug}):`, err.message || err);
    await finish('failed');
    return false;
  }
  await finish('sent', info?.messageId);
  return true;
}

function defaultDeps() {
  const { sendMcpAlertEmail, isEmailConfigured } = require('../emailService');
  return {
    now: Date.now(),
    samplesBySlug: () => require('./mcpProbeHistory').readHistory().samples || {},
    claims: () => require('./mcpListingClaimService').listClaims(),
    findManual: (slug) => require('./mcpCatalogAdminService').findManualServer(slug),
    findServer: (slug) => require('./mcpDirectoryService').findMcpServerBySlug(slug),
    getUser: async (id) => (await getDatabase()).getUserById(id),
    checkNow: async (url) => {
      const result = await require('./mcpProbeService').probeMcpUrl(url).catch((err) => {
        if (err.code === 'lookup_failed') return { inconclusive: true }; // our trouble, not theirs
        throw err;
      });
      return result.inconclusive ? 'inconclusive' : result.live_status;
    },
    addressChange: (slug) => require('./mcpAddressChange').addressChangeOf(slug),
    emailReady: isEmailConfigured,
    sendEmail: sendMcpAlertEmail,
  };
}

/**
 * The stored checks of a listing. The daily check does not know an address that was changed on
 * the site, so for those we look once a day ourselves.
 */
async function checksFor(server, slug, change, lastCheckAt, deps, shared) {
  const samples = shared.samples[slug];
  if (!change) return samples;
  if (change.in_git) return (samples || []).filter((sample) => Date.parse(sample.at) > Date.parse(change.at));
  const url = require('./mcpInstallSnippets').httpsRemoteUrl(server);
  if (!url || deps.now - Date.parse(lastCheckAt) < OWN_CHECK_EVERY_MS) return [];
  const status = await deps.checkNow(url).catch(() => 'unreachable');
  return [{ status, at: new Date(deps.now).toISOString() }];
}

async function processOne(db, sub, deps, shared) {
  const { now } = deps;
  const user = await deps.getUser(sub.user_id);
  const server = deps.findServer(sub.slug);
  const allowed =
    server
    && canReceiveEmail(user)
    && isVerifiedOwner(sub.user_id, server.slug, {
      claims: shared.claims,
      manual: deps.findManual(server.slug),
      resolve: (slug) => deps.findServer(slug)?.slug,
    });
  // Not the owner right now. Leave the choice stored: a deploy can hide a listing for a moment.
  if (!allowed) return null;
  // Two sign-ups can lead to one listing after a merge. One email is enough.
  const listing = `${sub.user_id} ${server.slug || sub.slug}`;
  if (shared.done.has(listing)) return null;
  shared.done.add(listing);

  // Checks are stored under the current slug, which can differ after a rename or a merge.
  const slug = server.slug || sub.slug;
  const change = deps.addressChange(slug);
  const checks = await checksFor(server, slug, change, sub.last_check_at, deps, shared);
  // Failures of the previous address are no outage of this one, unless the owner was already told.
  const startAgain = change && !sub.outage_emailed && Date.parse(change.at) > Date.parse(sub.last_check_at);
  let state = advance(startAgain ? { ...sub, fail_count: 0, first_fail_at: null, outage_at: null } : sub, checks, now);
  await saveState(db, sub.id, state);

  const down = state.outage_at && !state.outage_emailed;
  if (!down && !state.recovered_outage_at) return null;
  if (!deps.emailReady()) return null;

  if (!down) {
    if (now - Date.parse(state.recovered_at) > RECOVERY_KEEP_MS) {
      state.recovered_outage_at = null;
      state.recovered_at = null;
      await saveState(db, sub.id, state);
      return null;
    }
    // The newest check failed or is old, so "responding again" may not be true. Wait for the next one.
    if (state.fail_count || !isRecentCheck(state.last_check_at, now)) return null;
  }

  const kind = down ? 'down' : 'recovered';
  const outageAt = down ? state.outage_at : state.recovered_outage_at;
  const turn = await emailTurn(db, sub, kind, outageAt, now);
  if (turn === 'wait' || turn === 'given_up') return null;

  if (down && turn === 'due') {
    // Old results say nothing about today, so wait for a new check.
    if (!isRecentCheck(state.last_check_at, now)) return null;
    const url = require('./mcpInstallSnippets').httpsRemoteUrl(server);
    if (!url) return null;
    let status;
    try {
      status = await deps.checkNow(url);
    } catch {
      status = 'unreachable';
    }
    if (status !== 'unreachable') {
      state = advance(state, [{ status, at: new Date(now).toISOString() }], now);
      await saveState(db, sub.id, state);
      return null;
    }
  }

  // The owner may have unsubscribed while the check above was running.
  const current = await get(db, 'SELECT active FROM mcp_alert_subscriptions WHERE id = ?', [sub.id]);
  if (!current?.active) return null;

  const done = await sendOnce(db, sub, kind, outageAt, (idempotencyKey) => deps.sendEmail({
    kind,
    to: user.email,
    name: user.name,
    serverName: server.name,
    slug: sub.slug,
    outageAt,
    checkedAt: down ? state.last_check_at : state.recovered_at,
    token: sub.token,
    idempotencyKey,
  }), now);
  if (!done) return null;

  if (down) state.outage_emailed = 1;
  else {
    state.recovered_outage_at = null;
    state.recovered_at = null;
  }
  await saveState(db, sub.id, state);
  return { slug: sub.slug, kind };
}

let running = false;
async function processAlerts(overrides = {}) {
  if (running) return { skipped: true, sent: [] };
  running = true;
  try {
    const deps = { ...defaultDeps(), ...overrides };
    const db = await alertDb();
    const subs = await all(db, 'SELECT * FROM mcp_alert_subscriptions WHERE active = 1 ORDER BY id');
    const sent = [];
    if (!subs.length) return { skipped: false, sent };
    const shared = { samples: deps.samplesBySlug(), claims: deps.claims(), done: new Set() };
    for (const sub of subs) {
      try {
        const result = await processOne(db, sub, deps, shared);
        if (result) sent.push(result);
      } catch (err) {
        console.error(`MCP alert check failed (${sub.slug}):`, err.message || err);
      }
    }
    return { skipped: false, sent };
  } finally {
    running = false;
  }
}

/** Set MCP_OWNER_ALERTS=0 to stop all alert emails without a code change. */
function startMcpOwnerAlerts() {
  if (process.env.MCP_OWNER_ALERTS === '0') return null;
  const tick = () => processAlerts().catch((err) => console.error('MCP owner alerts failed:', err.message || err));
  setTimeout(tick, FIRST_RUN_MS).unref();
  const timer = setInterval(tick, RUN_EVERY_MS);
  timer.unref();
  return timer;
}

function registerMcpAlertRoutes(app) {
  const { requireAuth, requireVerified } = require('../auth');
  const { requireCsrfToken } = require('../middleware/csrf');
  const { findMcpServerBySlug } = require('./mcpDirectoryService');
  const { httpsRemoteUrl } = require('./mcpInstallSnippets');

  app.post('/api/mcp/alerts/:slug', requireAuth, requireVerified, requireCsrfToken, async (req, res) => {
    try {
      const slug = currentSlug(String(req.params.slug || '').toLowerCase());
      if (typeof req.body?.enabled !== 'boolean') return res.status(400).json({ error: 'Say whether alerts are on or off.' });
      // Turning alerts off must always work, also after losing the listing.
      if (req.body.enabled) {
        if (!isVerifiedOwner(req.user.id, slug)) {
          return res.status(403).json({ error: 'Claim this listing first. Alerts are for verified owners.', claimUrl: `/mcp/claim/${encodeURIComponent(slug)}` });
        }
        if (!httpsRemoteUrl(findMcpServerBySlug(slug) || {})) {
          return res.status(400).json({ error: 'This listing has no public HTTPS address, so there is nothing for us to check.' });
        }
      }
      return res.json(await setAlert(req.user.id, slug, req.body.enabled));
    } catch (err) {
      console.error('MCP alert setting failed:', err);
      return res.status(500).json({ error: 'Could not save the alert setting' });
    }
  });

  const page = (res, view, status = 200) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    return res.status(status).render('mcp-alert-unsubscribe', view);
  };
  const serverName = (slug) => findMcpServerBySlug(slug)?.name || slug;

  // Mail scanners open links, so opening the page changes nothing. The button does.
  app.get('/mcp/alerts/unsubscribe', async (req, res, next) => {
    try {
      const row = await findByToken(req.query.token);
      if (!row) return page(res, { state: 'invalid', name: '', token: '' }, 404);
      return page(res, { state: row.active ? 'confirm' : 'done', name: serverName(row.slug), token: row.token });
    } catch (err) {
      return next(err);
    }
  });

  // Also the one-click address from the List-Unsubscribe header, so no login or CSRF token: the link is the key.
  app.post('/mcp/alerts/unsubscribe', async (req, res, next) => {
    try {
      const row = await unsubscribe(req.query.token);
      if (!row) return page(res, { state: 'invalid', name: '', token: '' }, 404);
      return page(res, { state: 'done', name: serverName(row.slug), token: '' });
    } catch (err) {
      return next(err);
    }
  });
}

module.exports = {
  FAILED_CHECKS,
  MIN_OUTAGE_MS,
  MAX_SEND_ATTEMPTS,
  advance,
  isVerifiedOwner,
  setAlert,
  activeAlertSlugs,
  countAlertSignups,
  findByToken,
  unsubscribe,
  processAlerts,
  startMcpOwnerAlerts,
  registerMcpAlertRoutes,
};
