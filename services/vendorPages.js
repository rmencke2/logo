'use strict';

/**
 * One vendor's MCP servers and WebMCP sites as people see them: the page /vendors/:domain, and the block on a
 * listing's page that shows what else the vendor offers. Evidence levels come from the agent router, so a person and
 * an agent are told the same thing.
 */

const fs = require('fs');
const path = require('path');
const { findMcpServerBySlug } = require('./mcpDirectoryService');
const { loadCatalog: loadWebmcpCatalog } = require('./webmcpDirectoryService');
const { getVendor, getSurface, listVendorsWithBoth } = require('./vendorGraphService');
const { EVIDENCE_LEVELS, CAUTION, describeMcp, describeSite, isFlagged } = require('./agentRouter');

const SITE_BASE = 'https://www.influzer.ai';
const MAX_ROWS = 50;
const MAX_RELATED = 4;

const LEVEL_LABELS = { verified: 'Verified', live: 'Live', listed: 'Listed' };
const MCP_STATUS = { live_ok: 'Answered', auth_required: 'Answered (needs a sign-in)', unreachable: 'Did not answer' };
const SITE_STATUS = {
  verified_live: 'Tools seen', degraded: 'Some listed tools missing', not_detected: 'No tools seen', unreachable: 'Page unavailable',
};

const vendorPath = (domain) => `/vendors/${encodeURIComponent(domain)}`;

function publisherLabel(kind, surface) {
  if (kind === 'mcp') return surface?.published_by.label || 'Publisher not confirmed';
  if (surface?.relationship === 'official') return `Site of ${surface.vendor_domain}`;
  return surface?.relationship === 'third_party' ? 'Published by someone else' : 'Publisher not confirmed';
}

/** @returns {object | null} null when the listing is gone */
function mcpView(slug) {
  const server = findMcpServerBySlug(slug);
  if (!server) return null;
  const status = MCP_STATUS[server.quality?.live_status];
  const facts = describeMcp(server);
  return {
    kind: 'mcp',
    id: server.slug,
    name: server.name,
    href: `/mcp/${encodeURIComponent(server.slug)}`,
    evidence_level: facts?.evidence_level || 'listed',
    publisher: publisherLabel('mcp', getSurface('mcp', server.slug, server)),
    status: status || 'Not checked',
    checked_on: status ? String(server.quality.probed_at || '').slice(0, 10) : '',
    tool_count: (server.tools || []).length,
    flagged: false,
    caution: Boolean(facts?.risk_flags.includes(CAUTION)),
  };
}

function siteView(host) {
  const site = loadWebmcpCatalog().byHost.get(host);
  if (!site) return null;
  const surface = getSurface('webmcp', site.host);
  const status = SITE_STATUS[surface?.live_status];
  return {
    kind: 'webmcp',
    id: site.host,
    name: site.name,
    href: `/webmcp/sites/${encodeURIComponent(site.host)}`,
    open_url: /^https:\/\//i.test(site.canonical_url || '') ? site.canonical_url : null,
    evidence_level: describeSite(site)?.evidence_level || 'listed',
    publisher: publisherLabel('webmcp', surface),
    status: status || 'Not checked',
    checked_on: status ? String(surface.checked_at || '').slice(0, 10) : '',
    tool_count: site.tool_count || 0,
    flagged: isFlagged(site),
    needs_review: site.trust?.tier === 'needs-review',
  };
}

const byLevel = (a, b) => EVIDENCE_LEVELS.indexOf(b.evidence_level) - EVIDENCE_LEVELS.indexOf(a.evidence_level);

/** @param {string} value a domain, hostname or URL */
function getVendorView(value) {
  const vendor = getVendor(value, { all: true });
  if (!vendor) return null;
  // The sort keeps the graph's order, vendor-published first, inside each level.
  const rows = (list) => list.filter(Boolean).sort(byLevel).slice(0, MAX_ROWS);
  return {
    domain: vendor.domain,
    href: vendorPath(vendor.domain),
    mcp_count: vendor.mcp_count,
    webmcp_count: vendor.webmcp_count,
    has_both: vendor.mcp_count > 0 && vendor.webmcp_count > 0,
    mcp: rows(vendor.mcp.map((row) => mcpView(row.slug))),
    webmcp: rows(vendor.webmcp.map((row) => siteView(row.host))),
  };
}

/** For a listing's own page: this listing first, then what else its vendor has. Null when there is nothing else. */
function getRelatedSurfaces(kind, ref) {
  const domain = getSurface(kind, ref)?.vendor_domain;
  const vendor = domain && getVendor(domain, { all: true });
  if (!vendor || vendor.mcp_count + vendor.webmcp_count < 2) return null;
  const pick = (rowKind, refs, view) => {
    const own = rowKind === kind;
    const order = own ? [ref, ...refs.filter((other) => other !== ref)] : refs;
    const rows = [];
    for (const other of order) {
      const row = view(other);
      const current = own && other === ref;
      if (row && (current || !row.flagged)) rows.push({ ...row, current });
      if (rows.length === MAX_RELATED) break;
    }
    return rows;
  };
  return {
    domain,
    href: vendorPath(domain),
    total: vendor.mcp_count + vendor.webmcp_count,
    mcp: pick('mcp', vendor.mcp.map((row) => row.slug), mcpView),
    webmcp: pick('webmcp', vendor.webmcp.map((row) => row.host), siteView),
  };
}

/** The same, for a page that must render whatever happens here. */
function relatedSurfacesOrNull(kind, ref) {
  try {
    return getRelatedSurfaces(kind, ref);
  } catch (err) {
    console.error('Related surfaces failed:', kind, ref, err.message);
    return null;
  }
}

/** Who published a listing, for its own page: the same answer as in the block above. Null when we cannot tell. */
function publishedByOrNull(server) {
  try {
    return getSurface('mcp', server.slug, server)?.published_by || null;
  } catch (err) {
    console.error('Publisher failed:', server?.slug, err.message);
    return null;
  }
}

function assetVersion() {
  const files = ['home.css', 'surfaces.css', 'connect-drawer.css'];
  return String(Math.floor(Math.max(...files.map((file) => fs.statSync(path.join(__dirname, '../public/css', file)).mtimeMs))));
}

function getVendorSitemapEntries() {
  const lastmod = new Date().toISOString().slice(0, 10);
  return listVendorsWithBoth().map((domain) => ({ loc: `${SITE_BASE}${vendorPath(domain)}`, lastmod, changefreq: 'weekly', priority: '0.6' }));
}

function registerVendorPageRoutes(app) {
  app.get('/vendors/:domain', (req, res) => {
    const vendor = getVendorView(req.params.domain.slice(0, 253));
    if (!vendor) return res.status(404).render('404', { title: 'Vendor Not Found' });
    if (vendor.domain !== req.params.domain) return res.redirect(301, vendor.href);
    // A page with one kind repeats what the listing says, so search engines are only given vendors with both.
    if (!vendor.has_both) res.setHeader('X-Robots-Tag', 'noindex, follow');
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.render('vendor', {
      vendor,
      levelLabels: LEVEL_LABELS,
      title: `${vendor.domain}: MCP servers and WebMCP sites | Influzer.ai`,
      description: `The MCP servers and WebMCP sites listed for ${vendor.domain}: who publishes each one, and what our last check saw.`,
      canonicalUrl: `${SITE_BASE}${vendor.href}`,
      noindex: !vendor.has_both,
      robotsContent: vendor.has_both ? undefined : 'noindex, follow',
      assetVersion: assetVersion(),
      navPath: req.path,
    });
  });
}

module.exports = {
  LEVEL_LABELS, registerVendorPageRoutes, getVendorView, getRelatedSurfaces, relatedSurfacesOrNull, publishedByOrNull, getVendorSitemapEntries, mcpView, siteView,
};
