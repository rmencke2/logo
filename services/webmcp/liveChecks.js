'use strict';

/**
 * What "we checked this site and its WebMCP tools were there" means, and the file that remembers it.
 * No browser here: see siteVerifier.js for the visit itself.
 *
 *   verified_live  we opened the pages with the most listed tools and saw at least half of the tools listed there
 *   degraded       the pages register tools, but most of the listed ones are gone
 *   not_detected   the page loaded and registered no tool. It may need a sign-in or a click first
 *   unreachable    the page failed to load, was missing or had moved to another site, in two runs in a row
 *   not_checked    never tried, the last result is too old, or the site asked us or our kind to stay out
 *
 * None of these says a tool is safe or works: a tool is never run.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const CHECKS_PATH = path.join(__dirname, '..', '..', 'data', 'webmcp-verification.json');
const STATUSES = ['verified_live', 'degraded', 'not_detected', 'unreachable', 'not_checked'];
const REASONS = ['robots', 'blocked', 'dns', 'timeout', 'network', 'http_error', 'moved', 'other_tools'];
const LIVE_SHARE = 0.5;
const MAX_COUNT = 10000;
const MAX_PAGES = 2;
const STALE_DAYS = 30;
const RECHECK_DAYS = 5;
const DAY_MS = 86400000;

const dayOf = (date) => new Date(date).toISOString().slice(0, 10);
const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** The pages that hold most of the listed tools. A tool without a page is expected on the site's main address. */
function pagesToOpen(site) {
  let main;
  try {
    main = new URL(site.canonical_url || `https://${site.host}/`);
  } catch {
    return [];
  }
  if (main.protocol !== 'https:' || !main.hostname.includes('.')) return [];
  const pages = new Map();
  for (const tool of Array.isArray(site.tools) ? site.tools : []) {
    if (!tool?.name) continue;
    let url = main;
    try {
      if (tool.page_url) url = new URL(tool.page_url, main.origin);
    } catch { /* keep the main address */ }
    if (url.origin !== main.origin) continue;
    url.hash = '';
    if (!pages.has(url.href)) pages.set(url.href, []);
    pages.get(url.href).push(String(tool.name));
  }
  if (!pages.size) return [{ url: main.href, expected: [] }];
  const chosen = [...pages]
    .map(([url, expected]) => ({ url, expected: [...new Set(expected)] }))
    .sort((a, b) => b.expected.length - a.expected.length || (a.url < b.url ? -1 : 1))
    .slice(0, MAX_PAGES);
  // Some listings put every tool on "/" while the site's listed address, such as /editor, is where they are.
  if (chosen.length < MAX_PAGES && !pages.has(main.href)) chosen.push({ url: main.href, expected: [] });
  return chosen;
}

/**
 * @param {{expected: string[], observed?: string[], problem?: string}[]} visits a visit has tools or a problem
 */
function judge(visits) {
  const loaded = visits.filter((visit) => !visit.problem);
  // A listed tool on a page that failed was not seen, so it counts against the site.
  const expected = new Set(visits.flatMap((visit) => visit.expected));
  const observed = new Set(loaded.flatMap((visit) => visit.observed));
  const matched = [...expected].filter((name) => observed.has(name)).length;
  const counts = {
    expected: Math.min(expected.size, MAX_COUNT), matched: Math.min(matched, MAX_COUNT), observed: Math.min(observed.size, MAX_COUNT),
  };
  // A page we were kept out of may hold the tools we miss, so then we do not know.
  const refused = visits.find((visit) => visit.problem === 'robots' || visit.problem === 'blocked');

  if (observed.size) {
    if (!expected.size || matched / expected.size >= LIVE_SHARE) return { status: 'verified_live', reason: null, ...counts };
    if (!refused) return { status: 'degraded', reason: matched ? null : 'other_tools', ...counts };
  }
  if (refused) return { status: 'not_checked', reason: refused.problem, ...counts };
  if (loaded.length) return { status: 'not_detected', reason: null, ...counts };
  return { status: 'unreachable', reason: visits[0]?.problem || 'network', ...counts };
}

/** One bad run can be our network or a short outage, so bad news about a site needs a second run. */
function nextRecord(previous, result, today) {
  const was = previous || { status: 'not_checked', checked_at: null, last_live_at: null, fails: 0, pending: null };
  const { status, reason, expected, matched, observed } = result;
  if (status === 'not_checked') {
    return { ...was, tried_at: today, reason, fails: 0, pending: null };
  }
  const wasLive = was.status === 'verified_live' || was.status === 'degraded';
  const badNews = status === 'unreachable' || (status === 'not_detected' && wasLive);
  // The two runs must agree. `pending` is what the first one saw.
  const fails = badNews ? (was.pending === status ? was.fails : 0) + 1 : 0;
  if (badNews && fails < 2) return { ...was, tried_at: today, reason, fails, pending: status };
  return {
    status,
    checked_at: today,
    last_live_at: status === 'verified_live' ? today : was.last_live_at,
    tried_at: today,
    reason,
    expected,
    matched,
    observed,
    fails,
    pending: badNews ? status : null,
  };
}

/** The scan ran pages we do not trust, so its output is checked field by field before it is kept. */
function readResult(row) {
  const count = (value) => Number.isInteger(value) && value >= 0 && value <= MAX_COUNT;
  if (!row || typeof row.host !== 'string' || !STATUSES.includes(row.status)) return null;
  if (row.reason !== null && !REASONS.includes(row.reason)) return null;
  if (!count(row.expected) || !count(row.matched) || !count(row.observed)) return null;
  const { host, status, reason, expected, matched, observed } = row;
  return { host, status, reason, expected, matched, observed };
}

/**
 * @param {Record<string, object>} checks the stored records
 * @param {object[]} results rows of a scan
 * @param {Set<string>} hosts every host in the catalog today
 */
function mergeResults(checks, results, hosts, today) {
  if (!Array.isArray(results)) throw new Error('The scan result is not a list');
  // One odd row must not cost the others their result. Many mean that something is wrong with the scan.
  const byHost = new Map(results.map(readResult).filter(Boolean).map((row) => [row.host, row]));
  const rows = [...byHost.values()];
  const bad = results.length - rows.length;
  if (bad > results.length * 0.05) throw new Error(`${bad} of ${results.length} scan rows are unusable. Nothing was saved.`);
  const failed = rows.filter((row) => row.status === 'unreachable').length;
  if (rows.length >= 20 && failed / rows.length > 0.6) {
    throw new Error(`${failed} of ${rows.length} sites failed to load. That looks like our network. Nothing was saved.`);
  }
  const next = {};
  for (const [host, record] of Object.entries(checks)) if (hosts.has(host)) next[host] = record;
  for (const row of rows) {
    if (hosts.has(row.host)) next[row.host] = nextRecord(Object.hasOwn(checks, row.host) ? checks[row.host] : null, row, today);
  }
  return next;
}

const spread = (host) => crypto.createHash('sha1').update(host).digest('hex');

/** Sites that failed once come first, then those never tried, then the longest ago. */
function sitesDue(sites, checks, today, limit) {
  const rank = (record) => {
    if (!record) return 1;
    return record.fails === 1 ? 0 : 2;
  };
  return sites
    .filter((site) => (site.entity_type || 'webmcp_website') === 'webmcp_website' && site.published !== false && pagesToOpen(site).length)
    .map((site) => ({ site, record: Object.hasOwn(checks, site.host) ? checks[site.host] : null }))
    .filter(({ record }) => !record || daysBetween(record.tried_at, today) >= (record.fails === 1 ? 1 : RECHECK_DAYS))
    .map((row) => ({ ...row, rank: rank(row.record), tried: row.record?.tried_at || '', key: spread(row.site.host) }))
    .sort((a, b) => a.rank - b.rank || a.tried.localeCompare(b.tried) || (a.key < b.key ? -1 : 1))
    .slice(0, limit)
    .map(({ site }) => site);
}

function readChecks(file = CHECKS_PATH) {
  if (!fs.existsSync(file)) return {};
  const { sites } = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!sites || typeof sites !== 'object' || Array.isArray(sites)) throw new Error(`${file} has another shape`);
  return sites;
}

/** One site per line keeps the daily diff readable. */
function serializeChecks(checks) {
  const lines = Object.keys(checks).sort().map((host) => `${JSON.stringify(host)}:${JSON.stringify(checks[host])}`);
  return `{"version":1,"sites":{\n${lines.join(',\n')}\n}}\n`;
}

let cached = null;

function clearLiveChecksCache() {
  cached = null;
}

/** What the site and the API show for a host. */
function liveCheckOf(host, now = Date.now()) {
  if (!cached) {
    try {
      cached = readChecks();
    } catch (err) {
      console.error('WebMCP live checks: file unreadable:', err.message);
      cached = {};
    }
  }
  const record = Object.hasOwn(cached, host) ? cached[host] : null;
  const fresh = record?.checked_at && daysBetween(record.checked_at, dayOf(now)) <= STALE_DAYS;
  return {
    status: fresh ? record.status : 'not_checked',
    checked_at: record?.checked_at || null,
    last_live_at: record?.last_live_at || null,
    // Why the latest try gave no answer, when it did not.
    reason: record?.reason || null,
    tools_listed: fresh ? record.expected : null,
    tools_found: fresh ? record.matched : null,
  };
}

module.exports = {
  CHECKS_PATH, STATUSES, dayOf, pagesToOpen, judge, nextRecord, mergeResults, sitesDue,
  readChecks, serializeChecks, liveCheckOf, clearLiveChecksCache,
};
