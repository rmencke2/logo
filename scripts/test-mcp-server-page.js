'use strict';

/** The page of one MCP server: what a pasted tool list becomes, truthful labels, and what clicks are counted. No network. */

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DB_PATH = path.join(os.tmpdir(), `server-page-${process.pid}-${Date.now()}.db`);

const express = require('express');
const { parseToolLines, isPlainToolName, oddToolNames, toolsToText, toolsFromForm } = require('../services/mcpToolText');
const { validateSubmission } = require('../services/mcpSubmissionService');
const { parseToolsFromText, updateCatalogServer, catalogServerToEditPayload, validateManualServer } = require('../services/mcpCatalogAdminService');
const { scanListingText } = require('../services/mcpSourceSafety');
const { computeQualitySignals, qualityRankBoost } = require('./utils/mcp-quality');
const { validateServer } = require('./utils/mcp-validator');
const { getAllMcpServers, findMcpServerBySlug } = require('../services/mcpDirectoryService');
const { getSurface } = require('../services/vendorGraphService');
const { initializeStaticService } = require('../services/staticService');
const recipes = require('../services/mcpRecipeService');
const { getDatabase } = require('../database');

const ELEVEN = ['list_resumes', 'read_resume', 'create_resume', 'patch_resume_content', 'download_resume_pdf', 'list_applications',
  'create_application', 'update_application', 'score_application_match', 'tailor_resume_for_application', 'draft_application_message'];
const names = (tools) => tools.map((tool) => tool.name);

function testToolLists() {
  // The list of Reactive Resume, with every kind of line break a browser, a form or a paste can send
  for (const lineBreak of ['\n', '\r\n', '\r', '\u2028', '\u2029', '\u000B', '\n\n']) {
    const text = ELEVEN.join(lineBreak);
    const shown = JSON.stringify(lineBreak);
    assert.deepEqual(names(parseToolLines(text)), ELEVEN, shown);
    assert.deepEqual(names(parseToolsFromText(text)), ELEVEN, `admin ${shown}`);
    const { data, errors } = validateSubmission({
      submitter_email: 'owner@example.com', server_name: 'Resume', description: 'A server that reads and writes resumes.', category: 'Other',
      transport: 'http', primary_url: 'https://example.com/mcp', tools: text,
    });
    assert.equal(errors, undefined, shown);
    assert.deepEqual(names(data.tools), ELEVEN, `submission ${shown}`);
  }

  const one = (text) => parseToolLines(text);
  assert.deepEqual(one('a_tool — Does a - and b'), [{ name: 'a_tool', description: 'Does a - and b' }]);
  assert.deepEqual(one('a_tool - Does a'), [{ name: 'a_tool', description: 'Does a' }]);
  assert.deepEqual(one('get_transcript: Extract captions, with times'), [{ name: 'get_transcript', description: 'Extract captions, with times' }]);
  assert.deepEqual(one('get_transcript: Extract a - or b'), [{ name: 'get_transcript', description: 'Extract a - or b' }]);
  assert.deepEqual(names(one('search_projects, get_project, validate_rpps')), ['search_projects', 'get_project', 'validate_rpps']);
  assert.deepEqual(names(one('ios.create\nsearch-content\nns:tool')), ['ios.create', 'search-content', 'ns:tool']);
  assert.deepEqual(names(one('a_tool\tDoes a')), ['a_tool Does a'], 'a tab never glues two words together');
  assert.deepEqual(names(one('Search the web, then answer')), ['Search the web, then answer'], 'a sentence is not a list of names');
  // Without a separator nothing tells where a name ends, so we do not guess. The reviewer sees it instead.
  assert.deepEqual(names(one(ELEVEN.join(''))), [ELEVEN.join('')]);
  for (const nothing of [undefined, null, 5, '', ' \n\t ']) assert.deepEqual(one(nothing), []);
  assert.equal(names(parseToolLines('abc\ndef', 5)).join(), 'abc,d');

  for (const good of [...ELEVEN, 'a'.repeat(64)]) assert.equal(isPlainToolName(good), true, good);
  for (const odd of ['', ELEVEN.join(''), 'prepare document', 'search_posts(query)', 'a'.repeat(65)]) assert.equal(isPlainToolName(odd), false, odd);
  const { findings, highCount } = scanListingText({ tools: [{ name: ELEVEN.join('') }, { name: 'fine' }] });
  assert.equal(highCount, 0);
  assert.deepEqual(findings.filter((f) => f.id === 'tool-name-format').map((f) => f.title), ['1 tool name may be several names, or a name with its description']);
  assert.equal(scanListingText({ tools: ELEVEN.map((name) => ({ name })) }).findings.length, 0);
}

function testEdits() {
  const listing = getAllMcpServers().find((server) => server.source === 'manual' && server.tools?.length > 1 && !oddToolNames(server.tools).length);
  // Stops before anything is saved
  assert.throws(() => updateCatalogServer(listing.slug, {
    serverName: listing.name, slug: listing.slug, description: listing.description, category: listing.category, transport: listing.transport,
    mcpEndpoint: listing.mcp_endpoint, tools: [{ name: ELEVEN.join(''), description: '' }],
  }), /does not look like one tool name/);

  // Opening a listing in an edit form and saving it changes no tool, also when a description has several lines
  const listings = getAllMcpServers().filter((server) => server.tools?.length);
  assert.ok(listings.some((server) => server.tools.some((tool) => /\n/.test(tool.description))));
  for (const server of listings) {
    const text = toolsToText(server.tools);
    assert.equal(toolsFromForm(text, server.tools), server.tools, server.slug);
    assert.equal(text.split('\n').length, server.tools.length, `${server.slug}: one line for each tool`);
    // And when one line is added, the others keep their names
    const known = new Set(oddToolNames(server.tools));
    const more = toolsFromForm(`${text}\nnew_tool: Does more`, server.tools);
    if (!known.size) assert.deepEqual(names(more), [...names(server.tools), 'new_tool'], server.slug);
  }

  // Both forms read the text with the shared file, not with a copy of their own
  for (const file of ['public/admin.html', 'public/js/mcp-edit-listing.js']) {
    const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    assert.match(source, /McpToolText/, file);
    assert.doesNotMatch(source, /function (parseToolsText|toolsToText)/, file);
  }
  assert.match(fs.readFileSync(path.join(__dirname, '../public/admin.html'), 'utf8'), /src="\/js\/mcp-tool-text\.js"/);
  assert.match(fs.readFileSync(path.join(__dirname, '../views/mcp-edit-listing.ejs'), 'utf8'), /mcp-tool-text\.js[^]*mcp-edit-listing\.js/);
}

/** The repair of 29 Dec 2026, docs/server-page/tool-list-repair.md */
function testStoredLists() {
  const { servers } = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/mcp-servers-manual.json'), 'utf8'));
  for (const server of servers) {
    assert.deepEqual(oddToolNames(server.tools), [], `${server.slug}: every tool has a plain name`);
    assert.equal(new Set(names(server.tools || [])).size, (server.tools || []).length, `${server.slug}: no tool twice`);
  }
  const shown = findMcpServerBySlug('reactive-resume');
  assert.equal(shown.tools.length, 44);
  assert.equal(shown.quality.tools_source, 'catalog', 'read from the docs, not from the server');

  // No source names these tools. The listing stays open for other edits, and a listing with tools cannot lose them all.
  const without = findMcpServerBySlug('arvow');
  assert.deepEqual(without.tools, []);
  assert.equal(catalogServerToEditPayload(without).toolsOptional, true);
  const row = (server) => ({ name: server.name, slug: server.slug, description: server.description, category: server.category, tools: [] });
  validateManualServer(row(without), without);
  assert.throws(() => validateManualServer(row(shown), shown), /At least one tool/);
  assert.throws(() => validateManualServer(row(without)), /At least one tool/);
}

function testLaterProbe() {
  const { mergeHandshakeEntry, rememberHandshake } = require('../services/mcpHandshakeOverlay');
  const server = { slug: 'later-probe', transport: 'http', mcp_endpoint: 'https://later-probe.example/mcp', tools: [{ name: 'a' }] };
  rememberHandshake({ url: server.mcp_endpoint, slug: server.slug, liveStatus: 'live_ok', probedAt: new Date().toISOString() });
  const entry = mergeHandshakeEntry(server, { status: 'unchanged', endpoint_status: 'unreachable', validation_method: 'live_failed+smithery_fallback', validated_at: '2026-01-01T00:00:00Z' });
  assert.equal(entry.endpoint_status, 'ok', 'the probe was used');
  assert.notEqual(computeQualitySignals(server, entry).tools_source, 'live', 'a probe from a page view does not confirm the tools');
}

async function testEmptyAnswer() {
  const answer = (tools) => validateServer({ slug: 'x', source: 'discovered', transport: 'http', mcp_endpoint: 'https://example.com/mcp', tools: [{ name: 'old_tool', description: 'Old' }] },
    { fetchLiveMcpTools: async () => ({ status: tools.length ? 'ok' : 'ok_empty', tools }) });
  const label = async (tools) => {
    const result = await answer(tools);
    return computeQualitySignals({ slug: 'x', transport: 'http', tools: [{ name: 'old_tool' }] }, { status: result.status, endpoint_status: result.endpointStatus, validation_method: result.validationMethod }).tools_source;
  };
  assert.equal(await label([]), 'catalog', 'an empty answer keeps the old tools, so they are not live');
  assert.equal(await label([{ name: 'old_tool', description: 'Old' }]), 'live');
}

function testToolSource() {
  const tools = [{ name: 'a', description: 'Does a' }];
  const source = (entry, server = {}) => computeQualitySignals({ slug: 'x', transport: 'http', mcp_endpoint: 'https://example.com/mcp', tools, ...server }, entry);
  const checked = (endpoint_status, status, validation_method = 'live_mcp') => ({ endpoint_status, status, validation_method });

  assert.equal(source(checked('ok', 'unchanged')).tools_source, 'live');
  assert.equal(source(checked('ok', 'tools_changed')).tools_source, 'live');
  for (const [entry, server] of [
    [checked('ok', undefined)], [checked('auth_required', 'auth_required_kept')], [checked('unreachable', 'live_failed_kept')], [checked('inconclusive', 'live_failed_kept')],
    [checked('ok', 'handshake_ok'), { source: 'manual' }], [checked('auth_required', 'auth_required_kept'), { source: 'manual' }],
    [checked('auth_required', 'auth_required_kept', 'live_mcp+smithery_fallback')], [null],
    [checked('auth_required', 'unchanged', 'live_mcp+smithery_fallback'), { source: 'manual' }],
  ]) {
    const quality = source(entry, server);
    assert.equal(quality.tools_source, 'catalog', JSON.stringify(entry));
    assert.doesNotMatch(quality.tools_source_label, /live/i);
  }
  assert.equal(source(checked('auth_required', 'unchanged', 'live_mcp+smithery_fallback')).tools_source, 'registry');
  assert.equal(source(checked('ok', 'unchanged'), { tools: [] }).tools_source, 'none');

  // A truthful label must not move a listing in the results (docs/decisions/0005)
  const kept = source(checked('auth_required', 'auth_required_kept'));
  assert.equal(qualityRankBoost(kept), qualityRankBoost({ ...kept, tools_source: 'live' }));
}

async function testPage() {
  await recipes.initializeRecipeTables(await getDatabase());
  const app = express();
  app.use((req, res, next) => { res.locals.cspNonce = 'n'; next(); });
  initializeStaticService(app);
  app.use((err, req, res, _next) => { res.status(500).send(err.stack); });
  const server = await new Promise((resolve) => { const it = app.listen(0, '127.0.0.1', () => resolve(it)); });
  // As a search engine, so the page does not probe the server it lists
  const get = async (slug) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/mcp/${slug}`, { headers: { 'user-agent': 'Googlebot' } });
    assert.equal(res.status, 200, slug);
    return res.text();
  };

  const signIn = await get('reactive-resume');
  assert.doesNotMatch(signIn, /Auth gate/);
  assert.match(signIn, /<dt>Sign-in<\/dt>\s*<dd>Required<\/dd>/);
  assert.doesNotMatch(signIn, /tools\/list \(live\)|Read live from the server/);
  assert.match(signIn, /Tool source: From the listing/);

  // One answer about the publisher, whatever the import mark says
  const all = getAllMcpServers();
  const pick = (test) => all.find((listing) => test(listing, getSurface('mcp', listing.slug, listing)));
  const cases = {
    'marked, not confirmed': pick((l, s) => l.official && s && !s.published_by.official && s.vendor_domain),
    'marked and confirmed': pick((l, s) => l.official && s?.published_by.official),
    'confirmed, not marked': pick((l, s) => !l.official && s?.published_by.official),
  };
  for (const [name, listing] of Object.entries(cases)) {
    assert.ok(listing, name);
    const html = await get(listing.slug);
    const { label, official } = getSurface('mcp', listing.slug, listing).published_by;
    const pills = [...html.matchAll(/mcp-pill--official">([^<]*)</g)].map((match) => match[1]);
    assert.deepEqual(pills.length, official ? 1 : 0, `${name}: ${listing.slug}`);
    if (official) assert.match(label, /^Published by /);
    assert.doesNotMatch(html, />Official</);
  }

  // What we count: each action once per control, with the listing and the place
  for (const event of ['connect_copy', 'badge_copy', 'claim_click', 'promote_click', 'github_click', 'docs_click']) assert.match(signIn, new RegExp(`data-track="${event}"`), event);
  assert.match(signIn, /<main[^>]*data-listing="reactive-resume"/);
  for (const [button] of signIn.matchAll(/<button[^>]*data-copy-install[^>]*>/g)) assert.match(button, /data-track="(connect|badge)_copy"/, button);
  server.close();
}

(async () => {
  testToolLists();
  testEdits();
  testToolSource();
  await testEmptyAnswer();
  testLaterProbe();
  testStoredLists();
  await testPage();
  fs.rmSync(process.env.DB_PATH, { force: true });
  console.log('MCP server page tests passed');
  process.exit(0);
})().catch((err) => { console.error(err); process.exit(1); });
