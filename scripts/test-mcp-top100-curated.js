#!/usr/bin/env node
/** Approved submissions get no hand-picked boost in the Top 100. */
const assert = require('assert');
const { pickTop100, top100RankScore } = require('./utils/normalize');
const { loadCuratedSlugs } = require('../services/mcpCuratedSlugs');
const manual = require('../data/mcp-servers-manual.json').servers;
const pinned = require('../data/mcp-top100-pinned.json').slugs;

const row = (slug, extra = {}) => ({ slug, name: slug, source: 'manual', tools: [{ name: 't' }], ...extra });
const curated = new Set(['picked']);
const servers = [row('submitted', { official: true }), row('starred', { source: 'glama', stars: 9000 }), row('picked')];
const order = pickTop100(servers, [], 100, { curated }).map((s) => s.slug);
assert.deepStrictEqual(order, ['picked', 'starred', 'submitted']);
assert.strictEqual(top100RankScore(servers[2], curated) - top100RankScore(row('other'), curated), 20000);

const slugs = loadCuratedSlugs();
const manualSlugs = new Set(manual.map((s) => s.slug));
assert.deepStrictEqual([...slugs].filter((slug) => !manualSlugs.has(slug)), [], 'every curated slug is a manual listing');
assert.deepStrictEqual(pinned.filter((slug) => manualSlugs.has(slug) && !slugs.has(slug)), [], 'pins are curated');
for (const slug of ['ahrefs', 'apollo', 'crowdstrike']) assert(slugs.has(slug), slug);
for (const slug of ['agentx', 'opicalc', 'reactive-resume']) assert(!slugs.has(slug), slug);

console.log('top 100 curated OK');
