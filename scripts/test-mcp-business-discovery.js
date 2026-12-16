'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

const home = read('views/home.ejs');
assert.match(home, /partials\/mcp-business-band/);
assert.match(home, /\/mcp\/business/);
assert.match(home, /Business Top 100/);
assert.match(home, /pack=sales|Allowlist pack/);

const index = read('views/mcp-index.ejs');
assert.match(index, /partials\/mcp-business-band/);
assert.match(index, /partials\/mcp-dir-tabs/);

const tabs = read('views/partials/mcp-dir-tabs.ejs');
assert.match(tabs, /\/mcp\/business/);
assert.match(tabs, /\/mcp\/allowlist/);
assert.match(tabs, /\/mcp\/topics/);

const band = read('views/partials/mcp-business-band.ejs');
assert.match(band, /Business Top 100/);
assert.match(band, /pack=sales/);
assert.match(band, /pack=support/);
assert.match(band, /pack=finance/);
assert.match(band, /pack=ops/);

for (const view of [
  'views/mcp-business.ejs',
  'views/mcp-allowlist.ejs',
  'views/mcp-scoreboard.ejs',
  'views/mcp-changes.ejs',
]) {
  assert.match(read(view), /partials\/mcp-dir-tabs/, view);
}

assert.match(read('views/partials/home-header.ejs'), /\/mcp\/business/);
assert.match(read('services/llmsTxt.js'), /\/mcp\/business/);

console.log('MCP business discovery CTA tests passed');
