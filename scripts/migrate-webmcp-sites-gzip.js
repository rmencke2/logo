#!/usr/bin/env node
'use strict';

/**
 * One-shot: convert legacy pretty-printed data/webmcp-sites.json into
 * data/webmcp-sites.json.gz + data/webmcp-home-preview.json.
 *
 *   node scripts/migrate-webmcp-sites-gzip.js
 */

const fs = require('fs');
const {
  SITES_JSON_PATH,
  SITES_GZ_PATH,
  sitesCatalogExists,
  readSitesCatalog,
  writeSitesCatalog,
} = require('../services/webmcp/catalogStore');

function main() {
  if (!sitesCatalogExists()) {
    throw new Error('No webmcp sites catalog found to migrate');
  }
  if (fs.existsSync(SITES_GZ_PATH) && !fs.existsSync(SITES_JSON_PATH)) {
    console.log(`Already migrated: ${SITES_GZ_PATH}`);
    return;
  }
  const catalog = readSitesCatalog();
  const written = writeSitesCatalog(catalog);
  console.log(
    `Migrated ${Array.isArray(catalog.sites) ? catalog.sites.length : 0} sites → ${written.path}` +
      ` (${(written.bytes / 1048576).toFixed(2)} MB gzip,` +
      ` ${(written.uncompressedBytes / 1048576).toFixed(2)} MB minified)`,
  );
}

main();
