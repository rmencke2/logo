'use strict';

/**
 * Fresh handshake facts (seed file + in-memory probe cache) merged onto listing quality.
 * Never a SAFE badge.
 */

const fs = require('fs');
const path = require('path');
const { httpsRemoteUrl } = require('./mcpInstallSnippets');
const { buildHandshakeBadgeSvg, checkTime } = require('./mcpHandshakeBadge');
const { samplesForSlug } = require('./mcpProbeHistory');
const { addressChangeOf, storedResultCounts } = require('./mcpAddressChange');
const { resolveLiveStatus } = require('../scripts/utils/mcp-quality');
const { endpointToLive } = require('./mcpHandshakeDiffService');

const SEED_PATH = path.join(__dirname, '..', 'data', 'mcp-handshake-seed.json');
const WARM_PATH =
  process.env.MCP_HANDSHAKE_WARM_PATH ||
  path.join(__dirname, '..', 'data', 'mcp-handshake-warm.json');
const OVERLAY_TTL_MS = Number(process.env.MCP_HANDSHAKE_OVERLAY_TTL_MS) || 10 * 60 * 1000;

const byUrl = new Map();
const bySlug = new Map();
let seedCache;

const LIVE_TO_ENDPOINT = {
  live_ok: 'ok',
  auth_required: 'auth_required',
  unreachable: 'unreachable',
};

function liveToEndpoint(liveStatus) {
  return LIVE_TO_ENDPOINT[liveStatus] || null;
}

function readServersFile(filePath) {
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!raw || typeof raw !== 'object') return {};
    return raw.servers && typeof raw.servers === 'object' ? raw.servers : raw;
  } catch {
    return {};
  }
}

function loadSeed() {
  if (seedCache) return seedCache;
  seedCache = {
    ...readServersFile(SEED_PATH),
    ...readServersFile(WARM_PATH),
  };
  return seedCache;
}

function persistWarmFile() {
  const servers = { ...readServersFile(WARM_PATH) };
  for (const [slug, rec] of bySlug.entries()) {
    if (!rec || !rec.endpoint_status) continue;
    servers[slug] = {
      endpoint_status: rec.endpoint_status,
      validation_method: rec.validation_method || 'live_mcp',
      validated_at: rec.validated_at,
    };
  }
  const payload = {
    updated_at: new Date().toISOString(),
    note: 'Boot warm-probe of featured / traffic Top 100 / business Top 100 HTTPS remotes. Not a SAFE badge. Stdio is skipped.',
    servers,
  };
  fs.mkdirSync(path.dirname(WARM_PATH), { recursive: true });
  fs.writeFileSync(WARM_PATH, JSON.stringify(payload, null, 2) + '\n');
  seedCache = null;
}

const HANDSHAKE_DONE = new Set(['live_ok', 'auth_required', 'unreachable']);

function listWarmProbeTargets() {
  const {
    getTop100McpServers,
    getAllMcpServers,
    findMcpServerBySlug,
  } = require('./mcpDirectoryService');
  const { loadBusinessTop100Config } = require('../data/mcp-business-top100');
  const seen = new Set();
  const targets = [];
  const pool = [...getTop100McpServers()];
  for (const server of getAllMcpServers()) {
    if (server.featured) pool.push(server);
  }
  for (const item of loadBusinessTop100Config().items || []) {
    const slug = String(item.slug || '').trim().toLowerCase();
    if (!slug) continue;
    const server = findMcpServerBySlug(slug);
    if (server) pool.push(server);
  }
  for (const server of pool) {
    const slug = String(server.slug || '').trim().toLowerCase();
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    const url = httpsRemoteUrl(server);
    if (!url) continue;
    const status = server.quality?.live_status;
    // Retry unreachable: a parser bug (plain 401) used to stick as unreachable in the warm file.
    if (status === 'live_ok' || status === 'auth_required') continue;
    targets.push({ slug, url, name: server.name || slug });
  }
  return targets;
}

/**
 * Handshake featured + traffic Top 100 + business Top 100 HTTPS remotes that still need a probe.
 * Stdio is skipped. Results overlay listings and persist to the warm file.
 */
async function warmProbeHttpsListings(opts = {}) {
  if (opts.enabled === false || process.env.MCP_WARM_PROBE === '0') {
    return { skipped: true, probed: 0, targets: [] };
  }
  const probeMcpUrl = opts.probeMcpUrl || require('./mcpProbeService').probeMcpUrl;
  const targets = opts.targets || listWarmProbeTargets();
  const summary = {
    skipped: false,
    probed: 0,
    live_ok: 0,
    auth_required: 0,
    unreachable: 0,
    targets: targets.map((t) => t.slug),
  };

  for (const target of targets) {
    try {
      const result = await probeMcpUrl(target.url, opts.probeOpts);
      rememberFromProbe(result, target.slug);
      const status = result.live_status || 'unreachable';
      if (summary[status] !== undefined) summary[status] += 1;
    } catch (err) {
      if (err.code === 'lookup_failed') continue; // our trouble, not theirs
      rememberHandshake({
        url: target.url,
        slug: target.slug,
        liveStatus: 'unreachable',
        probedAt: new Date().toISOString(),
      });
      summary.unreachable += 1;
    }
    summary.probed += 1;
  }

  if (opts.persist !== false && summary.probed > 0) persistWarmFile();
  return summary;
}

async function startWarmHandshakeProbe() {
  if (process.env.MCP_WARM_PROBE === '0') return { skipped: true, probed: 0, targets: [] };
  const summary = await warmProbeHttpsListings();
  if (summary.skipped) return summary;
  console.log(
    `MCP warm handshake: ${summary.probed} probed (${summary.live_ok} live_ok, ${summary.auth_required} auth_required, ${summary.unreachable} unreachable) — not a SAFE badge`,
  );
  return summary;
}

// A checked URL is written as https://host/ where the listing can say https://host.
const addressKey = (url) => String(url).trim().replace(/\/+$/, '').toLowerCase();

/** A result from this server knows its address. Others count only if they are about the current one. */
function isAboutListing(rec, slug, url) {
  if (!addressChangeOf(slug)) return true;
  if (rec.url) return Boolean(url) && rec.url === addressKey(url);
  return storedResultCounts(slug, rec.validated_at);
}

function overlayRecord({ url, slug, liveStatus, probedAt, expires }) {
  const endpoint_status = liveToEndpoint(liveStatus);
  if (!endpoint_status && liveStatus !== 'not_probed') return null;
  return {
    url: url ? addressKey(url) : null,
    live_status: liveStatus,
    endpoint_status: endpoint_status || '',
    validated_at: probedAt || new Date().toISOString(),
    validation_method: 'live_mcp',
    expires: expires || 0,
  };
}

function previousLiveStatus(slug) {
  const rec = peekHandshake({ slug });
  if (rec) {
    if (HANDSHAKE_DONE.has(rec.live_status)) return rec.live_status;
    const mapped = resolveLiveStatus({}, rec);
    if (HANDSHAKE_DONE.has(mapped)) return mapped;
  }
  try {
    const { findMcpServerBySlug } = require('./mcpDirectoryService');
    const status = findMcpServerBySlug(slug)?.quality?.live_status;
    if (HANDSHAKE_DONE.has(status)) return status;
  } catch {
    /* catalog lookup is optional */
  }
  return null;
}

function noteOverlayFlip(slug, rec) {
  if (!slug || !rec || !HANDSHAKE_DONE.has(rec.live_status)) return;
  const from = previousLiveStatus(slug);
  if (from === rec.live_status) return;
  try {
    const { handshakeFlipEvent, appendHandshakeEvents } = require('./mcpHandshakeDiffService');
    const event = handshakeFlipEvent({
      slug,
      from_status: from,
      to_status: rec.live_status,
      at: rec.validated_at,
      source: 'probe',
    });
    if (event) appendHandshakeEvents([event], { local: true });
  } catch (err) {
    console.error('Handshake diff record failed:', err.message || err);
  }
}

function rememberHandshake({ url, slug, slugs, liveStatus, probedAt } = {}) {
  const rec = overlayRecord({
    url,
    slug,
    liveStatus,
    probedAt,
    expires: Date.now() + OVERLAY_TTL_MS,
  });
  if (!rec) return;
  const ids = [slug, ...(slugs || [])].filter(Boolean);
  const primary = slug || ids[0];
  if (primary) noteOverlayFlip(primary, rec);
  if (url) byUrl.set(String(url).trim().toLowerCase(), rec);
  for (const id of ids) {
    bySlug.set(String(id).trim().toLowerCase(), rec);
  }
}

function rememberFromProbe(result, extraSlug) {
  if (!result || !result.live_status) return;
  rememberHandshake({
    url: result.url,
    slug: extraSlug,
    slugs: (result.catalog || []).map((hit) => hit.slug),
    // An unclear reply is not proof of an outage. Remembered as "no result", so pages do not ask again at once.
    liveStatus: result.inconclusive ? 'not_probed' : result.live_status,
    probedAt: result.probed_at,
  });
}

function isFresh(rec) {
  return rec && (!rec.expires || rec.expires > Date.now());
}

function peekHandshake({ url, slug } = {}) {
  if (slug) {
    const live = bySlug.get(String(slug).trim().toLowerCase());
    if (isFresh(live) && isAboutListing(live, slug, url)) return live;
    const seeded = loadSeed()[String(slug).trim().toLowerCase()];
    if (seeded && isAboutListing(seeded, slug, url)) return seeded;
  }
  if (url) {
    const live = byUrl.get(String(url).trim().toLowerCase());
    if (isFresh(live)) return live;
  }
  return null;
}

/**
 * Shared listing/badge clock. Overlay (warm + seed + in-memory) first,
 * then catalog quality. null means the badge may live-probe.
 */
function handshakeClockStatus({ url, slug } = {}) {
  const rec = peekHandshake({ url, slug });
  if (rec) {
    if (HANDSHAKE_DONE.has(rec.live_status)) return rec.live_status;
    const mapped = resolveLiveStatus({}, rec);
    if (HANDSHAKE_DONE.has(mapped)) return mapped;
  }

  if (slug) {
    const { findMcpServerBySlug } = require('./mcpDirectoryService');
    const status = findMcpServerBySlug(slug)?.quality?.live_status;
    if (HANDSHAKE_DONE.has(status)) return status;
  }

  if (url) {
    const { findMcpServersByEndpoint } = require('./mcpDirectoryService');
    const status = findMcpServersByEndpoint(url, 1)[0]?.quality?.live_status;
    if (HANDSHAKE_DONE.has(status)) return status;
  }

  return null;
}

/**
 * The most recent check of a server, from every place a result is stored.
 * Says when it happened and leaves "is that recent enough" to the badge.
 * @returns {{ status: string, checkedAt: string } | null}
 */
function latestCheck({ url, slug, now = Date.now() } = {}) {
  const id = String(slug || '').trim().toLowerCase();
  const remote = String(url || '').trim().toLowerCase();
  const found = [];
  const add = (status, checkedAt) => {
    const live = HANDSHAKE_DONE.has(status) ? status : endpointToLive(status);
    const at = checkTime(checkedAt, now);
    if (live && at !== null) found.push({ status: live, checkedAt: new Date(at).toISOString(), at });
  };
  const addRecord = (rec) => rec && add(rec.live_status || rec.endpoint_status, rec.validated_at);

  // Results are stored per listing, so a badge by URL looks up the listings behind that URL.
  const { findMcpServerBySlug, findMcpServersByEndpoint } = require('./mcpDirectoryService');
  const servers = (id ? [findMcpServerBySlug(id)] : remote ? findMcpServersByEndpoint(url, 5) : []).filter(Boolean);

  // A listing can have results under an older slug too. They are as old as its own.
  const listing = servers[0]?.slug || id;
  const counts = (key, at) => storedResultCounts(id ? listing : key, at);

  if (remote) addRecord(byUrl.get(remote));
  for (const key of new Set([id, ...servers.map((server) => server.slug)].filter(Boolean))) {
    for (const rec of [bySlug.get(key), loadSeed()[key]]) {
      if (rec && isAboutListing(rec, id ? listing : key, remote)) addRecord(rec);
    }
    const sample = samplesForSlug(key).at(-1);
    if (sample && counts(key, sample.at)) add(sample.status, sample.at);
  }
  for (const { quality } of servers) {
    if (quality) add(quality.live_status, quality.probed_at);
  }

  if (!found.length) return null;
  const newest = found.reduce((best, item) => (item.at > best.at ? item : best));
  return { status: newest.status, checkedAt: newest.checkedAt };
}

function mergeHandshakeEntry(server, stored) {
  const entry = stored && storedResultCounts(server?.slug, stored.validated_at) ? stored : null;
  const overlay = peekHandshake({
    slug: server?.slug,
    url: httpsRemoteUrl(server),
  });
  if (!overlay || overlay.live_status === 'not_probed') return entry;
  // A seed or warm record can be weeks old. A newer daily check wins over it.
  if (entry?.endpoint_status && (checkTime(entry.validated_at) || 0) > (checkTime(overlay.validated_at) || 0)) {
    return entry;
  }
  return {
    ...(entry || {}),
    status: null, // it says what the daily check did with the tools; a probe stores none
    endpoint_status: overlay.endpoint_status || entry?.endpoint_status || null,
    validated_at: overlay.validated_at || entry?.validated_at || null,
    validation_method: overlay.validation_method || entry?.validation_method || 'live_mcp',
  };
}

/**
 * Call this while rendering. The catalog stays in memory for days, so a badge
 * stored with it would keep saying "working" after the check became too old.
 */
function listingHandshakeSvg(quality) {
  const status = quality?.live_status;
  if (!status || status === 'local_unprobed') return '';
  return buildHandshakeBadgeSvg({ liveStatus: status, checkedAt: quality.probed_at, compact: true });
}

function reattachQuality(server) {
  const { attachQuality } = require('./mcpDirectoryService');
  const copy = { ...server };
  delete copy.quality;
  return attachQuality(copy);
}

function safeReattachQuality(server) {
  try {
    return reattachQuality(server);
  } catch (err) {
    console.error('Listing handshake reattach failed:', err.message || err);
    return server;
  }
}

function runListingProbe(probeMcpUrl, url, slug) {
  return Promise.resolve()
    .then(() => probeMcpUrl(url))
    .then((result) => {
      rememberFromProbe(result, slug);
      return result;
    })
    .catch((err) => {
      if (err.code === 'lookup_failed') return null; // our trouble, not theirs
      rememberHandshake({
        url,
        slug,
        liveStatus: 'unreachable',
        probedAt: new Date().toISOString(),
      });
      return null;
    });
}

/**
 * Listing page: if the catalog has no handshake yet, probe once and overlay.
 * Never block the HTML response longer than the budget — slow remotes used to
 * surface as Search Console 5xx (nginx/proxy timeout → JSON error middleware).
 */
async function refreshListingHandshake(server, probeMcpUrl, opts = {}) {
  if (!server) return server;
  const url = httpsRemoteUrl(server);
  if (!url) return safeReattachQuality(server);

  const current = server.quality?.live_status;
  if (current === 'live_ok' || current === 'auth_required' || current === 'unreachable') {
    return safeReattachQuality(server);
  }

  const cached = peekHandshake({ url, slug: server.slug });
  if (
    cached &&
    (cached.live_status === 'not_probed' ||
      cached.endpoint_status === 'ok' ||
      cached.endpoint_status === 'auth_required' ||
      cached.endpoint_status === 'unreachable')
  ) {
    return safeReattachQuality(server);
  }

  if (typeof probeMcpUrl !== 'function') return safeReattachQuality(server);

  const rawBudget = opts.budgetMs ?? process.env.MCP_LISTING_PROBE_BUDGET_MS;
  const budgetMs = Math.max(1, Number(rawBudget) || 1500);
  const probePromise = runListingProbe(probeMcpUrl, url, server.slug);
  let budgetTimer;
  const winner = await Promise.race([
    probePromise.then((result) => ({ kind: 'done', result })),
    new Promise((resolve) => {
      budgetTimer = setTimeout(() => resolve({ kind: 'timeout' }), budgetMs);
    }),
  ]);
  if (budgetTimer) clearTimeout(budgetTimer);

  if (winner.kind === 'timeout') {
    // Keep probing in the background so the next request can use the overlay.
    probePromise.catch(() => {});
    return safeReattachQuality(server);
  }

  return safeReattachQuality(server);
}

function clearHandshakeOverlay() {
  byUrl.clear();
  bySlug.clear();
  seedCache = null;
}

module.exports = {
  rememberHandshake,
  rememberFromProbe,
  peekHandshake,
  handshakeClockStatus,
  latestCheck,
  mergeHandshakeEntry,
  listingHandshakeSvg,
  refreshListingHandshake,
  clearHandshakeOverlay,
  liveToEndpoint,
  listWarmProbeTargets,
  warmProbeHttpsListings,
  startWarmHandshakeProbe,
  persistWarmFile,
};
