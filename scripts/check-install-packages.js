#!/usr/bin/env node
'use strict';

/**
 * Asks npm and PyPI whether the packages in our own install commands exist and come from the repository we link to.
 * Listings from the registry are left out: scripts/enrich-mcp-trust.js looks at their packages.
 *
 *   node scripts/check-install-packages.js     exit code 1 when a package is missing, or is not clearly from the linked repository
 *
 * It finds our mistakes, not a forged package: publishers write the repository into a package themselves.
 */

const { parseStdioFromInstall } = require('../services/mcpInstallSnippets');

/** Packages that name no repository. Checked by hand on 28 Dec 2026: only the MCP project can publish in this npm scope. */
const REVIEWED = new Set([
  '@modelcontextprotocol/server-brave-search',
  '@modelcontextprotocol/server-postgres',
  '@modelcontextprotocol/server-puppeteer',
]);
const FROM_REGISTRY = new Set(['official-registry', 'discovered']);

/** @returns {{ registry: 'npm' | 'pypi', name: string } | null} */
function packageOf(command) {
  const stdio = parseStdioFromInstall(command);
  if (!stdio) return null;
  const registry = stdio.command === 'npx' ? 'npm' : 'pypi';
  const word = stdio.args.at(-1);
  return { registry, name: registry === 'npm' ? word.replace(/(.)@[^@/]*$/, '$1') : word.match(/^[\w.-]*/)[0] };
}

/** Also reads what npm writes: git+https://github.com/a/b.git and git+ssh://git@github.com/a/b.git. */
const ownerOf = (url) => String(url || '').match(/^(?:git\+)?(?:https?|ssh|git):\/\/(?:git@)?(?:www\.)?github\.com\/([\w-]+)\/[\w.-]+/i)?.[1].toLowerCase() || null;

/**
 * @param {object} listing
 * @param {string[] | null} links addresses in the package's own record, null when there is no such package
 * @returns {'ok' | 'missing' | 'other_owner' | 'unknown_owner'}
 */
function judge(listing, links) {
  if (!links) return 'missing';
  const expected = ownerOf(listing.github_url);
  const owners = links.map(ownerOf).filter(Boolean);
  if (!expected || !owners.length) return 'unknown_owner';
  return owners.includes(expected) ? 'ok' : 'other_owner';
}

/** Throws when the registry gives no clear answer, so that a bad moment does not count as a missing package. */
async function readLinks({ registry, name }) {
  const url = registry === 'npm' ? `https://registry.npmjs.org/${name.replace('/', '%2F')}/latest` : `https://pypi.org/pypi/${encodeURIComponent(name)}/json`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${registry} answered ${res.status} for ${name}`);
  const data = await res.json();
  const found = registry === 'npm' ? [data.repository?.url || data.repository, data.homepage] : [...Object.values(data.info.project_urls || {}), data.info.home_page];
  return found.filter((value) => typeof value === 'string');
}

async function main() {
  const { loadListings } = require('../services/mcpRegistry/listings');
  const rows = loadListings().listings.filter((listing) => !FROM_REGISTRY.has(listing.source))
    .map((listing) => ({ listing, pkg: packageOf(listing.install_command) })).filter(({ pkg }) => pkg);
  let wrong = 0;
  for (const { listing, pkg } of rows) {
    const verdict = judge(listing, await readLinks(pkg));
    const reviewed = verdict === 'unknown_owner' && pkg.registry === 'npm' && REVIEWED.has(pkg.name);
    if (verdict !== 'ok' && !reviewed) wrong += 1;
    console.log(`${(reviewed ? 'reviewed' : verdict).padEnd(13)} ${listing.slug}: ${pkg.registry} ${pkg.name}`);
  }
  console.log(`${rows.length} packages, ${wrong} wrong`);
  if (!rows.length || wrong) process.exitCode = 1;
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}

module.exports = { packageOf, judge };
