'use strict';

const fs = require('fs');
const path = require('path');
const { findMcpServerBySlug, searchMcpServers } = require('../mcpDirectoryService');

const CLAIMS = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'evidence-claims.json'), 'utf8'));
const TAXONOMY = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'taxonomy.json'), 'utf8'));
const TOP100_PATH = path.join(__dirname, '..', '..', 'data', 'mcp-business-top100.json');
const TOP100 = fs.existsSync(TOP100_PATH) ? JSON.parse(fs.readFileSync(TOP100_PATH, 'utf8')) : { items: [] };
const TOP100_BY_SLUG = new Map((TOP100.items || []).filter((item) => item.slug).map((item) => [item.slug, item]));

function claimsFor(slug) {
  return CLAIMS.claims.filter((claim) => claim.slug === slug);
}

function isFresh(claim, now = new Date('2026-12-18T12:00:00Z')) {
  if (!claim.retrieved_at) return false;
  const retrieved = new Date(`${claim.retrieved_at}T00:00:00Z`);
  const age = (now.getTime() - retrieved.getTime()) / 86400000;
  return age <= CLAIMS.fresh_days;
}

function serverBySlug(slug) {
  if (!slug) return null;
  const server = findMcpServerBySlug(slug);
  if (!server) return null;
  return {
    slug: server.slug,
    name: server.name,
    description: untrusted(server.description),
    docs_url: server.docs_url || server.primary_url || server.website || null,
    tools: (server.tools || []).map((tool) => ({
      name: typeof tool === 'string' ? tool : String(tool.name || ''),
      description: untrusted(typeof tool === 'string' ? '' : tool.description),
    })).filter((tool) => tool.name),
  };
}

function businessCatalogEntry(slug) {
  const item = TOP100_BY_SLUG.get(slug);
  if (!item) return null;
  return {
    service: item.service,
    rank: item.rank,
    official: item.official_label || null,
    readiness: item.readiness_label || null,
    auth: item.auth_label || null,
    access: item.access_label || null,
    docs_url: item.docs_url || null,
    source: TOP100.source || 'business Top 100',
  };
}

function searchDirectory(term) {
  const query = String(term || '').trim().toLowerCase();
  if (!query) return [];
  const result = searchMcpServers({ q: query, scope: 'all', limit: 5 });
  return (result.servers || []).map((server) => ({
    slug: server.slug,
    name: server.name,
    description: untrusted(server.description),
    tool_count: server.tool_count || 0,
  }));
}

function untrusted(value) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, 160);
}

module.exports = {
  CLAIMS,
  TAXONOMY,
  claimsFor,
  isFresh,
  serverBySlug,
  searchDirectory,
  businessCatalogEntry,
};
