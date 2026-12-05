'use strict';

const assert = require('node:assert/strict');
const {
  collectionPage,
  webPage,
  webmcpSitePage,
  mcpListingPage,
  discoverySetupPage,
} = require('../services/pageJsonLd');

const directory = collectionPage({
  url: '/webmcp',
  name: 'WebMCP Directory',
  description: 'Websites with tools.',
  items: [
    { name: 'Example', url: '/webmcp/sites/example.com' },
    { name: '', url: '/webmcp/sites/skip' },
  ],
});
assert.equal(directory['@graph'][0]['@type'], 'CollectionPage');
assert.equal(directory['@graph'][0].url, 'https://www.influzer.ai/webmcp');
assert.equal(directory['@graph'][1].numberOfItems, 1);
assert.equal(directory['@graph'][1].itemListElement[0].url, 'https://www.influzer.ai/webmcp/sites/example.com');

const page = webPage({
  url: 'https://www.influzer.ai/methodology',
  name: 'How Influzer verifies an MCP server',
  description: 'A handshake is not a safety score.',
  type: 'TechArticle',
});
assert.equal(page['@type'], 'TechArticle');
assert.match(page.description, /not a safety score/);

const site = webmcpSitePage({
  pageUrl: 'https://www.influzer.ai/webmcp/sites/example.com',
  site: {
    name: 'Example',
    description: 'Search and book.',
    canonical_url: 'https://example.com/',
    tools: [{ name: 'search' }, { name: 'book' }],
  },
});
assert.equal(site['@graph'][0].about.url, 'https://example.com/');
assert.equal(site['@graph'][1]['@type'], 'BreadcrumbList');
assert.equal(site['@graph'][2].itemListElement[1].name, 'book');
assert.match(site['@graph'][2].itemListElement[1].url, /tool=book/);

const listing = mcpListingPage({
  description: 'GitHub issues.',
  server: {
    slug: 'github',
    name: 'GitHub',
    category: 'Dev Tools',
    transport: 'http',
    github_url: 'https://github.com/example/github-mcp',
    docs_url: 'https://example.com/docs',
    tools: [{ name: 'list_issues' }, { name: 'create_issue' }],
  },
});
assert.equal(listing['@graph'][0]['@type'], 'BreadcrumbList');
assert.equal(listing['@graph'][1].featureList.join(','), 'list_issues,create_issue');
assert.equal(listing['@graph'][1].sameAs, 'https://github.com/example/github-mcp');
assert.equal(listing['@graph'][1].softwareHelp.url, 'https://example.com/docs');
assert.equal(JSON.stringify(listing).includes('mcp_endpoint'), false);

const setup = discoverySetupPage({
  pageUrl: '/mcp/discovery/setup',
  name: 'Connect Influzer MCP Discovery',
  description: 'Search the directory from a client.',
  clients: [
    { name: 'Cursor', summary: 'Paste the config.', steps: ['Open settings', 'Add the server'] },
    { name: 'Claude', steps: ['This tab starts hidden'] },
  ],
});
assert.equal(setup['@graph'][1]['@type'], 'HowTo');
assert.equal(setup['@graph'][1].step.length, 2);
assert.doesNotMatch(JSON.stringify(setup), /This tab starts hidden/);

console.log('page jsonld ok');
