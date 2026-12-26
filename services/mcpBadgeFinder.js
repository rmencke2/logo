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
const { parseGithubRepo } = require('./mcpGithubMetaCache');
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
    add(next.repos, parseGithubRepo(server.github_url)?.toLowerCase(), server);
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
 *   query is safe to show, put in a link and log.
 */
function findListings(raw) {
  const text = (typeof raw === 'string' ? raw : '').trim().slice(0, MAX_QUERY).replace(/^git\+/i, '');
  const result = (query, matchedBy, servers) => ({ query, matchedBy: servers?.length ? matchedBy : null, servers: servers || [] });
  if (!text) return result('', null);
  const { repos, endpoints, hosts, names } = catalogIndex();
  const one = (slug) => [findMcpServerBySlug(slug)].filter(Boolean);

  const ssh = text.match(/^(?:ssh:\/\/)?git@github\.com[:/]([^/\s]+\/[^/\s]+?)\/?$/i);
  const short = text.match(/^([a-z\d](?:[a-z\d-]*[a-z\d])?\/[\w.-]+)$/i);
  const looksLikeHost = /^[a-z\d-]+(\.[a-z\d-]+)+(:\d+)?(\/|\?|$)/i.test(text);

  // A registry name such as io.github.owner/server is the listing's slug with dashes.
  if (/^[a-z\d-]+(\.[a-z\d-]+)+\/[\w.-]+$/i.test(text)) {
    const byName = one(text.toLowerCase().replace(/[^a-z\d]+/g, '-'));
    if (byName.length) return result(byName[0].slug, 'listing', byName);
  }

  const url = ssh || short ? null : parseUrl(looksLikeHost ? `https://${text}` : text);
  const repo = parseGithubRepo(ssh ? `https://github.com/${ssh[1]}` : short ? `https://github.com/${short[1]}` : url?.href);
  if (repo) {
    const [owner, name] = repo.toLowerCase().split('/');
    const listed = repos.get(`${owner}/${name}`);
    return result(repo, 'repository', listed || one(`io-github-${owner}-${name}`.replace(/[^a-z\d]+/g, '-')));
  }

  if (url) {
    const page = /^(www\.)?influzer\.ai$/i.test(url.hostname) && url.pathname.match(/^\/mcp\/([^/]+)\/?$/);
    if (page) {
      const server = one(page[1]);
      if (server.length) return result(server[0].slug, 'listing', server);
    }
    const key = endpointKey(url.href);
    const exact = endpoints.get(key);
    // An address in the index is one we already publish.
    if (exact) return result(exact.length === 1 ? exact[0].slug : `https://${key}`, 'address', exact);
    // The rest of an unknown address may be private, so only the host is kept.
    return result(`https://${url.host}`, 'host', hosts.get(url.host.toLowerCase()));
  }

  const bySlug = one(text);
  if (bySlug.length) return result(bySlug[0].slug, 'listing', bySlug);
  // Anything else could be a key pasted by mistake, so it is not repeated.
  const byName = names.get(text.toLowerCase());
  return result(byName ? text : '', 'name', byName);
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

function pageLocals(raw) {
  const found = findListings(raw);
  // Hosting platforms carry hundreds of unrelated servers. Listing some of them would not help.
  const tooMany = found.matchedBy === 'host' && found.servers.length > MAX_RESULTS;
  return {
    canonicalUrl: PAGE_URL,
    searched: Boolean(typeof raw === 'string' && raw.trim()),
    query: found.query,
    matchedBy: found.matchedBy,
    tooMany,
    total: found.servers.length,
    results: tooMany ? [] : found.servers.slice(0, MAX_RESULTS).map(badgeCard),
  };
}

function registerMcpBadgeRoutes(app, { assetVersion = () => '' } = {}) {
  app.get(PAGE_PATH, (req, res) => {
    const locals = pageLocals(req.query.q);
    if (req.query.q !== undefined) {
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Robots-Tag', 'noindex');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=3600');
    }
    res.render('mcp-badge', { ...locals, assetVersion: assetVersion() });
  });

  app.post(PAGE_PATH, (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const { query } = findListings(req.body?.q);
    // "?q=-" shows the not-found help when nothing in the input was safe to repeat.
    res.redirect(303, `${PAGE_PATH}?q=${encodeURIComponent(query || '-')}#result`);
  });
}

module.exports = { registerMcpBadgeRoutes, findListings, badgeCard, pageLocals };
