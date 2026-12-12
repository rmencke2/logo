'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const { collectionPage, webPage } = require('../services/pageJsonLd');

function render(view, locals) {
  const file = path.join(__dirname, '..', 'views', view);
  return ejs.render(fs.readFileSync(file, 'utf8'), locals, {
    filename: file,
    views: [path.join(__dirname, '..', 'views')],
  });
}

const directory = render('mcp-index.ejs', {
  cspNonce: 'testnonce',
  assetVersion: '1',
  navPath: '/mcp',
  pageTitle: 'Top 100 MCP Servers',
  metaDescription: 'Top 100 servers.',
  canonicalUrl: 'https://www.influzer.ai/mcp',
  catalogScope: 'top',
  heroStats: null,
  previewServers: [
    {
      slug: 'github',
      name: 'GitHub',
      description: 'Issues and pull requests for agents.',
      category: 'Dev Tools',
    },
  ],
  jsonLd: collectionPage({
    url: '/mcp',
    name: 'Top 100 MCP Servers',
    description: 'Top 100 servers.',
    items: [{ name: 'GitHub', url: '/mcp/github' }],
  }),
  seoContent: null,
  listOrderNote: 'Catalog order.',
  sortCaptions: {},
  defaultToolsOnly: true,
});

assert.equal((directory.match(/<h1\b/g) || []).length, 1);
assert.match(directory, /id="main"/);
assert.match(directory, /id="mcpStaticList"/);
assert.match(directory, /href="\/mcp\/github"/);
assert.match(directory, /Issues and pull requests/);
assert.match(directory, /application\/ld\+json/);
assert.match(directory, /CollectionPage/);
assert.match(directory, /Skip to main content/);
assert.match(directory, /aria-current="page"/);
assert.match(directory, /id="mcpGrid"[\s\S]{0,240}hidden/);

const methodology = render('methodology.ejs', {
  cspNonce: 'n',
  assetVersion: '1',
  navPath: '/methodology',
  page: {
    title: 'How Influzer verifies an MCP server',
    summary: 'A handshake is not a safety score.',
    tested: ['initialize'],
    cadence: ['daily'],
    probeStatuses: [],
    liveStatuses: [],
    authGates: [],
    toolSources: [],
    tiers: [],
    grade: ['capped at 100'],
    notProven: ['safe to install'],
  },
  jsonLd: webPage({
    url: '/methodology',
    name: 'How Influzer verifies an MCP server',
    description: 'A handshake is not a safety score.',
    type: 'TechArticle',
  }),
});
assert.equal((methodology.match(/<h1\b/g) || []).length, 1);
assert.match(methodology, /"@type":"TechArticle"/);

const modelspend = render('modelspend.ejs', {
  cspNonce: 'n',
  assetVersion: '1',
  navPath: '/modelspend',
  releaseTag: 'v0.7.0b1',
  jsonLd: { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'ModelSpend' },
});
assert.match(modelspend, /<main id="main">/);
const visual = modelspend.slice(modelspend.indexOf('class="ms-visual"'), modelspend.indexOf('class="ms-visual"') + 40);
assert.doesNotMatch(visual, /aria-hidden/);

console.log('agent html ok');
