'use strict';

const fs = require('fs');
const path = require('path');

const BLOCKLIST_PATH = path.join(__dirname, '..', '..', 'data', 'mcp-listing-blocklist.json');

function slugKey(value) {
  return String(value || '').trim().toLowerCase();
}

function loadBlockedSlugs() {
  try {
    const data = JSON.parse(fs.readFileSync(BLOCKLIST_PATH, 'utf8'));
    const slugs = Array.isArray(data?.slugs) ? data.slugs : [];
    const removals = Array.isArray(data?.removals) ? data.removals : [];
    const blocked = new Set(slugs.map(slugKey).filter(Boolean));
    for (const removal of removals) {
      if (removal && removal.do_not_readd === false) continue;
      const slug = slugKey(removal?.slug);
      if (slug) blocked.add(slug);
    }
    return blocked;
  } catch (err) {
    if (err && err.code === 'ENOENT') return new Set();
    throw err;
  }
}

function isBlockedListing(server, blocked = loadBlockedSlugs()) {
  const slug = slugKey(server?.slug || server?.id);
  return Boolean(slug) && blocked.has(slug);
}

/**
 * Mark blocklisted servers hidden. Does not mutate the input objects.
 * Hidden servers are omitted from public lists and from Top 100.
 */
function applyListingBlocklist(servers, blocked = loadBlockedSlugs()) {
  if (!blocked.size) return servers;
  return servers.map((server) => (isBlockedListing(server, blocked) ? { ...server, hidden: true } : server));
}

module.exports = {
  BLOCKLIST_PATH,
  loadBlockedSlugs,
  isBlockedListing,
  applyListingBlocklist,
};
