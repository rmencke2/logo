#!/usr/bin/env node
/** A submitter's own star number never reaches the directory or the ranking. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { createManualStars } = require('../services/mcpManualStars');
const { mergeManualInto } = require('../services/mcpDirectoryService');
const { loadCuratedSlugs } = require('../services/mcpCuratedSlugs');
const { pickTop100 } = require('./utils/normalize');

const stars = createManualStars({ curated: new Set(['picked']), checked: { checked: 12 } });
assert.strictEqual(stars({ slug: 'picked', stars: 500 }), 500);
assert.strictEqual(stars({ slug: 'checked', stars: 90000 }), 12);
assert.strictEqual(stars({ slug: 'claimed', stars: 90000 }), 0);
assert.strictEqual(stars({ slug: 'constructor', stars: 90000 }), 0);

const claimed = { slug: 'zz-claims-many-stars', name: 'Claims', stars: 90000, official: true, tools: [{ name: 't' }] };
const [row] = mergeManualInto([], { servers: [claimed] });
assert.strictEqual(row.stars, 0);
const picked = { slug: 'github', name: 'GitHub', source: 'manual', stars: 0, tools: [{ name: 't' }] };
assert.strictEqual(pickTop100([row, picked], [], 1, { curated: loadCuratedSlugs() })[0].slug, 'github');

for (const view of ['mcp-submit.ejs', 'mcp-edit-listing.ejs']) {
  const html = fs.readFileSync(path.join(__dirname, '..', 'views', view), 'utf8');
  assert(!/stars/i.test(html), `${view} still asks for stars`);
}

console.log('manual stars OK');
