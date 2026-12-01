'use strict';

const assert = require('node:assert/strict');
const {
  HASHTAG,
  romeDayKey,
  isDailyXSlot,
  eligibleManualServers,
  pickDailyListing,
  buildDailyXPost,
  buildDailyComment,
} = require('../services/mcpDailyXPost');
const { xWeightedLength } = require('../services/mcpWeeklyXPost');

const servers = [
  { slug: 'hidden-one', name: 'Hidden', description: 'A long enough description for the hidden listing filter here.', hidden: true },
  { slug: 'influzer-mcp-discovery', name: 'Influzer MCP Discovery', description: 'Search the Influzer directory from an MCP client with enough text.' },
  { slug: 'short', name: 'Short', description: 'Too short.' },
  {
    slug: 'nanoparse',
    name: 'NanoParse',
    description: 'NanoParse reads any web page for AI agents and returns clean Markdown plus trust signals.',
  },
  {
    slug: 'transformer-gg',
    name: 'Transformer.gg',
    description: 'Transformer.gg is an agent-first influencer marketplace for X campaigns and creator payouts.',
  },
  {
    slug: 'plain-manual',
    name: 'Plain Manual',
    description: 'Plain Manual checks a contract and returns the failing clause with a line number.',
  },
];

const eligible = eligibleManualServers(servers);
assert.deepEqual(eligible.map((server) => server.slug), ['nanoparse', 'transformer-gg', 'plain-manual']);

const first = pickDailyListing(servers, [], '2026-12-01');
const again = pickDailyListing(servers, [], '2026-12-01');
assert.equal(first.slug, again.slug);
const next = pickDailyListing(servers, [{ day_key: '2026-12-01', slug: first.slug }], '2026-12-02');
assert.notEqual(next.slug, first.slug);

const post = buildDailyXPost(eligible.find((server) => server.slug === 'nanoparse'));
assert.match(post.text, /NanoParse is on Influzer/);
assert.match(post.text, /https:\/\/www\.influzer\.ai\/mcp\/nanoparse/);
assert.match(post.text, new RegExp(`${HASHTAG}$`));
assert.doesNotMatch(post.text, /#WebScraping/i);
assert.equal((post.text.match(/#/g) || []).length, 1);
assert.ok(xWeightedLength(post.text) <= 280);

const long = buildDailyXPost({
  slug: 'long-manual',
  name: 'Long Manual',
  description: 'Word '.repeat(80),
});
assert.ok(xWeightedLength(long.text) <= 280);
assert.match(long.text, /#MCP/);

assert.match(buildDailyComment({ name: 'NanoParse' }, 'NanoParse'), /^@NanoParse /);
assert.doesNotMatch(buildDailyComment({ name: 'Plain Manual' }, null), /@/);

assert.equal(isDailyXSlot(new Date('2026-12-01T14:00:00.000Z')), true);
assert.equal(isDailyXSlot(new Date('2026-12-01T13:00:00.000Z')), false);
assert.equal(romeDayKey(new Date('2026-12-01T14:00:00.000Z')), '2026-12-01');

console.log('mcp daily x post ok');
