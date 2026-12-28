'use strict';

/**
 * Read side of the vendor graph: one vendor's MCP servers and WebMCP sites, and every listing with a capability.
 *
 * The graph file holds links and tags only. Names, addresses and live status come from the catalogs at
 * request time, so a listing that was removed or renamed since the last build is left out, not shown stale.
 */

const rateLimit = require('express-rate-limit');
const { findMcpServerBySlug, getAllMcpServers } = require('./mcpDirectoryService');
const { loadCatalog: loadWebmcpCatalog } = require('./webmcpDirectoryService');
const { liveCheckOf } = require('./webmcp/liveChecks');
const { hostOf, vendorDomain } = require('./vendorGraph/domain');
const { compile, matchCapabilities } = require('./vendorGraph/capabilities');
const store = require('./vendorGraph/store');
const { describePublisher, isCurrent } = require('./mcpPublisher');

const SITE_BASE = 'https://www.influzer.ai';
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 25;
const MAX_SURFACES = 50;

const GUIDANCE = {
  mcp_remote: 'Use for background or headless work. The agent connects to a URL; no browser is needed.',
  mcp_local: 'Use when the agent can start a program on the same machine, for example to reach local files.',
  webmcp_declarative: 'Use in a browser session when the task matches a form on the page.',
  webmcp_imperative: 'Use in a browser session, on the open page, with the visitor\'s own sign-in.',
};

let cached = null;

function loadGraph() {
  if (cached) return cached;
  const file = store.readGraph();
  const byDomain = new Map();
  const vendorOf = { mcp: new Map(), webmcp: new Map() };
  const surfaceOf = { mcp: new Map(), webmcp: new Map() };
  const byCapability = new Map();
  const index = (kind, surface, vendor) => {
    surfaceOf[kind].set(surface.ref, surface);
    if (vendor) vendorOf[kind].set(surface.ref, vendor.domain);
    for (const tag of surface.capabilities) {
      if (!byCapability.has(tag.id)) byCapability.set(tag.id, { mcp: [], webmcp: [] });
      byCapability.get(tag.id)[kind].push({ surface, tag, domain: vendor ? vendor.domain : null });
    }
  };
  for (const vendor of file.vendors) {
    byDomain.set(vendor.domain, vendor);
    for (const kind of ['mcp', 'webmcp']) for (const surface of vendor[kind]) index(kind, surface, vendor);
  }
  for (const row of file.unlinked) index(row.kind, row, null);
  for (const rows of byCapability.values()) {
    rows.mcp.sort(evidenceOrder);
    rows.webmcp.sort(evidenceOrder);
  }

  const rules = store.readRules();
  const compiled = compile(store.readCapabilities());
  cached = { byDomain, vendorOf, surfaceOf, byCapability, rules, compiled, stats: file.stats };
  return cached;
}

function clearVendorGraphCache() {
  cached = null;
}

let listed = { servers: null, slugs: new Set() };

/** Is the listing still in its catalog? Cheap enough to ask for every row of a capability. */
const EXISTS = {
  mcp: (slug) => {
    const servers = getAllMcpServers(); // the same array until the catalog cache is cleared
    if (listed.servers !== servers) listed = { servers, slugs: new Set(servers.map((server) => server.slug)) };
    return listed.slugs.has(slug);
  },
  webmcp: (host) => loadWebmcpCatalog().byHost.has(host),
};

const current = (kind, rows) => (rows || []).filter((row) => EXISTS[kind](row.surface.ref));

function mcpSurfaceType(server) {
  const transport = String(server.transport || '').toLowerCase();
  if (/^https?:\/\//i.test(server.mcp_endpoint || server.connection_url || '')) return 'mcp_remote';
  if (transport === 'stdio' || transport === 'local') return 'mcp_local';
  return transport === 'http' || transport === 'sse' ? 'mcp_remote' : null;
}

const AUTH = { required: 'required', none_detected: 'none_detected' };

function link(surface) {
  return {
    relationship: surface.relationship || 'unknown',
    link_basis: surface.link_basis || null,
    link_confidence: surface.link_confidence || null,
  };
}

/** A listing can be edited between two weekly builds. The stored publisher counts only for what it said then. */
function upToDate(surface, server) {
  return isCurrent(surface.publisher, server) ? surface : { ...surface, publisher: null, relationship: 'unknown', link_basis: null, link_confidence: null };
}

/** The domain of its address, for listings of which we know nothing more. */
const runsOnOf = (surface) => (surface.link_basis === 'endpoint_domain' && loadGraph().vendorOf.mcp.get(surface.ref)) || null;
/** Who published an MCP listing, as people and agents see it. */
const publisherOf = (surface) => describePublisher(surface.publisher, { runsOn: runsOnOf(surface) });

const capabilityList = (surface) => surface.capabilities.map((tag) => ({ ...tag }));

function presentMcp(stored) {
  const server = findMcpServerBySlug(stored.ref);
  if (!server || server.slug !== stored.ref) return null;
  const surface = upToDate(stored, server);
  const type = mcpSurfaceType(server);
  return {
    kind: 'mcp',
    slug: server.slug,
    name: server.name,
    surface_type: type,
    requires_browser_session: false,
    auth_model: AUTH[server.quality?.auth_gate] || 'unknown',
    recommended_when: GUIDANCE[type] || null,
    endpoint: server.mcp_endpoint || server.connection_url || null,
    live_status: server.quality?.live_status || 'not_probed',
    checked_at: server.quality?.probed_at || null,
    tool_count: (server.tools || []).length,
    ...link(surface),
    publisher: publisherOf(surface),
    capabilities: capabilityList(surface),
    page_url: `${SITE_BASE}/mcp/${server.slug}`,
  };
}

function presentWebmcp(surface) {
  const site = loadWebmcpCatalog().byHost.get(surface.ref);
  if (!site) return null;
  const live = liveCheckOf(site.host);
  const type = site.implementation === 'declarative' ? 'webmcp_declarative' : 'webmcp_imperative';
  return {
    kind: 'webmcp',
    host: site.host,
    name: site.name,
    surface_type: type,
    requires_browser_session: true,
    auth_model: 'browser_session',
    recommended_when: GUIDANCE[type],
    url: site.canonical_url,
    verification_status: site.verification_status,
    live_status: live.status,
    checked_at: live.checked_at || site.last_verified_at || null,
    last_live_at: live.last_live_at,
    tool_count: site.tool_count || 0,
    ...link(surface),
    capabilities: capabilityList(surface),
    page_url: `${SITE_BASE}/webmcp/sites/${site.host}`,
  };
}

const PRESENT = { mcp: presentMcp, webmcp: presentWebmcp };
const RELATIONSHIP_ORDER = { official: 0, unknown: 1, third_party: 2 };

function presentAll(kind, surfaces) {
  const rows = surfaces.map(PRESENT[kind]).filter(Boolean);
  return rows.sort((a, b) => RELATIONSHIP_ORDER[a.relationship] - RELATIONSHIP_ORDER[b.relationship]);
}

/**
 * @param {string} value a domain, hostname or URL
 * @param {{all?: boolean}} [options] `all` lifts the cap on rows
 */
function getVendor(value, { all = false } = {}) {
  const cap = all ? Infinity : MAX_SURFACES;
  const graph = loadGraph();
  // A hosting platform is a vendor too, although its subdomains are its customers.
  const domain = [vendorDomain(value, graph.rules), hostOf(value).replace(/^www\./, '')].find((name) => graph.byDomain.has(name));
  const vendor = domain && graph.byDomain.get(domain);
  if (!vendor) return null;
  const mcp = presentAll('mcp', vendor.mcp);
  const webmcp = presentAll('webmcp', vendor.webmcp);
  if (!mcp.length && !webmcp.length) return null;
  return {
    domain,
    mcp_count: mcp.length,
    webmcp_count: webmcp.length,
    mcp: mcp.slice(0, cap),
    webmcp: webmcp.slice(0, cap),
  };
}

/** Only the tags, for ranking every listing. */
const capabilitiesOf = (kind, ref) => loadGraph().surfaceOf[kind].get(ref)?.capabilities || [];

/**
 * What the graph knows about one listing, with the last live check of a website.
 * @param {object} [server] the MCP listing, when the caller has it already
 */
function getSurface(kind, ref, server = null) {
  const graph = loadGraph();
  const stored = graph.surfaceOf[kind].get(ref);
  if (!stored) return null;
  const surface = kind === 'mcp' ? upToDate(stored, server || findMcpServerBySlug(ref)) : stored;
  const row = { ...link(surface), vendor_domain: graph.vendorOf[kind].get(ref) || null, capabilities: surface.capabilities };
  if (kind === 'mcp') return { ...row, publisher: surface.publisher || null, published_by: publisherOf(surface), runs_on: runsOnOf(surface) };
  const live = liveCheckOf(ref);
  return { ...row, live_status: live.status, checked_at: live.checked_at };
}

/** Domains whose first label is this name: "notion" finds notion.com. */
function findVendorsByName(name) {
  return name ? [...loadGraph().byDomain.keys()].filter((domain) => domain.split('.')[0].replace(/-/g, '') === name).sort() : [];
}

/** Domains with at least one MCP server and one WebMCP site that are still listed. */
function listVendorsWithBoth() {
  const has = (kind, vendor) => vendor[kind].some((surface) => EXISTS[kind](surface.ref));
  return [...loadGraph().byDomain.values()].filter((vendor) => has('mcp', vendor) && has('webmcp', vendor)).map(({ domain }) => domain).sort();
}

const getVendorOfServer = (slug, options) => {
  // Through the directory first, so a listing's old slug finds the vendor too.
  const server = findMcpServerBySlug(slug);
  const domain = server && loadGraph().vendorOf.mcp.get(server.slug);
  return domain ? getVendor(domain, options) : null;
};
const getVendorOfSite = (host) => {
  const domain = loadGraph().vendorOf.webmcp.get(String(host || '').toLowerCase());
  return domain ? getVendor(domain) : null;
};

function listCapabilities() {
  const { compiled, byCapability } = loadGraph();
  return compiled.map(({ id, label }) => ({
    id,
    label,
    mcp_count: current('mcp', byCapability.get(id)?.mcp).length,
    webmcp_count: current('webmcp', byCapability.get(id)?.webmcp).length,
  }));
}

/** Better evidence first, then vendor-published, then a fixed order. Payment is never an input. */
function evidenceOrder(a, b) {
  const rank = (row) => (row.tag.basis === 'tools' ? 0 : 3) + RELATIONSHIP_ORDER[row.surface.relationship || 'unknown'];
  return rank(a) - rank(b) || (a.surface.ref < b.surface.ref ? -1 : 1);
}

/** Both kinds side by side for one capability. Each kind has its own total and page. */
function getCapability(id, { limit, offset } = {}) {
  const { compiled, byCapability } = loadGraph();
  const capability = compiled.find((cap) => cap.id === id);
  if (!capability) return null;
  const size = clamp(limit, DEFAULT_LIMIT, 1, MAX_LIMIT);
  const start = clamp(offset, 0, 0, 100000);
  const page = (kind) => {
    const rows = current(kind, byCapability.get(id)?.[kind]);
    return {
      total: rows.length,
      results: rows.slice(start, start + size)
        .map(({ surface, domain, tag }) => {
          const row = PRESENT[kind](surface);
          return row && { ...row, vendor_domain: domain, capabilities: undefined, matched: { ...tag } };
        })
        .filter(Boolean),
    };
  };
  return { id, label: capability.label, limit: size, offset: start, mcp: page('mcp'), webmcp: page('webmcp') };
}

function clamp(value, fallback, min, max) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : fallback;
}

function findCapabilities(query) {
  return matchCapabilities(query, loadGraph().compiled);
}

const text = (value) => (typeof value === 'string' ? value.trim().slice(0, 253) : '');

function registerVendorGraphRoutes(app) {
  const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false, message: { error: 'too_many_requests' } });
  const open = (req, res, next) => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    next();
  };
  const notFound = (res) => res.status(404).json({ error: 'not_found' });

  app.get('/api/v1/vendors/:domain', limiter, open, (req, res) => {
    const vendor = getVendor(text(req.params.domain));
    return vendor ? res.json(vendor) : notFound(res);
  });

  // ?mcp=<slug> or ?webmcp=<host>: the vendor behind a listing.
  app.get('/api/v1/vendors', limiter, open, (req, res) => {
    const slug = text(req.query.mcp);
    const host = text(req.query.webmcp);
    if (!slug === !host) return res.status(400).json({ error: 'pass_mcp_or_webmcp' });
    const vendor = slug ? getVendorOfServer(slug) : getVendorOfSite(host);
    return vendor ? res.json(vendor) : notFound(res);
  });

  // Without ?q the full list; with it, only the capabilities the phrase asks for.
  app.get('/api/v1/capabilities', limiter, open, (req, res) => {
    const query = text(req.query.q);
    const all = listCapabilities();
    if (!query) return res.json({ capabilities: all });
    const byId = new Map(all.map((cap) => [cap.id, cap]));
    return res.json({ query, capabilities: findCapabilities(query).map(({ id }) => byId.get(id)) });
  });

  app.get('/api/v1/capabilities/:id', limiter, open, (req, res) => {
    const found = getCapability(text(req.params.id), req.query);
    return found ? res.json(found) : notFound(res);
  });
}

module.exports = {
  registerVendorGraphRoutes,
  loadGraph,
  clearVendorGraphCache,
  getVendor,
  getVendorOfServer,
  getVendorOfSite,
  getSurface,
  capabilitiesOf,
  findVendorsByName,
  listVendorsWithBoth,
  listCapabilities,
  findCapabilities,
  getCapability,
  mcpSurfaceType,
};
