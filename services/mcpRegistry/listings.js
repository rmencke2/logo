'use strict';

/** What the matcher needs to know about today's listings. Reads only. */

const fs = require('fs');
const path = require('path');
const { slugify } = require('./match');

const DISCOVERED_PATH = path.join(__dirname, '..', '..', 'data', 'mcp-servers-discovered.json');

/** Registry names that an importer wrote down, for the listing that was made from them. */
function recordedNames(rows, findListing, aliasOf) {
  const nameToSlug = new Map();
  for (const row of rows) {
    const listing = row.registry_name && findListing(row.slug);
    if (!listing) continue;
    // An imported row can lead to another listing because it names the same repository or address.
    // Its publisher wrote those, so they prove nothing. Follow it only when a person decided it.
    const itself = listing.slug === row.slug && (listing.source === 'discovered' || listing.registry_name === row.registry_name);
    if (itself || aliasOf(row.slug) === listing.slug) nameToSlug.set(row.registry_name, listing.slug);
  }
  return nameToSlug;
}

function loadListings() {
  const { getAllMcpServers, findMcpServerBySlug } = require('../mcpDirectoryService');
  const { mcpSlugAlias } = require('../mcpSlugAliases');
  const listings = getAllMcpServers();
  let discovered = [];
  if (fs.existsSync(DISCOVERED_PATH)) discovered = JSON.parse(fs.readFileSync(DISCOVERED_PATH, 'utf8')).servers || [];

  const nameToSlug = recordedNames([...discovered, ...listings], findMcpServerBySlug, mcpSlugAlias);
  return { listings, nameToSlug, slugTaken: (name) => Boolean(findMcpServerBySlug(slugify(name))) };
}

module.exports = { loadListings, recordedNames };
