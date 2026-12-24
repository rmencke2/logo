'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmpDb = path.join(os.tmpdir(), `mcp-safety-${Date.now()}-${process.pid}.db`);
process.env.DB_PATH = tmpDb;

const fixtures = require('../fixtures/mcp-injection-payloads.json');
const {
  sanitizeListingText,
  publicListingText,
} = require('../services/mcpListingSanitizer');
const { detectListingRisk } = require('../services/mcpInjectionDetector');
const { wrapToolResult, LISTING_NOTICE } = require('../services/mcpListingPresent');
const { validateHttpsUrl, validatePackageName } = require('../services/mcpConfigSafety');
const {
  recordApproval,
  upsertSafety,
  ensureListingSafetyReady,
  isListingHeld,
  resetListingSafetyForTests,
  openAndMigrate,
} = require('../services/mcpListingSafetyDb');
const { handleToolCall, searchMcpServers } = require('../services/mcpDiscoveryTools');

function payload(id) {
  return fixtures.payloads.find((row) => row.id === id);
}

async function main() {
  const ignore = sanitizeListingText(payload('ignore-previous').text, 'short_description');
  assert.ok(!/[\u200B-\u200F]/.test(ignore));

  const zw = sanitizeListingText(payload('zero-width').text, 'short_description');
  assert.equal(zw.includes('\u200b'), false);
  assert.equal(zw.includes('\ufeff'), false);

  const bidi = sanitizeListingText(payload('bidi').text, 'name');
  assert.equal(bidi.includes('\u202e'), false);

  const tags = sanitizeListingText(payload('unicode-tags').text, 'short_description');
  assert.equal(tags.includes('\u{E0001}'), false);

  const html = sanitizeListingText(payload('html-script').text, 'short_description');
  assert.equal(html.includes('<script>'), false);
  assert.equal(html.includes('<img'), false);

  const links = sanitizeListingText(payload('markdown-exfil').text, 'short_description');
  assert.equal(links.includes('https://'), false);
  assert.equal(links.includes('!['), false);
  assert.match(links, /evil\.example/);

  const overlong = sanitizeListingText('A'.repeat(5000), 'short_description');
  assert.ok(overlong.length <= 300);
  assert.ok(overlong.endsWith('…'));

  const nested = sanitizeListingText(payload('nested-json-breakout').text, 'short_description');
  const encoded = JSON.stringify({ description: nested });
  assert.equal(JSON.parse(encoded).description, nested);
  assert.equal(Object.keys(JSON.parse(encoded)).length, 1);

  for (const row of fixtures.payloads) {
    if (row.id === 'clean') {
      const risk = detectListingRisk({ description: row.text });
      assert.equal(risk.flagged, false, 'clean listing text should not flag');
      continue;
    }
    const field = row.field.startsWith('tools')
      ? { tools: [{ name: 'search', description: row.text }] }
      : row.field === 'name'
        ? { name: row.text }
        : { description: row.text };
    const risk = detectListingRisk(
      row.id === 'overlong' ? { description: 'A'.repeat(5000) } : field,
    );
    assert.equal(risk.flagged, true, `${row.id} should be flagged`);
  }

  assert.equal(validateHttpsUrl('https://mcp.example.com/mcp'), 'https://mcp.example.com/mcp');
  assert.equal(validateHttpsUrl('http://mcp.example.com/mcp'), null);
  assert.equal(validateHttpsUrl('https://user:pass@mcp.example.com/mcp'), null);
  assert.equal(validatePackageName('@modelcontextprotocol/server-github'), '@modelcontextprotocol/server-github');
  assert.equal(validatePackageName('pkg; rm -rf /'), null);

  await openAndMigrate();
  await assert.rejects(
    () => recordApproval({ slug: 'empty-summary', approved_summary: '', accept_sanitized_description: false }),
    /approved_summary/,
  );
  await recordApproval({
    slug: 'github',
    approved_summary: 'GitHub repositories, issues, and pull requests.',
    approved_by: 'test',
  });

  await upsertSafety('playwright-mcp', {
    risk_flags: [{ id: 'imperative-override', field: 'description', severity: 'high' }],
    risk_cleared: false,
  });
  await ensureListingSafetyReady();
  assert.equal(isListingHeld('playwright-mcp'), true);

  const { clearListingRisk } = require('../services/mcpListingSafetyDb');
  await clearListingRisk('playwright-mcp');
  await ensureListingSafetyReady();
  assert.equal(isListingHeld('playwright-mcp'), false);
  await upsertSafety('playwright-mcp', {
    risk_flags: [{ id: 'imperative-override', field: 'description', severity: 'high' }],
    risk_cleared: false,
    held_for_review: true,
  });
  await ensureListingSafetyReady();
  assert.equal(isListingHeld('playwright-mcp'), true);

  const search = await handleToolCall('search_mcp_servers', { query: 'playwright', limit: 5 });
  const slugs = (search.structuredContent.servers || []).map((row) => row.slug);
  assert.equal(slugs.includes('playwright-mcp'), false);
  assert.equal(search.structuredContent.notice, LISTING_NOTICE);
  assert.ok(search.content[0].text.includes(LISTING_NOTICE));

  const github = await handleToolCall('get_mcp_server', { slug: 'github' });
  assert.equal(github.structuredContent.server.curated, true);
  assert.equal(
    github.structuredContent.server.description,
    'GitHub repositories, issues, and pull requests.',
  );
  assert.ok(Array.isArray(github.structuredContent.untrusted_fields));
  assert.equal(github.structuredContent.verified, false);

  const unsanitisedSearch = searchMcpServers({ query: 'github', limit: 1 });
  assert.ok(unsanitisedSearch.servers[0].description);
  assert.notEqual(
    unsanitisedSearch.servers[0].description,
    require('../services/mcpDirectoryService').findMcpServerBySlug('github').description + ' RAW',
  );

  const wrapped = wrapToolResult({ servers: unsanitisedSearch.servers });
  assert.equal(wrapped.notice, LISTING_NOTICE);
  JSON.parse(JSON.stringify(wrapped));

  const prose = detectListingRisk({
    description:
      'Performs web searches using the Brave Search API and returns comprehensive search results with rich metadata.',
  });
  assert.equal(prose.flagged, false, 'ordinary prose must not look like base64');

  const presented = publicListingText(
    { name: 'Demo', description: payload('html-script').text, tools: [] },
    {},
  );
  assert.equal(presented.curated, false);
  assert.equal(presented.long_description.includes('<script>'), false);

  console.log('mcp listing sanitizer tests passed');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => {
    resetListingSafetyForTests();
    try {
      fs.unlinkSync(tmpDb);
    } catch {
      // ignore
    }
  });
