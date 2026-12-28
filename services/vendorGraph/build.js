'use strict';

/**
 * Builds the vendor graph from the two catalogs. It only stores what the catalogs do not:
 * who a listing belongs to, on what evidence, and its capability tags. Names, addresses and live
 * status are read from the catalogs when somebody asks, so they cannot go stale here.
 */

const { linkMcpServer, linkWebmcpSite } = require('./links');
const { compile, tagListing } = require('./capabilities');
const { describePublisher } = require('../mcpPublisher');

const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * @param {{servers: object[], sites: object[], rules: object, capabilities: object[], publisherOf?: (slug: string) => object | null}} input
 *   publisherOf: who published a listing, as toStored() in services/mcpPublisher.js writes it
 * @returns {{vendors: object[], unlinked: object[], review: object[], stats: object}}
 */
function buildVendorGraph({ servers, sites, rules, capabilities, publisherOf = () => null }) {
  const compiled = compile(capabilities);
  const vendors = new Map();
  const unlinked = [];
  const review = [];

  const add = (kind, ref, listing, link, publisher = null) => {
    const surface = { ref, ...(publisher ? { publisher } : {}), capabilities: tagListing(listing, compiled) };
    if (link?.review) review.push({ kind, ref, domain: link.domain, reason: link.review });
    if (!link || link.review) {
      unlinked.push({ kind, ...surface });
      return;
    }
    const { domain, relationship, link_basis, link_confidence } = link;
    if (!vendors.has(domain)) vendors.set(domain, { domain, mcp: [], webmcp: [] });
    vendors.get(domain)[kind].push({ ...surface, relationship, link_basis, link_confidence });
  };

  for (const server of servers) {
    const publisher = publisherOf(server.slug);
    add('mcp', server.slug, server, linkMcpServer(server, rules, describePublisher(publisher)), publisher);
  }
  for (const site of sites) {
    if (site.published !== false) add('webmcp', site.host, site, linkWebmcpSite(site, rules));
  }

  // A fixed order, so a rebuild without changes gives the same file and no commit.
  const byRef = (a, b) => byText(a.ref, b.ref);
  const list = [...vendors.values()].sort((a, b) => byText(a.domain, b.domain));
  for (const vendor of list) {
    vendor.mcp.sort(byRef);
    vendor.webmcp.sort(byRef);
  }
  const byKindRef = (a, b) => byText(a.kind, b.kind) || byText(a.ref, b.ref);
  unlinked.sort(byKindRef);
  review.sort(byKindRef);

  const both = list.filter((v) => v.mcp.length && v.webmcp.length);
  const count = (rows, kind) => rows.reduce((n, v) => n + v[kind].length, 0);
  return {
    vendors: list,
    unlinked,
    review,
    stats: {
      vendors: list.length,
      vendors_with_both: both.length,
      mcp_linked: count(list, 'mcp'),
      mcp_official: list.reduce((n, v) => n + v.mcp.filter((s) => s.relationship === 'official').length, 0),
      webmcp_linked: count(list, 'webmcp'),
      mcp_in_vendors_with_both: count(both, 'mcp'),
      webmcp_in_vendors_with_both: count(both, 'webmcp'),
      unlinked: unlinked.length,
      needs_review: review.length,
    },
  };
}

module.exports = { buildVendorGraph };
