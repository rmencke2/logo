#!/usr/bin/env node
'use strict';

/**
 * Re-apply local-only MCP manual listings after `git reset --hard` on deploy.
 * Preserved file path is argv[1]. Slugs already present in the committed manual
 * are left alone; slugs that only existed on the server are restored so an
 * admin approve is not wiped by the next deploy before it is committed.
 * Slugs on the public listing blocklist are not restored.
 */

const fs = require('fs');
const path = require('path');

const { loadBlockedSlugs } = require('./utils/mcp-listing-blocklist');

const ROOT = path.join(__dirname, '..');
const MANUAL_PATH = path.join(ROOT, 'data', 'mcp-servers-manual.json');
const preservedPath = process.argv[2];
const blocked = loadBlockedSlugs();

if (!preservedPath || !fs.existsSync(preservedPath)) {
  console.log('No preserved MCP manual to merge');
  process.exit(0);
}

function readManual(filePath) {
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!Array.isArray(data.servers)) data.servers = [];
  return data;
}

const committed = fs.existsSync(MANUAL_PATH)
  ? readManual(MANUAL_PATH)
  : { categories: [], servers: [] };
const preserved = readManual(preservedPath);
const committedSlugs = new Set(committed.servers.map((s) => s.slug).filter(Boolean));
const restored = [];
const ownersKept = [];
const skipped = [];
const slugsKept = [];
// Old slug names of the listings on the server. A hidden row under one of them means "renamed".
const oldSlugs = new Set(
  preserved.servers
    .filter((s) => s?.slug && !s.hidden && !blocked.has(String(s.slug).trim().toLowerCase()))
    .flatMap((s) => (Array.isArray(s.previous_slugs) ? s.previous_slugs : [])),
);

for (const server of preserved.servers) {
  if (!server?.slug) continue;
  if (blocked.has(String(server.slug).trim().toLowerCase())) {
    skipped.push(server.slug);
    continue;
  }
  if (!committedSlugs.has(server.slug)) {
    committed.servers.unshift(server);
    committedSlugs.add(server.slug);
    restored.push(server.slug);
    continue;
  }
  const index = committed.servers.findIndex((item) => item.slug === server.slug);
  if (server.hidden && oldSlugs.has(server.slug)) {
    // Renamed on the server. The row in git would bring the old name back next to the new one.
    if (!committed.servers[index].hidden) {
      committed.servers[index] = server;
      slugsKept.push(server.slug);
    }
    continue;
  }
  const previous = Array.isArray(server.previous_slugs) ? server.previous_slugs : [];
  const known = committed.servers[index].previous_slugs || [];
  if (previous.some((slug) => !known.includes(slug))) {
    committed.servers[index].previous_slugs = [...new Set([...known, ...previous])];
    slugsKept.push(server.slug);
  }
  // A claim sets owner_user_id on a listing that already exists in git.
  // Keep that owner across reset --hard. Do not copy the rest of the row:
  // a deploy should still pick up committed copy fixes such as a price change.
  if (server.owner_user_id) {
    const row = committed.servers.find((item) => item.slug === server.slug);
    if (row && row.owner_user_id !== server.owner_user_id) {
      row.owner_user_id = server.owner_user_id;
      ownersKept.push(server.slug);
    }
  }
}

if (restored.length || ownersKept.length || slugsKept.length) {
  fs.writeFileSync(MANUAL_PATH, `${JSON.stringify(committed, null, 2)}\n`, 'utf8');
  if (restored.length) {
    console.log(`Restored ${restored.length} local-only MCP manual listing(s): ${restored.join(', ')}`);
  }
  if (slugsKept.length) {
    console.log(`Kept old addresses for ${slugsKept.length} listing(s): ${slugsKept.join(', ')}`);
  }
  if (ownersKept.length) {
    console.log(`Kept owner on ${ownersKept.length} listing(s): ${ownersKept.join(', ')}`);
  }
} else {
  console.log('No local-only MCP manual listings to restore');
}
if (skipped.length) {
  console.log(`Left ${skipped.length} blocklisted listing(s) unpublished: ${skipped.join(', ')}`);
}
