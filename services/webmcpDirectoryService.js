'use strict';

/**
 * Influzer WebMCP Directory — catalog load, search, pages, and public API.
 */

const fs = require('fs');
const path = require('path');
const { normalizeHost, normalizeHttpsUrl, slugifyCategory } = require('./webmcp/normalize');
const { startWebmcpScan, publicScanView, getScan } = require('./webmcp/scanService');
const { clientErrorMessage } = require('../utils/safeError');
const { requireAuth, requireVerified } = require('../auth');
const { getRequestUser } = require('../utils/rateLimitBypass');
const { getClientIp } = require('../utils/clientIp');
const { ensureScanTables } = require('./webmcp/scanStore');
const { getPromoteOffer, presentSponsorRail, presentSponsorBox } = require('./mcpPromoteService');
const { describeWebmcpCoverage } = require('./webmcp/coverage');
const { loadSlimCatalog, readSiteRange } = require('./webmcp/catalogIndex');
const {
  resolveSitesPath,
  sitesCatalogExists,
  SITES_GZ_PATH,
} = require('./webmcp/catalogStore');
const { tryMarkdown } = require('./agentReadability');
const { ensureMcpAppCategory } = require('./webmcp/mcpApps');
const { applyTrust, TIER_LABELS } = require('./webmcp/webmcpScorer');
const { liveCheckOf } = require('./webmcp/liveChecks');
const { acceptMcpAppSubmission } = require('./webmcp/mcpAppSubmissions');
const { toolQueries, findToolIndex } = require('./webmcp/toolLinks');
const { buildSitePage } = require('./webmcp/sitePage');
const { buildSitePageView } = require('./webmcpSitePageView');
const { getDiscoveryPromo } = require('../data/mcp-discovery-promo');

const ROOT = path.join(__dirname, '..');
const SITES_PATH = SITES_GZ_PATH;
const META_PATH = path.join(ROOT, 'data', 'webmcp-meta.json');
const CATEGORIES_PATH = path.join(ROOT, 'data', 'webmcp-categories.json');
const ECOSYSTEM_PATH = path.join(ROOT, 'data', 'webmcp-ecosystem.json');
const RESOURCES_PATH = path.join(ROOT, 'data', 'webmcp-resources.json');
const MANUAL_PATH = path.join(ROOT, 'data', 'webmcp-manual.json');
const SELF_TOOLS_PATH = path.join(ROOT, 'data', 'influzer-webmcp-tools.json');
const MCP_APPS_PATH = path.join(ROOT, 'data', 'webmcp-mcp-apps.json');

const SITE_BASE = 'https://www.influzer.ai';
/**
 * How many WebMCP site URLs go in the sitemap. Default 250, the sites
 * with the most declared tools. Set WEBMCP_SITEMAP_SITE_CAP to raise it
 * (minimum 50). The HTML browse index still lists every public site.
 */
function webmcpSitemapSiteCap() {
  const raw = process.env.WEBMCP_SITEMAP_SITE_CAP;
  if (raw != null && String(raw).trim() !== '') {
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 50) return Math.floor(n);
  }
  return 250;
}

const WEBMCP_SITEMAP_SITE_CAP = webmcpSitemapSiteCap();
const WEBMCP_BROWSE_PAGE_SIZE = 200;

let cache = null;
let sitemapHostSetCache = null;
let fullSiteCache = new Map();
const FULL_SITE_CACHE_MAX = 12;

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.error(`WebMCP: failed reading ${filePath}:`, err.message);
    return fallback;
  }
}

function clearWebmcpCache() {
  cache = null;
  fullSiteCache = new Map();
  sitemapHostSetCache = null;
}

function loadCatalog() {
  if (cache && Date.now() < cache.until) return cache;
  const meta = readJson(META_PATH, {});
  const categoriesFile = readJson(CATEGORIES_PATH, { categories: [] });
  const ecosystem = readJson(ECOSYSTEM_PATH, { entries: [] });
  const resources = readJson(RESOURCES_PATH, { resources: [] });
  const manual = readJson(MANUAL_PATH, { sites: {} });

  let slim = { sites: [], byHost: new Map(), rangeByHost: new Map(), raw: null };
  if (sitesCatalogExists(SITES_PATH)) {
    try {
      slim = loadSlimCatalog(resolveSitesPath(SITES_PATH));
    } catch (err) {
      console.error('WebMCP: failed indexing sites:', err.message);
    }
  }

  const appsDoc = readJson(MCP_APPS_PATH, { listings: [] });
  for (const listing of appsDoc.listings || []) {
    if (!listing || !listing.host || listing.published === false) continue;
    if (slim.byHost.has(listing.host)) continue;
    applyTrust(listing, { findingsLimit: 8, toolFindingsLimit: 4 });
    slim.sites.push(listing);
    slim.byHost.set(listing.host, listing);
  }

  const owned = applyOwners(slim);

  cache = {
    owned,
    until: Math.min(...[...owned.values()].map((own) => own.until), Infinity), // when the first scan of an owner stops counting
    sites: slim.sites,
    byHost: slim.byHost,
    rangeByHost: slim.rangeByHost,
    raw: slim.raw || null,
    sitesPath: resolveSitesPath(SITES_PATH),
    meta,
    categories: ensureMcpAppCategory(categoriesFile.categories || [], slim.sites),
    ecosystemEntries: (ecosystem.entries || []).slice().sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)),
    resources: (resources.resources || []).filter((r) => r.published !== false),
    manual,
    generatedAt: meta.generated_at || null,
  };
  fullSiteCache = new Map();
  return cache;
}

/**
 * Lays what owners changed over the catalog: their own description, and the result of a scan they asked for.
 * @returns {Map<string, { description: string, until: number, listed: object, range: object }>} by host. `listed` is the catalog's own record.
 */
function applyOwners(slim) {
  const owned = new Map();
  let listings;
  try {
    listings = require('./webmcp/siteOwners').ownedListings();
  } catch (err) {
    console.error('WebMCP owners could not be read:', err.message);
    return owned;
  }
  for (const [host, own] of listings) {
    const listed = slim.byHost.get(host);
    if (!listed) continue;
    owned.set(host, { description: own.description, until: own.until, listed: { ...listed }, range: slim.rangeByHost.get(host) });
    let site = listed;
    // A later scan that was published in the catalog itself wins
    const { source_name: source, imported_at: imported } = listed.provenance || {};
    if (own.site && !(source === 'influzer-scan' && imported > own.scannedAt)) {
      site = { ...own.site, description: listed.description };
      applyTrust(site, { findingsLimit: 8, toolFindingsLimit: 4 });
      slim.sites[slim.sites.indexOf(listed)] = site;
      slim.byHost.set(host, site);
      slim.rangeByHost.delete(host);
    }
    if (own.description) site.description = own.description;
  }
  return owned;
}

/** The catalog's own record, without what the owner changed: the base for a new scan. */
function listedSite(host) {
  const site = findSiteByHost(host);
  const catalog = loadCatalog();
  const own = site && catalog.owned.get(site.host);
  if (!own) return site;
  return own.range ? readSiteRange(catalog.sitesPath || SITES_PATH, own.range, catalog.raw) : own.listed;
}

function rememberFullSite(host, site) {
  if (fullSiteCache.has(host)) fullSiteCache.delete(host);
  fullSiteCache.set(host, site);
  while (fullSiteCache.size > FULL_SITE_CACHE_MAX) {
    const oldest = fullSiteCache.keys().next().value;
    fullSiteCache.delete(oldest);
  }
}

function getWebmcpStats() {
  const { sites, meta, categories, generatedAt } = loadCatalog();
  const coverage = describeWebmcpCoverage({
    siteCount: sites.length,
    upstreamTotal: meta.upstream_total,
  });
  return {
    site_count: coverage.site_count,
    tool_count: sites.reduce((n, s) => n + (s.tool_count || 0), 0),
    live_count: sites.filter((s) => s.site_type === 'live').length,
    demo_count: sites.filter((s) => s.site_type === 'demo').length,
    category_count: categories.length,
    verified_count: sites.filter((s) => s.verification_status === 'verified').length,
    upstream_total: coverage.upstream_total,
    catalog_truncated: coverage.catalog_truncated,
    coverage_note: coverage.coverage_note,
    generated_at: generatedAt || meta.refreshed_at || null,
    refreshed_at: meta.refreshed_at || generatedAt || null,
  };
}

function siteSummary(site) {
  return {
    host: site.host,
    slug: site.slug || site.host,
    name: site.name,
    canonical_url: site.canonical_url,
    description: site.description,
    category: site.category,
    category_slug: site.category_slug,
    site_type: site.site_type,
    verification_status: site.verification_status,
    live_check: liveCheckOf(site.host),
    availability_status: site.availability_status || 'active',
    favicon_url: site.favicon_url,
    tool_count: site.tool_count,
    answer_count: site.answer_count,
    act_count: site.act_count,
    transact_count: site.transact_count,
    implementation: site.implementation,
    webmcp_api_versions: Array.isArray(site.webmcp_api_versions) ? site.webmcp_api_versions : [],
    primary_api_version: site.primary_api_version || null,
    registration_mode: site.registration_mode || null,
    detection_timestamp: site.detection_timestamp || null,
    detection_method: site.detection_method || null,
    entity_type: site.entity_type || 'webmcp_website',
    host_platforms: Array.isArray(site.host_platforms) ? site.host_platforms : [],
    platform_support: site.platform_support || null,
    tool_surfaces: Array.isArray(site.tool_surfaces) ? site.tool_surfaces : [],
    source_url: site.source_url || null,
    sdk_version: site.sdk_version || null,
    ui_tool_count: (site.tools || []).filter((tool) => tool.tool_surface === 'webmcp_ui_tools').length,
    server_tool_count: (site.tools || []).filter((tool) => tool.tool_surface === 'server_mcp_tools').length,
    score: site.score,
    grade: site.grade,
    trust: site.trust || null,
    last_seen_at: site.last_seen_at,
    last_verified_at: site.last_verified_at,
    first_seen_at: site.first_seen_at,
    representative_tools: (site.tools || []).slice(0, 5).map((t) => t.name),
    provenance: site.provenance || null,
  };
}

function toolMatchesQuery(tool, q) {
  if (!q) return true;
  if (typeof tool.search === 'string') {
    const tokens = String(q).toLowerCase().split(/\s+/).filter(Boolean);
    return tokens.every((token) => tool.search.includes(token));
  }
  const hay = [
    tool.name,
    tool.description,
    tool.host,
    ...(tool.required || []),
    ...Object.keys(tool.input_schema?.properties || {}),
    ...Object.values(tool.input_schema?.properties || {}).map((p) => p?.description || ''),
  ]
    .join(' ')
    .toLowerCase();
  return q.split(/\s+/).filter(Boolean).every((token) => hay.includes(token));
}

function siteMatchesQuery(site, q) {
  if (!q) return true;
  const toolHit = (site.tools || []).some((t) => toolMatchesQuery(t, q));
  if (toolHit) return true;
  const hay = [site.host, site.name, site.description, site.category].join(' ').toLowerCase();
  return q.split(/\s+/).filter(Boolean).every((token) => hay.includes(token));
}

function matchesApiVersionFilter(site, apiVersion) {
  const want = String(apiVersion || '').trim();
  if (!want || want === 'all') return true;
  const versions = Array.isArray(site?.webmcp_api_versions) ? site.webmcp_api_versions : [];
  if (want === 'unknown') return versions.length === 0;
  return versions.includes(want);
}

function normalizeTrustTier(value) {
  const tier = String(value || '').trim();
  if (tier === 'trusted') return 'strong';
  return TIER_LABELS[tier] ? tier : '';
}

function filterSiteRecords(sites, query = {}) {
  const {
    q = '',
    category = '',
    type = '',
    kind = '',
    verified = '',
    implementation = '',
    status = '',
    min_tools = '',
    api_version = '',
    platform = '',
    min_trust = '',
    trust_tier = '',
    sort = 'relevance',
  } = query;

  const qNorm = String(q || '').trim().toLowerCase();
  const minTools = Number(min_tools) || 0;
  let list = sites.slice();

  if (category) list = list.filter((s) => s.category_slug === category || s.category === category);
  if (platform) {
    list = list.filter((s) => Array.isArray(s.host_platforms) && s.host_platforms.includes(platform));
  }
  if (type && type !== 'all') list = list.filter((s) => s.site_type === type);
  if (verified === 'verified') list = list.filter((s) => s.verification_status === 'verified');
  if (verified === 'unverified') list = list.filter((s) => s.verification_status !== 'verified');
  if (implementation && implementation !== 'all') {
    list = list.filter((s) => s.implementation === implementation);
  }
  const apiVersion = api_version || query.webmcp_api_version || '';
  if (apiVersion && apiVersion !== 'all') {
    list = list.filter((s) => matchesApiVersionFilter(s, apiVersion));
  }
  if (status && status !== 'all') list = list.filter((s) => (s.availability_status || 'active') === status);
  if (minTools > 0) list = list.filter((s) => (s.tool_count || 0) >= minTools);
  const minTrust = min_trust === '' || min_trust == null ? null : Number(min_trust);
  if (minTrust != null && Number.isFinite(minTrust)) {
    list = list.filter((s) => (s.trust && s.trust.overall_score != null ? s.trust.overall_score : -1) >= minTrust);
  }
  const tier = normalizeTrustTier(trust_tier);
  if (tier) list = list.filter((s) => s.trust && s.trust.tier === tier);
  if (kind) {
    list = list.filter((s) => (s.tools || []).some((t) => t.kind === kind));
  }
  if (qNorm) list = list.filter((s) => siteMatchesQuery(s, qNorm));

  const sorter = {
    tools: (a, b) => b.tool_count - a.tool_count || a.host.localeCompare(b.host),
    score: (a, b) => (b.score || -1) - (a.score || -1) || b.tool_count - a.tool_count,
    trust: (a, b) => ((b.trust && b.trust.overall_score) || -1) - ((a.trust && a.trust.overall_score) || -1) || a.host.localeCompare(b.host),
    recent: (a, b) => String(b.last_verified_at || b.last_seen_at || '').localeCompare(String(a.last_verified_at || a.last_seen_at || '')),
    newest: (a, b) => String(b.first_seen_at || '').localeCompare(String(a.first_seen_at || '')),
    relevance: (a, b) => {
      if (!qNorm) return b.tool_count - a.tool_count;
      const exactA = a.host === qNorm || a.name.toLowerCase() === qNorm ? 1 : 0;
      const exactB = b.host === qNorm || b.name.toLowerCase() === qNorm ? 1 : 0;
      if (exactA !== exactB) return exactB - exactA;
      return b.tool_count - a.tool_count;
    },
  };

  list.sort(sorter[sort] || sorter.relevance);
  return list;
}

function filterSites(query = {}) {
  return filterSiteRecords(loadCatalog().sites, query);
}

function paginate(items, page = 1, limit = 24) {
  const safeLimit = Math.min(Math.max(Number(limit) || 24, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / safeLimit));
  const offset = (safePage - 1) * safeLimit;
  return {
    items: items.slice(offset, offset + safeLimit),
    page: safePage,
    limit: safeLimit,
    total,
    pages,
  };
}

function findSiteByHost(hostOrSlug) {
  const catalog = loadCatalog();
  const host = normalizeHost(hostOrSlug) || String(hostOrSlug || '').toLowerCase();
  if (!catalog.byHost.has(host)) return null;
  if (fullSiteCache.has(host)) {
    const hit = fullSiteCache.get(host);
    rememberFullSite(host, hit);
    return hit;
  }
  const range = catalog.rangeByHost.get(host);
  const full = range
    ? readSiteRange(catalog.sitesPath || SITES_PATH, range, catalog.raw)
    : catalog.byHost.get(host);
  applyTrust(full, { findingsLimit: 40, toolFindingsLimit: 12 });
  const own = catalog.owned.get(host);
  if (own?.description) full.description = own.description;
  if (range) rememberFullSite(host, full);
  return full;
}

function loadSelfToolsManifest() {
  return readJson(SELF_TOOLS_PATH, { version: 1, host: 'influzer.ai', tools: [] });
}

/** Search row -> the site tool it was copied from. Kept off the row, which the API returns. */
const toolRowSources = new WeakMap();

function toolPagePath(row) {
  const { site, tool } = toolRowSources.get(row);
  return `/webmcp/sites/${site.host}${toolQueries(site.tools)[site.tools.indexOf(tool)]}#inspector`;
}

function filterToolRecords(sites, query = {}) {
  const qNorm = String(query.q || '').trim().toLowerCase();
  const kind = query.kind || '';
  const implementation = query.implementation || '';
  const apiVersion = query.api_version || query.webmcp_api_version || '';
  const siteHost = normalizeHost(query.site || query.host || '');
  const category = query.category || '';
  const toolSurface = query.tool_surface || '';
  const minTrust = query.min_trust === '' || query.min_trust == null ? null : Number(query.min_trust);
  const tier = normalizeTrustTier(query.trust_tier);

  const tools = [];
  for (const site of sites) {
    if (siteHost && site.host !== siteHost) continue;
    if (category && site.category_slug !== category && site.category !== category) continue;
    if (!matchesApiVersionFilter(site, apiVersion)) continue;
    for (const tool of site.tools || []) {
      if (kind && tool.kind !== kind) continue;
      if (implementation && tool.implementation_type !== implementation) continue;
      if (toolSurface && tool.tool_surface !== toolSurface) continue;
      if (minTrust != null && Number.isFinite(minTrust)) {
        const score = tool.trust && tool.trust.overall_score != null ? tool.trust.overall_score : -1;
        if (score < minTrust) continue;
      }
      if (tier && (!tool.trust || tool.trust.tier !== tier)) continue;
      const row = {
        ...tool,
        host: site.host,
        site_name: site.name,
        site_type: site.site_type,
        category: site.category,
        category_slug: site.category_slug,
        verification_status: site.verification_status,
        tool_surface: tool.tool_surface || null,
        webmcp_api_versions: Array.isArray(site.webmcp_api_versions) ? site.webmcp_api_versions : [],
        primary_api_version: site.primary_api_version || null,
        last_seen_at: site.last_seen_at,
        score: site.score,
      };
      if (qNorm && !toolMatchesQuery(row, qNorm) && !siteMatchesQuery(site, qNorm)) continue;
      toolRowSources.set(row, { site, tool });
      tools.push(row);
    }
  }
  return tools;
}

function listTools(query = {}) {
  return filterToolRecords(loadCatalog().sites, query);
}

function relatedSites(site, limit = 4) {
  return loadCatalog()
    .sites.filter((s) => s.host !== site.host && s.category_slug === site.category_slug)
    .sort((a, b) => b.tool_count - a.tool_count)
    .slice(0, limit)
    .map(siteSummary);
}

function lookupByUrl(url) {
  const host = normalizeHost(url);
  if (!host) return null;
  const site = findSiteByHost(host);
  return site ? siteSummary(site) : null;
}

function buildFacetCounts(allForFacets) {
  const categories = {};
  const types = { live: 0, demo: 0, unknown: 0 };
  for (const s of allForFacets) {
    categories[s.category_slug] = (categories[s.category_slug] || 0) + 1;
    types[s.site_type] = (types[s.site_type] || 0) + 1;
  }
  return { categories, types };
}

/** Published recipes that use a site. The page renders without them when the database cannot answer. */
async function recipesForSite(host) {
  // Loaded here: the recipe service needs this module.
  const { listRecipesForSite } = require('./mcpRecipeService');
  const { getDatabase } = require('../database');
  try {
    return await listRecipesForSite(await getDatabase(), host, 8);
  } catch (err) {
    console.error('Site recipes load failed:', err.message);
    return [];
  }
}

/** What the page of one site needs. Apart from the route, so examples and tests can show sites that are not in the catalog. */
function sitePageLocals(site, { query = {}, liveCheck, siteRecipes = [], related = [], relatedSurfaces = null, sponsorBox = presentSponsorBox(), claimed = loadCatalog().owned.has(site.host) }) {
  const selectedIndex = findToolIndex(site.tools, query);
  const page = buildSitePage(site, selectedIndex);
  const listingLabel = require('./submitFlow/labels').publicLabel(site.listing_check);
  return {
    title: `${site.name} WebMCP Tools, Schemas & Agent Capabilities | Influzer.ai`,
    description: `Inspect the WebMCP tools exposed by ${site.host}, including capabilities, input schemas, implementation type, and verification status.`,
    canonicalUrl: `${SITE_BASE}/webmcp/sites/${site.host}`,
    site,
    siteRecipes,
    selectedTool: selectedIndex >= 0 ? site.tools[selectedIndex] : null,
    page,
    view: buildSitePageView({ site, page, liveCheck, listingLabel, relatedSurfaces }),
    toolRequested: Boolean(query.tool),
    related,
    relatedSurfaces,
    scorecard: site.scorecard || null,
    discoveryPromo: getDiscoveryPromo(),
    sponsorBox,
    claimed,
  };
}

function registerWebmcpRoutes(app) {
  const renderLocals = (req, extra = {}) => ({
    path: req.path,
    query: req.query,
    stats: getWebmcpStats(),
    categories: loadCatalog().categories,
    assetVersion: process.env.ASSET_VERSION || Date.now().toString(36),
    ...extra,
  });

  function renderBrowse(req, res, page) {
    const browse = getWebmcpBrowsePage(page);
    if (!browse) return res.status(404).render('404', { title: 'Page Not Found' });
    const path = webmcpBrowsePath(browse.page);
    res.render('crawl-index', renderLocals(req, {
      title: browse.page === 1
        ? 'All WebMCP sites | Influzer.ai'
        : `All WebMCP sites, page ${browse.page} | Influzer.ai`,
      description: 'Every public WebMCP site on Influzer.ai, linked so search and answer engines can fetch the page.',
      canonicalUrl: `${SITE_BASE}${path}`,
      heading: 'All WebMCP sites',
      lead: 'Influzer.ai publishes a page for every WebMCP site in the catalog. This index links those pages so search engines and answer engines can fetch them.',
      page: browse.page,
      pages: browse.pages,
      total: browse.total,
      items: browse.sites,
      prevHref: browse.page > 1 ? webmcpBrowsePath(browse.page - 1) : '',
      nextHref: browse.page < browse.pages ? webmcpBrowsePath(browse.page + 1) : '',
      indexHref: '/webmcp',
      indexLabel: 'WebMCP directory',
      unitLabel: 'sites',
    }));
  }

  app.get('/webmcp/browse', (req, res) => renderBrowse(req, res, 1));
  app.get('/webmcp/browse/:page', (req, res) => {
    if (req.params.page === '1') return res.redirect(301, '/webmcp/browse');
    const page = Number(req.params.page);
    if (!Number.isInteger(page)) return res.status(404).render('404', { title: 'Page Not Found' });
    return renderBrowse(req, res, page);
  });

  app.get('/webmcp', (req, res) => {
    if (tryMarkdown(req, res)) return;
    const filtered = filterSites(req.query);
    const { items, page, limit, total, pages } = paginate(filtered, req.query.page, req.query.limit || 24);
    const facets = buildFacetCounts(loadCatalog().sites);
    res.render('webmcp-index', renderLocals(req, {
      title: 'WebMCP Directory — Websites with tools for AI agents | Influzer.ai',
      description:
        'Find websites that expose structured WebMCP tools for AI agents. Search by site, tool, capability, or category — and inspect JSON schemas.',
      canonicalUrl: `${SITE_BASE}/webmcp`,
      sites: items.map(siteSummary),
      page,
      limit,
      total,
      pages,
      facets,
      filters: req.query,
      sponsorRail: presentSponsorRail(),
      promoteOffer: getPromoteOffer(),
    }));
  });

  app.get('/webmcp/tools', (req, res) => {
    const tools = listTools(req.query);
    const { items, page, limit, total, pages } = paginate(tools, req.query.page, req.query.limit || 40);
    res.render('webmcp-tools', renderLocals(req, {
      title: 'WebMCP Tools Directory | Influzer.ai',
      description: 'Search WebMCP tools across websites — names, descriptions, and input schema properties.',
      canonicalUrl: `${SITE_BASE}/webmcp/tools`,
      tools: items,
      toolPaths: items.map(toolPagePath),
      page,
      limit,
      total,
      pages,
      filters: req.query,
    }));
  });

  app.get('/webmcp/categories/:category', (req, res) => {
    const slug = req.params.category;
    const cat = loadCatalog().categories.find((c) => c.slug === slug);
    if (!cat) return res.status(404).render('404', { title: 'Category Not Found' });
    const filtered = filterSites({ ...req.query, category: slug });
    const { items, page, limit, total, pages } = paginate(filtered, req.query.page, req.query.limit || 24);
    res.render('webmcp-category', renderLocals(req, {
      title: `${cat.name} WebMCP Websites | Influzer.ai`,
      description: `Browse WebMCP-enabled websites in ${cat.name}: tools, schemas, and verification status.`,
      canonicalUrl: `${SITE_BASE}/webmcp/categories/${slug}`,
      category: cat,
      sites: items.map(siteSummary),
      page,
      limit,
      total,
      pages,
      filters: req.query,
    }));
  });

  app.get('/webmcp/ecosystem', (req, res) => {
    res.render('webmcp-ecosystem', renderLocals(req, {
      title: 'WebMCP Ecosystem & Compatibility | Influzer.ai',
      description: 'Track browser, agent, and framework support for WebMCP — with evidence links and checked dates.',
      canonicalUrl: `${SITE_BASE}/webmcp/ecosystem`,
      entries: loadCatalog().ecosystemEntries,
    }));
  });

  app.get('/webmcp/demo', (req, res) => {
    const manifest = loadSelfToolsManifest();
    res.render('webmcp-demo', renderLocals(req, {
      title: 'Influzer.ai WebMCP Demo — Try live tools | Influzer.ai',
      description:
        'Interactive demo of Influzer.ai’s document.modelContext WebMCP tools. Search the WebMCP and MCP directories, inspect schemas, and run executeTool() in the browser.',
      canonicalUrl: `${SITE_BASE}/webmcp/demo`,
      tools: manifest.tools || [],
    }));
  });

  app.get('/webmcp/challenge', (req, res) => {
    const manifest = loadSelfToolsManifest();
    let mcpServersListedLabel = null;
    try {
      const { getCatalogStats } = require('./mcpDirectoryService');
      const { describeCatalogStats } = require('./mcpCatalogStats');
      mcpServersListedLabel = describeCatalogStats(getCatalogStats()).listed;
    } catch (err) {
      mcpServersListedLabel = null;
    }
    res.render('webmcp-challenge', renderLocals(req, {
      mcpServersListedLabel,
      title: 'Agent Discovery Copilot — Build with WebMCP + MCP | Influzer.ai',
      description:
        'Open in ChatGPT’s browser: discover WebMCP websites and classic MCP servers while building an app. recommend_agent_stack, inspect tools, open sites — human + agent together.',
      canonicalUrl: `${SITE_BASE}/webmcp/challenge`,
      tools: manifest.tools || [],
    }));
  });

  app.get('/webmcp/resources', (req, res) => {
    res.render('webmcp-resources', renderLocals(req, {
      title: 'WebMCP Resources — Specs, Docs & Guides | Influzer.ai',
      description: 'Curated WebMCP specifications, browser docs, testing tools, and Influzer implementation guides.',
      canonicalUrl: `${SITE_BASE}/webmcp/resources`,
      resources: loadCatalog().resources,
    }));
  });

  app.get('/webmcp/about', (req, res) => {
    res.render('webmcp-about', renderLocals(req, {
      title: 'What is the Influzer WebMCP Directory? | Influzer.ai',
      description:
        'How Influzer’s WebMCP Directory works, how it differs from MCP servers, and what “verified” means.',
      canonicalUrl: `${SITE_BASE}/webmcp/about`,
    }));
  });

  app.get('/webmcp/submit', async (req, res, next) => {
    try {
      const user = await getRequestUser(req);
      const canScan = Boolean(
        user &&
          user.email &&
          !user.is_blocked &&
          (user.email_verified || user.provider !== 'local'),
      );
      res.render('webmcp-submit', renderLocals(req, {
        title: 'Scan & list your WebMCP website | Influzer.ai',
        description:
          'Scan your site for WebMCP tools, get an Influzer scorecard, and list in the directory. A verified account is required.',
        canonicalUrl: `${SITE_BASE}/webmcp/submit`,
        initialScanId: canScan ? req.query.scan || null : null,
        canScan,
        scanEmail: canScan ? user.email : '',
      }));
    } catch (err) {
      next(err);
    }
  });

  app.get('/webmcp/submit/:scanId', (req, res) => {
    res.redirect(302, `/webmcp/submit?scan=${encodeURIComponent(req.params.scanId)}`);
  });

  // JSON scan API (primary path for the live UI)
  app.post('/api/webmcp/v1/scans', requireAuth, requireVerified, async (req, res) => {
    try {
      await ensureScanTables();
      const body = req.body || {};
      if (body.company_website) {
        return res.json({ ok: true, ignored: true });
      }
      const url = String(body.url || '').trim();
      const email = String(req.user?.email || '').trim().toLowerCase();
      const relationship = String(body.relationship || 'owner').slice(0, 40);
      const newsletterOptIn = body.newsletter !== false && body.newsletter !== '0';
      if (!url || !email.includes('@')) {
        return res.status(400).json({ ok: false, error: 'url_and_email_required' });
      }
      const scan = await startWebmcpScan({
        url,
        email,
        relationship,
        ip: getClientIp(req),
        newsletterOptIn,
        clearCache: clearWebmcpCache,
      });
      res.status(202).json({ ok: true, scan: publicScanView(scan) });
    } catch (err) {
      const status = err.code === 'RATE_LIMIT' || err.code === 'BUSY' ? 429 : 400;
      if (err.retryAfterSec) res.set('Retry-After', String(err.retryAfterSec));
      res.status(status).json({ ok: false, error: err.code || 'scan_start_failed', message: err.message });
    }
  });

  app.get('/api/webmcp/v1/scans/:id', requireAuth, requireVerified, async (req, res) => {
    try {
      const scan = await getScan(req.params.id);
      if (!scan) return res.status(404).json({ ok: false, error: 'not_found' });
      const owner = String(scan.email || '').toLowerCase();
      const viewer = String(req.user?.email || '').toLowerCase();
      if (!req.user?.is_admin && owner !== viewer) {
        return res.status(404).json({ ok: false, error: 'not_found' });
      }
      res.set('Cache-Control', 'no-store');
      res.json({ ok: true, scan: publicScanView(scan) });
    } catch (err) {
      res.status(500).json({ ok: false, error: clientErrorMessage(err, 'Scan lookup failed') });
    }
  });

  require('./webmcp/siteOwnerRoutes').registerSiteOwnerRoutes(app, {
    findSite: (host) => {
      const site = findSiteByHost(host);
      return site && { ...site, listed_description: listedSite(site.host).description };
    },
    listedSite,
    clearCache: clearWebmcpCache,
    assetVersion: () => process.env.ASSET_VERSION || Date.now().toString(36),
  });

  app.get('/webmcp/sites/:host', async (req, res) => {
    const site = findSiteByHost(req.params.host);
    if (!site) return res.status(404).render('404', { title: 'WebMCP Site Not Found' });
    const indexable = isSitemapEligibleWebmcpHost(site.host);
    if (!indexable) {
      res.setHeader('X-Robots-Tag', 'noindex, follow');
    }
    res.render('webmcp-site', renderLocals(req, {
      ...sitePageLocals(site, {
        query: req.query,
        liveCheck: liveCheckOf(site.host),
        siteRecipes: await recipesForSite(site.host),
        related: relatedSites(site),
        // Loaded here: that module needs this one.
        relatedSurfaces: require('./vendorPages').relatedSurfacesOrNull('webmcp', site.host),
        // The page's own script takes only the tool from this answer: no sponsor loses a turn
        ...(req.get('x-tool-only') ? { sponsorBox: null } : {}),
      }),
      noindex: !indexable,
      robotsContent: indexable ? undefined : 'noindex, follow',
    }));
  });

  // --- Public API ---
  app.post('/api/webmcp/v1/mcp-apps', async (req, res) => {
    try {
      const result = await acceptMcpAppSubmission(req.body || {}, { ip: getClientIp(req) });
      res.status(202).json(result.ignored ? { ok: true } : result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err.code || 'submission_failed',
        message: err.message || 'Submission failed',
      });
    }
  });

  app.get('/api/webmcp/v1/stats', (req, res) => {
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ ok: true, ...getWebmcpStats() });
  });

  app.get('/api/webmcp/v1/sites', (req, res) => {
    const filtered = filterSites(req.query);
    const { items, page, limit, total, pages } = paginate(filtered, req.query.page, req.query.limit || 50);
    res.set('Cache-Control', 'public, max-age=60');
    res.json({
      ok: true,
      generated_at: getWebmcpStats().generated_at,
      page,
      limit,
      total,
      pages,
      filters: {
        q: req.query.q || null,
        category: req.query.category || null,
        type: req.query.type || null,
        kind: req.query.kind || null,
        verified: req.query.verified || null,
        implementation: req.query.implementation || null,
        api_version: req.query.api_version || req.query.webmcp_api_version || null,
        platform: req.query.platform || null,
        status: req.query.status || null,
        min_tools: req.query.min_tools || null,
        min_trust: req.query.min_trust || null,
        trust_tier: req.query.trust_tier || null,
        sort: req.query.sort || 'relevance',
      },
      sites: items.map(siteSummary),
    });
  });

  app.get('/api/webmcp/v1/sites/:host', (req, res) => {
    const site = findSiteByHost(req.params.host);
    if (!site) return res.status(404).json({ ok: false, error: 'not_found' });
    res.set('Cache-Control', 'public, max-age=60');
    res.json({
      ok: true,
      site: {
        ...siteSummary(site),
        description: site.description,
        provenance: site.provenance,
        api_surface: site.api_surface,
        tools: site.tools,
      },
      related: relatedSites(site),
      scorecard: site.score == null
        ? { status: 'not_scored', note: 'Transparent scorecards ship in a later phase.' }
        : { overall_score: site.score, grade: site.grade },
    });
  });

  app.get('/api/webmcp/v1/tools', (req, res) => {
    const tools = listTools(req.query);
    const { items, page, limit, total, pages } = paginate(tools, req.query.page, req.query.limit || 50);
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ ok: true, page, limit, total, pages, tools: items });
  });

  app.get('/api/webmcp/v1/lookup', (req, res) => {
    const url = req.query.url;
    if (!url) return res.status(400).json({ ok: false, error: 'url_required' });
    const site = lookupByUrl(String(url));
    res.set('Cache-Control', 'public, max-age=30');
    res.json({ ok: true, found: Boolean(site), site });
  });

  app.get('/api/webmcp/v1/self', (req, res) => {
    const manifest = loadSelfToolsManifest();
    res.set('Cache-Control', 'public, max-age=60');
    res.json({
      ok: true,
      host: manifest.host || 'influzer.ai',
      name: manifest.name || 'Influzer.ai',
      description: manifest.description || '',
      canonical_url: manifest.canonical_url || `${SITE_BASE}/`,
      demo_url: manifest.demo_url || `${SITE_BASE}/webmcp/demo`,
      category: manifest.category || 'Directories & Discovery',
      site_type: manifest.site_type || 'live',
      implementation: manifest.implementation || 'imperative',
      api_surface: manifest.api_surface || 'spec',
      tool_count: (manifest.tools || []).length,
      tools: manifest.tools || [],
      how_to_test: {
        browser_demo: `${SITE_BASE}/webmcp/demo`,
        node_script: 'node scripts/demo-influzer-webmcp.js',
        unit_test: 'node scripts/test-influzer-webmcp.js',
        standard: 'https://github.com/webmachinelearning/webmcp',
      },
    });
  });
}

function expressJsonOptional() {
  // Lightweight middleware factory — body may already be parsed globally
  return (req, res, next) => next();
}

function sortWebmcpSites(sites) {
  return sites
    .filter((site) => site && site.host)
    .sort((a, b) => {
      const toolDelta = (b.tool_count || 0) - (a.tool_count || 0);
      if (toolDelta) return toolDelta;
      const scoreDelta = (b.score || 0) - (a.score || 0);
      if (scoreDelta) return scoreDelta;
      return String(a.host || '').localeCompare(String(b.host || ''));
    });
}

/** Every public site, for the HTML browse index. */
function getWebmcpListedSites() {
  const { sites } = loadCatalog();
  return sortWebmcpSites(sites);
}

function siteHasTools(site) {
  return (site.tool_count || 0) > 0 || (site.tools || []).length > 0;
}

function getWebmcpSitemapSites() {
  const sorted = getWebmcpListedSites().filter(siteHasTools);
  const cap = webmcpSitemapSiteCap();
  return Number.isFinite(cap) ? sorted.slice(0, cap) : sorted;
}

function webmcpBrowsePath(page) {
  const n = Number(page) || 1;
  return n <= 1 ? '/webmcp/browse' : `/webmcp/browse/${n}`;
}

function getWebmcpBrowseMeta() {
  const total = getWebmcpListedSites().length;
  const pages = Math.max(1, Math.ceil(total / WEBMCP_BROWSE_PAGE_SIZE));
  return { total, pages, pageSize: WEBMCP_BROWSE_PAGE_SIZE };
}

function getWebmcpBrowsePage(page) {
  const meta = getWebmcpBrowseMeta();
  const p = Number(page);
  if (!Number.isInteger(p) || p < 1 || p > meta.pages) return null;
  const start = (p - 1) * meta.pageSize;
  const sites = getWebmcpListedSites().slice(start, start + meta.pageSize).map((site) => {
    const blurb = String(site.description || '').replace(/\s+/g, ' ').trim().slice(0, 140);
    const tools = site.tool_count || (site.tools || []).length || 0;
    return {
      href: `/webmcp/sites/${site.host}`,
      name: site.name || site.host,
      detail: [`${tools} tools`, site.category, blurb].filter(Boolean).join(' — '),
    };
  });
  return { ...meta, page: p, sites };
}

function getWebmcpBrowsePaths() {
  const { pages } = getWebmcpBrowseMeta();
  return Array.from({ length: pages }, (_, i) => webmcpBrowsePath(i + 1));
}

function getWebmcpSitemapHostSet() {
  if (!sitemapHostSetCache) {
    sitemapHostSetCache = new Set(
      getWebmcpSitemapSites().map((s) => normalizeHost(s.host) || s.host),
    );
  }
  return sitemapHostSetCache;
}

function isSitemapEligibleWebmcpHost(host) {
  if (!host) return false;
  const normalized = normalizeHost(host) || String(host).toLowerCase();
  return getWebmcpSitemapHostSet().has(normalized);
}

function getWebmcpSitemapEntries() {
  const { categories, generatedAt } = loadCatalog();
  const lastmod = (generatedAt || new Date().toISOString()).slice(0, 10);
  const entries = [
    { loc: `${SITE_BASE}/webmcp`, lastmod, changefreq: 'daily', priority: '0.9' },
    { loc: `${SITE_BASE}/webmcp/tools`, lastmod, changefreq: 'daily', priority: '0.8' },
    { loc: `${SITE_BASE}/webmcp/demo`, lastmod, changefreq: 'weekly', priority: '0.8' },
    { loc: `${SITE_BASE}/webmcp/ecosystem`, lastmod, changefreq: 'weekly', priority: '0.7' },
    { loc: `${SITE_BASE}/webmcp/resources`, lastmod, changefreq: 'weekly', priority: '0.7' },
    { loc: `${SITE_BASE}/webmcp/about`, lastmod, changefreq: 'monthly', priority: '0.6' },
    { loc: `${SITE_BASE}/webmcp/submit`, lastmod, changefreq: 'monthly', priority: '0.5' },
  ];
  for (const c of categories) {
    entries.push({
      loc: `${SITE_BASE}/webmcp/categories/${c.slug}`,
      lastmod,
      changefreq: 'weekly',
      priority: '0.7',
    });
  }
  for (const s of getWebmcpSitemapSites()) {
    entries.push({
      loc: `${SITE_BASE}/webmcp/sites/${s.host}`,
      lastmod: String(s.last_seen_at || lastmod).slice(0, 10),
      changefreq: 'weekly',
      priority: '0.55',
    });
  }
  return entries;
}

module.exports = {
  clearWebmcpCache,
  loadCatalog,
  loadSelfToolsManifest,
  getWebmcpStats,
  filterSites,
  filterSiteRecords,
  filterToolRecords,
  findSiteByHost,
  listedSite,
  listTools,
  registerWebmcpRoutes,
  sitePageLocals,
  getWebmcpSitemapEntries,
  getWebmcpSitemapSites,
  getWebmcpSitemapHostSet,
  isSitemapEligibleWebmcpHost,
  WEBMCP_SITEMAP_SITE_CAP,
  webmcpSitemapSiteCap,
  WEBMCP_BROWSE_PAGE_SIZE,
  webmcpBrowsePath,
  getWebmcpBrowseMeta,
  getWebmcpBrowsePage,
  getWebmcpBrowsePaths,
  siteSummary,
  slugifyCategory,
  matchesApiVersionFilter,
};
