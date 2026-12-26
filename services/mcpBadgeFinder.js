'use strict';

/**
 * /mcp/badge: an owner pastes a repository or server address and copies the README badge.
 *
 * The lookup only reads the catalog in memory. It never contacts the pasted address.
 * The form posts, because an address can carry a key. The redirect that follows holds
 * only public values: a listing, a repository or a host name.
 */

const { getAllMcpServers, findMcpServerBySlug } = require('./mcpDirectoryService');
const { listingBadge, httpsRemoteUrl } = require('./mcpInstallSnippets');
const { latestCheck } = require('./mcpHandshakeOverlay');
const { resolveBadgeStyle, formatCheckDate, badgeHrefForSlug } = require('./mcpHandshakeBadge');

const PAGE_PATH = '/mcp/badge';
const PAGE_URL = `https://www.influzer.ai${PAGE_PATH}`;
const MAX_RESULTS = 20;
const MAX_QUERY = 2000;

const STATUS_HELP = {
  working: 'Your server answered our latest check.',
  'needs login': 'Your server answered and asked for a login. That is normal for a server that needs an account.',
  'not responding': 'Our latest check got no usable answer. The badge changes by itself once your server answers. If the address below is wrong, claim the listing to correct it.',
  'not checked': 'We have no check from the last two days. The badge updates after the next one.',
};

function parseUrl(value) {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url : null;
  } catch {
    return null;
  }
}

/** Same address with or without a trailing slash. The query is kept: it can tell two servers apart. */
function endpointKey(value) {
  const url = parseUrl(value);
  return url ? `${url.host}${url.pathname.replace(/\/+$/, '')}${url.search}`.toLowerCase() : '';
}

/** owner/repo in lower case, for github.com only: other hosts can carry private paths. */
function githubRepoKey(value) {
  const url = parseUrl(value);
  if (!url || !/^(www\.)?github\.com$/i.test(url.hostname)) return '';
  const [owner, repo] = url.pathname.split('/').filter(Boolean);
  return owner && repo ? `${owner}/${repo.replace(/\.git$/i, '')}`.toLowerCase() : '';
}

const slugFrom = (value) => value.toLowerCase().replace(/[^a-z\d]+/g, '-');

let index = null;

/** Rebuilt when the catalog is reloaded, which gives a new array. */
function catalogIndex() {
  const servers = getAllMcpServers();
  if (index?.servers === servers) return index;
  const next = { servers, repos: new Map(), endpoints: new Map(), hosts: new Map(), names: new Map() };
  const add = (map, key, server) => {
    if (!key) return;
    const list = map.get(key);
    if (!list) map.set(key, [server]);
    else if (!list.includes(server)) list.push(server);
  };
  for (const server of servers) {
    add(next.repos, githubRepoKey(server.github_url), server);
    add(next.names, String(server.name || '').trim().toLowerCase(), server);
    for (const address of [server.mcp_endpoint, server.deployment_url, server.connection_url]) {
      add(next.endpoints, endpointKey(address), server);
    }
    add(next.hosts, parseUrl(httpsRemoteUrl(server))?.host.toLowerCase(), server);
  }
  index = next;
  return index;
}

/**
 * @param {unknown} raw what the visitor pasted
 * @returns {{ query: string, matchedBy: string|null, servers: object[] }}
 *   matchedBy "similar" and "host" are guesses: the page asks the visitor to check them.
 *   query repeats only values we already publish, so a pasted key never reaches a link or
 *   log. It is empty when nothing matched.
 */
function findListings(raw) {
  const text = (typeof raw === 'string' ? raw : '').trim().slice(0, MAX_QUERY).replace(/^git\+/i, '');
  const result = (query, matchedBy, servers) => (servers?.length ? { query, matchedBy, servers } : { query: '', matchedBy: null, servers: [] });
  if (!text) return result();
  const { repos, endpoints, hosts, names } = catalogIndex();
  const one = (slug) => [findMcpServerBySlug(slug)].filter(Boolean);

  const ssh = text.match(/^(?:ssh:\/\/)?git@github\.com[:/]([^/\s]+\/[^/\s]+?)\/?$/i);
  const short = text.match(/^([a-z\d](?:[a-z\d-]*[a-z\d])?\/[\w.-]+)$/i);
  const looksLikeHost = /^[a-z\d_-]+(\.[a-z\d_-]+)+(:\d+)?(\/|\?|$)/i.test(text);
  const url = ssh || short ? null : parseUrl(looksLikeHost ? `https://${text}` : text);

  const repo = githubRepoKey(ssh ? `https://github.com/${ssh[1]}` : short ? `https://github.com/${short[1]}` : url?.href);
  if (repo) {
    if (repos.has(repo)) return result(repo, 'repository', repos.get(repo));
    // Registry listings without a repository link: their slug only resembles the repository.
    const similar = one(slugFrom(`io.github.${repo}`)).filter((server) => !githubRepoKey(server.github_url));
    return result(repo, 'similar', similar);
  }

  if (url) {
    const page = /^(www\.)?influzer\.ai$/i.test(url.hostname) && url.pathname.match(/^\/mcp\/([^/]+)\/?$/);
    const server = page ? one(page[1]) : [];
    if (server.length) return result(server[0].slug, 'listing', server);

    const key = endpointKey(url.href);
    if (endpoints.has(key)) return result(`https://${key}`, 'address', endpoints.get(key));

    // A registry name such as io.github.owner/server. Dots and dashes look the same in a slug.
    if (/^[a-z\d-]+(\.[a-z\d-]+)+\/[\w.-]+$/i.test(text)) {
      const similar = one(slugFrom(text));
      if (similar.length) return result(text, 'similar', similar);
    }
    const host = url.host.toLowerCase();
    return result(`https://${host}`, 'host', hosts.get(host));
  }

  const named = [...new Map([...one(text), ...(names.get(text.toLowerCase()) || [])].map((server) => [server.slug, server])).values()];
  return result(text, 'name', named);
}

function badgeCard(server) {
  const badge = listingBadge(server);
  const remote = httpsRemoteUrl(server);
  const check = badge ? latestCheck({ slug: server.slug, url: remote }) : null;
  const status = resolveBadgeStyle({ liveStatus: check?.status, checkedAt: check?.checkedAt }).right;
  const href = badgeHrefForSlug(server.slug);
  return {
    slug: server.slug,
    name: server.name,
    host: parseUrl(remote)?.host || null,
    markdown: badge?.markdown || null,
    html: badge ? `<a href="${href}"><img src="${badge.image_url}" alt="MCP server status" height="20"></a>` : null,
    status,
    statusHelp: STATUS_HELP[status],
    checkedOn: formatCheckDate(check?.checkedAt),
  };
}

/** @param {unknown} raw @param {unknown} [slug] a listing the form already found for certain */
function pageLocals(raw, slug) {
  const chosen = typeof slug === 'string' ? findMcpServerBySlug(slug) : null;
  const found = chosen ? { query: '', matchedBy: 'listing', servers: [chosen] } : findListings(raw);
  // Hosting platforms carry hundreds of unrelated servers. Listing some of them would not help.
  const tooMany = found.matchedBy === 'host' && found.servers.length > MAX_RESULTS;
  return {
    canonicalUrl: PAGE_URL,
    searched: Boolean(chosen || typeof slug === 'string' || (typeof raw === 'string' && raw.trim())),
    unsure: ['host', 'similar'].includes(found.matchedBy),
    query: found.query,
    matchedBy: found.matchedBy,
    tooMany,
    total: found.servers.length,
    results: tooMany ? [] : found.servers.slice(0, MAX_RESULTS).map(badgeCard),
  };
}

function registerMcpBadgeRoutes(app, { assetVersion = () => '' } = {}) {
  app.get(PAGE_PATH, (req, res) => {
    const { q, server } = req.query;
    const locals = pageLocals(q, server);
    if (q !== undefined || server !== undefined) {
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Robots-Tag', 'noindex');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=3600');
    }
    res.render('mcp-badge', { ...locals, assetVersion: assetVersion() });
  });

  app.post(PAGE_PATH, (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const { query, matchedBy, servers } = findListings(req.body?.q);
    const certain = servers.length === 1 && matchedBy !== 'host' && matchedBy !== 'similar';
    // "?q=-" shows the not-found help. What was typed is not repeated: it may be private.
    const target = certain ? `server=${encodeURIComponent(servers[0].slug)}` : `q=${encodeURIComponent(query || '-')}`;
    res.redirect(303, `${PAGE_PATH}?${target}#result`);
  });
}

module.exports = { registerMcpBadgeRoutes, findListings, badgeCard, pageLocals };
