'use strict';

/** Registry servers that could become listings once their address or package has been checked. */

const { decideUnmatched } = require('../mcpRegistry/report');
const { callable, packageRow } = require('./subjects');

/** Publishers with their own domain first, then the newest. Never the ones the rules already block. */
async function loadCandidates(db, context) {
  const rows = (await decideUnmatched(db, context)).filter(({ state }) => state !== 'blocked').map(({ row }) => row);
  const byName = new Map(rows.map((row) => [row.registry_name, { name: row.registry_name, endpoint: null, packages: [] }]));
  for (const remote of await db.all('SELECT registry_name, url FROM registry_remotes ORDER BY registry_name, position')) {
    const candidate = byName.get(remote.registry_name);
    if (candidate && !candidate.endpoint) candidate.endpoint = callable(remote.url);
  }
  for (const pkg of await db.all('SELECT * FROM registry_packages ORDER BY registry_name, position')) byName.get(pkg.registry_name)?.packages.push(packageRow(pkg));
  const rank = (row) => (row.publisher_proof === 'domain' ? 0 : 1);
  rows.sort((a, b) => rank(a) - rank(b) || String(b.registry_published_at).localeCompare(String(a.registry_published_at)));
  return rows.map((row) => byName.get(row.registry_name));
}

module.exports = { loadCandidates };
