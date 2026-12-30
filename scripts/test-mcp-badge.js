'use strict';

const assert = require('node:assert/strict');
const dns = require('dns').promises;
const fs = require('fs');
const os = require('os');
const path = require('path');

// Stored checks come from a throwaway file, and hostnames resolve without a network.
const historyPath = path.join(os.tmpdir(), `mcp-badge-history-${process.pid}.json`);
process.env.MCP_PROBE_HISTORY_PATH = historyPath;
fs.writeFileSync(historyPath, '{"samples":{}}');
process.on('exit', () => fs.rmSync(historyPath, { force: true }));
dns.lookup = async () => [{ address: '8.8.8.8', family: 4 }];

const {
  buildHandshakeBadgeSvg,
  resolveBadgeStyle,
  badgeUrlForSlug,
  badgeMarkdown,
  badgeText,
  badgeHrefForSlug,
  MAX_CHECK_AGE_MS,
  STATUS_STYLE,
} = require('../services/mcpHandshakeBadge');
const {
  svgForProbeUrl,
  probeMcpUrl,
  clearHandshakeBadgeCache,
  handleBadgeRequest,
  badgeRequestLimit,
  LIVE_CHECKS_AT_ONCE,
  LIVE_CHECKS_PER_MINUTE,
} = require('../services/mcpProbeService');
const {
  rememberHandshake,
  handshakeClockStatus,
  latestCheck,
  mergeHandshakeEntry,
  listingHandshakeSvg,
  clearHandshakeOverlay,
} = require('../services/mcpHandshakeOverlay');
const { buildInstallSnippets } = require('../services/mcpInstallSnippets');

const GREEN = /#22c55e|#16a34a|#15803d|#10b981|#059669|#4ade80|#86efac/i;

function mockRes() {
  const headers = {};
  return {
    headers,
    statusCode: 200,
    body: null,
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    removeHeader(k) {
      delete headers[String(k).toLowerCase()];
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(body) {
      this.body = body;
      return this;
    },
  };
}

function testFreshness() {
  const now = Date.parse('2027-01-10T12:00:00.000Z');
  const at = (ms) => new Date(now - ms).toISOString();
  const text = (liveStatus, checkedAt) => badgeText({ liveStatus, checkedAt, now });

  assert.equal(text('live_ok', at(0)), 'working · 10 Jan 2027');
  assert.equal(text('auth_required', at(1000)), 'needs login · 10 Jan 2027');
  assert.equal(text('unreachable', at(1000)), 'not responding · 10 Jan 2027');
  assert.equal(text('live_ok', at(MAX_CHECK_AGE_MS)), 'working · 8 Jan 2027');
  assert.equal(text('live_ok', at(MAX_CHECK_AGE_MS + 1)), 'not checked since 8 Jan 2027');
  assert.equal(text('unreachable', at(MAX_CHECK_AGE_MS + 1)), 'not checked since 8 Jan 2027');
  // Missing, unreadable and future dates are not a recent check.
  for (const bad of [undefined, null, '', 'yesterday', at(-24 * 60 * 60 * 1000)]) {
    assert.equal(text('live_ok', bad), 'not checked');
    assert.equal(/working/.test(buildHandshakeBadgeSvg({ liveStatus: 'live_ok', checkedAt: bad, now })), false);
  }
  assert.equal(text(undefined, at(0)), 'not checked since 10 Jan 2027');
  assert.equal(badgeText({ liveStatus: 'live_ok', checkedAt: at(0), now, compact: true }), 'working');
}

async function testNewestCheckWins() {
  clearHandshakeOverlay();
  const hoursAgo = (hours) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
  rememberHandshake({ slug: 'two-sources', liveStatus: 'live_ok', probedAt: hoursAgo(20) });
  assert.equal(latestCheck({ slug: 'two-sources' }).status, 'live_ok');
  fs.writeFileSync(historyPath, JSON.stringify({
    samples: { 'two-sources': [{ at: hoursAgo(2), status: 'error' }] },
  }));
  assert.equal(latestCheck({ slug: 'two-sources' }).status, 'unreachable');
  assert.equal(latestCheck({ slug: 'never-seen' }), null);

  // An old seed record must not hide a newer daily check.
  const daily = { endpoint_status: 'ok', validated_at: hoursAgo(1) };
  assert.equal(mergeHandshakeEntry({ slug: 'two-sources' }, daily), daily);
}

async function testOldCheckIsCheckedAgain() {
  clearHandshakeOverlay();
  clearHandshakeBadgeCache();
  const old = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
  const url = 'https://old-check.example.com/mcp';
  rememberHandshake({ slug: 'old-check', url, liveStatus: 'live_ok', probedAt: old });
  let release;
  const slow = new Promise((resolve) => { release = resolve; });
  const fetchLiveMcpTools = async () => {
    await slow;
    return { status: 'auth_required', tools: [], httpStatus: 401 };
  };
  const waiting = await svgForProbeUrl(url, { slug: 'old-check', fetchLiveMcpTools, budgetMs: 10 });
  assert.match(waiting.svg, /not checked since/);
  assert.equal(waiting.maxAgeSec, 60);
  release();
  await new Promise((resolve) => setTimeout(resolve, 50));
  const after = await svgForProbeUrl(url, { slug: 'old-check', fetchLiveMcpTools });
  assert.match(after.svg, /needs login · /);
}

/** Older READMEs use ?url=. They must follow the same stored checks as ?slug=. */
function testUrlAndSlugAgree() {
  clearHandshakeOverlay();
  const { getAllMcpServers } = require('../services/mcpDirectoryService');
  const { httpsRemoteUrl } = require('../services/mcpInstallSnippets');
  const server = getAllMcpServers().find((row) => httpsRemoteUrl(row));
  const at = new Date().toISOString();
  fs.writeFileSync(historyPath, JSON.stringify({ samples: { [server.slug]: [{ at, status: 'unreachable' }] } }));
  assert.equal(latestCheck({ url: httpsRemoteUrl(server) }).status, 'unreachable');
  assert.equal(latestCheck({ slug: server.slug }).status, 'unreachable');
}

/** The catalog stays in memory, so pages must build the badge when they render. */
function testScoreboardBadgeAges() {
  const { scoreboardRow } = require('../services/mcpScoreboardService');
  const quality = { live_status: 'live_ok', probed_at: new Date().toISOString() };
  quality.handshake_svg = listingHandshakeSvg(quality);
  assert.match(quality.handshake_svg, /working/);
  quality.probed_at = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
  assert.equal(/working/.test(scoreboardRow({ slug: 'aging', name: 'Aging', quality }, 1).handshake_svg), false);
}

/** A rate limit or a redirect is an answer we cannot read, not an outage. */
async function testUnclearReplyIsNotDown() {
  const { getAllMcpServers } = require('../services/mcpDirectoryService');
  const { httpsRemoteUrl } = require('../services/mcpInstallSnippets');
  const { samplesForSlug, flushProbeSamples } = require('../services/mcpProbeHistory');
  const server = getAllMcpServers().find((row) => httpsRemoteUrl(row) && !/\/sse\/?$/.test(httpsRemoteUrl(row)));
  const ask = async (live) => {
    clearHandshakeOverlay();
    clearHandshakeBadgeCache();
    flushProbeSamples(); // so a sample of the round before does not count in this one
    fs.writeFileSync(historyPath, '{"samples":{}}');
    const opts = { fetchLiveMcpTools: async () => ({ tools: [], ...live }) };
    // The image uses an unlisted address, because a listed one may have a stored check from today.
    const out = await svgForProbeUrl('https://unclear.example.com/mcp', opts);
    await probeMcpUrl(httpsRemoteUrl(server), opts);
    return { svg: out.svg, samples: samplesForSlug(server.slug).length };
  };
  for (const httpStatus of [302, 400, 429]) {
    const unclear = await ask({ status: 'error', httpStatus });
    assert.match(unclear.svg, /not checked/, String(httpStatus));
    assert.equal(unclear.samples, 0, 'and it never counts towards an outage');
  }
  for (const live of [{ status: 'unreachable' }, { status: 'error', httpStatus: 404 }, { status: 'error', httpStatus: 503 }]) {
    const down = await ask(live);
    assert.match(down.svg, /not responding/);
    assert.equal(down.samples, 1);
  }
}

async function testLiveCheckCap() {
  clearHandshakeOverlay();
  clearHandshakeBadgeCache();
  let started = 0;
  let release;
  const slow = new Promise((resolve) => { release = resolve; });
  const ask = (i, fetchLiveMcpTools) => svgForProbeUrl(`https://cap-${i}.example.com/mcp`, { fetchLiveMcpTools, budgetMs: 200 });
  const waiting = Array.from({ length: LIVE_CHECKS_AT_ONCE + 5 }, (_, i) => ask(i, async () => {
    started += 1;
    await slow;
    return { status: 'ok', tools: [] };
  }));
  const over = await waiting[LIVE_CHECKS_AT_ONCE];
  assert.match(over.svg, /not checked/);
  assert.equal(over.maxAgeSec, 60);
  await Promise.all(waiting);
  assert.equal(started, LIVE_CHECKS_AT_ONCE);
  release();
  await new Promise((resolve) => setTimeout(resolve, 50));

  clearHandshakeBadgeCache();
  started = 0;
  for (let i = 100; i < 100 + LIVE_CHECKS_PER_MINUTE + 5; i += 1) {
    await ask(i, async () => { started += 1; return { status: 'ok', tools: [] }; });
  }
  assert.equal(started, LIVE_CHECKS_PER_MINUTE);
  clearHandshakeBadgeCache();
}

async function testGoneHostname() {
  clearHandshakeBadgeCache();
  const lookup = dns.lookup;
  dns.lookup = async () => { throw Object.assign(new Error('lookup'), { code: 'EAI_AGAIN' }); };
  const ours = await svgForProbeUrl('https://busy.example.com/mcp', { slug: 'busy' });
  assert.match(ours.svg, /not checked/, 'a lookup that fails on our side says nothing about the server');
  await assert.rejects(probeMcpUrl('https://busy.example.com/mcp'), { status: 503, code: 'lookup_failed' });
  dns.lookup = async () => { throw Object.assign(new Error('lookup'), { code: 'ENOTFOUND' }); };
  const gone = await svgForProbeUrl('https://gone.example.com/mcp', { slug: 'gone' });
  dns.lookup = lookup;
  assert.equal(gone.status, 200);
  assert.match(gone.svg, /not responding · /);
}

async function main() {
  testFreshness();
  await testNewestCheckWins();
  await testOldCheckIsCheckedAgain();
  await testGoneHostname();
  testUrlAndSlugAgree();
  testScoreboardBadgeAges();
  await testUnclearReplyIsNotDown();
  await testLiveCheckCap();

  const today = new Date().toISOString();
  const live = buildHandshakeBadgeSvg({ liveStatus: 'live_ok', checkedAt: today });
  assert.match(live, /working · /);
  assert.match(live, /MCP server/);
  assert.match(live, /#4f46e5/);
  assert.equal(GREEN.test(live), false);
  assert.equal(/safe/i.test(live.replace('not a SAFE badge', '')), false);
  assert.match(live, /not a SAFE badge/);

  const gated = buildHandshakeBadgeSvg({ liveStatus: 'auth_required', checkedAt: today });
  assert.match(gated, /needs login · /);
  assert.match(gated, /#d97706/);
  assert.equal(GREEN.test(gated), false);

  const down = buildHandshakeBadgeSvg({ liveStatus: 'unreachable', checkedAt: today });
  assert.match(down, /not responding · /);
  assert.match(down, /#6b7280/);

  const stdio = buildHandshakeBadgeSvg({ errorCode: 'stdio_only' });
  assert.match(stdio, />stdio</);
  assert.equal(resolveBadgeStyle({ errorCode: 'url_required' }).right, 'url required');
  assert.equal(STATUS_STYLE.live_ok.color, '#4f46e5');

  const md = badgeMarkdown({
    badgeUrl: badgeUrlForSlug('influzer-mcp-discovery'),
    href: badgeHrefForSlug('influzer-mcp-discovery'),
  });
  assert.match(md, /\/api\/v1\/probe\/badge\?slug=influzer-mcp-discovery/);
  assert.match(md, /\[!\[MCP server status\]/);
  assert.match(md, /\]\(https:\/\/www\.influzer\.ai\/mcp\/influzer-mcp-discovery\?utm_source=readme-badge\)$/);
  assert.equal(badgeRequestLimit({ query: { slug: 'a' } }) > badgeRequestLimit({ query: { url: 'https://a.example' } }), true);
  assert.equal(badgeRequestLimit({ query: { slug: 'a', url: 'https://a.example' } }), badgeRequestLimit({ query: {} }));

  const remote = buildInstallSnippets({
    slug: 'influzer-mcp-discovery',
    name: 'Influzer MCP Discovery',
    mcp_endpoint: 'https://www.influzer.ai/mcp/discovery',
  });
  assert.ok(remote.badge_url.includes('slug=influzer-mcp-discovery'));
  assert.ok(remote.badge_markdown.includes(remote.badge_url));
  assert.ok(remote.markdown.includes(remote.badge_markdown));

  const local = buildInstallSnippets({
    slug: 'github',
    name: 'GitHub',
    transport: 'stdio',
    install_command: 'claude mcp add github -- npx -y @modelcontextprotocol/server-github',
  });
  assert.equal(local.badge_url, null);
  assert.equal(local.badge_markdown, null);
  assert.equal(local.markdown.includes('/api/v1/probe/badge'), false);

  clearHandshakeBadgeCache();
  let fetches = 0;
  const fetchLiveMcpTools = async () => {
    fetches += 1;
    return {
      status: 'ok',
      tools: [{ name: 'search', description: 'Search' }],
      httpStatus: 200,
      serverInfo: { name: 'example', version: '1' },
    };
  };
  const first = await svgForProbeUrl('https://example.com/mcp', { fetchLiveMcpTools });
  assert.equal(first.status, 200);
  assert.match(first.svg, /working · /);
  const second = await svgForProbeUrl('https://example.com/mcp', { fetchLiveMcpTools });
  assert.equal(fetches, 1);
  assert.equal(second.svg, first.svg);

  clearHandshakeBadgeCache();
  const blocked = await svgForProbeUrl('https://127.0.0.1/mcp');
  assert.equal(blocked.status, 400);
  assert.match(blocked.svg, /blocked/);

  const missing = mockRes();
  await handleBadgeRequest({ query: {} }, missing);
  assert.equal(missing.statusCode, 400);
  assert.match(String(missing.body), /url required/);
  assert.match(missing.headers['content-type'], /image\/svg\+xml/);
  assert.equal(missing.headers['access-control-allow-origin'], '*');
  assert.match(missing.headers['cache-control'], /max-age=/);

  const noSlug = mockRes();
  await handleBadgeRequest({ query: { slug: 'this-server-does-not-exist-zzz' } }, noSlug);
  assert.equal(noSlug.statusCode, 404);
  assert.match(String(noSlug.body), /not found/);

  clearHandshakeOverlay();
  clearHandshakeBadgeCache();
  rememberHandshake({
    url: 'https://macaly.example.com/mcp',
    slug: 'macaly-clock',
    liveStatus: 'auth_required',
    probedAt: today,
  });
  assert.equal(handshakeClockStatus({ url: 'https://macaly.example.com/mcp' }), 'auth_required');
  assert.equal(handshakeClockStatus({ slug: 'macaly-clock' }), 'auth_required');
  let overlayFetches = 0;
  const overlayFetch = async () => {
    overlayFetches += 1;
    return {
      status: 'ok',
      tools: [{ name: 'search', description: 'Search' }],
      httpStatus: 200,
    };
  };
  const overlayBadge = await svgForProbeUrl('https://macaly.example.com/mcp', {
    fetchLiveMcpTools: overlayFetch,
    slug: 'macaly-clock',
  });
  assert.equal(overlayFetches, 0);
  assert.equal(overlayBadge.status, 200);
  assert.match(overlayBadge.svg, /needs login · /);
  assert.match(overlayBadge.svg, /#d97706/);

  // The seed file still says ok from October 2026. A newer stored check decides.
  fs.writeFileSync(historyPath, JSON.stringify({ samples: { 'influzer-mcp-discovery': [{ at: today, status: 'ok' }] } }));
  const seeded = mockRes();
  await handleBadgeRequest({ query: { slug: 'influzer-mcp-discovery', preview: '1' } }, seeded);
  assert.equal(seeded.statusCode, 200);
  assert.match(String(seeded.body), /working · /);

  require('../services/mcpProbeHistory').flushProbeSamples(); // now, or it writes the file again after the cleanup
  console.log('mcp handshake badge tests passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
