'use strict';

/** Which addresses, packages and repositories belong to each listing, and what the publisher declared. Reads only. */

const { endpointKey, githubRepo } = require('../mcpRegistry/normalize');
const { packageFromCommand } = require('../mcpRegistry/match');
const { httpsRemoteUrl, isPublicServerUrl } = require('../mcpInstallSnippets');
const { packageTarget } = require('./packages');
const { provenanceOf, ownsRepository, sharedDomainsIn } = require('./provenance');
const { fromStored, isCurrent, sameRecord } = require('../mcpPublisher');

function groupBy(rows, key) {
  const map = new Map();
  for (const row of rows) {
    if (!map.has(row[key])) map.set(row[key], []);
    map.get(row[key]).push(row);
  }
  return map;
}

/** An address we may call: public HTTPS without blanks to fill in. */
function callable(url) {
  return url && /^https:\/\//i.test(url) && endpointKey(url) && isPublicServerUrl(url) ? url : null;
}

const packageRow = (row) => ({ target: packageTarget(row.registry_type, row.identifier, row.version), name: row.identifier, version: row.version });

/**
 * @param {object[]} listings public listings, most important first: checks are done in this order
 * @param {{ handPicked: Set<string>, publisherOf?: (slug: string) => object | null }} options
 *   handPicked: slugs of the listings the team chose. publisherOf: the answer in the vendor graph, which the pages show too
 */
async function loadSubjects(db, listings, { handPicked, publisherOf = () => null }) {
  const sharedDomains = sharedDomainsIn((await db.all("SELECT registry_name FROM registry_servers WHERE publisher_proof = 'domain'")).map((row) => row.registry_name));
  const matched = 'registry_name IN (SELECT registry_name FROM registry_servers WHERE matched_slug IS NOT NULL)';
  const records = new Map((await db.all(
    `SELECT registry_name, registry_version, registry_status, registry_published_at, first_seen_at, last_changed_at, missing_since, title, description,
       repository_url, publisher_proof, matched_slug FROM registry_servers WHERE matched_slug IS NOT NULL`,
  )).map((row) => [row.matched_slug, row]));
  const remotes = groupBy(await db.all(`SELECT * FROM registry_remotes WHERE ${matched}`), 'registry_name');
  const packages = groupBy(await db.all(`SELECT * FROM registry_packages WHERE ${matched} ORDER BY position`), 'registry_name');

  return listings.map((listing) => {
    const record = records.get(listing.slug) || null;
    const ownRemotes = (record && remotes.get(record.registry_name)) || [];
    const ownPackages = (record && packages.get(record.registry_name)) || [];
    const endpoint = callable(httpsRemoteUrl(listing));
    const remote = ownRemotes.find((r) => endpoint && endpointKey(r.url) === endpointKey(endpoint));
    let pkgs = ownPackages.map(packageRow);
    if (!pkgs.length) {
      const key = packageFromCommand(listing.install_command);
      if (key) pkgs = [{ target: key, name: key.slice(key.indexOf(':') + 1), version: null }];
    }
    const stored = publisherOf(listing.slug);
    const provenance = isCurrent(stored, listing) && sameRecord(stored, record) ? fromStored(stored) : provenanceOf(listing, record, { endpoint, handPicked: handPicked.has(listing.slug), sharedDomains });
    const repo = githubRepo(listing.github_url) || githubRepo(record?.repository_url);
    const declared = [...(remote ? [remote] : []), ...(endpoint ? [] : ownPackages)].some((r) => r.declared_auth === 'api_key') ? 'api_key' : 'unknown';
    const known = { http: 'streamable-http', sse: 'sse', stdio: 'stdio' }[listing.transport];
    return {
      slug: listing.slug,
      listing,
      record,
      provenance,
      endpoint,
      packages: pkgs,
      repo,
      ownsRepo: ownsRepository(provenance, record, repo),
      declaredAuth: declared,
      transport: [remote?.transport, ownPackages[0]?.transport].find((v) => v && v !== 'unknown') || known || 'unknown',
    };
  });
}

module.exports = { loadSubjects, callable, packageRow };
