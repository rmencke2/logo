'use strict';

/**
 * Links one catalog row to one vendor, and says on what evidence. Pure functions: no files, no network.
 *
 * "official" means evidence that the vendor publishes the row. For MCP servers, services/mcpTrust/provenance.js decides
 * that. It is not the catalog's `official` field, which registry imports set on every row.
 */

const { hostOf, vendorDomain } = require('./domain');

/** The registry checks that a publisher controls the domain in a name like com.example/server. */
const REGISTRY_SOURCES = new Set(['official-registry', 'discovered']);

function httpAddress(server) {
  return [server.mcp_endpoint, server.connection_url, server.deployment_url].find((url) => hostOf(url)) || '';
}

/** Catalog slugs are the registry name with every separator turned into "-": com.example/server is com-example-server. */
function hasNamespaceOf(server, domain) {
  if (!domain || !REGISTRY_SOURCES.has(server.source)) return false;
  const reversed = domain.split('.').reverse().join('-').replace(/[^a-z0-9]+/g, '-');
  const id = String(server.id || server.slug || '').toLowerCase();
  return id.startsWith(`${reversed}-`);
}

/** The name may use the vendor's old domain, so the domain before aliases counts too. */
function publishedBy(server, url, domain, rules) {
  return hasNamespaceOf(server, domain) || hasNamespaceOf(server, vendorDomain(url, { shared: rules.shared }));
}

function override(rules, kind, key) {
  const rows = rules[kind] || {};
  return Object.hasOwn(rows, key) ? rows[key] : null;
}

const linked = (domain, relationship, link_basis, link_confidence) => ({ domain, relationship, link_basis, link_confidence });

/** The vendor page for a publisher: the whole company, not one host of it. */
function publisherDomain({ name }, rules) {
  return vendorDomain(`https://${name}`, rules) || name;
}

/**
 * @param {object} [publisher] from describePublisher(). Only this says who made a server; the rest finds the vendor it is about.
 * @returns {{domain: string, relationship: string, link_basis: string, link_confidence: string}
 *   | {review: string, domain: string} | null} null when nothing identifies a vendor
 */
function linkMcpServer(server, rules = {}, publisher = null) {
  const relationship = publisher?.official ? 'official' : 'unknown';
  const manual = override(rules, 'mcp', server.slug);
  if (manual) return manual.domain ? linked(manual.domain, relationship, 'manual', 'high') : null;
  if (publisher?.official) {
    const checked = publisher.basis === 'confirmed' || publisher.basis === 'vendor_address';
    return linked(publisherDomain(publisher, rules), relationship, checked ? 'manual' : 'registry_namespace', 'high');
  }

  const generic = new Set(rules.generic || []);
  const marketplaces = new Set(rules.marketplaces || []);
  const handPicked = server.source === 'manual' && Boolean(server.official);

  const address = httpAddress(server);
  // A hosting platform's own servers belong to the platform, not to one of its customers.
  const platform = (rules.shared || []).find((suffix) => hostOf(address).endsWith(`.${suffix}`) && hasNamespaceOf(server, suffix));
  if (platform) return linked(platform, relationship, 'registry_namespace', 'high');

  const endpoint = vendorDomain(address, rules);
  if (endpoint && !generic.has(endpoint)) {
    if (publishedBy(server, address, endpoint, rules)) return linked(endpoint, relationship, 'registry_namespace', 'high');
    if (marketplaces.has(endpoint)) return null;
    return linked(endpoint, relationship, 'endpoint_domain', 'high');
  }

  for (const url of [server.website, server.docs_url]) {
    const domain = vendorDomain(url, rules);
    if (!domain || generic.has(domain)) continue;
    if (publishedBy(server, url, domain, rules)) return linked(domain, relationship, 'registry_namespace', 'high');
    // A wrapper often links to the docs of the product it wraps, so this is a guess unless we chose the listing.
    if (handPicked) return linked(domain, relationship, 'docs_domain', 'medium');
    return { review: 'docs_link_only', domain };
  }
  return null;
}

function linkWebmcpSite(site, rules = {}) {
  const manual = override(rules, 'webmcp', site.host);
  if (manual) return manual.domain ? linked(manual.domain, manual.relationship || 'unknown', 'manual', 'high') : null;
  // ChatGPT plugins and MCP Apps have a made-up host, not a website.
  if (site.entity_type && site.entity_type !== 'webmcp_website') return null;
  const domain = vendorDomain(site.host, rules);
  if (!domain || (rules.generic || []).includes(domain)) return null;
  if ((rules.review_hosts || []).includes(site.host)) return { review: 'content_may_be_a_customers', domain };
  return linked(domain, 'official', 'site_domain', 'high');
}

module.exports = { linkMcpServer, linkWebmcpSite, hasNamespaceOf };
