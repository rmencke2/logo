#!/usr/bin/env node
'use strict';

/**
 * Links every MCP server and WebMCP site to its vendor domain and tags both with the same capabilities.
 * Who published an MCP server comes from the copy of the Official MCP Registry, so run scripts/sync-mcp-registry.js first.
 * It calls no network and never changes a catalog file.
 *
 *   node scripts/build-vendor-graph.js           build and report, write nothing
 *   node scripts/build-vendor-graph.js --apply   write data/vendor-graph.json and data/vendor-graph-review.json
 */

const fs = require('fs');
const { getAllMcpServers } = require('../services/mcpDirectoryService');
const { readSitesCatalog, SITES_GZ_PATH } = require('../services/webmcp/catalogStore');
const { buildVendorGraph } = require('../services/vendorGraph/build');
const store = require('../services/vendorGraph/store');
const { openIntelDb } = require('../services/mcpRegistry/db');
const { loadSubjects } = require('../services/mcpTrust/subjects');
const { loadCuratedSlugs } = require('../services/mcpCuratedSlugs');
const { toStored } = require('../services/mcpPublisher');

/** With an older copy of the registry, new servers would look as if nobody had published them. */
const MAX_COPY_AGE_DAYS = 8;

/** A catalog that lost this share of its links since the last build is a broken input, not a real change. */
const MAX_DROP = 0.2;

function shrunk(before, after) {
  return ['mcp_linked', 'mcp_official', 'webmcp_linked'].filter((key) => before?.[key] > 0 && after[key] < before[key] * (1 - MAX_DROP));
}

/** @returns {Promise<(slug: string) => object | null>} */
async function readPublishers(servers) {
  const db = await openIntelDb();
  try {
    const copy = await db.get("SELECT MAX(finished_at) AS at FROM sync_runs WHERE status = 'completed'");
    if (!copy?.at || Date.now() - Date.parse(copy.at) > MAX_COPY_AGE_DAYS * 86400000) {
      throw new Error(`There is no copy of the registry from the last ${MAX_COPY_AGE_DAYS} days. Run scripts/sync-mcp-registry.js first`);
    }
    const subjects = await loadSubjects(db, servers, { handPicked: loadCuratedSlugs() });
    const stored = new Map(subjects.map(({ slug, provenance, listing, record }) => [slug, toStored(provenance, listing, record)]));
    return (slug) => stored.get(slug) || null;
  } finally {
    await db.close();
  }
}

async function main() {
  const servers = getAllMcpServers();
  const graph = buildVendorGraph({
    servers,
    publisherOf: await readPublishers(servers),
    sites: readSitesCatalog(SITES_GZ_PATH).sites || [],
    rules: store.readRules(),
    capabilities: store.readCapabilities(),
  });
  console.log(JSON.stringify(graph.stats, null, 2));
  if (!process.argv.includes('--apply')) return;

  const previous = fs.existsSync(store.GRAPH_PATH) ? store.readJson(store.GRAPH_PATH).stats : null;
  const lost = shrunk(previous, graph.stats);
  if (lost.length && !process.argv.includes('--allow-shrink')) {
    console.error(`Nothing written: ${lost.join(' and ')} fell by more than ${MAX_DROP * 100}%. Check the catalogs, or pass --allow-shrink.`);
    process.exitCode = 1;
    return;
  }
  store.writeFile(store.GRAPH_PATH, store.serializeGraph(graph));
  store.writeFile(store.REVIEW_PATH, store.serializeReview(graph));
  console.log('Wrote data/vendor-graph.json and data/vendor-graph-review.json');
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}

module.exports = { shrunk };
