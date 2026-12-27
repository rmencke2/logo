'use strict';

/** The ChatGPT and Claude listings must be reachable from every Discovery promotion. */

const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const ejs = require('ejs');
const {
  CHATGPT_LISTING_URL,
  CLAUDE_LISTING_URL,
  MCP_DISCOVERY_SETUP,
  getDiscoveryPromo,
  getDiscoverySetupGuide,
} = require('../data/mcp-discovery-promo');
const { buildLlmsTxt } = require('../services/llmsTxt');

const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const render = (rel, data) => ejs.renderFile(path.join(root, 'views', rel), data);

function assertBothLinks(html, where) {
  for (const url of [CHATGPT_LISTING_URL, CLAUDE_LISTING_URL]) {
    assert.ok(html.includes(url), `${where} must link to ${url}`);
  }
}

async function main() {
  const discoveryPromo = getDiscoveryPromo({ ref: 'test', serverCount: 10 });
  assert.equal(discoveryPromo.setupUrl, `${MCP_DISCOVERY_SETUP}?ref=test&client=cursor`);

  for (const partial of ['mcp-discovery-banner', 'discovery-inline-cta', 'registry-discovery-card']) {
    assertBothLinks(await render(`partials/${partial}.ejs`, { discoveryPromo }), partial);
  }
  // Pages may render without the promo.
  await render('partials/registry-discovery-card.ejs', { discoveryPromo: null });

  const guide = getDiscoverySetupGuide();
  const setup = await render('mcp-discovery-setup.ejs', {
    guide,
    canonicalUrl: MCP_DISCOVERY_SETUP,
    assetVersion: '1',
    cspNonce: 'test',
    path: '/mcp/discovery/setup',
    navPath: '/mcp/discovery/setup',
  });
  assertBothLinks(setup, 'setup page');
  assert.doesNotMatch(setup, /in review|not published/i);
  for (const client of guide.clients.filter((c) => c.installUrl)) {
    assert.ok(client.manualSteps.some((step) => step.includes(guide.endpoint)));
  }

  assert.match(read('views/home.ejs'), /discovery-install-buttons/);
  for (const view of ['home', 'mcp-index', 'mcp-server', 'blog-post', 'news-item', 'mcp-discovery-setup']) {
    assert.ok(read(`views/${view}.ejs`).includes('/css/discovery-install.css'), `${view} needs the button styles`);
  }

  // llms.txt has no long numbers unless they are catalog counts, so it links to the guide tabs.
  assert.match(buildLlmsTxt(), /setup\?client=chatgpt/);
  assert.match(buildLlmsTxt(), /setup\?client=claude/);
  assertBothLinks(read('README.md'), 'README');
  assert.ok(read('public/skills/influzer-mcp-chatgpt/SKILL.md').includes(CHATGPT_LISTING_URL));
  assert.ok(read('public/skills/influzer-mcp-claude/SKILL.md').includes(CLAUDE_LISTING_URL));

  console.log('mcp discovery promo tests passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
