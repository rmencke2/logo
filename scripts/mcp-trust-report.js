#!/usr/bin/env node
'use strict';

/**
 * What visitors would see with trust tiers on, from the last snapshot. Reads files only.
 * --check: exit 1 when it is too early to turn them on.
 */

process.env.MCP_TRUST_LAYER = '1'; // for this process only
const { getAllMcpServers, getTop100McpServers } = require('../services/mcpDirectoryService');
const { isAvailable, snapshotDate, trustBrief, tierLabel, TIERS } = require('../services/mcpTrustView');

/** The nightly job must have worked today or yesterday. The site itself accepts 7 days. */
const MAX_AGE_HOURS = 48;
/** With more of the Top 100 at "Unverified", readers would take missing checks for bad servers. */
const MAX_UNVERIFIED = 50;

/** @returns {string[]} reasons to wait. Empty: ready */
function reasonsToWait({ ageHours, unverified }) {
  if (ageHours === null) return ['There is no usable snapshot. Run the checks first'];
  const reasons = [];
  if (ageHours > MAX_AGE_HOURS) reasons.push(`The last checks are ${Math.round(ageHours)} hours old. Look at logs/mcp-nightly/`);
  if (unverified > MAX_UNVERIFIED) reasons.push(`${unverified} of the Top 100 would say "Unverified" (at most ${MAX_UNVERIFIED})`);
  return reasons;
}

function countTiers(servers) {
  const found = servers.map((server) => trustBrief(server)?.tier || 'none');
  return Object.fromEntries([...TIERS.map((tier) => tier.id), 'none'].map((id) => [id, found.filter((tier) => tier === id).length]));
}

function main() {
  let ageHours = null;
  let unverified = 0;
  if (isAvailable()) {
    ageHours = (Date.now() - Date.parse(snapshotDate())) / 3600000;
    const [top, all] = [countTiers(getTop100McpServers()), countTiers(getAllMcpServers())];
    console.log(`Checks from ${Math.round(ageHours)} hour(s) ago`);
    for (const id of Object.keys(top)) console.log(`  ${(id === 'none' ? 'No answer' : tierLabel(id)).padEnd(22)} Top 100: ${String(top[id]).padStart(3)}   all: ${all[id]}`);
    unverified = top.unverified + top.none;
  }
  const reasons = reasonsToWait({ ageHours, unverified });
  console.log(reasons.length ? `Not yet: ${reasons.join('. ')}.` : 'Ready to turn on.');
  if (reasons.length && process.argv.includes('--check')) process.exitCode = 1;
}

if (require.main === module) main();
module.exports = { reasonsToWait };
