'use strict';

const fs = require('fs');
const path = require('path');

const BUSINESS_TOP100_PATH = path.join(__dirname, 'mcp-business-top100.json');

let cached = null;

function loadBusinessTop100Config() {
  if (cached) return cached;
  const raw = JSON.parse(fs.readFileSync(BUSINESS_TOP100_PATH, 'utf8'));
  cached = {
    description: raw.description || '',
    source: raw.source || '',
    generated_note: raw.generated_note || '',
    items: Array.isArray(raw.items) ? raw.items : [],
  };
  return cached;
}

/**
 * Resolve business Top 100 rows against the live catalog.
 * @param {{ findBySlug: (slug: string) => object|null, limit?: number }} opts
 */
function getBusinessTop100Servers(opts = {}) {
  const findBySlug = opts.findBySlug;
  const limit = Math.min(100, Math.max(1, Number(opts.limit) || 100));
  const config = loadBusinessTop100Config();
  const rows = [];
  let listed = 0;
  let missing = 0;

  for (const item of config.items.slice(0, limit)) {
    const facts = {
      access: item.access || null,
      access_label: item.access_label || null,
      access_detail: item.access_detail || null,
      auth: item.auth || null,
      auth_label: item.auth_label || null,
      auth_detail: item.auth_detail || null,
      docs_url: item.docs_url || null,
      official: item.official || null,
      official_label: item.official_label || null,
      official_detail: item.official_detail || null,
      readiness: item.readiness || null,
      readiness_label: item.readiness_label || null,
      readiness_detail: item.readiness_detail || null,
      featured_facts: Number(item.rank) <= 25 && Boolean(item.access && item.auth),
    };
    const server = item.slug && findBySlug ? findBySlug(item.slug) : null;
    if (server) {
      listed += 1;
      rows.push({
        rank: item.rank,
        service: item.service,
        category: item.category,
        score: item.score,
        status: 'listed',
        slug: server.slug,
        name: server.name,
        shortDesc: server.shortDesc || server.description || '',
        quality: server.quality || null,
        page_url: `/mcp/${encodeURIComponent(server.slug)}`,
        ...facts,
      });
    } else {
      missing += 1;
      rows.push({
        rank: item.rank,
        service: item.service,
        category: item.category,
        score: item.score,
        status: 'missing',
        slug: null,
        name: item.service,
        shortDesc: '',
        quality: null,
        page_url: null,
        ...facts,
      });
    }
  }

  return {
    description: config.description,
    source: config.source,
    note: config.generated_note,
    listed,
    missing,
    total: rows.length,
    servers: rows,
  };
}

module.exports = {
  loadBusinessTop100Config,
  getBusinessTop100Servers,
};
