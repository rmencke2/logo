/**
 * Cached GitHub license + last-commit (pushed_at) for catalog compare/health.
 * Reads/writes data/mcp-github-meta-cache.json. Network fetch is optional and
 * rate-limited; tool handlers stay sync via cache lookup.
 */

const fs = require('node:fs');
const path = require('node:path');

const CACHE_PATH = path.join(__dirname, '..', 'data', 'mcp-github-meta-cache.json');
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_FETCH_PER_PROCESS = 8;
const FETCH_TIMEOUT_MS = 4000;

/** @type {Record<string, { license: string|null, last_commit: string|null, fetched_at: string, repo: string }>|null} */
let memoryCache = null;
let fetchesThisProcess = 0;

function loadCache() {
  if (memoryCache) return memoryCache;
  try {
    const raw = fs.readFileSync(CACHE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    memoryCache = parsed && typeof parsed === 'object' ? parsed.repos || parsed : {};
  } catch {
    memoryCache = {};
  }
  return memoryCache;
}

function saveCache() {
  if (!memoryCache) return;
  try {
    const dir = path.dirname(CACHE_PATH);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      CACHE_PATH,
      `${JSON.stringify({ updated_at: new Date().toISOString(), repos: memoryCache }, null, 2)}\n`,
      'utf8',
    );
  } catch {
    // Cache write is best-effort (read-only FS / permissions).
  }
}

/**
 * @param {string|null|undefined} githubUrl
 * @returns {string|null} owner/repo
 */
function parseGithubRepo(githubUrl) {
  const raw = String(githubUrl || '').trim();
  if (!raw) return null;
  try {
    const u = new URL(raw.includes('://') ? raw : `https://${raw}`);
    if (!/github\.com$/i.test(u.hostname) && !/\.github\.com$/i.test(u.hostname)) return null;
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return null;
    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/i, '');
    if (!owner || !repo) return null;
    return `${owner}/${repo}`;
  } catch {
    return null;
  }
}

function isFresh(entry) {
  if (!entry || !entry.fetched_at) return false;
  const t = Date.parse(entry.fetched_at);
  return Number.isFinite(t) && Date.now() - t < CACHE_TTL_MS;
}

/**
 * Sync lookup only — never blocks on network.
 * @param {string|null|undefined} githubUrl
 * @returns {{ license: string, last_commit: string, repo: string|null, source: string }}
 */
function lookupGithubMeta(githubUrl) {
  const repo = parseGithubRepo(githubUrl);
  if (!repo) {
    return { license: 'not_in_catalog', last_commit: 'not_in_catalog', repo: null, source: 'none' };
  }
  const cache = loadCache();
  const entry = cache[repo.toLowerCase()];
  if (entry && isFresh(entry)) {
    return {
      license: entry.license || 'not_in_catalog',
      last_commit: entry.last_commit || 'not_in_catalog',
      repo,
      source: 'cache',
    };
  }
  return { license: 'not_in_catalog', last_commit: 'not_in_catalog', repo, source: 'miss' };
}

/**
 * Optional background refresh for a repo URL. Safe to call without await.
 * @param {string|null|undefined} githubUrl
 * @returns {Promise<{ license: string, last_commit: string, repo: string|null }>}
 */
async function refreshGithubMeta(githubUrl) {
  const repo = parseGithubRepo(githubUrl);
  if (!repo) {
    return { license: 'not_in_catalog', last_commit: 'not_in_catalog', repo: null };
  }

  const existing = lookupGithubMeta(githubUrl);
  if (existing.source === 'cache') {
    return { license: existing.license, last_commit: existing.last_commit, repo };
  }

  if (fetchesThisProcess >= MAX_FETCH_PER_PROCESS) {
    return { license: 'not_in_catalog', last_commit: 'not_in_catalog', repo };
  }

  fetchesThisProcess += 1;
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'influzer-mcp-discovery',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}`, {
      headers,
      signal: controller.signal,
    });
    if (!res.ok) {
      const cache = loadCache();
      cache[repo.toLowerCase()] = {
        license: null,
        last_commit: null,
        fetched_at: new Date().toISOString(),
        repo,
        error: `http_${res.status}`,
      };
      saveCache();
      return { license: 'not_in_catalog', last_commit: 'not_in_catalog', repo };
    }
    const body = await res.json();
    const license =
      (body.license && (body.license.spdx_id || body.license.key || body.license.name)) || null;
    const lastCommit = body.pushed_at || body.updated_at || null;
    const cache = loadCache();
    cache[repo.toLowerCase()] = {
      license: license && license !== 'NOASSERTION' ? String(license) : null,
      last_commit: lastCommit ? String(lastCommit) : null,
      fetched_at: new Date().toISOString(),
      repo,
    };
    saveCache();
    return {
      license: cache[repo.toLowerCase()].license || 'not_in_catalog',
      last_commit: cache[repo.toLowerCase()].last_commit || 'not_in_catalog',
      repo,
    };
  } catch {
    return { license: 'not_in_catalog', last_commit: 'not_in_catalog', repo };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Enrich several servers; awaits a small number of refreshes for cache misses.
 * @param {Array<{ github_url?: string }>} servers
 * @param {{ refresh?: boolean, maxRefresh?: number }} [opts]
 */
async function enrichServersGithubMeta(servers, opts = {}) {
  const refresh = opts.refresh !== false;
  const maxRefresh = opts.maxRefresh ?? 4;
  const list = Array.isArray(servers) ? servers : [];
  let refreshed = 0;
  const out = [];

  for (const server of list) {
    let meta = lookupGithubMeta(server.github_url);
    if (refresh && meta.source === 'miss' && meta.repo && refreshed < maxRefresh) {
      meta = await refreshGithubMeta(server.github_url);
      refreshed += 1;
    }
    out.push({
      license: meta.license,
      last_commit: meta.last_commit,
      github_repo: meta.repo,
    });
  }
  return out;
}

module.exports = {
  parseGithubRepo,
  lookupGithubMeta,
  refreshGithubMeta,
  enrichServersGithubMeta,
  CACHE_PATH,
};
