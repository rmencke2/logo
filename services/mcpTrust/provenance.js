'use strict';

/** Who published a listing, and how we know. */

const { createHash } = require('node:crypto');
const rules = require('../../config/mcp-trust-rules');
const { namespaceOf, isUnderDomain, githubRepo } = require('../mcpRegistry/normalize');

const under = (domain, parent) => domain === parent || domain.endsWith(`.${parent}`);
const isSharedHost = (domain) => rules.sharedHosts.some((host) => under(domain, host));
const REGISTRY_NAME = /^[a-z0-9-]+(\.[a-z0-9-]+)+\/[a-z0-9._-]+$/i;
/** What people add to a brand in one word: StripeMCP is Stripe, Striped is not. */
const ADDED = '(?:mcp|server|official|api|app|connector|ai|hq)*';

/** Letters of other alphabets that look like Latin ones. */
const LOOKALIKES = Object.fromEntries([...'аеорсухіјѕԁһԛԝαορνικτυ'].map((letter, i) => [letter, [...'aeopcyxijsdhqwaopviktu'][i]]));

/**
 * Lower-case words without accents, also the words inside GoogleSheets, and S.t.r.i.p.e as one word.
 * An imported title can be the registry name, whose first part is a namespace.
 */
function words(value) {
  const title = REGISTRY_NAME.test(String(value || '')) ? value.split('/')[1] : String(value || '');
  const plain = (text) => [...text.toLowerCase()].map((letter) => LOOKALIKES[letter] || letter).join('');
  const found = [];
  let letters = '';
  for (const word of title.normalize('NFKD').replace(/\p{M}/gu, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean)) {
    if (word.length === 1) { letters += word; continue; }
    const parts = word.split(/(?<=[\p{Ll}\p{N}])(?=\p{Lu})/u).slice(0, 12);
    // Neighbours together too, because GitHub is one brand.
    for (let from = 0; from < parts.length; from += 1) {
      for (let to = from + 1; to <= parts.length; to += 1) found.push(plain(parts.slice(from, to).join('')));
    }
  }
  return [...found, plain(letters)];
}

/** The brand a title uses although another party published it. Null when there is none. */
function borrowedVendorName(titles, publisherDomain) {
  const used = titles.flatMap(words);
  for (const [name, domains] of Object.entries(rules.vendorNames)) {
    const brand = new RegExp(`^(?:mcp|official)?${name}${ADDED}$`);
    if (used.some((word) => brand.test(word)) && !(publisherDomain && domains.some((domain) => under(publisherDomain, domain)))) return name;
  }
  return null;
}

/** Two domains of one vendor, such as sentry.io and sentry.dev. */
function sameVendor(domain, vendorDomain) {
  return under(domain, vendorDomain)
    || Object.values(rules.vendorNames).some((domains) => domains.includes(vendorDomain) && domains.some((other) => under(domain, other)));
}

/** The publisher's own domain is this vendor's. */
function provesDomain(record, vendorDomain) {
  const { domain } = namespaceOf(record.registry_name);
  return Boolean(domain && sameVendor(domain, vendorDomain) && record.publisher_proof === 'domain');
}

/** Everything on a listing that tells people what to connect to, install or read, exactly as written. */
function runsOf(listing) {
  return [...new Set([listing.mcp_endpoint, listing.mcp_endpoint_template, listing.deployment_url, listing.connection_url, listing.install_command, listing.github_url].filter(Boolean))];
}

const shortHash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 12);
/** Changes when the listing says something else than on the day somebody decided who published it. */
const fingerprint = (listing) => shortHash([listing.name, ...runsOf(listing)]);

/** A person's check counts only for what that person saw. */
function confirmedOf(listing) {
  const entry = Object.hasOwn(rules.confirmedOfficial, listing.slug) ? rules.confirmedOfficial[listing.slug] : null;
  return entry && JSON.stringify(runsOf(listing)) === JSON.stringify(entry.runs) ? entry : null;
}

/**
 * @param {object} listing public listing
 * @param {object|null} record its row in registry_servers
 * @param {{ endpoint: string|null, handPicked: boolean, sharedDomains?: Set<string> }} facts
 *   handPicked: the team chose this listing. sharedDomains: found in the registry, next to the list in the rules
 * @returns {{ class: 'official_vendor'|'verified_community'|'third_party_unverified', basis: string, publisher: string|null, borrowedName: string|null, source?: string }}
 */
function provenanceOf(listing, record, { endpoint, handPicked, sharedDomains = new Set() }) {
  const confirmed = confirmedOf(listing);
  if (confirmed) return { class: 'official_vendor', basis: 'confirmed', publisher: confirmed.domain, borrowedName: null, source: confirmed.source };
  const host = endpoint && new URL(endpoint).hostname.toLowerCase();
  const runBy = host && Object.hasOwn(rules.vendorHosts, host) ? rules.vendorHosts[host] : null;
  // The name, text and package of a listing come from whoever published it, so the address alone is not enough.
  if (runBy && (record ? provesDomain(record, runBy) : handPicked)) return { class: 'official_vendor', basis: 'vendor_address', publisher: host, borrowedName: null };
  const none = (basis, publisher, borrowedName = null) => ({ class: 'third_party_unverified', basis, publisher, borrowedName });
  if (!record) return none('no_registry_record', null, borrowedVendorName([listing.name], null));

  const titles = [listing.name, record.title, record.registry_name.split('/')[1]];
  const namespace = namespaceOf(record.registry_name);
  if (namespace.type === 'github') {
    const vendor = Object.hasOwn(rules.vendorGithubOwners, namespace.owner) ? rules.vendorGithubOwners[namespace.owner] : null;
    const borrowedName = borrowedVendorName(titles, vendor);
    if (record.publisher_proof !== 'github') return none('not_proven', namespace.owner, borrowedName);
    // The registry proves who owns the name and the repository. It does not prove who runs an address.
    const foreign = endpoint && !(vendor ? runBy === vendor || isUnderDomain(endpoint, vendor) : isUnderDomain(endpoint, `${namespace.owner}.github.io`));
    if (vendor && !borrowedName && !foreign) return { class: 'official_vendor', basis: 'vendor_github', publisher: vendor, borrowedName };
    return { class: 'verified_community', basis: 'github', publisher: namespace.owner, borrowedName };
  }
  if (namespace.type !== 'domain') return none('not_proven', null, borrowedVendorName(titles, null));

  const { domain } = namespace;
  const borrowedName = borrowedVendorName(titles, domain);
  if (record.publisher_proof !== 'domain') return none('not_proven', domain, borrowedName);
  if (isSharedHost(domain) || [...sharedDomains].some((shared) => domain.endsWith(`.${shared}`))) return none('shared_host', domain, borrowedName);
  if (endpoint && !isUnderDomain(endpoint, domain)) return none('other_address', domain, borrowedName);
  if (borrowedName) return none('vendor_name', domain, borrowedName);
  return { class: 'official_vendor', basis: 'domain', publisher: domain, borrowedName: null };
}

/** The publisher controls this repository, so its activity counts in the listing's favour. */
function ownsRepository(provenance, record, repo) {
  if (!repo) return false;
  const owner = repo.split('/')[0];
  if (provenance.basis === 'confirmed' && Object.values(rules.confirmedOfficial).some((entry) => entry.source === provenance.source && entry.runs.some((run) => githubRepo(run) === repo))) return true;
  if (record && namespaceOf(record.registry_name).type === 'github') return namespaceOf(record.registry_name).owner === owner;
  const vendor = Object.hasOwn(rules.vendorGithubOwners, owner) ? rules.vendorGithubOwners[owner] : null;
  const publisher = provenance.basis === 'vendor_address' ? rules.vendorHosts[provenance.publisher] : provenance.publisher;
  return Boolean(vendor && publisher && sameVendor(publisher, vendor));
}

const COUNTRY_ENDING = /^[a-z]{2,3}\.[a-z]{2}$/;

/** Domains with many publishers below them that publish nothing themselves: hosting, not a company. */
function sharedDomainsIn(registryNames) {
  const domains = new Set(registryNames.map((name) => namespaceOf(name).domain).filter(Boolean));
  const below = new Map();
  for (const domain of domains) {
    const parent = domain.slice(domain.indexOf('.') + 1);
    if (parent.includes('.') && !COUNTRY_ENDING.test(parent)) below.set(parent, (below.get(parent) || 0) + 1);
  }
  const isVendor = (domain) => Object.values(rules.vendorNames).flat().some((vendor) => under(domain, vendor));
  return new Set([...below].filter(([parent, n]) => n >= rules.sharedHostPublishers && !domains.has(parent) && !isVendor(parent)).map(([parent]) => parent));
}

module.exports = { runsOf, shortHash, fingerprint, sharedDomainsIn, provenanceOf, ownsRepository, borrowedVendorName, isSharedHost };
