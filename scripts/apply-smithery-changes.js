#!/usr/bin/env node
'use strict';

/**
 * Applies docs/server-page/smithery-changes.csv (approved 30 Dec 2026) to the catalog files.
 * The daily check rewrites the same files, so when main has moved on: take the files from main and
 * run this again. Running it twice changes nothing more. Redirects are in services/mcpSlugAliases.js.
 *
 * Usage: node scripts/apply-smithery-changes.js
 * docs/server-page/smithery-tools.json holds the tools that the new addresses reported.
 */

const fs = require('fs');
const path = require('path');
const { catalogJson } = require('./utils/catalog-endpoints');
const { normalizeTools } = require('./utils/normalize');
const { attachSetupInfo } = require('./utils/setup-info');
const { mcpSlugAlias } = require('../services/mcpSlugAliases');
const { hasEndedAddress } = require('../services/mcpEndedHosts');

const ROOT = path.join(__dirname, '..');
const file = (name) => path.join(ROOT, 'data', name);
const readJson = (name) => JSON.parse(fs.readFileSync(file(name), 'utf8'));

/** Only what this table needs: quoted cells and doubled quotes, no line breaks in a cell. */
function readTable() {
  const lines = fs.readFileSync(path.join(ROOT, 'docs/server-page/smithery-changes.csv'), 'utf8').trim().split('\n');
  const cells = (line) => [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)]
    .map((m) => (m[1] !== undefined ? m[1].replace(/""/g, '"') : m[2]));
  const head = cells(lines[0]);
  return lines.slice(1).map((line) => {
    const row = cells(line);
    if (row.length !== head.length) throw new Error(`Cannot read this line: ${line}`);
    return Object.fromEntries(head.map((name, i) => [name, row[i]]));
  });
}

/** The server itself reports 27 tools now. */
const NEW_DESCRIPTION = { 'oblipali-sms-marketing': ['22 tools available', '27 tools available'] };

/** Everything that was about the Smithery address, or came from a check of it. */
const STALE = ['mcp_endpoint', 'deployment_url', 'connection_url', 'primary_url', 'docs_url', 'setup_steps', 'setup_summary',
  'install_command', 'smithery_qualified_name', 'smithery_page_url', 'tools_validated_at', 'tools_validation_method', 'mcp_live_name', 'provenance'];

function changed(server, row) {
  const next = { ...server };
  for (const key of STALE) delete next[key];
  // The weekly refresh reads registry rows again and drops them with their old address. It keeps these.
  next.source = 'smithery';
  // Anyone can publish in the registry, so a row from it was never proof of an official server.
  if (server.source !== 'smithery') next.official = false;
  if (row.docs) next.docs_url = row.docs;
  if (row.decision === 'new address') {
    next.transport = 'http';
    next.mcp_endpoint = row.target;
    const tools = normalizeTools(toolsByAddress[row.target]);
    if (tools.length) Object.assign(next, { tools, tools_validated_at: toolsReadAt, tools_validation_method: 'live_mcp' });
  } else if (row.decision === 'on hold') {
    // Its address waits for a test. Until then the page leads to the maker's repository.
    next.transport = 'unknown';
  } else {
    next.transport = 'stdio';
    if (row.install_command) next.install_command = row.install_command;
  }
  if (NEW_DESCRIPTION[next.slug]) next.description = next.description.replace(...NEW_DESCRIPTION[next.slug]);
  return attachSetupInfo(next);
}

const table = new Map(readTable().map((row) => [row.listing, row]));
const { read_at: toolsReadAt, tools: toolsByAddress } = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/server-page/smithery-tools.json'), 'utf8'));
const catalog = readJson('servers-generated.json');
const discovered = readJson('mcp-servers-discovered.json');
const count = { 'new address': 0, 'install steps': 0, 'on hold': 0, removed: 0 };
const touched = new Set();

catalog.servers = catalog.servers.flatMap((server) => {
  const row = table.get(server.slug);
  // A row that no longer has the old address was changed before, here or by someone else.
  if (!row || (!hasEndedAddress(server) && !String(server.docs_url).includes('smithery.ai/servers'))) return [server];
  touched.add(server.slug);
  if (row.decision === 'redirect' && mcpSlugAlias(server.slug) !== row.target) throw new Error(`No redirect for ${server.slug}`);
  if (row.decision === 'redirect' || row.decision === 'unlist') {
    count.removed += 1;
    return [];
  }
  count[row.decision] += 1;
  return [changed(server, row)];
});

const isOldCopy = (row) => table.has(row.slug) && hasEndedAddress(row);
for (const row of discovered.servers.filter(isOldCopy)) touched.add(row.slug);
const kept = discovered.servers.filter((row) => !isOldCopy(row));
count['copies removed from the discovered file'] = discovered.servers.length - kept.length;

if (touched.size) {
  fs.writeFileSync(file('servers-generated.json'), catalogJson(catalog));
  fs.writeFileSync(file('mcp-servers-discovered.json'), `${JSON.stringify({ ...discovered, servers: kept }, null, 2)}\n`);

  // Stored checks are kept per listing. These were about the old address.
  const state = readJson('mcp-validation-state.json');
  const history = readJson('mcp-probe-history.json');
  for (const slug of touched) {
    delete state.servers[slug];
    // The failed checks of a listing on hold keep it out of the Top 100 until its address is known.
    if (table.get(slug).decision !== 'on hold') delete history.samples[slug];
  }
  fs.writeFileSync(file('mcp-validation-state.json'), `${JSON.stringify(state, null, 2)}\n`);
  const lines = Object.entries(history.samples).map(([slug, list]) => `${JSON.stringify(slug)}:${JSON.stringify(list)}`);
  fs.writeFileSync(file('mcp-probe-history.json'), `{"samples":{\n${lines.join(',\n')}\n}}\n`);
}
console.log(count);
