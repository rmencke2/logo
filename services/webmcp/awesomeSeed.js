'use strict';

/**
 * Parse the consolidated Awesome WebMCP README and enqueue crawl URLs.
 * Idempotent: a second run updates last_seen_at and does not reset crawl status
 * or insert a second queue row for the same URL.
 */

const fs = require('fs');
const path = require('path');
const { normalizeHost } = require('./normalize');
const { SITES_GZ_PATH, sitesCatalogExists, readSitesBuffer } = require('./catalogStore');

const ROOT = path.join(__dirname, '..', '..');
const DEFAULT_QUEUE_PATH = path.join(ROOT, 'data', 'webmcp-crawl-queue.json');
const DEFAULT_SITES_PATH = SITES_GZ_PATH;
const SOURCE_ID = 'awesome-webmcp';
const README_URL = 'https://github.com/webmachinelearning/awesome-webmcp';
const RAW_README_URL =
  'https://raw.githubusercontent.com/webmachinelearning/awesome-webmcp/main/README.md';

const SECTION_RULES = [
  { id: 'demos', test: (title) => /^demos?\b/i.test(title) },
  { id: 'tools', test: (title) => /^tools?\b/i.test(title) },
  { id: 'websites', test: (title) => /^websites?\b/i.test(title) },
];

const SKIP_HOST_SUFFIXES = [
  'github.com',
  'githubusercontent.com',
  'npmjs.com',
  'medium.com',
  'twitter.com',
  'x.com',
  'linkedin.com',
  'youtube.com',
  'google.com',
  'chromium.org',
  'chromewebstore.google.com',
  'skills.sh',
  'wordpress.org',
  'vueuse.org',
];

function sectionId(heading) {
  const title = String(heading || '').trim();
  for (const rule of SECTION_RULES) {
    if (rule.test(title)) return rule.id;
  }
  return null;
}

function cleanUrl(raw) {
  return String(raw || '')
    .trim()
    .replace(/[.,;]+$/, '')
    .replace(/\\+$/, '');
}

function shouldSkipCrawlUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return true;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (!host || host === 'localhost') return true;
    if (/\.(json|pdf|xml|zip|png|jpe?g|gif|svg|webp|css|js|mjs|md)$/i.test(parsed.pathname)) return true;
    return SKIP_HOST_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
  } catch {
    return true;
  }
}

function queueKey(url) {
  const parsed = new URL(url);
  parsed.hash = '';
  if (parsed.protocol === 'http:') parsed.protocol = 'https:';
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  let pathname = parsed.pathname || '/';
  if (pathname.length > 1 && pathname.endsWith('/')) pathname = pathname.slice(0, -1);
  return `${host}${pathname}${parsed.search}`;
}

/**
 * Pull Website, Demo, and Tool links out of an Awesome-style README.
 * Other sections (articles, specs, videos) are ignored.
 */
function parseAwesomeReadme(markdown) {
  const lines = String(markdown || '').split(/\r?\n/);
  let section = null;
  const entries = [];
  const seen = new Set();
  const linkRe = /\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g;

  for (const line of lines) {
    const heading = line.match(/^##\s+(.+?)\s*$/);
    if (heading) {
      section = sectionId(heading[1].replace(/\[(.*?)\]\([^)]*\)/g, '$1'));
      continue;
    }
    if (!section) continue;
    linkRe.lastIndex = 0;
    let match = linkRe.exec(line);
    const found = [];
    while (match) {
      found.push({ title: match[1].replace(/\\/g, '').trim(), url: cleanUrl(match[2]) });
      match = linkRe.exec(line);
    }
    if (!found.length) {
      const bare = line.match(/https?:\/\/[^\s)<>"']+/);
      if (bare) found.push({ title: '', url: cleanUrl(bare[0]) });
    }
    for (const item of found) {
      let parsed;
      try {
        parsed = new URL(item.url);
      } catch {
        continue;
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      const host = normalizeHost(parsed.hostname);
      if (!host) continue;
      const key = queueKey(parsed.toString());
      if (seen.has(key)) continue;
      seen.add(key);
      const crawlable = !shouldSkipCrawlUrl(parsed.toString());
      entries.push({
        key,
        url: parsed.toString(),
        host,
        section,
        title: item.title || host,
        crawlable,
        skip_reason: crawlable ? null : 'not_a_site_url',
        source: SOURCE_ID,
      });
    }
  }

  const counts = {
    parsed: entries.length,
    demos: entries.filter((entry) => entry.section === 'demos').length,
    tools: entries.filter((entry) => entry.section === 'tools').length,
    websites: entries.filter((entry) => entry.section === 'websites').length,
    crawlable: entries.filter((entry) => entry.crawlable).length,
  };
  return { entries, counts };
}

function loadIndexedHosts(filePath = DEFAULT_SITES_PATH) {
  if (!sitesCatalogExists(filePath)) return new Set();
  const raw = readSitesBuffer(filePath).toString('utf8');
  const hosts = new Set();
  const re = /"host"\s*:\s*"([^"]+)"/g;
  let match = re.exec(raw);
  while (match) {
    const host = normalizeHost(match[1]);
    if (host) hosts.add(host);
    match = re.exec(raw);
  }
  return hosts;
}

function readQueue(filePath) {
  if (!fs.existsSync(filePath)) {
    return { version: 1, source: SOURCE_ID, entries: [] };
  }
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  return {
    version: 1,
    source: SOURCE_ID,
    entries: Array.isArray(parsed.entries) ? parsed.entries : [],
  };
}

/**
 * Merge parsed README entries into the crawl queue.
 * Hosts already in the domain index are not enqueued.
 * Existing queue rows keep status, enqueued_at, and crawled_at.
 */
function enqueueAwesomeEntries(parsed, options = {}) {
  const now = options.now || new Date().toISOString();
  const queuePath = options.queuePath || DEFAULT_QUEUE_PATH;
  const hosts = options.indexedHosts || new Set();
  const dryRun = Boolean(options.dryRun);
  const queue = readQueue(queuePath);
  const byKey = new Map(queue.entries.map((entry) => [entry.key, entry]));
  const seenThisRun = new Set();

  let alreadyIndexed = 0;
  let skippedUncrawlable = 0;
  let enqueuedNew = 0;
  let alreadyQueued = 0;

  for (const item of parsed.entries || []) {
    seenThisRun.add(item.key);
    if (!item.crawlable) {
      skippedUncrawlable += 1;
      const stale = byKey.get(item.key);
      if (stale && stale.status === 'pending') {
        stale.status = 'skipped';
        stale.last_error = item.skip_reason || 'not_a_site_url';
        stale.present_in_source = true;
        stale.last_seen_at = now;
      }
      continue;
    }
    if (hosts.has(item.host)) {
      alreadyIndexed += 1;
      continue;
    }
    const existing = byKey.get(item.key);
    if (existing) {
      existing.last_seen_at = now;
      existing.present_in_source = true;
      existing.title = item.title || existing.title;
      existing.section = item.section;
      existing.url = item.url;
      existing.host = item.host;
      existing.source = SOURCE_ID;
      alreadyQueued += 1;
      continue;
    }
    byKey.set(item.key, {
      key: item.key,
      url: item.url,
      host: item.host,
      section: item.section,
      title: item.title || item.host,
      source: SOURCE_ID,
      source_url: README_URL,
      status: 'pending',
      present_in_source: true,
      enqueued_at: now,
      last_seen_at: now,
      crawled_at: null,
      last_error: null,
    });
    enqueuedNew += 1;
  }

  let markedAbsent = 0;
  for (const entry of byKey.values()) {
    if (entry.source !== SOURCE_ID) continue;
    if (!seenThisRun.has(entry.key) && entry.present_in_source !== false) {
      entry.present_in_source = false;
      entry.last_seen_at = now;
      markedAbsent += 1;
    }
  }

  const entries = [...byKey.values()].sort((a, b) => String(a.key).localeCompare(String(b.key)));
  const next = {
    version: 1,
    source: SOURCE_ID,
    source_url: README_URL,
    readme_url: RAW_README_URL,
    updated_at: now,
    entries,
  };
  if (!dryRun) {
    fs.mkdirSync(path.dirname(queuePath), { recursive: true });
    fs.writeFileSync(queuePath, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  }
  return {
    dry_run: dryRun,
    queue_path: queuePath,
    parsed: (parsed.entries || []).length,
    counts: parsed.counts || {},
    crawlable: (parsed.entries || []).filter((entry) => entry.crawlable).length,
    skipped_uncrawlable: skippedUncrawlable,
    already_indexed: alreadyIndexed,
    enqueued_new: enqueuedNew,
    already_queued: alreadyQueued,
    marked_absent: markedAbsent,
    queue_size: entries.length,
    pending: entries.filter((entry) => entry.status === 'pending').length,
  };
}

module.exports = {
  SOURCE_ID,
  README_URL,
  RAW_README_URL,
  DEFAULT_QUEUE_PATH,
  parseAwesomeReadme,
  loadIndexedHosts,
  enqueueAwesomeEntries,
  shouldSkipCrawlUrl,
  queueKey,
};
