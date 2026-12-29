'use strict';

/** Step 1 to step 2: find out what was pasted and collect everything the owner would otherwise have to type. */

const { detectInput, commandPackage, packageServer } = require('./detect');
const { probeTools } = require('./mcpProbe');
const { AddressError, safeFetch } = require('./safeFetch');
const { readPackage, readRepo, niceName } = require('./sources');
const { pageMeta, line } = require('./text');
const { words } = require('./secrets');

const SOURCE_MS = 8000;

function defaults(overrides = {}) {
  const { createHttp } = require('../mcpTrust/http');
  return {
    request: createHttp({ retries: 1, timeoutMs: SOURCE_MS, maxBytes: 6 * 1024 * 1024, maxWaitMs: 1500 }),
    token: process.env.GITHUB_TOKEN || '',
    probe: probeTools, page: safeFetch,
    servers: () => require('../mcpDirectoryService').getAllMcpServers(),
    findListings: (value) => require('../mcpBadgeFinder').findListings(value),
    findSite: (host) => require('../webmcpDirectoryService').findSiteByHost(host),
    mcpCategories: () => require('../mcpDirectoryService').getMcpCategories(),
    ...overrides,
  };
}

const packageKey = (pkg) => (pkg ? `${pkg.type}:${pkg.type === 'oci' ? pkg.name.replace(/^docker\.io\//, '').replace(/@.*$/, '').replace(/:[^/:]*$/, '') : pkg.name}`.toLowerCase() : '');
let packageIndex = null;
/** Listings by package. Rebuilt when the catalog is reloaded, which gives a new array. */
function serversByPackage(servers) {
  if (packageIndex?.servers === servers) return packageIndex.map;
  const map = new Map();
  for (const server of servers) {
    const key = server.install_command ? packageKey(commandPackage(words(server.install_command))) : '';
    if (key) map.set(key, [...(map.get(key) || []), server]);
  }
  packageIndex = { servers, map };
  return map;
}

const listing = (server) => ({ kind: 'mcp', slug: server.slug, name: line(server.name, 120), url: `/mcp/${encodeURIComponent(server.slug)}`, claimUrl: server.owner_user_id ? null : `/mcp/claim/${encodeURIComponent(server.slug)}` });

/**
 * Certain matches only: the same address, repository or package.
 * @returns {{ by: 'address'|'repository'|'package'|null, listings: object[] }}
 */
function findExisting({ url = '', githubUrl = '', package: pkg = null }, deps) {
  const none = { by: null, listings: [] };
  if (url && !/[{}<>]/.test(url)) {
    const { matchedBy, servers } = deps.findListings(url);
    if (['address', 'listing'].includes(matchedBy)) return { by: 'address', listings: servers.map(listing) };
    if (matchedBy === 'repository') return { by: 'repository', listings: servers.map(listing) };
  }
  const packaged = pkg ? serversByPackage(deps.servers()).get(packageKey(pkg)) : null;
  if (packaged) return { by: 'package', listings: packaged.map(listing) };
  if (githubUrl) {
    const { matchedBy, servers } = deps.findListings(githubUrl);
    if (matchedBy === 'repository') return { by: 'repository', listings: servers.map(listing) };
  }
  return none;
}

/** Would this add nothing new? Used for the submissions of both variants. Never throws. */
function isListed({ url, githubUrl, package: pkg, website }, deps = defaults()) {
  try {
    if (website) return Boolean(deps.findSite(new URL(website).hostname.replace(/^www\./, '')));
    // Another server in a known repository is a new listing, as long as it has its own address or package.
    return findExisting(url || pkg ? { url, package: pkg } : { githubUrl }, deps).listings.length > 0;
  } catch { return false; }
}

function category(name, description, deps) {
  const guess = require('../../scripts/utils/normalize').mapCategory(name, description);
  return deps.mcpCategories().includes(guess) ? guess : '';
}

function record(values) {
  return {
    type: 'unknown', outcome: 'unknown', shown: '', removed: false, tools: [], url: '', transport: 'unknown', command: '', package: null,
    githubUrl: '', docsUrl: '', stars: 0, license: '', version: '', env: [], found: [], listings: [], choices: [], name: '', description: '', category: '', checkedAt: new Date().toISOString(), ...values,
  };
}

async function checkUrl(found, { key, deps, another }) {
  const base = { type: 'remote', shown: found.shown, removed: found.removed, url: found.url.replace(/^http:/i, 'https:'), transport: 'http', name: found.name };
  if (!another) {
    const existing = findExisting({ url: base.url }, deps);
    if (existing.listings.length) return record({ ...base, outcome: 'already_listed', matchedBy: existing.by, listings: existing.listings });
  }
  let result;
  try {
    result = await deps.probe(found.address, { key });
  } catch (err) {
    if (!(err instanceof AddressError)) throw err;
    const outcome = { private: 'private', not_found: 'unreachable', dns: 'unreachable', invalid: 'unreachable' }[err.code];
    // An internal address is of no use to a listing, and it says something about a company network.
    return record({ ...base, outcome, reason: err.code, ...(outcome === 'private' ? { url: '', shown: 'a private address', transport: 'unknown', type: 'unknown' } : {}) });
  }
  const host = new URL(base.url).hostname.replace(/^www\./, '');
  if (result.status === 'not_mcp' && !looksLikeMcp(base.url)) {
    const site = deps.findSite(host);
    const meta = pageMeta(result.html);
    const website = { ...base, type: 'website', transport: 'unknown', name: meta.name || host, description: meta.description, host };
    if (site && !another) return record({ ...website, outcome: 'already_listed', matchedBy: 'website', listings: [{ kind: 'webmcp', slug: site.host, name: line(site.name || site.host, 120), url: `/webmcp/sites/${encodeURIComponent(site.host)}`, claimUrl: null }] });
    return record({ ...website, outcome: 'website' });
  }
  const server = result.server || {};
  let { description = '' } = server;
  let siteName = '';
  if (['ok', 'auth_required', 'sse', 'error'].includes(result.status) && (!description || !server.name)) {
    const root = await deps.page(new URL('/', base.url).href, { headers: { Accept: 'text/html' }, timeoutMs: 4000 }).catch(() => null);
    const meta = root?.status === 200 ? pageMeta(root.text) : {};
    description ||= meta.description || '';
    siteName = meta.name || '';
  }
  const name = found.name || (server.name ? niceName(server.name) : '') || siteName || niceName(host.replace(/^(?:mcp|api|www)\./, '').split('.')[0]);
  const outcome = { ok: result.tools.length ? 'answered' : 'no_tools', auth_required: 'needs_login', sse: 'old_transport', not_mcp: 'not_mcp', unreachable: 'unreachable', error: 'no_tools' }[result.status];
  return record({
    ...base, outcome, reason: result.reason, tools: result.tools, more: Boolean(result.more), name, description, docsUrl: server.website || '',
    transport: result.status === 'sse' ? 'sse' : 'http', category: category(name, `${description} ${result.tools.map((tool) => tool.name).join(' ')}`, deps),
  });
}

/** People who paste https://mcp.acme.com/mcp mean a server, also when it is broken today. */
function looksLikeMcp(address) {
  const url = new URL(address);
  return /^mcp[.-]|[.-]mcp\./i.test(url.hostname) || /(?:^|\/)(?:mcp|sse)(?:\/|$)/i.test(url.pathname);
}

async function checkLocal(found, { deps, another }) {
  const base = { type: 'local', shown: found.shown, removed: found.removed, transport: 'stdio', command: found.command, env: found.env, package: found.package };
  let pkg = found.package;
  const nameOf = () => found.name || (pkg ? niceName(pkg.name.replace(/[:@].*$/, (rest) => (pkg.type === 'oci' ? '' : rest))) : '');
  if (!another) {
    const existing = findExisting({ package: pkg }, deps);
    if (existing.listings.length) return record({ ...base, outcome: 'already_listed', matchedBy: 'package', listings: existing.listings, name: nameOf() });
  }
  if (!pkg) return record({ ...base, outcome: 'no_package', name: nameOf() });
  let facts;
  try {
    facts = await readPackage(deps.request, pkg);
    if (facts === null && found.guessed) { // a single word: npm does not know it, PyPI might
      const other = { type: 'pypi', name: pkg.name, version: null };
      const second = await readPackage(deps.request, other);
      if (second) { pkg = other; facts = second; Object.assign(base, { package: pkg, command: packageServer(pkg).command }); }
    }
  } catch { facts = undefined; }
  if (!facts) return record({ ...base, outcome: facts === null ? 'package_missing' : 'package_unread', name: nameOf() });
  let { tools } = facts;
  if (!tools.length && facts.githubUrl) {
    const [owner, repo] = new URL(facts.githubUrl).pathname.split('/').filter(Boolean);
    const source = await readRepo(deps.request, { owner, repo, folder: '' }, { token: deps.token }).catch(() => null);
    if (source?.tools) ({ tools } = source); // a repository with several servers has none here
  }
  const { description } = facts;
  return record({ ...base, outcome: 'package_found', name: nameOf(), description, category: category(nameOf(), description, deps), version: facts.version, license: facts.license, githubUrl: facts.githubUrl, docsUrl: facts.docsUrl || '', packageUrl: facts.page, tools });
}

async function checkRepo(found, { folder, deps, another }) {
  const base = { type: 'repo', shown: found.shown, githubUrl: found.url };
  if (!another) {
    const existing = findExisting({ githubUrl: found.url }, deps);
    if (existing.listings.length) return record({ ...base, outcome: 'already_listed', matchedBy: 'repository', listings: existing.listings.slice(0, 10) });
  }
  let source;
  try { source = await readRepo(deps.request, { ...found, folder: folder ?? found.folder }, { token: deps.token }); } catch { return record({ ...base, outcome: 'repo_unread', name: niceName(found.repo) }); }
  if (!source) return record({ ...base, outcome: 'repo_missing', name: niceName(found.repo) });
  if (source.servers.length > 1) return record({ ...base, outcome: 'choose', githubUrl: source.url, stars: source.stars, choices: source.servers.map((server) => ({ value: server.folder, text: server.folder || 'main folder', name: server.name })) });
  const { name, description } = source;
  return record({
    ...base, outcome: 'repo_read', githubUrl: source.url, stars: source.stars, folder: source.folder, name, description, category: category(name, description, deps), license: source.license, docsUrl: source.docsUrl,
    url: source.remote?.url || '', transport: source.remote ? source.remote.transport : source.command ? 'stdio' : 'unknown', command: source.command, package: source.package, env: source.env, tools: source.tools, found: source.found,
  });
}

/**
 * @param {string} input what the owner pasted
 * @param {{ choice?: number, folder?: string, another?: boolean, key?: string, deps?: object }} [options]
 *   choice: which server of an mcp.json. folder: which server of a repository. another: "mine is a different server".
 */
async function runCheck(input, { choice, folder, another = false, key, deps: overrides } = {}) {
  const deps = defaults(overrides);
  let found = detectInput(input);
  if (found.type === 'several') {
    if (!found.servers[choice]) return record({ type: 'local', outcome: 'choose', shown: found.shown, removed: found.removed, choices: found.servers.map((server, i) => ({ value: i, text: server.name || server.shown, name: server.shown })) });
    found = found.servers[choice];
  }
  if (found.type === 'url') return checkUrl(found, { key, deps, another });
  if (found.type === 'local') return checkLocal(found, { deps, another });
  if (found.type === 'repo') return checkRepo(found, { folder, deps, another });
  return record({ shown: found.shown, removed: found.removed });
}

/** The same facts without contacting anyone, for an owner who fills everything in by hand. */
function describeInput(input, { choice } = {}) {
  let found = detectInput(input);
  if (found.type === 'several') found = found.servers[choice] || { type: 'unknown', shown: found.shown };
  const shared = { shown: found.shown, removed: found.removed, outcome: 'by_hand' };
  if (found.type === 'url') return record({ ...shared, type: 'remote', url: found.url.replace(/^http:/i, 'https:'), transport: looksLikeMcp(found.url) ? 'http' : 'unknown', name: found.name });
  if (found.type === 'local') return record({ ...shared, type: 'local', transport: 'stdio', command: found.command, package: found.package, env: found.env, name: found.name });
  if (found.type === 'repo') return record({ ...shared, type: 'repo', githubUrl: found.url });
  return record(shared);
}

module.exports = { isListed, runCheck, describeInput, findExisting, defaults };
