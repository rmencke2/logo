#!/usr/bin/env node
'use strict';

/** The rules of scripts/check-install-packages.js, and the commands that were wrong once. No network. */

const assert = require('node:assert/strict');
const { packageOf, judge } = require('./check-install-packages');
const { generateMcpStackExport } = require('../services/mcpDiscoveryTools');
const manual = require('../data/mcp-servers-manual.json').servers;

assert.deepEqual(packageOf('claude mcp add x -- npx -y @scope/pkg@1.2.3 --flag'), { registry: 'npm', name: '@scope/pkg' });
assert.deepEqual(packageOf('claude mcp add x -- npx -y pkg@latest'), { registry: 'npm', name: 'pkg' });
assert.deepEqual(packageOf('claude mcp add x -- uvx pkg==1.2'), { registry: 'pypi', name: 'pkg' });
for (const word of ['pkg~=1.0', 'pkg!=1', 'pkg[extra]==1', 'pkg@latest']) assert.equal(packageOf(`uvx ${word}`).name, 'pkg', word);
assert.deepEqual(packageOf('claude mcp add x -- pipx run pkg'), { registry: 'pypi', name: 'pkg' });
assert.equal(packageOf('claude mcp add x --transport http https://x.example/mcp'), null);

const listing = { github_url: 'https://github.com/googleads/google-ads-mcp' };
assert.equal(judge(listing, null), 'missing');
assert.equal(judge(listing, ['git+https://github.com/adkit-so/google-ads-mcp.git']), 'other_owner');
assert.equal(judge(listing, ['https://ads.example', 'https://github.com/GoogleAds/google-ads-mcp']), 'ok');
assert.equal(judge(listing, ['git+ssh://git@github.com/googleads/google-ads-mcp.git']), 'ok');
assert.equal(judge(listing, ['https://evil.example/github.com/googleads/google-ads-mcp']), 'unknown_owner');
assert.equal(judge(listing, []), 'unknown_owner');
assert.equal(judge({}, ['https://github.com/a/b']), 'unknown_owner');

// Read from the vendors' own instructions on 28 Dec 2026. Intuit publishes no package.
const packages = Object.fromEntries(manual.map((row) => [row.slug, packageOf(row.install_command)]));
assert.deepEqual(packages['google-ads'], { registry: 'pypi', name: 'google-ads-mcp' });
assert.deepEqual(packages['google-analytics'], { registry: 'pypi', name: 'analytics-mcp' });
assert.deepEqual(packages.okta, { registry: 'pypi', name: 'okta-mcp-server' });
assert.deepEqual(packages.fetch, { registry: 'pypi', name: 'mcp-server-fetch' });
assert.equal(packages.quickbooks, null);

// A server without a command stays in the list, and the text says that the config does not have it.
const stack = generateMcpStackExport({ slugs: ['quickbooks', 'okta'], client: 'cursor' });
const text = JSON.stringify(stack);
assert.match(text, /mcp\/quickbooks \(not in the config/);
assert.doesNotMatch(text, /mcp\/okta \(not in the config/);

console.log('install packages ok');
