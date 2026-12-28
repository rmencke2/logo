#!/usr/bin/env node
'use strict';

/**
 * Links every MCP server and WebMCP site to its vendor domain and tags both with the same capabilities.
 * Reads the catalogs in data/, calls no network, and never changes a catalog file.
 *
 *   node scripts/build-vendor-graph.js           build and report, write nothing
 *   node scripts/build-vendor-graph.js --apply   write data/vendor-graph.json and data/vendor-graph-review.json
 */

const fs = require('fs');
const { getAllMcpServers } = require('../services/mcpDirectoryService');
const { readSitesCatalog, SITES_GZ_PATH } = require('../services/webmcp/catalogStore');
const { buildVendorGraph } = require('../services/vendorGraph/build');
const store = require('../services/vendorGraph/store');

/** A catalog that lost this share of its links since the last build is a broken input, not a real change. */
const MAX_DROP = 0.2;

function shrunk(before, after) {
  return ['mcp_linked', 'webmcp_linked'].filter((key) => before?.[key] > 0 && after[key] < before[key] * (1 - MAX_DROP));
}

function main() {
  const graph = buildVendorGraph({
    servers: getAllMcpServers(),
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

if (require.main === module) main();

module.exports = { shrunk };
