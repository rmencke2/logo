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
const { mergeEdits } = require('./utils/mcp-listing-edits');
const { repairTools } = require('./utils/mcp-tool-repairs');
const { repairAddress } = require('./utils/mcp-address-repairs');

const ROOT = path.join(__dirname, '..');
const MANUAL_PATH = path.join(ROOT, 'data', 'mcp-servers-manual.json');
const REPAIRS_PATH = path.join(ROOT, 'data', 'mcp-tool-repairs.json');
const ADDRESS_REPAIRS_PATH = path.join(ROOT, 'data', 'mcp-address-repairs.json');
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
const restoredRows = [];
const addressesKept = [];
const editsKept = [];
const repairs = fs.existsSync(REPAIRS_PATH) ? JSON.parse(fs.readFileSync(REPAIRS_PATH, 'utf8')) : {};
const toolsRepaired = [];
const toolsLeft = [];
const addressRepairs = fs.existsSync(ADDRESS_REPAIRS_PATH) ? JSON.parse(fs.readFileSync(ADDRESS_REPAIRS_PATH, 'utf8')) : {};
const addressesRepaired = [];
const addressesLeft = [];
let changed = false;
const addressOf = (row) => String(row.mcp_endpoint || row.deployment_url || '').trim().replace(/\/+$/, '').toLowerCase();

/**
 * An address that was changed on the server stays, until git gets another address too. Then git
 * wins. See services/mcpAddressChange.js for what address_change means.
 */
function mergeAddress(row, server) {
  const change = server.address_change;
  const pending = change && !change.in_git;
  if (addressOf(row) === addressOf(server)) {
    if (change) row.address_change = pending ? { at: new Date().toISOString(), in_git: true } : change;
    return Boolean(change);
  }
  if (pending && addressOf({ mcp_endpoint: change.from }) === addressOf(row)) {
    for (const field of ['mcp_endpoint', 'deployment_url', 'transport', 'install_command', 'address_change']) {
      if (server[field] === undefined) delete row[field];
      else row[field] = server[field];
    }
    addressesKept.push(server.slug);
  } else {
    row.address_change = { at: new Date().toISOString(), in_git: true };
  }
  return true;
}

const same = (a, b, field) => String(a[field] || '').trim().toLowerCase() === String(b[field] || '').trim().toLowerCase();
// Old slug names of the listings on the server. A hidden row under one of them means "renamed".
const oldSlugs = new Set(
  preserved.servers
    .filter((s) => s?.slug && !s.hidden && !blocked.has(String(s.slug).trim().toLowerCase()))
    .flatMap((s) => (Array.isArray(s.previous_slugs) ? s.previous_slugs : []))
    .map((old) => old.slug),
);

for (const server of preserved.servers) {
  if (!server?.slug) continue;
  if (blocked.has(String(server.slug).trim().toLowerCase())) {
    skipped.push(server.slug);
    continue;
  }
  if (!committedSlugs.has(server.slug)) {
    const repair = repairTools(server, repairs);
    if (repair === 'repaired') toolsRepaired.push(server.slug);
    if (repair === 'changed') toolsLeft.push(server.slug);
    const address = repairAddress(server, addressRepairs);
    if (address === 'repaired') addressesRepaired.push(server.slug);
    if (address === 'changed') addressesLeft.push(server.slug);
    restoredRows.push(server);
    committedSlugs.add(server.slug);
    restored.push(server.slug);
    continue;
  }
  const index = committed.servers.findIndex((item) => item.slug === server.slug);
  if (oldSlugs.has(server.slug)) {
    // Renamed on the server, so the row in git is the listing under its old name. The server has a
    // hidden row there now, or another listing that got the free name.
    const row = committed.servers[index];
    if (server.hidden ? !row.hidden : !same(row, server, 'github_url') || !same(row, server, 'mcp_endpoint')) {
      committed.servers[index] = server;
      slugsKept.push(server.slug);
      continue;
    }
    if (server.hidden) continue;
  }
  if (!server.hidden && !committed.servers[index].hidden) {
    const row = committed.servers[index];
    const git = { ...row };
    if (mergeAddress(row, server)) changed = true;
    if (git.edited) changed = true;
    const fields = mergeEdits(row, server, { git, gitAddressWins: addressOf(row) !== addressOf(server) });
    if (fields.length) editsKept.push(`${server.slug} (${fields.join(', ')})`);
  }
  const previous = Array.isArray(server.previous_slugs) ? server.previous_slugs : [];
  const known = committed.servers[index].previous_slugs || [];
  const missing = previous.filter((old) => !known.some((entry) => entry.slug === old.slug));
  if (missing.length) {
    committed.servers[index].previous_slugs = [...known, ...missing];
    slugsKept.push(server.slug);
  }
  // A claim sets owner_user_id on a listing that already exists in git.
  // Keep that owner across reset --hard. Of the rest of the row, only edits made on the site
  // were kept above: a deploy should still pick up committed copy fixes such as a price change.
  if (server.owner_user_id) {
    const row = committed.servers.find((item) => item.slug === server.slug);
    if (row && row.owner_user_id !== server.owner_user_id) {
      row.owner_user_id = server.owner_user_id;
      ownersKept.push(server.slug);
    }
  }
}

// Together, so the order on the server stays the same.
committed.servers.unshift(...restoredRows);

if (changed || editsKept.length || restored.length || ownersKept.length || slugsKept.length) {
  fs.writeFileSync(MANUAL_PATH, `${JSON.stringify(committed, null, 2)}\n`, 'utf8');
  if (restored.length) {
    console.log(`Restored ${restored.length} local-only MCP manual listing(s): ${restored.join(', ')}`);
  }
  if (toolsRepaired.length) {
    console.log(`Repaired the tool list of ${toolsRepaired.length} listing(s): ${toolsRepaired.join(', ')}`);
  }
  if (toolsLeft.length) {
    console.log(`Left the tool list of ${toolsLeft.length} listing(s), it was changed since it was read: ${toolsLeft.join(', ')}`);
  }
  if (addressesRepaired.length) {
    console.log(`Repaired the server address of ${addressesRepaired.length} listing(s): ${addressesRepaired.join(', ')}`);
  }
  if (addressesLeft.length) {
    console.log(`Left the server address of ${addressesLeft.length} listing(s), it was changed since it was looked up: ${addressesLeft.join(', ')}`);
  }
  if (slugsKept.length) {
    console.log(`Kept old addresses for ${slugsKept.length} listing(s): ${slugsKept.join(', ')}`);
  }
  if (editsKept.length) {
    console.log(`Kept edits made on the site for ${editsKept.length} listing(s): ${editsKept.join('; ')}`);
  }
  if (addressesKept.length) {
    console.log(`Kept the server address that was changed here for ${addressesKept.length} listing(s): ${addressesKept.join(', ')}`);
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
