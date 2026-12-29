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
const { buildInstallSnippets } = require('../services/mcpInstallSnippets');
const { buildServerPageView } = require('../services/mcpServerPageView');
const { publicLabel } = require('../services/submitFlow/labels');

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

/** The words for every state, without a page around them. */
function testView() {
  const base = { slug: 'x', name: 'X', transport: 'http', mcp_endpoint: 'https://mcp.example.com/mcp', tools: [] };
  const view = (server, more = {}) => {
    const row = { ...base, ...server };
    return buildServerPageView({ server: row, installSnippets: buildInstallSnippets(row), now: Date.parse('2026-12-30T12:00:00Z'), ...more });
  };
  const fact = (rows, label) => rows.find((row) => row.label === label)?.value;
  const at = '2026-12-29T08:30:00.000Z';
  const checked = (live_status) => view({ quality: { live_status, probed_at: at } });

  for (const [status, label, date] of [['live_ok', 'Working', '29 Dec 2026'], ['auth_required', 'Sign-in needed', '29 Dec 2026'], ['unreachable', 'Not responding', '29 Dec 2026'], ['not_probed', 'Not checked', '']]) {
    assert.deepEqual([checked(status).status.label, checked(status).status.checked], [label, date], status);
  }
  assert.equal(fact(checked('not_probed').statusRows, 'Result'), 'No clear answer');
  assert.equal(fact(checked('not_probed').statusRows, 'Last try'), '29 Dec 2026, 08:30 UTC');
  assert.equal(fact(view({}).statusRows, 'Result'), 'Not checked yet');
  assert.equal(view({ quality: { live_status: 'something new', probed_at: 'no date' } }).status.label, 'Not checked');

  // The newest check wins, and the sign-in fact follows the same check
  const later = view({ quality: { live_status: 'live_ok', probed_at: at } }, { latestCheck: { status: 'auth_required', checkedAt: '2026-12-30T08:30:00.000Z' } });
  assert.deepEqual([later.status.label, later.status.checked, fact(later.side, 'Sign-in')], ['Sign-in needed', '30 Dec 2026', 'Required']);
  const older = view({ quality: { live_status: 'live_ok', probed_at: at } }, { latestCheck: { status: 'unreachable', checkedAt: '2026-12-01T00:00:00.000Z' } });
  assert.equal(older.status.label, 'Working');

  // A newer try without a clear answer does not hide it, and after two days it is no longer the status
  const unclear = view({ quality: { live_status: 'not_probed', probed_at: '2026-12-30T00:00:00Z' } }, { latestCheck: { status: 'live_ok', checkedAt: at } });
  assert.equal(unclear.status.label, 'Working');
  const stale = view({ quality: { live_status: 'live_ok', probed_at: '2026-12-01T00:00:00Z' } }).status;
  assert.deepEqual([stale.key, stale.label, stale.checked], ['unknown', 'Not checked recently', '1 Dec 2026']);

  const claude = view({}).connect.clients[0];
  assert.deepEqual([claude.id, claude.code, claude.copyLabel], ['claude', base.mcp_endpoint, 'Copy address']);
  assert.ok(claude.steps.includes('Paste the address below') && !claude.steps.some((step) => step.includes('https://')));
  assert.deepEqual(view({}).connect.clients.map((client) => client.id), ['claude', 'chatgpt', 'cursor', 'vscode']);
  assert.deepEqual(view({}).connect.more.map((client) => client.id), ['claude-code', 'acp']);

  const local = view({ transport: 'stdio', mcp_endpoint: undefined, install_command: 'npx -y @x/y', quality: { live_status: 'local_unprobed' } });
  assert.equal(local.connect.command, 'npx -y @x/y');
  assert.deepEqual(local.connect.clients.map((client) => client.id), ['cursor', 'vscode']);
  assert.deepEqual(local.connect.more.map((client) => client.id), ['acp'], 'the command is not there twice');
  assert.deepEqual([fact(local.side, 'Runs'), fact(local.side, 'Sign-in'), fact(local.side, 'Domain')], ['On your computer', undefined, undefined]);
  assert.equal(local.checkAgain, '');

  const verification = { transport: 'stdio, HTTPS', latency_ms: 52, history: [] };
  assert.equal(fact(view({ transport: 'stdio', mcp_endpoint: undefined, install_command: 'npx x' }, { verification }).statusRows, 'Connection'), undefined);
  const down = view({ quality: { live_status: 'unreachable', probed_at: at } }, { verification: { ...verification, transport: 'http, HTTPS' } }).statusRows;
  assert.deepEqual([fact(down, 'Result'), fact(down, 'Response time'), fact(down, 'Connection')], ['No working answer', undefined, 'HTTPS']);
  assert.equal(fact(view({ mcp_endpoint: undefined, install_command: 'claude mcp add x http://127.0.0.1:1/mcp' }).side, 'Runs'), 'On your computer');

  const own = view({ mcp_endpoint: 'https://{shop}.example.com/mcp' });
  assert.deepEqual([own.connect.clients, fact(own.side, 'Runs')], [[], 'Remote']);
  assert.match(own.connect.note, /own address: https:\/\/\{shop\}/);
  assert.equal(fact(view({ transport: 'unknown', mcp_endpoint: undefined }).side, 'Runs'), undefined, 'nothing is said that the listing does not say');

  const many = (count) => view({ tools: Array.from({ length: count }, (_, i) => ({ name: `tool_${i}` })) }).tools;
  assert.deepEqual([many(1).count, many(1).more, many(4).more, many(5).first.length, many(5).more], ['1 tool', false, false, 4, true]);
  assert.match(fact(view({}).statusRows, 'Tool list'), /^None yet/);

  // What the vendor block said about this listing, and its link to the rest
  const surfaces = (current) => ({ domain: 'example.com', href: '/vendors/example.com', total: 2, mcp: [{ current: true, ...current }], webmcp: [] });
  const related = view({}, { relatedSurfaces: surfaces({ evidence_level: 'verified' }) });
  assert.deepEqual([fact(related.statusRows, 'Evidence'), fact(related.side, 'Same vendor')], ['Verified', 'All 2 listings']);
  assert.equal(fact(view({ quality: { badges: [{ key: 'large_tool_surface', label: 'Large tool surface' }] } }).statusRows, 'Number of tools'), 'Large tool surface');
  const label = publicLabel({ label: 'live_tested', at });
  const submitted = view({}, { listingLabel: label }).statusRows.find((row) => row.label === 'Check when it was submitted');
  assert.deepEqual([submitted.value, submitted.note], ['Live tested, 29 Dec 2026', label.help]);
  assert.deepEqual(view({}, { verification: { history: [{ at, status: 'ok', latency_ms: 5 }, { at, status: 'error', latency_ms: 0 }] } }).history.map((row) => row.text),
    ['29 Dec 2026, 08:30 UTC · working · 5 ms', '29 Dec 2026, 08:30 UTC · no working answer']);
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

  const all = getAllMcpServers();
  const text = (html) => html.replace(/<script[^]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const facts = (html) => [...html.matchAll(/<dt>([^<]*)<\/dt>\s*<dd>([^]*?)<\/dd>/g)].map(([, label, value]) => [label, text(value).trim()]);

  const signIn = await get('reactive-resume');
  assert.doesNotMatch(signIn, /Auth gate|tools\/list \(live\)|Read live from the server/);
  assert.match(signIn, /sp-pill--(sign-in">Sign-in needed|unknown">Not checked recently)</);
  assert.deepEqual(facts(signIn).filter(([label]) => ['Sign-in', 'Tool list'].includes(label)).sort(), [['Sign-in', 'Required'], ['Tool list', 'From the listing, not confirmed by our latest check']]);

  // Search engines: the same head as before, and the text of all three tabs
  const listing = findMcpServerBySlug('reactive-resume');
  assert.match(signIn, /<title>Reactive Resume — MCP Server Directory - Influzer\.ai<\/title>/);
  assert.match(signIn, /<link rel="canonical" href="https:\/\/www\.influzer\.ai\/mcp\/reactive-resume" \/>/);
  const jsonLd = JSON.parse(signIn.match(/<script[^>]*ld\+json">([^]*?)<\/script>/)[1]);
  assert.deepEqual(Object.keys(jsonLd), ['@context', '@type', 'name', 'description', 'applicationCategory', 'operatingSystem', 'url', 'featureList']);
  assert.deepEqual(jsonLd.featureList, names(listing.tools).slice(0, 12));
  for (const { name } of listing.tools) assert.ok(signIn.includes(`<code>${name}</code>`), name);
  assert.match(signIn, /Latest check/);
  assert.match(signIn, /href="\/vendors\/rxresu\.me"/);
  assert.match(signIn, new RegExp(`href="/mcp/all\\?category=${encodeURIComponent(listing.category)}"`));
  assert.equal([...signIn.slice(signIn.indexOf('Related servers')).matchAll(/<a class="sp-strong" href="\/mcp\//g)].length, 4);

  // One answer about the publisher, whatever the import mark says
  const pick = (test) => all.find((row) => test(row, getSurface('mcp', row.slug, row)));
  const cases = {
    'marked, not confirmed': pick((l, s) => l.official && s && !s.published_by.name && s.vendor_domain),
    'marked and confirmed': pick((l, s) => l.official && s?.published_by.official),
    'confirmed, not marked': pick((l, s) => !l.official && s?.published_by.official),
  };
  for (const [name, row] of Object.entries(cases)) {
    assert.ok(row, name);
    const html = await get(row.slug);
    const { name: publisher, official } = getSurface('mcp', row.slug, row).published_by;
    assert.deepEqual(facts(html).filter(([label]) => label === 'Publisher'), [['Publisher', official ? publisher : 'Not confirmed']], `${name}: ${row.slug}`);
    assert.doesNotMatch(html, />Official</);
  }

  // Every kind of listing: no empty section, no fact twice, one solid button, and no id twice
  const live = (status) => (row) => row.quality?.live_status === status;
  const kinds = {
    working: all.find(live('live_ok')),
    'needs sign-in': all.find(live('auth_required')),
    'not responding': all.find(live('unreachable')),
    'not checked': all.find(live('not_probed')),
    'local with a command': all.find((row) => row.transport === 'stdio' && row.install_command && !row.mcp_endpoint),
    'local without a command': all.find((row) => row.transport === 'stdio' && !row.install_command),
    'own address for each customer': all.find((row) => /[{<]/.test(row.mcp_endpoint_template || row.mcp_endpoint || '')),
    'no tools': all.find((row) => !row.tools?.length),
    'one tool': all.find((row) => row.tools?.length === 1),
    'most tools': [...all].sort((a, b) => (b.tools?.length || 0) - (a.tools?.length || 0))[0],
    'without tool descriptions': all.find((row) => row.tools?.length > 1 && !row.tools.some((tool) => tool.description)),
    'no GitHub link': all.find((row) => !row.github_url),
    'no Docs link': all.find((row) => !row.docs_url),
    'no WebMCP site': all.find((row) => !getSurface('mcp', row.slug, row)?.vendor_domain),
    claimed: all.find((row) => row.owner_user_id),
    'with pricing': all.find((row) => row.pricing),
  };
  for (const [kind, row] of Object.entries(kinds)) {
    assert.ok(row, kind);
    const where = `${kind} (${row.slug})`;
    const html = await get(row.slug);
    const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
    for (const [, inner] of main.matchAll(/<(?:ul|ol|dl)[^>]*>([^]*?)<\/(?:ul|ol|dl)>/g)) assert.ok(text(inner).trim(), `${where}: empty list`);
    for (const [, inner] of main.matchAll(/<h2[^>]*>([^]*?)<\/h2>\s*<\/section>/g)) assert.fail(`${where}: nothing under ${inner}`);
    const labels = facts(main).map(([label]) => label);
    assert.deepEqual(labels, [...new Set(labels)], `${where}: a fact twice`);
    for (const [label, value] of facts(main)) assert.ok(value && !/undefined|null|NaN/.test(value), `${where}: ${label} is "${value}"`);
    const ids = [...html.matchAll(/\sid="([^"]*)"/g)].map((match) => match[1]);
    assert.deepEqual(ids, [...new Set(ids)], `${where}: an id twice`);
    for (const [, id] of main.matchAll(/(?:href="#|aria-controls="|aria-labelledby=")([^"]+)"/g)) assert.ok(ids.includes(id), `${where}: nothing has the id ${id}`);
    assert.equal(main.split('class="sp-connect"').length, 2, `${where}: one solid button`);
    assert.equal(/role="tab" id="tab-tools"/.test(main), Boolean(row.tools?.length), `${where}: tools tab`);
    assert.equal(/Also on WebMCP/.test(main), /href="\/webmcp\/sites\//.test(main), where);
    assert.equal(/data-track="claim_click"/.test(main), !row.owner_user_id, `${where}: claim`);
    assert.equal(/data-track="github_click"/.test(main), Boolean(row.github_url), `${where}: GitHub`);
    assert.doesNotMatch(main, /No published recipes|Recipes using this server/, where);
    if (row.transport === 'stdio' && row.install_command) assert.doesNotMatch(main, /Copy address/, where);
  }
  assert.match(await get(kinds['without tool descriptions'].slug), /has no tool descriptions/);

  // Sponsored content is labelled, and nobody else gets the label
  const ejs = require('ejs');
  const render = (more) => ejs.renderFile(path.join(__dirname, '../views/mcp-server.ejs'), {
    server: listing, installSnippets: buildInstallSnippets(listing), view: buildServerPageView({ server: listing, installSnippets: buildInstallSnippets(listing) }),
    trust: null, sponsored: false, showPromoteCta: false, promoteOffer: null, relatedServers: [], serverRecipes: [], discoveryPromo: null, codeMode: null,
    relatedSurfaces: null, assetVersion: '1', cspNonce: 'n', navPath: '/mcp/x', ...more,
  });
  assert.match(await render({ sponsored: true }), />Sponsored<\/span>/);
  assert.doesNotMatch(signIn, />Sponsored<\/span>/);
  const recipe = { slug: 'r', revision: { title: 'A <b>recipe</b>', use_case: 'Research' }, author: null };
  assert.match(await render({ serverRecipes: [recipe] }), /Recipes using this server[^]*A &lt;b&gt;recipe/);
  assert.match(await render({ showPromoteCta: true, promoteOffer: { sold_out: true, product: { price_usd: 1 } } }), /Join the sponsor waitlist/);

  // What we count: each action once per control, with the listing and the place
  const counted = await render({ showPromoteCta: true, promoteOffer: { product: { price_usd: 249 } } });
  for (const event of ['connect_open', 'connect_copy', 'badge_copy', 'claim_click', 'promote_click', 'github_click', 'docs_click']) assert.match(counted, new RegExp(`data-track="${event}"`), event);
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
  testView();
  await testPage();
  fs.rmSync(process.env.DB_PATH, { force: true });
  console.log('MCP server page tests passed');
  process.exit(0);
})().catch((err) => { console.error(err); process.exit(1); });
