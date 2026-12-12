'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  HOME_DESCRIPTION,
  wantsMarkdown,
  serverCard,
  ardCatalog,
  linkHeaderFor,
  markdownDocument,
  notFoundMarkdown,
  tryMarkdown,
} = require('../services/agentReadability');
const { buildLlmsTxt } = require('../services/llmsTxt');

function req(urlPath, accept) {
  return { path: urlPath, headers: { accept } };
}

assert.equal(wantsMarkdown(req('/', 'text/html')), false);
assert.equal(wantsMarkdown(req('/', 'text/markdown')), true);
assert.equal(wantsMarkdown(req('/', 'text/markdown, text/html;q=0.9')), true);
assert.equal(wantsMarkdown(req('/', 'text/html, text/markdown;q=0.1')), false);
assert.equal(wantsMarkdown(req('/about.md', 'text/html')), true);

const card = serverCard();
assert.equal(card.serverInfo.url, 'https://www.influzer.ai/mcp/discovery');
assert.equal(card.authentication.required, false);
assert.deepEqual(card.tools.map((tool) => tool.name), [
  'search_mcp_servers',
  'get_mcp_server',
  'recommend_mcp_servers',
  'list_mcp_topics',
]);
const toolsSrc = fs.readFileSync(path.join(__dirname, '..', 'services', 'mcpDiscoveryTools.js'), 'utf8');
for (const tool of card.tools) assert.match(toolsSrc, new RegExp(`name: '${tool.name}'`));

const ard = ardCatalog();
assert.ok(ard.entries.some((entry) => entry.url.endsWith('/.well-known/mcp/server-card.json')));
assert.ok(ard.entries.some((entry) => entry.url.endsWith('/llms.txt')));

const link = linkHeaderFor('/');
assert.match(link, /rel="llms-txt"/);
assert.match(link, /rel="ard"/);
assert.match(link, /rel="mcp-server-card"/);
assert.match(link, /index\.md/);

const home = markdownDocument('/');
assert.match(home, /Find websites agents can actually use/);
assert.doesNotMatch(home, /successful handshake in the last 7 days/);
assert.match(markdownDocument('/about'), /Rasmus Mencke/);
assert.match(markdownDocument('/about'), /hello@influzer\.ai/);
assert.match(markdownDocument('/methodology'), /not a safety score/);
assert.match(markdownDocument('/insights.md'), /BlogPosting/);
assert.match(markdownDocument('/news'), /NewsArticle/);
assert.match(markdownDocument('/recipes.md'), /MCP Recipes/);
assert.match(markdownDocument('/mcp/discovery/setup'), /search_mcp_servers/);
assert.match(notFoundMarkdown(), /Page not found/);
assert.match(linkHeaderFor('/methodology'), /methodology\.md/);

const llms = buildLlmsTxt({});
assert.match(llms, /\/about/);
assert.match(llms, /methodology\.md/);
assert.match(llms, /server-card\.json/);
assert.doesNotMatch(llms, /\/api\/v1\/install/);

let sent = '';
const res = {
  setHeader() {},
  type() {},
  send(body) { sent = body; },
};
assert.equal(tryMarkdown(req('/privacy', 'text/markdown'), res), true);
assert.match(sent, /Privacy/);
assert.equal(tryMarkdown(req('/privacy', 'text/html'), res), false);

const seo = fs.readFileSync(path.join(__dirname, '..', 'services', 'staticService.js'), 'utf8');
assert.match(seo, /HOME_DESCRIPTION/);
assert.match(seo, /hello@influzer\.ai/);
assert.doesNotMatch(HOME_DESCRIPTION, /successful handshake/);

console.log('agent readability ok');
