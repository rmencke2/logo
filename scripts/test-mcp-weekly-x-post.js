'use strict';

const assert = require('node:assert/strict');
const {
  formatCount,
  xWeightedLength,
  isWeeklyXSlot,
  loadXHandles,
  buildWeeklyXThread,
  selectWeeklyXListings,
  PUBLIC_BASE_URL,
} = require('../services/mcpWeeklyXPost');
const { oauthHeader, xCredentialsFromEnv } = require('../services/xApi');

assert.equal(formatCount(15055), '15,055');
assert.equal(xWeightedLength('See https://www.influzer.ai/mcp/transformer-gg now'), 'See '.length + 23 + ' now'.length);

const mondayNineRome = new Date('2026-11-30T08:00:00.000Z');
const mondayEightRome = new Date('2026-11-30T07:00:00.000Z');
assert.equal(isWeeklyXSlot(mondayNineRome), true);
assert.equal(isWeeklyXSlot(mondayEightRome), false);

const handles = loadXHandles();
assert.equal(handles['transformer-gg'], 'Transformer_gg');
assert.equal(handles.firecrawl, 'firecrawl');
assert.equal(handles['serviceflow-deterministic-checker'], undefined);

const thread = buildWeeklyXThread({
  listingsWithHumans: 15055,
  handles,
  top: [
    { slug: 'transformer-gg', name: 'Transformer.gg' },
    { slug: 'com-unitemfg-us-manufacturing-directory', name: 'UNITEMFG U.S. Manufacturer Directory' },
    { slug: 'serviceflow-deterministic-checker', name: 'ServiceFlow Deterministic Checker' },
    { slug: 'ai-qovia-qovia', name: 'Qovia' },
    { slug: 'kling-ai-global-plugin', name: 'Kling AI Global Plugin' },
    { slug: 'nanoparse', name: 'NanoParse' },
  ],
});
assert.match(thread.main, /15,055 MCP listings/);
assert.match(thread.main, /https:\/\/www\.influzer\.ai\/mcp$/);
assert.equal(thread.replies.length, 6);
assert.match(thread.replies[0].text, /^@Transformer_gg had the most people open/);
assert.match(thread.replies[1].text, /^UNITEMFG U\.S\. Manufacturer Directory was right behind it/);
assert.doesNotMatch(thread.replies[1].text, /@/);
assert.match(thread.replies[2].text, /^ServiceFlow Deterministic Checker was third/);
assert.doesNotMatch(thread.replies[2].text, /@/);
assert.match(thread.replies[3].text, /^@QoviaAI was one of/);
assert.match(thread.replies[4].text, /^@Kling_ai was one of/);
assert.match(thread.replies[5].text, /^@NanoParse was one of/);
assert.match(thread.replies[0].text, /https:\/\/www\.influzer\.ai\/mcp\/transformer-gg/);
for (const text of thread.texts) {
  assert.ok(xWeightedLength(text) <= 280, text);
}

const long = buildWeeklyXThread({
  listingsWithHumans: 3,
  handles: {},
  baseUrl: PUBLIC_BASE_URL,
  top: [{ slug: 'long-name', name: 'A'.repeat(200) }],
});
assert.ok(xWeightedLength(long.replies[0].text) <= 280);

const selected = selectWeeklyXListings([
  { slug: 'influzer-mcp-discovery', humanVisitors: 500, humanViews: 500 },
  { slug: 'gone-listing-xyz', humanVisitors: 400, humanViews: 400 },
  { slug: 'firecrawl', humanVisitors: 10, humanViews: 12 },
  { slug: 'nanoparse', humanVisitors: 9, humanViews: 9 },
]);
assert.equal(selected.listingsWithHumans, 4);
assert.equal(selected.top[0].slug, 'firecrawl');
assert.ok(selected.top.every((row) => row.slug !== 'influzer-mcp-discovery'));
assert.ok(selected.top.every((row) => row.slug !== 'gone-listing-xyz'));

assert.equal(xCredentialsFromEnv({}), null);
const header = oauthHeader({
  method: 'POST',
  url: 'https://api.x.com/2/tweets',
  credentials: {
    consumerKey: 'ck',
    consumerSecret: 'cs',
    token: 'tk',
    tokenSecret: 'super-secret-token-secret',
  },
});
assert.match(header, /^OAuth /);
assert.match(header, /oauth_signature=/);
assert.doesNotMatch(header, /oauth_token="tk".*super-secret-token-secret/);
assert.doesNotMatch(header, /super-secret-token-secret/);

console.log('mcp weekly x post ok');
