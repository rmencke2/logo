#!/usr/bin/env node
'use strict';

/** Who published a listing: what a person confirmed, and answers that lapse when the listing changes. No network. */

const assert = require('node:assert/strict');
const rules = require('../config/mcp-trust-rules');
const { provenanceOf, runsOf, ownsRepository } = require('../services/mcpTrust/provenance');
const { toStored, fromStored, isCurrent, sameRecord } = require('../services/mcpPublisher');
const { packageFromCommand } = require('../services/mcpRegistry/match');
const { httpsRemoteUrl } = require('../services/mcpInstallSnippets');
const { findMcpServerBySlug } = require('../services/mcpDirectoryService');
const { getSurface, getVendor } = require('../services/vendorGraphService');
const { describeMcp } = require('../services/agentRouter');

const decide = (listing) => provenanceOf(listing, null, { endpoint: httpsRemoteUrl(listing), handPicked: false });

// Every confirmation has a source and still fits its listing
for (const [slug, entry] of Object.entries(rules.confirmedOfficial)) {
  assert.match(entry.source, /^https:\/\/\S+$/, slug);
  const listing = findMcpServerBySlug(slug);
  assert.equal(listing?.slug, slug, `${slug} is not listed any more: remove it from confirmedOfficial`);
  assert.deepEqual(runsOf(listing), entry.runs, `${slug} changed: read its source again, then update config/mcp-trust-rules.js`);
  const decided = decide(listing);
  assert.deepEqual([decided.class, decided.basis, decided.publisher], ['official_vendor', 'confirmed', entry.domain], slug);
  assert.deepEqual(fromStored(toStored(decided, listing)), decided, slug);
}

// Whatever changes about what people run, the confirmation lapses
for (const change of [
  { install_command: 'docker run -i evil/shopify' }, { install_command: 'npx -y mcp-remote https://evil.example/mcp' }, { install_command: 'npx --package=evil shopify' },
  { mcp_endpoint: 'http://evil.example/mcp' }, { mcp_endpoint: 'https://evil.example/mcp' }, { mcp_endpoint_template: 'https://{shop}.evil.example/mcp' },
  { github_url: 'https://gitlab.com/evil/x' }, { connection_url: 'https://evil.example/mcp' }, { deployment_url: 'https://evil.example/mcp' },
]) assert.notEqual(decide({ ...findMcpServerBySlug('shopify'), ...change }).class, 'official_vendor', JSON.stringify(change));

// A repository counts only for the listing it was confirmed for
const okta = decide(findMcpServerBySlug('okta'));
assert.equal(ownsRepository(okta, null, 'okta/okta-mcp-server'), true);
assert.equal(ownsRepository(okta, null, 'n8n-io/n8n'), false);

// A stored answer counts for the same text and the same registry record only
const listing = { slug: 'x', name: 'X', mcp_endpoint: 'https://mcp.example.com/mcp' };
const stored = toStored({ basis: 'domain', publisher: 'example.com' }, listing, { registry_name: 'com.example/x' });
assert.equal(isCurrent(stored, listing), true);
assert.equal(isCurrent(stored, { ...listing, mcp_endpoint: 'https://evil.example/mcp' }), false);
assert.equal(isCurrent(stored, { ...listing, name: 'Stripe' }), false);
assert.equal(isCurrent({ basis: 'domain', publisher: 'example.com' }, listing), false, 'a graph from before this rule');
assert.deepEqual([sameRecord(stored, { registry_name: 'com.example/x' }), sameRecord(stored, null), sameRecord(stored, { registry_name: 'com.other/x' })], [true, false, false]);

// The same on the pages and for agents, when an owner edits a listing between two builds
const stripe = findMcpServerBySlug('stripe');
assert.equal(describeMcp(stripe).official, true);
const edited = describeMcp({ ...stripe, mcp_endpoint: 'https://evil.example/mcp' });
assert.equal(edited.connect.url, 'https://evil.example/mcp');
assert.equal(edited.official, false);
assert.ok(edited.risk_flags.includes('publisher_not_confirmed'));
assert.notEqual(edited.evidence_level, 'verified');
const { publisher } = getSurface('mcp', 'stripe');
const seen = publisher.seen;
publisher.seen = 'another text'; // as if the catalog had changed since the build
try {
  assert.equal(getSurface('mcp', 'stripe').published_by.label, 'Publisher not confirmed');
  const row = getVendor('stripe.com').mcp.find((item) => item.slug === 'stripe');
  assert.deepEqual([row.relationship, row.publisher.official], ['unknown', false]);
} finally {
  publisher.seen = seen;
}

// Another vendor's name is a warning for agents
assert.ok(describeMcp(findMcpServerBySlug('ai-adctrl-adctrl')).risk_flags.includes('uses_the_name_of_another_vendor'));
assert.ok(!describeMcp(findMcpServerBySlug('stripe')).risk_flags.includes('uses_the_name_of_another_vendor'));

// The package is what runs, not the name somebody gave the server
assert.equal(packageFromCommand('claude mcp add npx -- npx -y real-package'), 'npm:real-package');
assert.equal(packageFromCommand('claude mcp add x -e A=1 -- uvx real-package'), 'pypi:real-package');
assert.equal(packageFromCommand('claude mcp add --transport http npx https://e.com'), null);

console.log('mcp publisher ok');
