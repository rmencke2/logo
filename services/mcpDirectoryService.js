// ================================
//  MCP Server Directory data
// ================================

const fs = require('fs');
const path = require('path');
const { createManualStars } = require('./mcpManualStars');
const { loadCuratedSlugs } = require('./mcpCuratedSlugs');
const { unreachableSlugs } = require('./mcpProbeHistory');
const { pickTop100, TOP100_SIZE } = require('../scripts/utils/normalize');
const { attachSetupInfo } = require('../scripts/utils/setup-info');
const { attachPricingDisplay, normalizePricing } = require('./mcpPricing');
const { attachBranding } = require('../utils/mcpBranding');
const { computeQualitySignals } = require('../scripts/utils/mcp-quality');
const { latencyBySlug } = require('./mcpProbeHistory');
const { mcpSlugAlias } = require('./mcpSlugAliases');
const { mergeHandshakeEntry, listingHandshakeSvg } = require('./mcpHandshakeOverlay');
const { computeCatalogStats, describeCatalogStats } = require('./mcpCatalogStats');
const { strictOfficial } = require('./mcpOfficialLabel');
const { trustBrief, trustSummary } = require('./mcpTrustView');
const { applyListingBlocklist, loadBlockedSlugs } = require('../scripts/utils/mcp-listing-blocklist');

const GENERATED_PATH = path.join(__dirname, '..', 'data', 'servers-generated.json');
const TOP100_PATH = path.join(__dirname, '..', 'data', 'servers-top100.json');
const PINNED_PATH = path.join(__dirname, '..', 'data', 'mcp-top100-pinned.json');
const MANUAL_PATH = path.join(__dirname, '..', 'data', 'mcp-servers-manual.json');
const LEGACY_MANUAL_PATH = path.join(__dirname, '..', 'data', 'mcp-servers.json');
const DISCOVERED_PATH = path.join(__dirname, '..', 'data', 'mcp-servers-discovered.json');
const LAST_UPDATED_PATH = path.join(__dirname, '..', 'data', 'last-updated.json');
const VALIDATION_STATE_PATH = path.join(__dirname, '..', 'data', 'mcp-validation-state.json');

const ICON_EMOJI = {
  folder: '📁',
  github: '⎇',
  gitlab: '🦊',
  terminal: '⌨',
  sandbox: '🧪',
  code: '⟨⟩',
  'cloud-code': '☁',
  browser: '🌐',
  search: '🔍',
  globe: '🌍',
  flame: '🔥',
  database: '🗄',
  figma: '🎨',
  cloud: '☁',
  boxes: '▦',
  'message-square': '💬',
  mail: '✉',
  calendar: '📅',
  'hard-drive': '💾',
  'file-text': '📄',
  'bar-chart': '📊',
  'shield-alert': '🛡',
  activity: '📈',
  'credit-card': '💳',
  brain: '🧠',
  monitor: '🖥',
  'monitor-play': '▶',
  'layout-list': '☰',
  'book-open': '📖',
  image: '🖼',
};

const STANDARD_CATEGORIES = [
  'Dev Tools',
  'Search & Web',
  'Databases',
  'Design',
  'Cloud & Infra',
  'Communication',
  'Data & Analytics',
  'Security & Monitoring',
  'Payments & Commerce',
  'AI & Memory',
  'Files & Docs',
  'Automation',
];

let cached;
let validationStateCache;
/** Enriched list caches — avoid remapping ~12k servers + handshake SVGs per request. */
let enrichedAllCache;
let enrichedTop100Cache;

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function loadValidationStateBySlug() {
  if (validationStateCache) return validationStateCache;
  const data = readJsonIfExists(VALIDATION_STATE_PATH);
  validationStateCache = data?.servers && typeof data.servers === 'object' ? data.servers : {};
  return validationStateCache;
}

function attachQuality(server) {
  if (!server) return server;
  if (server.quality) return server;
  const entry = mergeHandshakeEntry(server, loadValidationStateBySlug()[server.slug] || null);
  const quality = computeQualitySignals(server, entry);
  quality.handshake_svg = listingHandshakeSvg(quality);
  return {
    ...server,
    quality,
  };
}

function loadPinnedSlugs() {
  const data = readJsonIfExists(PINNED_PATH);
  return Array.isArray(data?.slugs) ? data.slugs : [];
}

function hasIndexedTools(server) {
  return (server.tools?.length || 0) > 0;
}

function normalizeServer(s) {
  const pricing = normalizePricing(s.pricing);
  return {
    ...s,
    slug: s.slug || s.id,
    icon: s.icon || 'boxes',
    featured: Boolean(s.featured),
    ...(pricing ? { pricing } : {}),
  };
}

const manualStars = createManualStars();

function normalizeLegacyManual(server) {
  const pricing = normalizePricing(server.pricing);
  return normalizeServer({
    id: server.slug,
    slug: server.slug,
    name: server.name,
    description: server.description || '',
    category: server.category || 'Dev Tools',
    official: Boolean(server.official),
    transport: server.transport || 'stdio',
    tools: Array.isArray(server.tools) ? server.tools : [],
    github_url: server.github_url,
    docs_url: server.docs_url,
    install_command: server.install_command,
    stars: manualStars(server),
    source: 'manual',
    featured: server.featured !== false,
    hidden: Boolean(server.hidden),
    last_updated: new Date().toISOString().slice(0, 10),
    icon: server.icon || 'boxes',
    mcp_endpoint: server.mcp_endpoint,
    mcp_endpoint_template: server.mcp_endpoint_template || null,
    deployment_url: server.mcp_endpoint || server.deployment_url,
    install_command: server.install_command,
    owner_user_id: server.owner_user_id,
    ...(server.listing_check ? { listing_check: server.listing_check } : {}),
    ...(pricing ? { pricing } : {}),
  });
}

function toolCount(server) {
  return server.tools?.length || 0;
}

function preferRicherServer(existing, incoming) {
  if (incoming.source === 'manual') return incoming;
  if (existing.source === 'manual') return existing;
  const existingTools = toolCount(existing);
  const incomingTools = toolCount(incoming);
  if (incomingTools > existingTools) return incoming;
  if (incomingTools < existingTools) return existing;
  // Prefer non-discovered overlays when tool counts tie
  if (existing.source === 'discovered' && incoming.source !== 'discovered') return incoming;
  if (incoming.source === 'discovered' && existing.source !== 'discovered') return existing;
  return existing;
}

function listingAddress(server) {
  const url = [server.mcp_endpoint, server.deployment_url, server.connection_url].find(
    (value) => /^https:\/\//i.test(String(value || '').trim()) && !/[{}<>]/.test(value),
  );
  return url ? normalizeMcpEndpoint(url) : '';
}

/**
 * Two rows with the same repository are one server only when merging them loses no
 * address. One repository can hold several servers, each with its own address.
 */
function mergeSameRepository(existing, incoming, manualBySlug) {
  // A manual row for the same slug is applied later and can add the address.
  const address = (server) => listingAddress(manualBySlug.get(server.slug) || server);
  const kept = preferRicherServer(existing, incoming);
  const dropped = kept === incoming ? existing : incoming;
  const lost = address(dropped);
  const sameAddress = Boolean(lost) && lost === address(kept);
  const decidedHere = mcpSlugAlias(dropped.slug) === kept.slug;
  if (lost && !sameAddress && !decidedHere) return null;
  if (existing.source === 'manual' && incoming.source === 'manual') {
    // Both were added here on purpose. Which one stays depends on their order in the file, so
    // merge only a clear duplicate, and never take a listing away from its owner.
    if (!sameAddress && !decidedHere) return null;
    if (dropped.owner_user_id && Number(dropped.owner_user_id) !== Number(kept.owner_user_id)) return null;
  }
  // Registry rows with only a repository in common may be different servers, so the old slug
  // leads on when the address is the same or someone here chose the listing that stays.
  const leadsOn = sameAddress || decidedHere || kept.source === 'manual' || manualBySlug.has(kept.slug);
  return { kept, dropped, leadsOn, sameAddress };
}

/** The row to merge with: the one with the same address, or else the first that loses no address. */
function findSameServer(bySlug, incoming, gh, manualBySlug) {
  let fallback = null;
  for (const [key, server] of bySlug) {
    if ((server.github_url || '').toLowerCase() !== gh) continue;
    const merged = mergeSameRepository(server, incoming, manualBySlug);
    if (merged?.sameAddress) return { key, ...merged };
    if (merged && !fallback) fallback = { key, ...merged };
  }
  return fallback;
}

/**
 * @param {Map<string, string>} [replaced] filled with old slug -> slug of the row that took its place
 * @param {Map<string, object>} [manualBySlug] manual rows that a later step applies
 */
function mergeOverlayInto(servers, overlayServers, { treatAsManual = false, replaced = new Map(), manualBySlug = new Map() } = {}) {
  if (!overlayServers?.length) return servers;
  const bySlug = new Map(servers.map((s) => [s.slug, s]));
  const renamed = treatAsManual ? renamedSlugs(overlayServers) : new Map();
  const ghKeys = new Set(servers.map((s) => (s.github_url || '').toLowerCase()).filter(Boolean));

  // First, while every row still comes from the registry files. Those also hold copies of listings from here.
  if (treatAsManual) {
    for (const row of overlayServers) if (!row.hidden) dropOldRegistryRows(bySlug, row.previous_slugs, row.slug);
  }

  for (const raw of overlayServers) {
    const m = treatAsManual
      ? normalizeLegacyManual(raw)
      : normalizeServer({
          ...raw,
          slug: raw.slug || raw.id,
          source: raw.source || 'discovered',
        });
    // The hidden row that a rename leaves is a note for the next deploy, not a listing.
    if (m.hidden && renamed.has(m.slug)) continue;
    const gh = (m.github_url || '').toLowerCase();
    const existing = bySlug.get(m.slug);
    if (existing) {
      const kept = preferRicherServer(existing, m);
      const dropped = kept === m ? existing : m;
      // An earlier merge can have put a row with another slug in this place.
      if (dropped.slug !== kept.slug) replaced.set(dropped.slug, kept.slug);
      bySlug.set(m.slug, kept);
      continue;
    }
    const merged = gh && ghKeys.has(gh) ? findSameServer(bySlug, m, gh, manualBySlug) : null;
    if (merged) {
      const { key, kept, dropped, leadsOn } = merged;
      if (dropped.slug !== kept.slug && leadsOn) replaced.set(dropped.slug, kept.slug);
      // Manual approvals keep their own public slug (e.g. /mcp/agentx) instead of
      // staying trapped under the registry id (com-agentxhq-agentx). Drop the old key.
      if (treatAsManual && kept.slug && kept.slug !== key) {
        bySlug.delete(key);
        bySlug.set(kept.slug, kept);
      } else {
        bySlug.set(key, kept);
      }
      continue;
    }
    bySlug.set(m.slug, m);
    if (gh) ghKeys.add(gh);
  }
  return [...bySlug.values()];
}

/** Old slug -> the listing that had it last, from the previous_slugs of listings here. */
function renamedSlugs(manualServers) {
  const latest = new Map();
  for (const row of manualServers || []) {
    if (row.hidden || !Array.isArray(row.previous_slugs)) continue;
    for (const old of row.previous_slugs) {
      const known = latest.get(old.slug);
      if (!known || String(old.at) > String(known.at)) latest.set(old.slug, { at: old.at, slug: row.slug });
    }
  }
  return latest;
}

const repositoryOf = (server) => String(server.github_url || '').trim().toLowerCase();

/**
 * The registry can still hold a row that a listing here replaced, with an address its owner has
 * moved away from. It is that row only when repository and address are as they were written down:
 * another server can get the same slug later. A row without a repository can get one later, so then
 * the address decides.
 */
function dropOldRegistryRows(bySlug, previousSlugs, slug) {
  if (!Array.isArray(previousSlugs) || !previousSlugs.length) return;
  const old = new Map(previousSlugs.map((entry) => [entry.slug, entry]));
  for (const [key, server] of bySlug) {
    const entry = server.slug !== slug && old.get(server.slug);
    if (!entry) continue;
    const address = listingAddress(server);
    const knownAddress = Boolean(address) && entry.addresses.includes(address);
    const sameRepository = repositoryOf(server) === entry.repository;
    if (sameRepository ? !address || knownAddress : !entry.repository && knownAddress) bySlug.delete(key);
  }
}

/** What to write down about a slug that stops being used: the registry's row for it, or else the listing. */
function describeOldSlug(slug, listing) {
  const registry = [GENERATED_PATH, DISCOVERED_PATH]
    .flatMap((file) => readJsonIfExists(file)?.servers || [])
    .filter((row) => (row.slug || row.id) === slug)
    .map(normalizeServer);
  const rows = registry.length ? registry : [listing];
  return {
    slug,
    repository: repositoryOf(rows[0]),
    addresses: [...new Set(rows.map(listingAddress).filter(Boolean))],
    at: new Date().toISOString(),
  };
}

function mergeManualInto(servers, manualData, replaced) {
  if (!manualData?.servers?.length) return servers;
  return mergeOverlayInto(servers, manualData.servers, { treatAsManual: true, replaced });
}

function mergeDiscoveredInto(servers, discoveredData, replaced, manualData) {
  if (!discoveredData?.servers?.length) return servers;
  return mergeOverlayInto(servers, discoveredData.servers, {
    replaced,
    manualBySlug: new Map((manualData?.servers || []).filter((row) => !row.hidden).map((row) => [row.slug, row])),
  });
}

/**
 * Lets old slugs find the listing that took their place. A listing that exists always wins,
 * and a slug on the blocklist stays gone: its owner asked for that.
 */
function addOldSlugs(bySlug, replaced, manualServers) {
  const target = new Map(replaced);
  for (const [old, listing] of renamedSlugs(manualServers)) target.set(old, listing.slug);
  if (!target.size) return;
  const blocked = loadBlockedSlugs();
  const found = [];
  for (const old of target.keys()) {
    const key = String(old).trim().toLowerCase();
    const seen = new Set();
    let slug = old;
    let server = bySlug.get(key);
    if (server) continue;
    // Follow the steps up to the first slug that is a listing today.
    while (!server && target.has(slug) && !seen.has(slug) && !blocked.has(String(slug).toLowerCase())) {
      seen.add(slug);
      slug = target.get(slug);
      server = bySlug.get(String(slug).toLowerCase());
    }
    if (server && !server.hidden) found.push([key, server]);
  }
  for (const [key, server] of found) bySlug.set(key, server);
}

function computeTop100FromAll(allServers) {
  const prepared = allServers.map((s) => attachSetupInfo(normalizeServer(s)));
  return pickTop100(prepared, loadPinnedSlugs(), TOP100_SIZE, {
    excluded: unreachableSlugs(prepared),
    curated: loadCuratedSlugs(),
  }).filter(
    (s) => !s.hidden && (hasIndexedTools(s) || s.source === 'manual'),
  );
}

function loadCatalog() {
  if (cached) return cached;

  const generated = readJsonIfExists(GENERATED_PATH);
  const top100File = readJsonIfExists(TOP100_PATH);
  const manualFile = fs.existsSync(MANUAL_PATH)
    ? MANUAL_PATH
    : fs.existsSync(LEGACY_MANUAL_PATH)
      ? LEGACY_MANUAL_PATH
      : null;
  const manualData = manualFile ? readJsonIfExists(manualFile) : null;

  let allServers = [];
  let top100Servers = [];
  let categories = STANDARD_CATEGORIES;
  let generatedAt = null;

  if (generated?.servers?.length) {
    allServers = generated.servers.map(normalizeServer);
    categories = generated.categories || STANDARD_CATEGORIES;
    generatedAt = generated.generated_at || null;
  }

  const discoveredData = readJsonIfExists(DISCOVERED_PATH);
  // Discovered overlay first (stubs), then manual wins on conflicts.
  const replaced = new Map();
  allServers = mergeDiscoveredInto(allServers, discoveredData, replaced, manualData);
  allServers = mergeManualInto(allServers, manualData, replaced);
  allServers = strictOfficial(allServers, discoveredData?.servers);
  allServers = applyListingBlocklist(allServers);
  top100Servers = computeTop100FromAll(allServers);

  if (!allServers.length && manualData?.servers?.length) {
    allServers = manualData.servers.map(normalizeLegacyManual);
    allServers = mergeDiscoveredInto(allServers, discoveredData);
    allServers = applyListingBlocklist(allServers);
    top100Servers = computeTop100FromAll(allServers);
    categories = manualData.categories || STANDARD_CATEGORIES;
  }

  const bySlug = new Map();
  for (const server of allServers) {
    const slug = String(server.slug || '').trim().toLowerCase();
    if (slug) bySlug.set(slug, server);
    const id = String(server.id || '').trim().toLowerCase();
    if (id && id !== slug) bySlug.set(id, server);
  }
  addOldSlugs(bySlug, replaced, manualData?.servers);

  cached = {
    allServers,
    top100Servers,
    categories,
    generatedAt,
    bySlug,
  };
  return cached;
}

function sortServers(servers) {
  return [...servers].sort((a, b) => {
    const starDiff = (b.stars || 0) - (a.stars || 0);
    if (starDiff !== 0) return starDiff;
    return a.name.localeCompare(b.name);
  });
}

function getMcpLastUpdated() {
  const last = readJsonIfExists(LAST_UPDATED_PATH);
  if (last?.display) return last;
  const catalog = loadCatalog();
  if (catalog.generatedAt) {
    return {
      iso: catalog.generatedAt,
      display: new Date(catalog.generatedAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    };
  }
  return { iso: null, display: null };
}

function getAllMcpServers() {
  if (enrichedAllCache) return enrichedAllCache;
  enrichedAllCache = sortServers(
    loadCatalog()
      .allServers.filter((s) => !s.hidden)
      .map((s) => attachQuality(attachSetupInfo(s))),
  );
  return enrichedAllCache;
}

function getTop100McpServers() {
  if (enrichedTop100Cache) return enrichedTop100Cache;
  const { top100Servers } = loadCatalog();
  enrichedTop100Cache = top100Servers
    .filter((s) => !s.hidden)
    .map((s) => attachQuality(attachSetupInfo(s)));
  return enrichedTop100Cache;
}

/**
 * Listings Google should spend crawl on.
 * The HTML browse index still lists every public server.
 * Hidden rows are already removed by getAllMcpServers().
 */
function getSitemapMcpServers() {
  const topSlugs = new Set(getTop100McpServers().map((s) => s.slug));
  return getAllMcpServers().filter(
    (s) =>
      topSlugs.has(s.slug) ||
      hasIndexedTools(s) ||
      s.source === 'manual' ||
      s.featured,
  );
}

const MCP_BROWSE_PAGE_SIZE = 200;

function mcpBrowsePath(page) {
  const n = Number(page) || 1;
  return n <= 1 ? '/mcp/browse' : `/mcp/browse/${n}`;
}

function getMcpBrowseMeta() {
  const total = getAllMcpServers().length;
  const pages = Math.max(1, Math.ceil(total / MCP_BROWSE_PAGE_SIZE));
  return { total, pages, pageSize: MCP_BROWSE_PAGE_SIZE };
}

/** Server-rendered link index. Non-JS crawlers never see the directory grid. */
function getMcpBrowsePage(page) {
  const meta = getMcpBrowseMeta();
  const p = Number(page);
  if (!Number.isInteger(p) || p < 1 || p > meta.pages) return null;
  const start = (p - 1) * meta.pageSize;
  const servers = getAllMcpServers().slice(start, start + meta.pageSize).map((s) => {
    const blurb = String(s.description || '').replace(/\s+/g, ' ').trim().slice(0, 140);
    return {
      href: `/mcp/${s.slug}`,
      name: s.name,
      detail: [s.category, blurb].filter(Boolean).join(' — '),
    };
  });
  return { ...meta, page: p, servers };
}

function getMcpBrowsePaths() {
  const { pages } = getMcpBrowseMeta();
  return Array.from({ length: pages }, (_, i) => mcpBrowsePath(i + 1));
}

let sitemapSlugSetCache = null;

function getSitemapMcpSlugSet() {
  if (!sitemapSlugSetCache) {
    sitemapSlugSetCache = new Set(getSitemapMcpServers().map((s) => s.slug));
  }
  return sitemapSlugSetCache;
}

/** True when a listing should stay indexable / in sitemap.xml. */
function isSitemapEligibleMcpServer(slug) {
  if (!slug) return false;
  return getSitemapMcpSlugSet().has(String(slug));
}

function readValidationForStats() {
  if (!fs.existsSync(VALIDATION_STATE_PATH)) {
    return { validationBySlug: null, validationAvailable: false };
  }
  try {
    return { validationBySlug: loadValidationStateBySlug(), validationAvailable: true };
  } catch (err) {
    console.warn('Catalog stats: validation state unreadable:', err.message);
    return { validationBySlug: null, validationAvailable: false };
  }
}

function getCatalogStats(now = new Date()) {
  const catalog = loadCatalog();
  const last = getMcpLastUpdated();
  const validation = readValidationForStats();
  return computeCatalogStats({
    servers: catalog.allServers,
    validationBySlug: validation.validationBySlug,
    validationAvailable: validation.validationAvailable,
    categoryCount: Array.isArray(catalog.categories) ? catalog.categories.length : 0,
    catalogUpdatedDisplay: last.display || null,
    catalogUpdatedIso: last.iso || null,
    now,
  });
}

function getMcpCatalogTotals() {
  const stats = getCatalogStats();
  const copy = describeCatalogStats(stats);
  return {
    total: stats.serversListed,
    top100: loadCatalog().top100Servers.length,
    listedLabel: copy.listed,
    withToolsLabel: copy.withTools,
    toolsLabel: copy.tools,
    handshakeLabel: copy.handshake,
    categoryLabel: copy.categories,
    updatedLabel: copy.updated,
    countSentence: copy.countSentence,
  };
}

function getMcpCategories() {
  return loadCatalog().categories;
}

function findMcpServerBySlug(slug) {
  const key = String(slug || '')
    .trim()
    .toLowerCase();
  if (!key) return null;
  const server = loadCatalog().bySlug.get(key);
  if (!server || server.hidden) return null;
  return attachPricingDisplay(attachBranding(attachQuality(attachSetupInfo(server))));
}

/** Old slugs that lead to this listing. */
function getOldSlugs(slug) {
  const old = [];
  for (const [key, server] of loadCatalog().bySlug) {
    if (server.slug === slug && key !== slug.toLowerCase() && key !== String(server.id || '').toLowerCase()) old.push(key);
  }
  return old;
}

function normalizeMcpEndpoint(url) {
  try {
    const parsed = new URL(String(url || '').trim());
    parsed.hash = '';
    parsed.username = '';
    parsed.password = '';
    let href = parsed.toString();
    if (href.endsWith('/') && parsed.pathname === '/') {
      href = href.slice(0, -1);
    } else if (href.endsWith('/') && parsed.pathname.length > 1) {
      href = href.slice(0, -1);
    }
    return href.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Match catalog listings whose remote MCP URL equals the probed endpoint.
 * @param {string} url
 * @param {number} [limit]
 */
function findMcpServersByEndpoint(url, limit = 5) {
  const target = normalizeMcpEndpoint(url);
  if (!target) return [];
  const matches = [];
  for (const server of getAllMcpServers()) {
    const candidates = [
      server.mcp_endpoint,
      server.deployment_url,
      server.connection_url,
      server.primary_url,
    ];
    if (candidates.some((candidate) => normalizeMcpEndpoint(candidate) === target)) {
      matches.push(attachBranding(attachQuality(server)));
      if (matches.length >= limit) break;
    }
  }
  return matches;
}

function withDisplay(servers) {
  return servers.map((s) =>
    attachBranding(
      attachQuality({
        ...s,
        iconEmoji: getMcpIconEmoji(s.icon),
      }),
    ),
  );
}

function getMcpHeroStats(now = new Date()) {
  // Counts only — never attachQuality/SVG across the full catalog (that pegged prod CPU).
  const stats = getCatalogStats(now);
  const copy = describeCatalogStats(stats);
  return {
    ...stats,
    copy,
    // Aliases kept so older callers read the same numbers, not a second count.
    totalServers: stats.serversListed,
    totalTools: stats.toolsIndexed,
    serversWithIndexedTools: stats.serversWithIndexedTools,
    categoryCount: stats.categoryCount,
  };
}

/**
 * @param {'top' | 'all'} scope
 * @param {{ toolsOnly?: boolean, quality?: string }} [opts]
 */
function getMcpCatalogPayload(scope = 'all', opts = {}) {
  const catalog = loadCatalog();
  const toolsOnly = opts.toolsOnly ?? scope === 'top';
  const qualityFilter = String(opts.quality || '').trim().toLowerCase();
  let servers = scope === 'top' ? getTop100McpServers() : getAllMcpServers();

  if (scope === 'top') {
    servers = servers.filter((s) => hasIndexedTools(s) || (s.setup_steps?.length && s.primary_url));
  } else if (toolsOnly) {
    servers = servers.filter((s) => hasIndexedTools(s));
  }

  if (qualityFilter && qualityFilter !== 'all') {
    servers = servers.filter((s) => matchesQualityFilter(attachQuality(s), qualityFilter));
  }

  const stats = getCatalogStats();
  const displayed = withDisplay(servers);
  const latencies = latencyBySlug();

  return {
    scope,
    tools_only: toolsOnly,
    quality_filter: qualityFilter || 'all',
    categories: catalog.categories,
    servers: displayed.map((s) => {
      let next = s;
      if (s.quality && s.quality.handshake_svg) {
        const quality = { ...s.quality };
        delete quality.handshake_svg;
        next = { ...s, quality };
      }
      if (latencies[s.slug] != null) next = { ...next, latency_ms: latencies[s.slug] };
      const trust = trustBrief(s);
      if (trust) next = { ...next, trust };
      return next;
    }),
    total: displayed.length,
    total_catalog: stats.serversListed,
    total_with_tools: stats.serversWithIndexedTools,
    tools_indexed: stats.toolsIndexed,
    servers_with_successful_handshake_last_7_days: stats.serversWithSuccessfulHandshakeLast7Days,
    category_count: stats.categoryCount,
    count_sentence: describeCatalogStats(stats).countSentence,
    quality_counts: countQualityBuckets(scope === 'top' ? getTop100McpServers() : getAllMcpServers()),
    generated_at: catalog.generatedAt,
    last_updated: stats.catalogUpdatedDisplay,
  };
}

/**
 * @param {object} server
 * @param {string} filter
 */
function matchesQualityFilter(server, filter) {
  const q = server.quality || computeQualitySignals(server, null);
  switch (filter) {
    case 'indexed':
    case 'tools_indexed':
      return Boolean(q.tools_indexed);
    case 'ready':
      return q.demoware_tier === 'ready';
    case 'thin':
      return q.demoware_tier === 'thin';
    case 'unverified':
      return q.demoware_tier === 'unverified';
    case 'live_ok':
    case 'live':
      return q.live_status === 'live_ok';
    case 'auth_required':
    case 'auth':
      return q.live_status === 'auth_required' || q.auth_gate === 'required';
    case 'probed':
      return q.live_status === 'live_ok' || q.live_status === 'auth_required' || q.live_status === 'unreachable';
    case 'not_probed':
      return q.live_status === 'not_probed' || q.live_status === 'local_unprobed';
    default:
      return true;
  }
}

function countQualityBuckets(servers) {
  const counts = {
    ready: 0,
    indexed: 0,
    thin: 0,
    unverified: 0,
    live_ok: 0,
    auth_required: 0,
    probed: 0,
    tools_indexed: 0,
  };
  for (const s of servers) {
    const q = s.quality || computeQualitySignals(s, null);
    if (q.demoware_tier === 'ready') counts.ready += 1;
    if (q.demoware_tier === 'indexed') counts.indexed += 1;
    if (q.demoware_tier === 'thin') counts.thin += 1;
    if (q.demoware_tier === 'unverified') counts.unverified += 1;
    if (q.live_status === 'live_ok') counts.live_ok += 1;
    if (q.live_status === 'auth_required') counts.auth_required += 1;
    if (q.live_status === 'live_ok' || q.live_status === 'auth_required' || q.live_status === 'unreachable') {
      counts.probed += 1;
    }
    if (q.tools_indexed) counts.tools_indexed += 1;
  }
  return counts;
}

function getMcpHomepagePreview(limit = 6) {
  const servers = getTop100McpServers()
    .filter((s) => hasIndexedTools(s))
    .slice(0, limit);
  const stats = getCatalogStats();
  const copy = describeCatalogStats(stats);
  return {
    servers: withDisplay(servers),
    total_top100: loadCatalog().top100Servers.length,
    total_catalog: stats.serversListed,
    total_with_tools: stats.serversWithIndexedTools,
    tools_indexed: stats.toolsIndexed,
    servers_with_successful_handshake_last_7_days: stats.serversWithSuccessfulHandshakeLast7Days,
    category_count: stats.categoryCount,
    last_updated: copy.updated,
    count_sentence: copy.countSentence,
  };
}

function getMcpIconEmoji(iconKey) {
  return ICON_EMOJI[iconKey] || '⚡';
}

function transportLabel(transport) {
  if (transport === 'sse') return 'SSE (deprecated)';
  if (transport === 'unknown') return 'Unknown';
  return String(transport).toUpperCase();
}

function isInTop100(slug) {
  return getTop100McpServers().some((s) => s.slug === slug);
}

function clearMcpCache() {
  cached = null;
  validationStateCache = null;
  enrichedAllCache = null;
  enrichedTop100Cache = null;
  sitemapSlugSetCache = null;
}

function searchMcpServers({ q = '', scope = 'top', limit = 10 } = {}) {
  const query = String(q || '').trim().toLowerCase();
  const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 25);
  if (!query) {
    return { ok: true, q: '', scope: scope === 'all' ? 'all' : 'top', total: 0, servers: [] };
  }

  const pool = scope === 'all' ? getAllMcpServers() : getTop100McpServers();
  const matches = [];
  for (const server of pool) {
    const hay = [
      server.name,
      server.slug,
      server.description,
      server.category,
      ...(server.tools || []).map((t) => (typeof t === 'string' ? t : t.name)),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    const nameHit = String(server.name || '').toLowerCase().includes(query);
    const slugHit = String(server.slug || '').toLowerCase().includes(query);
    const tokens = query.split(/\s+/).filter(Boolean);
    const tokenHit = tokens.length > 0 && tokens.every((part) => hay.includes(part));
    if (!hay.includes(query) && !nameHit && !slugHit && !tokenHit) continue;

    const withQ = attachQuality(server);
    const trust = trustSummary(server);
    matches.push({
      slug: server.slug,
      name: server.name,
      description: String(server.description || '').slice(0, 280),
      category: server.category || null,
      tool_count: Array.isArray(server.tools) ? server.tools.length : 0,
      tools: (server.tools || [])
        .slice(0, 8)
        .map((t) => (typeof t === 'string' ? t : t.name))
        .filter(Boolean),
      quality: withQ.quality
        ? {
            live_status: withQ.quality.live_status,
            auth_gate: withQ.quality.auth_gate,
            demoware_tier: withQ.quality.demoware_tier,
            tools_indexed: withQ.quality.tools_indexed,
            demoware_tier_label: withQ.quality.demoware_tier_label,
            live_status_label: withQ.quality.live_status_label,
            safety_badge: null,
          }
        : null,
      url: `https://www.influzer.ai/mcp/${server.slug}`,
      ...(trust ? { trust } : {}),
    });
    if (matches.length >= safeLimit) break;
  }

  return {
    ok: true,
    q: String(q).trim(),
    scope: scope === 'all' ? 'all' : 'top',
    total: matches.length,
    note:
      scope === 'all'
        ? 'Results are capped; refine q for narrower matches.'
        : 'Searched Top 100 MCP servers. Pass scope=all for the full catalog.',
    servers: matches,
  };
}

module.exports = {
  getAllMcpServers,
  getTop100McpServers,
  getSitemapMcpServers,
  getSitemapMcpSlugSet,
  isSitemapEligibleMcpServer,
  MCP_BROWSE_PAGE_SIZE,
  mcpBrowsePath,
  getMcpBrowseMeta,
  getMcpBrowsePage,
  getMcpBrowsePaths,
  getMcpCatalogTotals,
  getMcpCategories,
  findMcpServerBySlug,
  findMcpServersByEndpoint,
  normalizeMcpEndpoint,
  getMcpIconEmoji,
  transportLabel,
  getMcpLastUpdated,
  getMcpCatalogPayload,
  getMcpHomepagePreview,
  getCatalogStats,
  getMcpHeroStats,
  searchMcpServers,
  isInTop100,
  hasIndexedTools,
  clearMcpCache,
  getOldSlugs,
  describeOldSlug,
  listingAddress,
  mergeManualInto,
  attachQuality,
  matchesQualityFilter,
};
