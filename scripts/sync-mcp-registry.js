#!/usr/bin/env node
'use strict';

/**
 * Copy the Official MCP Registry into data/mcp_intel.db and link it to our listings.
 * It changes no listing and publishes nothing.
 *
 *   node scripts/sync-mcp-registry.js                       go on, first backfill, or incremental
 *   node scripts/sync-mcp-registry.js --mode backfill       read everything
 *   node scripts/sync-mcp-registry.js --max-pages 50        stop after 50 pages, go on next time
 *   node scripts/sync-mcp-registry.js --report-only         no network: match again and print the report
 *   node scripts/sync-mcp-registry.js --accept <slug> <registry name>
 *   node scripts/sync-mcp-registry.js --reject <slug>       no registry server is this listing
 *
 * Settings: config/mcp-registry-sync.js. File: MCP_INTEL_DB_PATH.
 */

require('dotenv').config({ path: require('node:path').join(__dirname, '..', '.env') });
const { parseArgs } = require('node:util');
const { openIntelDb, intelDbPath } = require('../services/mcpRegistry/db');
const { syncRegistry, COUNTS } = require('../services/mcpRegistry/sync');
const { updateMatches, decideMatch } = require('../services/mcpRegistry/match');
const { loadListings } = require('../services/mcpRegistry/listings');
const { buildReport } = require('../services/mcpRegistry/report');
const { loadBlockedSlugs } = require('./utils/mcp-listing-blocklist');

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      mode: { type: 'string', default: 'auto' },
      'max-pages': { type: 'string' },
      'report-only': { type: 'boolean', default: false },
      accept: { type: 'string' },
      reject: { type: 'string' },
    },
  });
  if (!['auto', 'backfill', 'incremental'].includes(values.mode)) throw new Error('--mode is auto, backfill or incremental');
  const maxPages = values['max-pages'] === undefined ? Infinity : Number(values['max-pages']);
  if (!(maxPages >= 1)) throw new Error('--max-pages is a number of 1 or more');
  if (values.accept && positionals.length !== 1) throw new Error('--accept needs a slug and a registry name');

  const decided = values.accept || values.reject;
  if (decided && !loadListings().listings.some((listing) => listing.slug === decided)) throw new Error(`There is no listing called ${decided}`);
  const db = await openIntelDb();
  try {
    if (values.accept) await decideMatch(db, values.accept, positionals[0]);
    else if (values.reject) await decideMatch(db, values.reject, null);
    else if (!values['report-only']) {
      console.log(`Registry mirror: ${intelDbPath()}`);
      const run = await syncRegistry(db, { mode: values.mode, maxPages, log: console.log });
      console.log(`${run.mode} run ${run.id} ${run.status}: ${run.pages} page(s), ${COUNTS.map((key) => `${run[key]} ${key}`).join(', ')}, ${run.missing} missing`);
      if (run.row_errors) console.log(`Rows that could not be stored: ${run.row_errors}`);
    }
    // Matching a half-read mirror would link listings to the wrong servers.
    if (!(await db.get("SELECT 1 FROM sync_runs WHERE status = 'completed' AND mode = 'backfill'"))) {
      console.log('No complete backfill yet, so nothing was matched. Run this again to go on.');
      return;
    }
    const catalog = loadListings();
    await updateMatches(db, catalog.listings, { nameToSlug: catalog.nameToSlug });
    console.log(JSON.stringify(await buildReport(db, { ...catalog, blockedSlugs: loadBlockedSlugs() }), null, 2));
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error(`Registry sync failed: ${err.message}`);
  process.exitCode = 1;
});
