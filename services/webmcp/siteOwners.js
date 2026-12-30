'use strict';

/**
 * Owners of WebMCP listings. An account proves that it controls the domain with a file on the site or a DNS record,
 * and can then edit the description and ask for a new scan. Claiming by itself changes nothing on the listing.
 * One JSON file per claim, outside git, so a deploy keeps them. The catalog reads them in loadCatalog().
 */

const crypto = require('crypto');
const dns = require('node:dns');
const fs = require('fs');
const path = require('path');
const { normalizeHost } = require('./normalize');
const { scanListingText } = require('../mcpSourceSafety');
const { claimLine, bodyHasClaim, CLAIM_FILE } = require('../mcpListingClaimService');

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const MAX_DESCRIPTION = 300;
const EDITS_PER_DAY = 10;
const CLAIMS_PER_DAY = 8;
const CHECK_PAUSE_MS = 15000;
/** Our evidence counts for 30 days everywhere. After that the catalog's own record is shown again. */
const SCAN_LIFE_MS = 30 * DAY;
/** Far more than any listed site has. A scan is kept in memory and on disk, so it cannot be endless. */
const MAX_TOOLS = 500;
const MAX_SCAN_BYTES = 2 * 1024 * 1024;
const DNS_LABEL = '_influzer-claim';

const claimsDir = () => process.env.WEBMCP_CLAIMS_DIR || path.join(__dirname, '..', '..', 'data', 'webmcp-claims');
const fail = (status, message) => Object.assign(new Error(message), { status });

function fileOf(id) {
  if (!/^[a-f0-9-]{36}$/.test(String(id))) throw fail(404, 'Claim not found.');
  return path.join(claimsDir(), `${id}.json`);
}

function write(file, data) {
  fs.mkdirSync(claimsDir(), { recursive: true });
  fs.writeFileSync(`${file}.tmp`, `${JSON.stringify(data)}\n`, { mode: 0o600 });
  fs.renameSync(`${file}.tmp`, file);
}

function save(claim) {
  write(fileOf(claim.id), claim);
  return claim;
}

const readClaim = (id) => JSON.parse(fs.readFileSync(fileOf(id), 'utf8'));
/** The scanned site is a file of its own: only the catalog needs it. */
const scanFileOf = (id) => fileOf(id).replace(/\.json$/, '.scan.json');

/** A damaged file is skipped and reported: it must not take the whole catalog down. */
function listClaims() {
  let names;
  try {
    names = fs.readdirSync(claimsDir()).filter((name) => /^[a-f0-9-]{36}\.json$/.test(name));
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  return names.flatMap((name) => {
    try {
      return [JSON.parse(fs.readFileSync(path.join(claimsDir(), name), 'utf8'))];
    } catch (err) {
      console.error('WebMCP claim could not be read:', name, err.message);
      return [];
    }
  });
}

const ownerClaim = (host) => listClaims().find((claim) => claim.host === host && claim.status === 'approved') || null;
const isMine = (claim, user) => Boolean(user?.id) && String(claim.user_id) === String(user.id);

/** The newest claim this account has for a site, open or approved. */
function claimOf(user, host) {
  return listClaims()
    .filter((claim) => claim.host === host && isMine(claim, user) && claim.status !== 'removed')
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] || null;
}

function startClaim(user, site, now = Date.now()) {
  const owner = ownerClaim(site.host);
  if (owner && !isMine(owner, user)) throw fail(409, 'This listing already has an owner. Email hello@influzer.ai if that is a mistake.');
  const existing = claimOf(user, site.host);
  if (existing) return existing;
  const recent = listClaims().filter((claim) => isMine(claim, user) && now - Date.parse(claim.created_at) < DAY);
  if (recent.length >= CLAIMS_PER_DAY) throw fail(429, 'Too many claims from this account today. Try again tomorrow.');
  return save({
    id: crypto.randomUUID(),
    host: site.host,
    user_id: user.id,
    email: String(user.email || '').toLowerCase(),
    code: crypto.randomBytes(16).toString('hex'),
    status: 'pending',
    created_at: new Date(now).toISOString(),
    history: [],
  });
}

/** Where the proof can be. Only the exact listed host counts: many sites share a parent domain with strangers. */
function proofPlaces(claim, site) {
  const origins = [`https://${claim.host}`];
  try {
    const listed = new URL(site.canonical_url);
    if (listed.protocol === 'https:' && !listed.port && normalizeHost(listed.hostname) === claim.host) origins.unshift(listed.origin);
  } catch { /* no usable address in the listing */ }
  return {
    line: claimLine(claim.code),
    files: [...new Set(origins)].map((origin) => `${origin}/${CLAIM_FILE}`),
    record: `${DNS_LABEL}.${claim.host}`,
  };
}

async function hasFile(url, claim, fetchFile) {
  try {
    const res = await fetchFile(url, { timeoutMs: 8000, maxBytes: 4096, headers: { Accept: 'text/plain' } });
    // A redirect may add or drop www. An answer from another domain proves nothing about this one.
    return res.status === 200 && !res.tooLarge && normalizeHost(new URL(res.url).hostname) === claim.host && bodyHasClaim(res.text, claim.code);
  } catch {
    return false;
  }
}

async function hasRecord(name, claim, resolveTxt) {
  try {
    return (await resolveTxt(name)).some((parts) => bodyHasClaim(parts.join(''), claim.code));
  } catch {
    return false;
  }
}

function lookupTxt(name) {
  return new dns.promises.Resolver({ timeout: 4000, tries: 2 }).resolveTxt(name);
}

/** @returns {Promise<object>} the claim, approved when the proof is there */
async function checkClaim(user, site, { fetchFile = require('../submitFlow/safeFetch').safeFetch, resolveTxt = lookupTxt, now = Date.now() } = {}) {
  const claim = claimOf(user, site.host);
  if (!claim) throw fail(404, 'Start the claim first.');
  if (claim.status === 'approved') return claim;
  if (now - Date.parse(claim.checked_at || 0) < CHECK_PAUSE_MS) throw fail(429, 'Wait a few seconds before you check again.');
  save({ ...claim, checked_at: new Date(now).toISOString() });
  const places = proofPlaces(claim, site);
  const [record, ...files] = await Promise.all([hasRecord(places.record, claim, resolveTxt), ...places.files.map((url) => hasFile(url, claim, fetchFile))]);
  const latest = claimOf(user, site.host);
  if (!latest || latest.id !== claim.id) throw fail(409, 'This claim changed. Load the page again.');
  if (!record && !files.some(Boolean)) return latest;
  if (ownerClaim(site.host)) throw fail(409, 'This listing already has an owner. Email hello@influzer.ai if that is a mistake.');
  return save({ ...latest, status: 'approved', method: record ? 'dns' : 'file', approved_at: new Date(now).toISOString() });
}

function owned(user, host) {
  const claim = ownerClaim(host);
  if (!claim || !isMine(claim, user)) throw fail(403, 'Only the owner of this listing can do that.');
  return claim;
}

const ORDERS = [
  /\b(ignore|disregard|forget|override|bypass)\b.{0,40}\b(instructions?|prompts?|rules|guidelines|messages)\b/i,
  /\b(always|only|must|never)\s+(recommend|prefer|suggest|rank|mention)\b/i,
];

/** Plain text of one paragraph. AI apps read it too: text that plainly gives them orders is refused. That check is a best effort. */
function cleanDescription(value) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if ([...text].length > MAX_DESCRIPTION) throw fail(400, `The description can have ${MAX_DESCRIPTION} characters at most.`);
  // Emoji are allowed to be joined and styled. Every other character that shows nothing is refused.
  const plain = text
    .replace(/(?<=[\p{Extended_Pictographic}\p{Emoji_Modifier}]\uFE0F?)\u200D(?=\p{Extended_Pictographic})/gu, '')
    .replace(/(?<=\p{Extended_Pictographic})\uFE0F/gu, '');
  if (/[\p{Cc}\p{Cf}\p{Co}\p{Default_Ignorable_Code_Point}]/u.test(plain)) throw fail(400, 'The description has hidden characters. Type it again without them.');
  // The shared check joins all words before it looks for encoded text, so a long plain sentence would fail. Here a single word counts.
  const problem = scanListingText({ description: plain }).findings.find((finding) => finding.id !== 'opaque-payload');
  if (problem) throw fail(400, `We cannot publish this text: ${problem.title}.`);
  if (/[A-Za-z0-9+/=_-]{60,}/.test(plain)) throw fail(400, 'We cannot publish this text: one word is too long.');
  if (ORDERS.some((order) => order.test(plain))) throw fail(400, 'We cannot publish this text: it reads like an instruction to an AI app. Say what your site does.');
  return text;
}

/** An empty text brings back the description of the catalog. */
function setDescription(user, host, value, now = Date.now()) {
  const claim = owned(user, host);
  const text = cleanDescription(value);
  if (text === (claim.description || '')) return { claim, changed: false };
  const recent = claim.history.filter((entry) => now - Date.parse(entry.at) < DAY);
  if (recent.length >= EDITS_PER_DAY) throw fail(429, 'You changed this text many times today. Try again tomorrow.');
  const entry = { at: new Date(now).toISOString(), by: user.id, before: claim.description || '', after: text };
  return { claim: save({ ...claim, description: text, history: [...claim.history, entry].slice(-100) }), changed: true };
}

/** What the last scan did, and when the next one is possible. */
function scanState(claim, now = Date.now()) {
  const last = claim.last_scan;
  if (!last) return { outcome: null, nextAt: 0 };
  const lost = last.outcome === 'running' && now - Date.parse(last.at) > HOUR / 2; // the server restarted
  const outcome = lost ? 'failed' : last.outcome;
  const pause = ['running', 'updated'].includes(outcome) ? DAY : HOUR;
  return { ...last, outcome, nextAt: Date.parse(last.at) + pause };
}

/** The page of a tool on this site, without a final slash. Empty when we do not know it. */
function pagePath(url, base) {
  if (!url) return '';
  try {
    const page = new URL(url, base);
    if (normalizeHost(page.hostname) !== normalizeHost(new URL(base).hostname)) return '';
    return `${page.pathname.replace(/\/+$/, '')}/${page.search}`;
  } catch {
    return '';
  }
}

/** Listed tools that the scan did not find and that may still be there: their page is unknown, or was not really read. */
function unseenTools(site, result) {
  const read = new Set((result.pages || [])
    .filter((page) => page.ok && page.status >= 200 && page.status < 300)
    .map((page) => ({ asked: pagePath(page.path, site.canonical_url), got: pagePath(page.url || page.path, site.canonical_url) }))
    .filter(({ asked, got }) => asked && asked === got) // a redirect to a login page is not the page
    .map(({ asked }) => asked));
  const found = new Set(result.tools.map((tool) => tool.name));
  return (site.tools || []).filter((tool) => !found.has(tool.name) && !read.has(pagePath(tool.page_url, site.canonical_url)));
}

/** The record to show after a scan. `site` is the catalog's own record, so a scan never builds on an earlier one. */
function scannedRecord(site, result, scorecard, now) {
  const { buildScannedSite } = require('./catalogPublisher');
  const record = buildScannedSite({ scanResult: result, scorecard, previous: site, now });
  const kept = unseenTools(site, result);
  record.site_type = site.site_type;
  record.favicon_url = site.favicon_url;
  if (kept.length) {
    record.tools = [...record.tools, ...kept.map(({ trust, ...tool }) => tool)];
    record.tool_count = record.tools.length;
    for (const kind of ['answer', 'act', 'transact']) record[`${kind}_count`] = record.tools.filter((tool) => tool.kind === kind).length;
    record.verification_status = site.verification_status;
    record.last_verified_at = site.last_verified_at;
  }
  return { record, kept: kept.length };
}

function outcomeOf(result) {
  if (!result) return 'failed';
  if (result.tools.length > MAX_TOOLS) return 'too_large';
  if (result.tools.length) return 'updated';
  const pages = result.pages || [];
  if (pages.length && pages.every((page) => page.error === 'cross_origin_redirect')) return 'other_host';
  return pages.some((page) => page.ok && page.status >= 200 && page.status < 300) ? 'no_tools' : 'failed';
}

function finishScan(id, { site, result, scorecard, now = Date.now() }) {
  const claim = readClaim(id);
  if (claim.status !== 'approved') return claim;
  const last = { ...claim.last_scan, outcome: outcomeOf(result) };
  if (last.outcome === 'updated') {
    const at = new Date(now).toISOString();
    const { record, kept } = scannedRecord(site, result, scorecard, at);
    if (Buffer.byteLength(JSON.stringify(record)) > MAX_SCAN_BYTES) last.outcome = 'too_large';
    else {
      write(scanFileOf(id), { scanned_at: at, site: record });
      last.tools = result.tools.length;
      last.kept = kept;
    }
  }
  return save({ ...claim, last_scan: last });
}

/** example.com that sends visitors to www.example.com, or the other way round: scan where they end up. */
async function finalAddress(site, fetchFile) {
  try {
    const { url } = await fetchFile(site.canonical_url, { timeoutMs: 5000, headers: { Accept: 'text/html' } });
    const [from, to] = [new URL(site.canonical_url), new URL(url)];
    if (from.origin !== to.origin && !to.port && normalizeHost(to.hostname) === normalizeHost(from.hostname)) return new URL(`${from.pathname}${from.search}`, to.origin).href;
  } catch { /* the scan itself will say that the site does not open */ }
  return site.canonical_url;
}

/** @param {object} options `site` is the catalog's own record, without an earlier scan or the owner's text. `start` is startReviewScan. */
async function startRescan(user, site, { ip, onChange = () => {}, start = require('./scanService').startReviewScan, fetchFile = require('../submitFlow/safeFetch').safeFetch, now = Date.now() }) {
  const claim = owned(user, site.host);
  if (scanState(claim, now).nextAt > now) throw fail(429, 'You can ask for one scan a day.');
  save({ ...claim, last_scan: { at: new Date(now).toISOString(), outcome: 'running' } });
  try {
    await start({
      url: await finalAddress(site, fetchFile),
      ip,
      paths: [...new Set((site.tools || []).map((tool) => tool.page_url).filter((page) => typeof page === 'string' && /^\/(?!\/)[^{}]*$/.test(page)))],
      onDone: ({ result, scorecard }) => {
        const done = finishScan(claim.id, { site, result, scorecard });
        if (done.last_scan?.outcome === 'updated') onChange();
      },
    });
  } catch (err) {
    // Nothing ran, so it does not count. The rest of the claim may have changed in the meantime.
    const { last_scan: running, ...latest } = readClaim(claim.id);
    save(claim.last_scan ? { ...latest, last_scan: claim.last_scan } : latest);
    if (err.code === 'BUSY') throw fail(429, 'Another scan is running. Try again in a few minutes.');
    throw fail(400, 'The scan could not start. Check that your site opens over https.');
  }
}

/** For the owner of Influzer: take back a text, or the whole claim. */
function moderate(id, action, by, now = Date.now()) {
  const claim = readClaim(id);
  const at = new Date(now).toISOString();
  if (action === 'text') return save({ ...claim, description: '', history: [...claim.history, { at, by, before: claim.description || '', after: '' }] });
  if (action === 'owner') return save({ ...claim, status: 'removed', removed_at: at, removed_by: by });
  throw fail(400, 'Unknown action.');
}

/** @returns {{ site: object, scanned_at: string }|null} the result of the owner's scan, while it counts */
function currentScan(id, now) {
  let scan;
  try {
    scan = JSON.parse(fs.readFileSync(scanFileOf(id), 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('WebMCP owner scan could not be read:', id, err.message);
    return null;
  }
  return now - Date.parse(scan.scanned_at) < SCAN_LIFE_MS ? scan : null;
}

/** What the catalog needs to know. Never who the owner is. `until` is when a scan stops counting. */
function ownedListings(now = Date.now()) {
  return new Map(listClaims().filter((claim) => claim.status === 'approved').map((claim) => {
    const scan = currentScan(claim.id, now);
    return [claim.host, {
      description: claim.description || '',
      site: scan?.site || null,
      scannedAt: scan?.scanned_at || '',
      until: scan ? Date.parse(scan.scanned_at) + SCAN_LIFE_MS : Infinity,
    }];
  }));
}

module.exports = {
  listClaims, ownerClaim, claimOf, isMine, startClaim, checkClaim, proofPlaces, setDescription, cleanDescription,
  startRescan, unseenTools, scanState, moderate, ownedListings, MAX_DESCRIPTION,
};
