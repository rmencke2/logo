'use strict';

/**
 * Finds the listing that a registry server belongs to. A wrong match would let a stranger's
 * record speak for a known vendor, and publishers write their own repository and server address.
 * So those count only together with proof that the publisher controls them. Anything less goes
 * to a person. A match is a link between two records: it changes nothing on the listing.
 */

const { endpointKey, githubRepo, packageKey, namespaceOf, isUnderDomain } = require('./normalize');

/** Best first. When two servers claim one listing, the better method wins and a tie goes to review. */
const METHODS = ['accepted', 'registry_name', 'endpoint', 'package', 'repository'];
const MAX_CANDIDATES = 20;

const slugify = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

/** Packages that start or reach another server. */
const LAUNCHER = /^(mcp-remote|mcp-proxy|supergateway|@smithery\/cli|@modelcontextprotocol\/inspector|tsx|ts-node)(@|$)/i;

/** Package named in an install command such as "npx -y @scope/pkg@1.2.3 --flag", also after "claude mcp add name --". */
function packageFromCommand(command) {
  let words = String(command || '').trim().split(/\s+/);
  if (words.slice(0, 3).join(' ') === 'claude mcp add') words = words.includes('--') ? words.slice(words.indexOf('--') + 1) : [];
  const tool = words.shift();
  const type = { npx: 'npm', uvx: 'pypi', pipx: 'pypi' }[tool];
  if (!type) return null;
  // Any other option may take a value, which would look like the package.
  const name = words.find((word) => !['-y', '--yes', 'run'].includes(word));
  return name && !name.startsWith('-') && !LAUNCHER.test(name) ? packageKey(type, name.replace(/(.)@[^@/]*$/, '$1').replace(/[[=<>].*$/, '')) : null;
}

function add(map, key, value) {
  if (!key) return;
  if (!map.has(key)) map.set(key, new Set());
  map.get(key).add(value);
}

const only = (set) => (set && set.size === 1 ? [...set][0] : null);

function listingEndpoints(listing) {
  return [...new Set([listing.mcp_endpoint, listing.deployment_url, listing.connection_url].map(endpointKey).filter(Boolean))];
}

/**
 * @param {object[]} listings public listings
 * @param {{ nameToSlug?: Map<string, string> }} [known] registry names that an importer or a person wrote down
 */
function indexListings(listings, { nameToSlug = new Map() } = {}) {
  const index = { bySlug: new Map(), byEndpoint: new Map(), byPackage: new Map(), byRepo: new Map(), nameToSlug };
  for (const listing of listings) {
    index.bySlug.set(listing.slug, listing);
    for (const key of listingEndpoints(listing)) add(index.byEndpoint, key, listing.slug);
    add(index.byPackage, packageFromCommand(listing.install_command), listing.slug);
    add(index.byRepo, githubRepo(listing.github_url), listing.slug);
  }
  return index;
}

/** The publisher's namespace belongs to the owner of this address. */
function controlsEndpoint(record, key) {
  const namespace = namespaceOf(record.name);
  // Owning the repository on a listing is not owning the address next to it: a vendor's hosted
  // server can be listed with a community repository.
  const domain = namespace.type === 'github' ? `${namespace.owner}.github.io` : namespace.domain;
  return isUnderDomain(`https://${key}`, domain);
}

function ownsRepo(record, listing) {
  const namespace = namespaceOf(record.name);
  return namespace.type === 'github' && githubRepo(listing.github_url)?.split('/')[0] === namespace.owner;
}

/**
 * @param {object[]} records { name, status, repositoryUrl, endpoints: [url], packages: [key] }
 * @param {object} index from indexListings
 * @param {{ accepted?: Map<string, string>, rejected?: Set<string> }} [decisions] listing slug -> registry name, and slugs with no record
 * @returns {{ matches: Map<string, {name: string, method: string}>, reviews: Map<string, {reason: string, candidates: string[]}> }}
 */
function matchRecords(records, index, { accepted = new Map(), rejected = new Set() } = {}) {
  const slugOwners = new Map();
  const endpointOwners = new Map();
  const repoOwners = new Map();
  const packageOwners = new Map();
  const byName = new Map(records.map((record) => [record.name, record]));
  for (const record of records) {
    // Deleted servers count here: otherwise a look-alike name takes the listing after a deletion.
    add(slugOwners, slugify(record.name), record.name);
    if (record.status === 'deleted') continue;
    for (const url of record.endpoints) add(endpointOwners, endpointKey(url), record.name);
    for (const key of record.packages) add(packageOwners, key, record.name);
    add(repoOwners, githubRepo(record.repositoryUrl), record.name);
  }

  const sure = new Map(); // slug -> [{ name, method }]
  const unsure = new Map(); // slug -> { reason, names }
  const claim = (slug, name, method) => { sure.set(slug, [...(sure.get(slug) || []), { name, method }]); };
  const tied = new Set(); // slugs with equally good claims: a weaker method must not decide
  const doubt = (slug, name, reason, owns = false) => {
    if (!unsure.has(slug)) unsure.set(slug, { reason, names: new Map() });
    const { names } = unsure.get(slug);
    names.set(name, owns || names.get(name) || false);
  };
  const owners = (names, test) => [...(names || [])].filter((name) => test(byName.get(name)));

  for (const [slug, name] of accepted) {
    if (index.bySlug.has(slug) && byName.has(name)) claim(slug, name, 'accepted');
  }

  const recorded = new Set(index.nameToSlug.values());
  for (const record of records) {
    // The importer named these listings after the registry name, so the slug is the name.
    const ownSlug = slugify(record.name);
    const known = index.nameToSlug.get(record.name);
    // A listing with a recorded name is not up for a look-alike name with the same slug.
    const named = index.bySlug.get(known) || (recorded.has(ownSlug) ? null : index.bySlug.get(ownSlug));
    if (named && (known === named.slug || ['official-registry', 'discovered'].includes(named.source))) {
      if (known === named.slug || only(slugOwners.get(ownSlug)) === record.name) {
        claim(named.slug, record.name, 'registry_name');
        continue;
      }
      doubt(named.slug, record.name, 'Several registry names give this slug', true);
      tied.add(named.slug);
    }
    if (record.status === 'deleted') continue;

    for (const key of new Set(record.endpoints.map(endpointKey).filter(Boolean))) {
      const slugs = index.byEndpoint.get(key);
      if (!slugs) continue;
      const listing = index.bySlug.get(only(slugs));
      const inControl = listing ? owners(endpointOwners.get(key), (other) => controlsEndpoint(other, key)) : [];
      if (inControl.includes(record.name)) claim(listing.slug, record.name, 'endpoint');
      else for (const slug of slugs) doubt(slug, record.name, 'Same server address, but the publisher or the listing is not certain', inControl.includes(record.name));
    }
    // The registry checks that a package names this server, so the package itself is proof.
    for (const key of record.packages) {
      const slugs = index.byPackage.get(key);
      if (!slugs) continue;
      if (only(slugs) && only(packageOwners.get(key)) === record.name) claim(only(slugs), record.name, 'package');
      else for (const slug of slugs) doubt(slug, record.name, 'Same package, but several servers or listings use it');
    }
    const repo = githubRepo(record.repositoryUrl);
    const slugs = index.byRepo.get(repo);
    if (slugs) {
      const listing = index.bySlug.get(only(slugs));
      const inControl = listing ? owners(repoOwners.get(repo), (other) => ownsRepo(other, listing)) : [];
      const listed = listing ? listingEndpoints(listing) : [];
      const elsewhere = listed.length && !listed.some((key) => controlsEndpoint(record, key));
      if (inControl.length === 1 && inControl[0] === record.name && !elsewhere) claim(listing.slug, record.name, 'repository');
      else for (const slug of slugs) doubt(slug, record.name, 'Same repository, which anyone can write down and several servers can share', inControl.includes(record.name));
    }
  }

  // One listing has one record and one record has one listing. Better methods choose first.
  const matches = new Map();
  const taken = new Set();
  for (const method of METHODS) {
    const round = [];
    for (const [slug, claims] of sure) {
      if (matches.has(slug) || rejected.has(slug) || (tied.has(slug) && method !== 'accepted')) continue;
      const names = [...new Set(claims.filter((c) => c.method === method && !taken.has(c.name)).map((c) => c.name))];
      if (names.length === 1) round.push([slug, names[0]]);
      else if (names.length) {
        tied.add(slug);
        for (const name of names) doubt(slug, name, 'Several registry servers belong to this listing equally well', true);
      }
    }
    const slugsOf = new Map();
    for (const [slug, name] of round) add(slugsOf, name, slug);
    for (const [slug, name] of round) {
      if (only(slugsOf.get(name)) === null) {
        tied.add(slug);
        doubt(slug, name, 'The registry server fits several listings equally well', true);
        continue;
      }
      matches.set(slug, { name, method });
      taken.add(name);
    }
  }

  const reviews = new Map();
  for (const [slug, { reason, names }] of unsure) {
    if (matches.has(slug) || rejected.has(slug)) continue;
    // Those with a good claim to the address or repository first, so that a flood of strangers cannot push them out.
    const candidates = [...names].filter(([name]) => !taken.has(name))
      .sort(([a, ownsA], [b, ownsB]) => ownsB - ownsA || (a < b ? -1 : 1)).map(([name]) => name);
    if (candidates.length) reviews.set(slug, { reason, candidates: candidates.slice(0, MAX_CANDIDATES) });
  }
  return { matches, reviews };
}

async function loadRecords(db) {
  const records = new Map();
  for (const row of await db.all('SELECT registry_name, registry_status, repository_url FROM registry_servers')) {
    records.set(row.registry_name, { name: row.registry_name, status: row.registry_status, repositoryUrl: row.repository_url, endpoints: [], packages: [] });
  }
  for (const row of await db.all('SELECT registry_name, url FROM registry_remotes')) records.get(row.registry_name).endpoints.push(row.url);
  for (const row of await db.all('SELECT registry_name, registry_type, identifier FROM registry_packages')) {
    const key = packageKey(row.registry_type, row.identifier);
    if (key) records.get(row.registry_name).packages.push(key);
  }
  return [...records.values()];
}

/** Matches the whole mirror again and saves the result. Decisions a person made stay. */
async function updateMatches(db, listings, { nameToSlug, now = Date.now } = {}) {
  const decided = await db.all("SELECT slug, status, accepted_name FROM match_reviews WHERE status != 'open'");
  const result = matchRecords(await loadRecords(db), indexListings(listings, { nameToSlug }), {
    accepted: new Map(decided.filter((row) => row.status === 'accepted').map((row) => [row.slug, row.accepted_name])),
    rejected: new Set(decided.filter((row) => row.status === 'rejected').map((row) => row.slug)),
  });
  const at = new Date(now()).toISOString();
  await db.transaction(async () => {
    const before = await db.all('SELECT registry_name, matched_slug, match_method FROM registry_servers WHERE matched_slug IS NOT NULL');
    const same = new Set();
    for (const row of before) {
      const next = result.matches.get(row.matched_slug);
      if (next?.name === row.registry_name && next.method === row.match_method) same.add(row.matched_slug);
      else await db.run('UPDATE registry_servers SET matched_slug = NULL, match_method = NULL WHERE registry_name = ?', [row.registry_name]);
    }
    for (const [slug, { name, method }] of result.matches) {
      if (!same.has(slug)) await db.run('UPDATE registry_servers SET matched_slug = ?, match_method = ? WHERE registry_name = ?', [slug, method, name]);
    }
    await db.run("DELETE FROM match_reviews WHERE status = 'open'");
    for (const [slug, { reason, candidates }] of result.reviews) {
      await db.run('INSERT OR IGNORE INTO match_reviews (slug, reason, candidates, created_at) VALUES (?, ?, ?, ?)', [slug, reason, JSON.stringify(candidates), at]);
    }
  });
  return result;
}

/** A person's decision. name null: no registry server belongs to this listing. */
async function decideMatch(db, slug, name, { now = Date.now } = {}) {
  if (name && !(await db.get('SELECT 1 FROM registry_servers WHERE registry_name = ?', [name]))) throw new Error(`The mirror has no server called ${name}`);
  const at = new Date(now()).toISOString();
  await db.run(
    `INSERT INTO match_reviews (slug, reason, candidates, status, accepted_name, created_at, decided_at) VALUES (?, 'Decided by a person', ?, ?, ?, ?, ?)
     ON CONFLICT (slug) DO UPDATE SET status = excluded.status, accepted_name = excluded.accepted_name, decided_at = excluded.decided_at`,
    [slug, JSON.stringify(name ? [name] : []), name ? 'accepted' : 'rejected', name, at, at],
  );
}

module.exports = { METHODS, slugify, packageFromCommand, indexListings, matchRecords, updateMatches, decideMatch };
