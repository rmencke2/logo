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
