'use strict';

/**
 * Owner alerts and counts against a throwaway database, with made-up checks.
 * No email leaves this file: every send goes to a list.
 */

const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-owner-alerts-'));
process.env.DB_PATH = path.join(tmp, 'test.db');
process.env.MCP_CLAIMS_DIR = path.join(tmp, 'claims');
process.env.MCP_PROBE_HISTORY_PATH = path.join(tmp, 'history.json');
for (const key of ['EMAIL_SERVICE', 'RESEND_API_KEY', 'SMTP_HOST', 'EMAIL_USER', 'EMAIL_PASS']) delete process.env[key];
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));

const { getDatabase } = require('../database');
const alerts = require('../services/mcpOwnerAlertService');
const growth = require('../services/mcpOwnerGrowthService');
const claimsService = require('../services/mcpListingClaimService');
const catalogAdmin = require('../services/mcpCatalogAdminService');
const directory = require('../services/mcpDirectoryService');
const { buildMcpAlertEmail, sendMcpAlertEmail } = require('../emailService');

const HOUR = 60 * 60 * 1000;
const START = Date.parse('2027-01-10T06:00:00.000Z');
const at = (hours) => new Date(START + hours * HOUR).toISOString();
const SLUG = 'demo-server';

function baseState(over) {
  return {
    last_check_at: at(0), fail_count: 0, first_fail_at: null, outage_at: null, outage_emailed: 0,
    recovered_outage_at: null, recovered_at: null, ...over,
  };
}

function testAdvance() {
  const step = (samples, state = baseState()) => alerts.advance(state, samples.map(([h, status]) => ({ at: at(h), status })), START + 500 * HOUR);

  assert.equal(step([[24, 'unreachable']]).outage_at, null, 'one failed check is not an outage');
  assert.equal(step([[24, 'unreachable'], [24.1, 'unreachable'], [25, 'error']]).outage_at, null, 'failures minutes apart are not an outage');
  assert.equal(step([[24, 'unreachable'], [48, 'error']]).outage_at, at(24));
  assert.equal(step([[24, 'unreachable'], [30, 'ok'], [48, 'unreachable']]).outage_at, null, 'an answer in between resets the count');
  assert.equal(step([[24, 'auth_required'], [48, 'auth_required'], [72, 'auth_required']]).outage_at, null, 'needs login is not an outage');
  assert.equal(step([[24, 'unreachable'], [30, 'not_probed'], [48, 'unreachable']]).outage_at, at(24), 'no result changes nothing');
  assert.equal(step([[-48, 'unreachable'], [-24, 'unreachable']]).fail_count, 0, 'checks from before the sign-up are ignored');

  const future = alerts.advance(baseState(), [{ at: at(900), status: 'ok' }], START + 24 * HOUR);
  assert.equal(future.last_check_at, at(0), 'a future date must not block later checks');

  const down = baseState({ last_check_at: at(48), fail_count: 2, first_fail_at: at(24), outage_at: at(24), outage_emailed: 1 });
  const back = step([[72, 'auth_required']], down);
  assert.equal(back.recovered_outage_at, at(24));
  assert.equal(back.outage_at, null);
  assert.equal(step([[72, 'ok']], { ...down, outage_emailed: 0 }).recovered_outage_at, null, 'no recovery email without an outage email');
  const again = step([[72, 'ok'], [96, 'unreachable'], [120, 'unreachable']], down);
  assert.equal(again.outage_at, at(24), 'the owner was never told it was back, so it is the same outage');
  assert.equal(again.outage_emailed, 1, 'and gets no second email');
  assert.equal(again.recovered_outage_at, null, 'down again: the recovery email would be wrong');
}

async function testEmails(db, owner, other) {
  const sent = [];
  const claims = [{ slug: SLUG, userId: owner.id, status: 'approved' }];
  let samples = [];
  let live = 'unreachable';
  let failSend = false;
  let manual = { slug: SLUG, owner_user_id: owner.id };
  const runAt = (hours, extra = {}) => alerts.processAlerts({
    now: START + hours * HOUR,
    samplesBySlug: () => ({ [SLUG]: samples }),
    claims: () => claims,
    findManual: () => manual,
    findServer: () => ({ slug: SLUG, name: 'Demo Server', mcp_endpoint: 'https://demo.example.com/mcp' }),
    checkNow: async () => live,
    emailReady: () => true,
    sendEmail: async (mail) => {
      if (failSend) throw new Error('mail server is down');
      sent.push(mail);
      return { messageId: `m${sent.length}` };
    },
    ...extra,
  });
  const check = (hours, status) => { samples = [...samples, { at: at(hours), status }]; };

  check(-48, 'unreachable');
  check(-24, 'unreachable');
  await runAt(0);
  assert.equal(sent.length, 0, 'nobody signed up');

  await alerts.setAlert(owner.id, SLUG, true, new Date(START));
  check(24, 'unreachable');
  await runAt(25);
  assert.equal(sent.length, 0, 'one failed check');

  check(48, 'unreachable');
  live = 'live_ok';
  await runAt(49);
  assert.equal(sent.length, 0, 'the live check answered, so there is no outage');
  live = 'unreachable';
  check(72, 'unreachable');
  await runAt(73);
  assert.equal(sent.length, 0, 'the count started again');

  check(96, 'unreachable');
  await runAt(97, { emailReady: () => false });
  assert.equal(sent.length, 0);
  failSend = true;
  await runAt(97);
  failSend = false;
  await runAt(98);
  assert.equal(sent.length, 1, 'a failed send is tried again');
  assert.equal(sent[0].kind, 'down');
  assert.equal(sent[0].to, 'owner@example.com');
  assert.equal(sent[0].outageAt, at(72));

  await runAt(98);
  for (const day of [120, 144, 168]) {
    check(day, 'unreachable');
    await runAt(day + 1);
  }
  assert.equal(sent.length, 1, 'no repeat for the same outage');
  await alerts.setAlert(owner.id, SLUG, true, new Date(START + 169 * HOUR));
  await runAt(169);
  assert.equal(sent.length, 1, 'turning on twice does not restart the outage');

  check(192, 'auth_required');
  await runAt(193);
  await runAt(194);
  check(216, 'ok');
  await runAt(217);
  assert.equal(sent.length, 2, 'one recovery email');
  assert.equal(sent[1].kind, 'recovered');
  assert.equal(sent[1].checkedAt, at(192));

  // A second outage, but the results are too old to say anything about today.
  check(240, 'unreachable');
  check(264, 'unreachable');
  await runAt(264 + 72);
  assert.equal(sent.length, 2, 'old results do not trigger an email');

  // The same results while they are recent, seen by people who may not get them.
  manual = { slug: SLUG, owner_user_id: other.id };
  await runAt(265);
  manual = { slug: SLUG, owner_user_id: owner.id, hidden: true };
  await runAt(265);
  manual = { slug: SLUG, owner_user_id: owner.id };
  await runAt(265, { claims: () => [{ ...claims[0], status: 'pending' }] });
  await runAt(265, { getUser: async () => ({ ...owner, email: 'owner@example.com', provider: 'local', email_verified: 0 }) });
  await runAt(265, { getUser: async () => ({ email: 'owner@example.com', provider: 'google', is_blocked: 1 }) });
  assert.equal(sent.length, 2, 'only the current, verified, unblocked owner gets email');

  // Unsubscribing while the live check runs must still win.
  await runAt(265, { checkNow: async () => { await alerts.unsubscribe(sent[0].token); return 'unreachable'; } });
  await runAt(266);
  assert.equal(sent.length, 2, 'unsubscribed');

  // Signing up again starts from now, so the running outage is not news.
  await alerts.setAlert(owner.id, SLUG, true, new Date(START + 270 * HOUR));
  await runAt(271);
  assert.equal(sent.length, 2);
  check(288, 'unreachable');
  check(312, 'unreachable');
  await runAt(313);
  assert.equal(sent.length, 3);

  // A crash between writing the row and sending loses that email. It never repeats one.
  await new Promise((resolve, reject) => db.db.run("UPDATE mcp_alert_emails SET status = 'sending' WHERE outage_at = ?", [at(288)], (err) => (err ? reject(err) : resolve())));
  await new Promise((resolve, reject) => db.db.run('UPDATE mcp_alert_subscriptions SET outage_emailed = 0', (err) => (err ? reject(err) : resolve())));
  await runAt(314);
  assert.equal(sent.length, 3);
}

/** Recovery emails that would be wrong, and a mail server that stays down. */
async function testHeldAndRetried(owner) {
  const slug = 'second-server';
  const sent = [];
  let samples = [];
  let mailUp = true;
  let liveChecks = 0;
  const runAt = (hours, extra = {}) => alerts.processAlerts({
    now: START + hours * HOUR,
    samplesBySlug: () => ({ [slug]: samples }),
    claims: () => [{ slug, userId: owner.id, status: 'approved' }],
    findManual: (wanted) => (wanted === slug ? { slug, owner_user_id: owner.id } : null),
    findServer: (wanted) => (wanted === slug ? { slug, name: 'Second', mcp_endpoint: 'https://second.example.com/mcp' } : null),
    checkNow: async () => { liveChecks += 1; return 'unreachable'; },
    emailReady: () => true,
    sendEmail: async (mail) => {
      if (!mailUp) throw new Error('mail server is down');
      sent.push(mail.kind);
      return {};
    },
    ...extra,
  });
  const check = (hours, status) => { samples = [...samples, { at: at(hours), status }]; };

  await alerts.setAlert(owner.id, slug, true, new Date(START));
  check(24, 'unreachable');
  check(48, 'unreachable');
  await runAt(49, { checkNow: async () => 'inconclusive' });
  assert.deepEqual(sent, [], 'an unclear reply right before the email is not proof');
  await runAt(49);
  assert.deepEqual(sent, ['down']);

  check(72, 'ok');
  check(72.5, 'unreachable');
  await runAt(73);
  assert.deepEqual(sent, ['down'], 'the newest check failed, so it is not back');
  check(96, 'unreachable');
  await runAt(97);
  assert.deepEqual(sent, ['down'], 'still the outage the owner knows about');
  check(120, 'ok');
  await runAt(121);
  assert.deepEqual(sent, ['down', 'recovered']);

  check(144, 'unreachable');
  check(168, 'unreachable');
  await runAt(169);
  check(192, 'ok');
  await runAt(193, { emailReady: () => false });
  await runAt(192 + 8 * 24);
  check(400, 'ok');
  await runAt(401);
  assert.deepEqual(sent, ['down', 'recovered', 'down'], 'a recovery from over a week ago is not news');

  // Mail is down for 30 hours: the alert still arrives.
  check(424, 'unreachable');
  check(448, 'unreachable');
  check(472, 'unreachable');
  mailUp = false;
  liveChecks = 0;
  for (let hour = 449; hour < 479; hour += 1) await runAt(hour);
  assert.equal(liveChecks, 4, 'one live check per attempt, not one per hour');
  mailUp = true;
  for (let hour = 479; hour < 495; hour += 1) await runAt(hour);
  assert.equal(sent.length, 4);

  // Mail stays down: stop trying, and stop checking.
  check(500, 'ok');
  await runAt(501);
  assert.equal(sent.length, 5);
  mailUp = false;
  liveChecks = 0;
  for (let day = 0; day < 6; day += 1) {
    check(520 + day * 24, 'unreachable');
    for (let hour = 1; hour <= 24; hour += 1) await runAt(520 + day * 24 + hour);
  }
  assert.equal(liveChecks, alerts.MAX_SEND_ATTEMPTS);
  await alerts.setAlert(owner.id, slug, false);
}

/** The owner signed up under an address that now leads to a renamed listing. */
async function testRenamedListing(owner, other) {
  const [old, current] = ['old-address', 'new-address'];
  const sent = [];
  const run = (hours, holder) => alerts.processAlerts({
    now: START + hours * HOUR,
    samplesBySlug: () => ({ [current]: [{ at: at(24), status: 'unreachable' }, { at: at(48), status: 'unreachable' }] }),
    claims: () => [{ slug: old, userId: owner.id, status: 'approved' }],
    // The replaced listing keeps its own row and owner.
    findManual: (slug) => ({ slug, owner_user_id: slug === current ? holder.id : owner.id }),
    findServer: (slug) => ([old, current].includes(slug) ? { slug: current, name: 'Renamed', mcp_endpoint: 'https://renamed.example.com/mcp' } : null),
    checkNow: async () => 'unreachable',
    emailReady: () => true,
    sendEmail: async (mail) => { sent.push(mail.kind); return {}; },
  });
  await alerts.setAlert(owner.id, old, true, new Date(START));
  await alerts.setAlert(owner.id, current, true, new Date(START));
  await run(49, other);
  assert.deepEqual(sent, [], 'somebody else owns the listing now');
  await run(49, owner);
  await run(50, owner);
  assert.deepEqual(sent, ['down'], 'alerts go on after a rename, with one email for two sign-ups');
  await alerts.setAlert(owner.id, old, false);
  await alerts.setAlert(owner.id, current, false);
}

/** The daily check still tests the address from before an edit on the site, so its results do not count. */
async function testChangedAddress(owner) {
  const slug = 'moved-server';
  const sent = [];
  let live = 'live_ok';
  let checks = 0;
  let change = { from: 'https://old.example.com', at: at(1) };
  let samples = [{ at: at(24), status: 'unreachable' }, { at: at(48), status: 'unreachable' }];
  const run = (hours) => alerts.processAlerts({
    now: START + hours * HOUR,
    samplesBySlug: () => ({ [slug]: samples }),
    addressChange: () => change,
    claims: () => [{ slug, userId: owner.id, status: 'approved' }],
    findManual: (wanted) => (wanted === slug ? { slug, owner_user_id: owner.id } : null),
    findServer: (wanted) => (wanted === slug ? { slug, name: 'Moved', mcp_endpoint: 'https://new.example.com/mcp' } : null),
    checkNow: async (url) => { assert.equal(url, 'https://new.example.com/mcp'); checks += 1; return live; },
    emailReady: () => true,
    sendEmail: async (mail) => { sent.push(mail.kind); return {}; },
  });
  await alerts.setAlert(owner.id, slug, true, new Date(START));
  for (let hour = 1; hour <= 49; hour += 1) await run(hour);
  assert.deepEqual([sent, checks], [[], 2], 'one check a day, and the new address works');
  live = 'unreachable';
  samples = [{ at: at(100), status: 'ok' }];
  for (let hour = 50; hour <= 100; hour += 1) await run(hour);
  assert.deepEqual(sent, ['down'], 'the new address is down, although the old one answers');
  live = 'live_ok';
  for (let hour = 101; hour <= 125; hour += 1) await run(hour);
  assert.deepEqual(sent, ['down', 'recovered']);

  // Changed in git: the daily check counts again, but only from then on.
  change = { at: at(200), in_git: true };
  samples = [{ at: at(150), status: 'unreachable' }, { at: at(190), status: 'unreachable' }];
  live = 'unreachable';
  await run(201);
  assert.equal(sent.length, 2);
  samples.push({ at: at(210), status: 'unreachable' }, { at: at(234), status: 'unreachable' });
  await run(235);
  assert.deepEqual(sent, ['down', 'recovered', 'down']);
  samples.push({ at: at(250), status: 'ok' });
  await run(251);
  assert.equal(sent.length, 4);

  // One failure before the change and one after it are not two failures of one address.
  samples.push({ at: at(270), status: 'unreachable' });
  await run(271);
  change = { at: at(280), in_git: true };
  samples.push({ at: at(294), status: 'unreachable' });
  await run(295);
  assert.equal(sent.length, 4);
  samples.push({ at: at(318), status: 'unreachable' });
  await run(319);
  assert.deepEqual(sent.slice(4), ['down']);
  await alerts.setAlert(owner.id, slug, false);
}

function testEmailText() {
  const token = 'a'.repeat(64);
  const down = buildMcpAlertEmail({
    kind: 'down', name: '<b>Ann</b>', serverName: 'Demo\r\nBcc: x@example.com <img>', slug: SLUG, outageAt: at(24), checkedAt: at(48), token,
  });
  assert.equal(/[\r\n]/.test(down.subject), false);
  assert.equal(/<img>|<b>Ann/.test(down.html), false);
  assert.match(down.text, /2027-01-11 06:00 UTC/);
  const back = buildMcpAlertEmail({ kind: 'recovered', serverName: 'Demo', slug: SLUG, outageAt: at(24), checkedAt: at(72), token });
  for (const mail of [down, back]) {
    assert.ok(mail.text.includes(`/mcp/alerts/unsubscribe?token=${token}`));
    assert.ok(mail.html.includes(`/mcp/alerts/unsubscribe?token=${token}`));
    assert.equal(/\bsafe\b/i.test(mail.text), false);
  }
}

function testVerifiedOwner() {
  const manual = { slug: SLUG, owner_user_id: 7 };
  const approved = { slug: SLUG, userId: 7, status: 'approved' };
  const is = (claims, row = manual) => alerts.isVerifiedOwner(7, SLUG, { claims, manual: row });
  assert.equal(is([approved]), true);
  assert.equal(is([]), false, 'submitting a listing is not proof');
  assert.equal(is([{ ...approved, status: 'pending' }]), false);
  assert.equal(is([{ ...approved, userId: 8 }]), false);
  assert.equal(is([{ ...approved, slug: 'other' }]), false);
  assert.equal(is([approved], { ...manual, owner_user_id: 8 }), false);
  assert.equal(is([approved], null), false);
}

async function testCounts() {
  const now = new Date();
  const from = (referer, ua = 'Mozilla/5.0', query = {}) => ({ headers: { referer, 'user-agent': ua }, query });
  const camo = from(undefined, 'github-camo (876de43e)');
  await growth.recordBadgeView(camo, 'alpha', now);
  await growth.recordBadgeView(camo, 'alpha', now);
  await growth.recordBadgeView(camo, 'beta', now);
  await growth.recordBadgeView(from('https://www.docs.example.com/page?secret=1'), 'alpha', now);
  await growth.recordBadgeView(from(undefined), 'alpha', now);
  for (const fake of ['http://127.0.0.1/', 'http://localhost:4000/', 'not a url']) await growth.recordBadgeView(from(fake), 'alpha', now);
  assert.equal(await growth.recordBadgeView(from('https://www.influzer.ai/mcp/alpha'), 'alpha', now), false, 'our own pages do not count');

  const click = { utm_source: 'readme-badge' };
  assert.equal(await growth.recordBadgeClick(from('https://github.com/'), 'alpha', now), false, 'a normal visit is not a click');
  assert.equal(await growth.recordBadgeClick(from('https://github.com/', 'Googlebot/2.1', click), 'alpha', now), false);
  assert.equal(await growth.recordBadgeClick(from('https://github.com/', 'Mozilla/5.0', click), 'alpha', now), true);

  const today = now.toISOString();
  const claim = (slug, status) => ({ slug, status, createdAt: today, reviewedAt: today });
  const stats = await growth.getOwnerGrowth({
    now,
    claims: [claim('alpha', 'approved'), claim('alpha', 'approved'), claim('beta', 'approved'), claim('gamma', 'pending')],
  });
  assert.equal(stats.badgeViews, 8);
  assert.equal(stats.badgeClicks, 1);
  assert.equal(stats.linkingSites, 3, 'two listings on GitHub and one website');
  assert.deepEqual(stats.claims, { total: 2, inWindow: 2, pending: 1 });
  assert.deepEqual(stats.alerts, { signups: 2, active: 1 });
  assert.equal(stats.targets.claims, 500);
  assert.equal(stats.topListings[0].slug, 'alpha');
  assert.equal(JSON.stringify(stats).includes('secret'), false);

  // Made-up referrers cannot add rows without end.
  for (let i = 0; i < growth.MAX_NEW_SOURCES_PER_DAY + 20; i += 1) {
    await growth.recordBadgeView(from(`https://s${i}.example.org/`), 'alpha', now);
  }
  const db = await getDatabase();
  const rows = await new Promise((resolve, reject) => db.db.get('SELECT COUNT(DISTINCT source) AS n FROM mcp_badge_daily', (err, row) => (err ? reject(err) : resolve(row.n))));
  assert.ok(rows <= growth.MAX_NEW_SOURCES_PER_DAY + 2, String(rows));
}

/** Claiming with a stubbed listing file, so the real catalog is not written. */
async function testClaims(owner, other) {
  const server = directory.getAllMcpServers().find((row) => /^https:\/\//.test(row.mcp_endpoint || '') && !/[{}<>]/.test(row.mcp_endpoint));
  const domain = new URL(server.mcp_endpoint).hostname;
  let row = null;
  catalogAdmin.findManualServer = () => row;
  catalogAdmin.upsertManualServer = (next) => { row = { ...next }; };
  const noNetwork = { fetchImpl: async () => { throw new Error('offline'); } };

  const stranger = await claimsService.createClaim({ id: other.id, email: 'other@gmail.com' }, { slug: server.slug }, noNetwork);
  assert.equal(stranger.claim.status, 'pending', 'no proof, no ownership');
  assert.equal(row, null);
  assert.equal(claimsService.publicClaim(stranger.claim).badge, null, 'the badge comes after the proof');

  // An account that only submitted the listing can still prove it is the owner.
  row = { slug: server.slug, owner_user_id: owner.id };
  assert.equal(alerts.isVerifiedOwner(owner.id, server.slug, { manual: row }), false);
  const mine = await claimsService.createClaim({ id: owner.id, email: `me@${domain}` }, { slug: server.slug }, noNetwork);
  assert.equal(mine.claim.status, 'approved', 'a slug alone is enough to claim');
  assert.match(claimsService.publicClaim(mine.claim).badge.markdown, /utm_source=readme-badge/);
  assert.equal(alerts.isVerifiedOwner(owner.id, server.slug, { manual: row }), true);
  await assert.rejects(claimsService.createClaim({ id: owner.id, email: `me@${domain}` }, { slug: server.slug }, noNetwork), /already claimed/);
  await assert.rejects(claimsService.createClaim({ id: other.id, email: `you@${domain}` }, { slug: server.slug }, noNetwork), /already has an owner/);
  return server;
}

async function testRoutes(owner, other, server) {
  const express = require('express');
  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use((req, res, next) => {
    const id = Number(req.get('x-test-user')) || null;
    req.session = { csrfToken: 'csrf', userId: id };
    if (id) req.user = { id };
    res.locals.cspNonce = 'n';
    next();
  });
  alerts.registerMcpAlertRoutes(app);
  const listener = http.createServer(app);
  await new Promise((resolve) => listener.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${listener.address().port}`;
  const post = (url, user, body, headers = {}) => fetch(base + url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': 'csrf', ...(user ? { 'x-test-user': String(user.id) } : {}), ...headers },
    body: JSON.stringify(body),
  });
  try {
    const url = `/api/mcp/alerts/${server.slug}`;
    assert.equal((await post(url, null, { enabled: true })).status, 401);
    assert.equal((await post(url, owner, { enabled: true }, { 'x-csrf-token': 'wrong' })).status, 403);
    assert.equal((await post(url, other, { enabled: true })).status, 403, 'not the owner');
    assert.equal((await post(url, owner, { enabled: 'yes' })).status, 400);
    assert.equal((await alerts.activeAlertSlugs(owner.id)).has(server.slug), false, 'off until the owner turns it on');
    assert.equal((await post(url, owner, { enabled: true })).status, 200);
    assert.equal((await alerts.activeAlertSlugs(owner.id)).has(server.slug), true);

    const db = await getDatabase();
    const { token } = await new Promise((resolve, reject) => db.db.get('SELECT token FROM mcp_alert_subscriptions WHERE slug = ?', [server.slug], (err, r) => (err ? reject(err) : resolve(r))));
    const link = `${base}/mcp/alerts/unsubscribe?token=${token}`;
    const opened = await fetch(link);
    assert.equal(opened.status, 200);
    assert.match(await opened.text(), /Stop alerts/);
    assert.equal((await alerts.activeAlertSlugs(owner.id)).has(server.slug), true, 'opening the link changes nothing');
    const oneClick = await fetch(link, {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'List-Unsubscribe=One-Click',
    });
    assert.equal(oneClick.status, 200);
    assert.equal((await alerts.activeAlertSlugs(owner.id)).has(server.slug), false);
    assert.equal((await fetch(link, { method: 'POST' })).status, 200, 'twice is fine');
    const wrong = `${base}/mcp/alerts/unsubscribe?token=${crypto.randomBytes(32).toString('hex')}`;
    assert.equal((await fetch(wrong)).status, 404);
    assert.equal((await fetch(wrong, { method: 'POST' })).status, 404);
    assert.equal((await fetch(`${base}/mcp/alerts/unsubscribe`)).status, 404);
  } finally {
    await new Promise((resolve) => listener.close(resolve));
  }
}

async function main() {
  const db = await getDatabase();
  const user = (email) => db.createUser({ email, provider: 'google', providerId: email, name: 'Ann' });
  const owner = await user('owner@example.com');
  const other = await user('other@example.com');

  testAdvance();
  testEmailText();
  testVerifiedOwner();
  await assert.rejects(sendMcpAlertEmail({ kind: 'down', slug: SLUG, token: 'x' }), /not configured/);
  await testEmails(db, owner, other);
  await testHeldAndRetried(owner);
  await testCounts();
  await testRenamedListing(owner, other);
  await testChangedAddress(owner);
  await testRoutes(owner, other, await testClaims(owner, other));

  process.env.MCP_OWNER_ALERTS = '0';
  assert.equal(alerts.startMcpOwnerAlerts(), null);
  console.log('mcp owner alerts ok');
}

main().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
