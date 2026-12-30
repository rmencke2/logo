'use strict';

/** One search in both directories: MCP servers and websites with WebMCP tools. The page of the box on homepage B. */

const { searchDirectory, queryWords } = require('./mcpSearchService');
const { statusWords } = require('./homeTest/page');

const SHOWN = 8;
const MAX_QUERY = 200;

const clean = (value) => (typeof value === 'string' ? value : '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY).trim();
const short = (text) => { const line = String(text || '').replace(/\s+/g, ' ').trim(); return line.length > 150 ? `${line.slice(0, 147).trimEnd()}…` : line; };

function servers(q) {
  const { findMcpServerBySlug } = require('./mcpDirectoryService');
  const found = searchDirectory({ q, limit: SHOWN }, { scope: 'all' });
  return {
    total: found.total, corrected: found.corrected_to || '', more: `/mcp?q=${encodeURIComponent(q)}`,
    rows: found.servers.map((row) => ({ name: row.name, href: `/mcp/${encodeURIComponent(row.slug)}`, text: short(row.description), line: statusWords(findMcpServerBySlug(row.slug)) })),
  };
}

function sites(q) {
  // This directory wants every word of a sentence, so "send an email" would miss sites without "an".
  const words = /\s/.test(q) ? queryWords(q).join(' ') : q;
  const found = require('./webmcpDirectoryService').filterSites({ q: words });
  return {
    total: found.length, corrected: '', more: `/webmcp?q=${encodeURIComponent(words)}`,
    rows: found.slice(0, SHOWN).map((site) => ({ name: site.name || site.host, href: `/webmcp/sites/${encodeURIComponent(site.slug || site.host)}`, text: short(site.description), line: site.tool_count ? `${site.tool_count.toLocaleString('en-US')} ${site.tool_count === 1 ? 'tool' : 'tools'} listed` : '' })),
  };
}

/** Each part is null when its directory did not answer. */
function searchBoth(value, { find = { servers, sites } } = {}) {
  const q = clean(value);
  if (!q) return { q, servers: null, sites: null, total: 0, failed: false };
  const ask = (name) => { try { return find[name](q); } catch (err) { console.error(`site search: ${name} failed:`, err.code || err.name); return null; } };
  const out = { q, servers: ask('servers'), sites: ask('sites') };
  return { ...out, total: (out.servers?.total || 0) + (out.sites?.total || 0), failed: !out.servers && !out.sites };
}

/** @param {{ assetVersion: () => string, find?: object }} deps */
function registerSiteSearch(app, { assetVersion, find }) {
  app.get('/search', (req, res) => {
    const result = searchBoth(req.query.q, find ? { find } : undefined);
    res.set('Cache-Control', 'no-store');
    res.set('X-Robots-Tag', 'noindex, follow'); // one page for every possible search
    if (result.failed) res.status(503);
    return res.render('search', { result, cspNonce: res.locals.cspNonce || '', assetVersion: assetVersion() });
  });
}

module.exports = { searchBoth, registerSiteSearch, clean, SHOWN };
