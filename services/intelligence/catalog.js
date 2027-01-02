'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}

function top100Docs() {
  const items = readJson('data/mcp-business-top100.json').items || [];
  return new Map(items.filter((item) => item.slug && item.docs_url).map((item) => [item.slug, item.docs_url]));
}

function mcpListings() {
  const manual = readJson('data/mcp-servers-manual.json').servers || [];
  const generated = readJson('data/servers-generated.json').servers || [];
  const officialDocs = top100Docs();
  const bySlug = new Map();
  for (const row of generated) bySlug.set(row.slug, row);
  for (const row of manual) bySlug.set(row.slug, { ...bySlug.get(row.slug), ...row, catalog: 'manual' });
  return [...bySlug.values()].map((row) => {
    const listing = normalizeMcp(row);
    if (!listing.docs_url && officialDocs.has(listing.slug)) listing.docs_url = officialDocs.get(listing.slug);
    if (officialDocs.has(listing.slug) && /smithery\.ai/i.test(listing.docs_url || '')) {
      listing.docs_url = officialDocs.get(listing.slug);
    }
    return listing;
  });
}

function normalizeMcp(row) {
  return {
    subject_type: 'mcp_server',
    slug: row.slug,
    name: row.name,
    vendor_name: row.official ? row.name : (row.name || row.slug),
    product_name: row.name,
    official: Boolean(row.official),
    category: row.category || null,
    description: row.description || '',
    docs_url: row.docs_url || null,
    github_url: row.github_url || null,
    canonical_url: row.website || row.primary_url || row.docs_url || row.github_url || null,
    tools: row.tools || [],
    pricing: row.pricing || null,
    source: row.source || row.catalog || 'manual',
    protocol: 'mcp',
  };
}

function webmcpListings() {
  const sites = readJson('data/webmcp-sites.json').sites || [];
  return sites.map((row) => ({
    subject_type: 'webmcp_site',
    slug: row.slug,
    name: row.name,
    vendor_name: row.host || row.name,
    product_name: row.name,
    official: false,
    category: row.category || null,
    description: row.description || '',
    docs_url: row.canonical_url || null,
    github_url: null,
    canonical_url: row.canonical_url || null,
    tools: [],
    tool_count: row.tool_count || 0,
    verification_status: row.verification_status || 'unverified',
    source: row.provenance?.source_name || 'webmcp',
    protocol: 'webmcp',
  }));
}

function mcpAppListings() {
  const listings = readJson('data/webmcp-mcp-apps.json').listings || [];
  return listings.map((row) => ({
    subject_type: 'mcp_app',
    slug: row.slug,
    name: row.name,
    vendor_name: row.name,
    product_name: row.name,
    official: true,
    category: row.category || null,
    description: row.description || '',
    docs_url: row.source_url || row.canonical_url || null,
    github_url: (row.source_url || '').includes('github.com') ? row.source_url : null,
    canonical_url: row.canonical_url || null,
    tools: row.tools || [],
    source: 'mcp-apps',
    protocol: 'mcp_app',
  }));
}

function findListing(slug) {
  return mcpListings().find((item) => item.slug === slug)
    || webmcpListings().find((item) => item.slug === slug)
    || mcpAppListings().find((item) => item.slug === slug)
    || null;
}

function listingFromSubmission(payload, reference) {
  return {
    subject_type: 'mcp_submission',
    slug: payload.suggestedSlug || reference,
    name: payload.serverName,
    vendor_name: payload.serverName,
    product_name: payload.serverName,
    official: Boolean(payload.official),
    category: payload.category || null,
    description: payload.description || '',
    docs_url: payload.docsUrl || null,
    github_url: payload.githubUrl || null,
    canonical_url: payload.primaryUrl || payload.docsUrl || payload.githubUrl || null,
    tools: payload.tools || [],
    source: 'submission',
    protocol: 'mcp',
    submission_reference: reference,
  };
}

module.exports = {
  mcpListings,
  webmcpListings,
  mcpAppListings,
  findListing,
  listingFromSubmission,
};
