#!/usr/bin/env node
'use strict';

/** What pages, API and MCP tools show of the trust data: on, off, missing, too old, and hostile text. */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ejs = require('ejs');

process.env.MCP_TRUST_LAYER = '0';
const rules = require('../config/mcp-trust-rules');
const view = require('../services/mcpTrustView');
const directory = require('../services/mcpDirectoryService');
const tools = require('../services/mcpDiscoveryTools');
const allowlist = require('../services/mcpAllowlistService');
const query = require('../public/js/mcp-directory-query');
const { searchDirectory } = require('../services/mcpSearchService');
const { renderResultRows } = require('../public/js/mcp-cards');
const { openIntelDb } = require('../services/mcpRegistry/db');
const { runTrust, newProblems } = require('../services/mcpTrust/worker');
const { ServiceError } = require('../services/mcpTrust/http');

const DAY = 86400000;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-trust-view-'));
const file = path.join(tmp, 'snapshot.json');
const HOSTILE = '<img src=x onerror=alert(1)> | [x](javascript:alert(1))';

const verdict = (tier, { provenance = 'official_vendor', knownBy = 'domain', status = 'ok', flags = [], needs = [], ...rest } = {}) => ({
  tier,
  provenance,
  trust_reasons: [{ id: 'reachable', text: 'Answered on 2026-12-27' }],
  risk_flags: flags.map(([id, text = id]) => ({ id, level: rules.flags[id], text })),
  unmet_needs: needs,
  facts: {
    auth: 'oauth', transport: 'streamable-http', publisher: { name: 'acme.com', known_by: knownBy }, license: 'MIT',
    health: status && { status, last_healthy_at: '2026-12-27T00:00:00Z' }, repository: null,
    registry: { name: 'com.acme/x', version: '1.0.0', status: 'active' },
  },
  ...rest,
});

/** The same format as writeSnapshot in the worker, which the last test checks. */
function write(servers, at = Date.now()) {
  const lines = Object.entries(servers).map(([slug, v]) => `${JSON.stringify(slug)}:${JSON.stringify(v)}`);
  fs.writeFileSync(`${file}.new`, `{"generated_at":"${new Date(at).toISOString()}","rules_version":1,"servers":{\n${lines.join(',\n')}\n}}\n`);
  fs.renameSync(`${file}.new`, file);
  view.useSnapshot(file);
}
const on = () => { process.env.MCP_TRUST_LAYER = '1'; };
const off = () => { process.env.MCP_TRUST_LAYER = '0'; };
const server = (slug) => directory.findMcpServerBySlug(slug);

const DATA = {
  stripe: verdict('business_ready', { knownBy: 'vendor_address' }),
  linear: verdict('production_verified', { needs: [{ id: 'login_known', tier: 'business_ready', known: false }] }),
  notion: verdict('community_active', { provenance: 'verified_community', knownBy: 'github' }),
  slack: verdict('unverified', { status: 'unknown', provenance: 'third_party_unverified', knownBy: 'no_registry_record' }),
  zoom: verdict('caution', {
    status: 'unreachable',
    flags: [['keeps_failing', `No answer ${HOSTILE}`], ['login_unknown']],
    new_problem: { since: '2026-12-20T00:00:00Z', flags: ['keeps_failing'], tier_before: 'production_verified' },
  }),
};

const tests = {
  async 'off: every answer is the same as without a snapshot'() {
    const answers = async () => JSON.stringify([
      directory.searchMcpServers({ q: 'stripe', scope: 'all' }), directory.getMcpCatalogPayload('top').servers,
      { ...allowlist.buildAllowlistPack({ pack: 'sales' }), generated_at: '' }, allowlist.formatAllowlistCsv(allowlist.buildAllowlistPack({})),
      tools.searchMcpServers({ query: 'stripe' }), tools.getMcpServer({ slug: 'zoom' }), tools.toolDefinitions(),
    ]);
    off();
    view.useSnapshot(path.join(tmp, 'none.json'));
    const before = await answers();
    write(DATA);
    assert.equal(await answers(), before);
    assert.ok(!before.includes('"trust"'));
    assert.equal(tools.toolDefinitions(), tools.TOOL_DEFINITIONS);
    assert.equal(view.trustMethodology(), null);
    // On, and there is no file: the answers stay the same too.
    on();
    view.useSnapshot(path.join(tmp, 'none.json'));
    const { trustDetail, trustBrief, trustAlert, isAvailable } = view;
    assert.deepEqual([isAvailable(), trustBrief(server('zoom')), trustDetail(server('zoom')), trustAlert(server('zoom'))], [false, null, null, null]);
    assert.ok(!JSON.stringify(directory.getMcpCatalogPayload('top')).includes('"trust"'));
  },

  async 'one listing'() {
    on();
    write(DATA);
    const stripe = view.trustDetail(server('stripe'));
    assert.deepEqual([stripe.tier_label, stripe.provenance_label, stripe.works_now], ['Business ready', 'Published by acme.com', true]);
    assert.equal(stripe.registry_url, 'https://registry.modelcontextprotocol.io/v0.1/servers/com.acme%2Fx/versions/latest');
    assert.match(stripe.note, /not a safety promise/);
    const linear = view.trustDetail(server('linear'));
    assert.equal(linear.provenance_label, 'Published by acme.com', 'the name of the publisher, not "the vendor"');
    assert.deepEqual(linear.missing_for_next_tier.map((n) => [n.text, n.tier_label]), [['Login method known', 'Business ready']]);
    assert.equal(view.trustDetail(server('zoom')).new_problem.text, 'New problem, first seen on 2026-12-20. Tier before: Production verified');
    assert.equal(view.trustSummary(server('slack')).works_now, null, 'not known is not "does not work"');
    assert.equal(view.trustDetail({ slug: '__proto__' }), null);
    assert.equal(view.trustDetail(null), null);
    const packaged = verdict('community_active', { status: null });
    packaged.trust_reasons = [{ id: 'package_exists', text: 'x' }];
    write({ a: packaged, b: { ...packaged, trust_reasons: [], risk_flags: [{ id: 'package_not_found', level: 'blocking', text: 'x' }] } });
    assert.deepEqual([view.trustBrief({ slug: 'a' }).works, view.trustBrief({ slug: 'b' }).works], [null, false], 'a package that exists did not answer anything');
    write({ a: { ...packaged, risk_flags: [{ id: 'package_not_found', level: 'blocking', text: 'x' }] } });
    assert.equal(view.trustBrief({ slug: 'a' }).works, null, 'one of two packages exists');
  },

  async 'too old, broken and new files'() {
    on();
    write(DATA, Date.now() - (rules.display.snapshotMaxAgeDays * DAY + 1000));
    assert.equal(view.isAvailable(), false, 'a worker that stopped is not shown as fresh');
    write(DATA);
    assert.equal(view.isAvailable(), true);
    // The next file is broken: the last good one stays. Then a good one replaces it.
    const { now } = Date;
    const { error } = console;
    try {
      let later = now() + 61000;
      Date.now = () => later;
      console.error = () => {};
      fs.writeFileSync(`${file}.new`, '{"generated_at":"2026');
      fs.renameSync(`${file}.new`, file);
      assert.equal(view.trustSummary(server('stripe')).tier, 'business_ready');
      const next = JSON.stringify({ stripe: verdict('caution', { flags: [['registry_deleted']] }) }).slice(1, -1);
      fs.writeFileSync(`${file}.new`, `{"generated_at":"${new Date(later).toISOString()}","rules_version":1,"servers":{\n${next}\n}}\n`);
      fs.renameSync(`${file}.new`, file);
      later += 61000;
      assert.equal(view.trustSummary(server('stripe')).tier, 'caution');
      assert.equal(view.trustSummary(server('linear')), null);
      fs.rmSync(file);
      later += 61000;
      assert.equal(view.isAvailable(), false);
    } finally {
      Date.now = now;
      console.error = error;
    }
  },

  async 'a problem that turns into another one keeps its start'() {
    on();
    const db = await openIntelDb(':memory:');
    const base = Date.now() - 6 * DAY;
    const listing = { slug: 'zoom', listing: { slug: 'zoom' }, record: null, provenance: { class: 'official_vendor', basis: 'vendor_address', publisher: 'zoom.us', borrowedName: null },
      endpoint: 'https://mcp.zoom.us', packages: [], repo: null, declaredAuth: 'oauth', transport: 'streamable-http' };
    const samples = Array.from({ length: 14 }, (_, i) => ({ at: new Date(base - (14 - i) * DAY).toISOString(), status: 'ok' }));
    const day = async (n, status) => {
      samples.push({ at: new Date(base + n * DAY).toISOString(), status });
      await runTrust(db, { subjects: [listing], kinds: [], dailySamples: () => samples, snapshotPath: file, now: () => base + n * DAY });
      view.useSnapshot(file);
      return view.trustDetail(server('zoom'));
    };
    for (const n of [0, 1, 2]) assert.equal((await day(n, 'ok')).new_problem, null);
    await day(3, 'unreachable');
    await day(4, 'unreachable');
    const last = await day(5, 'unreachable');
    assert.ok(last.risk_flags.some((flag) => flag.id === 'keeps_failing'));
    assert.deepEqual([last.new_problem.since, last.new_problem.tier_before], [new Date(base + 3 * DAY).toISOString(), 'production_verified']);
    await db.close();
  },

  async 'when a problem started'() {
    const at = (day) => new Date(Date.parse('2026-12-01T00:00:00Z') + day * DAY).toISOString();
    // [day, flags added, flags removed, tier before, rules changed]
    const since = async (now, open, events) => {
      const db = await openIntelDb(':memory:');
      for (const [day, added, removed, from = 'production_verified', changed = 0] of events) {
        await db.run('INSERT INTO trust_events (slug, at, from_tier, to_tier, flags_added, flags_removed, rules_changed) VALUES (?, ?, ?, ?, ?, ?, ?)',
          ['zoom', at(day), from, 'caution', JSON.stringify(added), JSON.stringify(removed), changed]);
      }
      const found = (await newProblems(db, new Map([['zoom', verdict('caution', { flags: open.map((id) => [id]) })]]), rules, Date.parse(at(now)))).get('zoom');
      await db.close();
      return found ? [found.since, found.tier_before] : null;
    };
    const vuln = 'serious_vulnerability';
    assert.deepEqual(await since(21, [vuln], [[1, ['certificate_ending'], []], [20, [vuln], ['certificate_ending'], 'unverified']]), [at(20), 'unverified'], 'another problem has its own date');
    assert.equal(await since(41, [vuln], [[0, [vuln], []], [40, [], [vuln]], [41, [vuln], [], 'unverified']]), null, 'known before a gap in our data');
    assert.equal(await since(41, [vuln], [[40, [], [vuln]], [41, [vuln], []]]), null, 'known before the first event');
    assert.deepEqual(await since(30, ['keeps_failing'], [[1, ['not_reachable'], []], [3, ['keeps_failing'], ['not_reachable'], 'unverified']]), [at(1), 'production_verified']);
    assert.equal(await since(32, ['keeps_failing'], [[1, ['not_reachable'], []], [3, ['keeps_failing'], ['not_reachable'], 'unverified']]), null, 'the date does not move');
    assert.deepEqual(await since(50, ['not_reachable'], [[1, ['not_reachable'], []], [2, [], ['not_reachable']], [49, ['not_reachable'], []]]), [at(49), 'production_verified'], 'a second outage');
    assert.equal(await since(5, [vuln], [[4, [vuln], [], 'production_verified', 1]]), null, 'found by new rules');
  },

  async 'somebody writes into the file'() {
    on();
    write(DATA);
    assert.equal(view.trustSummary(server('zoom')).tier, 'caution');
    const { linear, ...rest } = DATA;
    const lines = Object.entries({ zoom: DATA.stripe, ...rest, linear }).map(([slug, v]) => `${JSON.stringify(slug)}:${JSON.stringify(v)}`);
    fs.writeFileSync(file, `{"generated_at":"${new Date().toISOString()}","rules_version":1,"servers":{\n${lines.join(',\n')}\n}}\n`);
    for (const slug of ['stripe', 'zoom', 'linear', 'notion']) view.trustSummary(server(slug));
    assert.equal(view.trustSummary(server('linear')).tier, 'production_verified', 'loaded again, without an exception');
    const { error } = console;
    console.error = () => {};
    fs.writeFileSync(file, 'x'.repeat(5000));
    for (const slug of ['stripe', 'zoom']) assert.equal(view.trustDetail(server(slug)), null);
    console.error = error;
    assert.equal(view.isAvailable(), false);
  },

  async 'pages escape what publishers write'() {
    on();
    write(DATA);
    const render = (name, data) => ejs.renderFile(path.join(__dirname, '../views', name), data);
    const panel = await render('partials/mcp-trust-panel.ejs', { trust: view.trustDetail(server('zoom')) });
    assert.ok(!panel.includes('<img') && panel.includes('&lt;img'));
    assert.match(panel, /New problem, first seen on 2026-12-20/);
    assert.match(panel, /not a safety promise/);
    assert.match(await render('partials/mcp-trust-panel.ejs', { trust: view.trustDetail(server('linear')) }), /Missing for Business ready/);
    const pack = allowlist.buildAllowlistPack({ pack: 'sales' });
    const markdown = allowlist.formatAllowlistMarkdown(pack);
    assert.ok(!/(^|[^\\])<img/.test(markdown) && markdown.includes('\\<img') && !markdown.includes('[x](javascript'));
  },

  async 'directory filters and sort'() {
    assert.deepEqual(query.TRUST_TIERS, view.TIERS.map((tier) => tier.id), 'the browser has the same tiers as the rules');
    on();
    write(DATA);
    const all = directory.getMcpCatalogPayload('all', { toolsOnly: false }).servers;
    assert.deepEqual(all.find((s) => s.slug === 'zoom').trust, { tier: 'caution', provenance: 'official_vendor', login: 'oauth', works: false });
    const pick = (filters) => query.applyDirectoryQuery(all, filters).servers.map((s) => s.slug).sort();
    assert.deepEqual(pick({ tier: 'production_verified' }), ['linear', 'stripe'], 'or better');
    assert.deepEqual(pick({ tier: 'community_active' }), ['linear', 'notion', 'stripe']);
    assert.deepEqual(pick({ tier: 'unverified' }), ['slack']);
    assert.deepEqual(pick({ tier: 'caution' }), ['zoom']);
    assert.deepEqual(pick({ publisher: 'verified_community' }), ['notion']);
    assert.deepEqual(pick({ works: '1', login: 'oauth' }), ['linear', 'notion', 'stripe'], 'not known does not count as working');
    const sorted = query.applyDirectoryQuery(all, { sort: 'trust' }).servers;
    assert.deepEqual([sorted[0].slug, sorted[1].slug, sorted.at(-1).slug], ['stripe', 'linear', 'zoom']);
    assert.equal(query.applyDirectoryQuery(all, { tier: 'nonsense' }).total, all.length);
    const back = query.parseDirectoryQuery(Object.fromEntries(new URLSearchParams(query.toQueryString({ tier: 'caution', publisher: 'official_vendor', login: 'oauth', works: '1' }))));
    assert.deepEqual([back.tier, back.publisher, back.login, back.works], ['caution', 'official_vendor', 'oauth', '1']);
    assert.equal(query.directoryQueryIsFiltered({ tier: 'caution' }), true);
  },

  async 'the directory search filters on the server'() {
    on();
    write(DATA);
    const slugs = (input, scope = 'all') => searchDirectory(input, { scope }).servers.map((s) => s.slug);
    assert.deepEqual(slugs({ tier: 'production_verified' }).sort(), ['linear', 'stripe']);
    assert.deepEqual(slugs({ tier: 'caution' }, 'top'), ['zoom'], 'also when it is not in the Top 100');
    assert.deepEqual(slugs({ q: 'stripe', publisher: 'official_vendor' }), ['stripe']);
    assert.deepEqual(slugs({ sort: 'trust' }).slice(0, 2), ['stripe', 'linear']);
    const [row] = searchDirectory({ tier: 'caution' }, { scope: 'all' }).servers;
    assert.deepEqual(row.trust, { tier: 'caution', label: 'Caution' });
    assert.match(renderResultRows([row], []), /trust-chip--caution">Caution</);
    assert.equal(searchDirectory({ tier: 'unverified' }, { scope: 'all' }).servers[0].trust, undefined, 'unverified is no mark');
    // A filter that cannot work is not silent.
    const said = (input) => { const result = searchDirectory(input, { scope: 'all' }); return [Boolean(result.trust_filter_ignored), /could not be used/.test(query.describeResults(result).note)]; };
    assert.deepEqual(said({ tier: 'business_ready' }), [false, false]);
    assert.deepEqual(said({ tier: 'business-ready' }), [true, true]);
    view.useSnapshot(path.join(tmp, 'none.json'));
    assert.deepEqual([said({ works: '1' }), said({})], [[true, true], [false, false]]);
    write(DATA);
    // Without data these parameters do nothing, as before.
    off();
    const plain = (input) => JSON.stringify(searchDirectory(input, { scope: 'all', now: new Date(0) }));
    assert.equal(plain({ tier: 'caution', works: '1', publisher: 'official_vendor', login: 'oauth', sort: 'trust' }), plain({}));
    assert.ok(!plain({}).includes('"trust"'));
  },

  async 'the default order does not change'() {
    const order = () => [
      ...searchDirectory({ q: 'zoom' }).servers, ...searchDirectory({}, { scope: 'all' }).servers, ...directory.getMcpCatalogPayload('top').servers, ...directory.getMcpCatalogPayload('all').servers, ...tools.searchMcpServers({ query: 'payments', limit: 15 }).servers,
      ...tools.recommendMcpServers({ use_case: 'browser automation', limit: 15 }).servers, ...tools.buildMcpStack({ goal: 'Stripe and Zoom' }).servers,
    ].map((s) => s.slug).join();
    off();
    const before = order();
    on();
    write(DATA);
    assert.equal(order(), before);
  },

  async 'MCP tools'() {
    on();
    write(DATA);
    const names = (list) => list.map((tool) => tool.name);
    const definitions = tools.toolDefinitions();
    assert.deepEqual(names(definitions), names(tools.TOOL_DEFINITIONS), 'the same tools in the same order');
    definitions.forEach((tool, i) => assert.deepEqual(tool.inputSchema.required, tools.TOOL_DEFINITIONS[i].inputSchema.required, 'nothing new is required'));
    assert.equal(definitions.filter((tool) => tool.inputSchema.properties.min_trust_tier).length, 3);

    const found = tools.searchMcpServers({ query: 'zoom' }).servers.find((s) => s.slug === 'zoom');
    assert.deepEqual([found.trust.tier, found.trust.risk_flags[0].id], ['caution', 'keeps_failing']);
    assert.ok(!tools.searchMcpServers({ query: 'zoom', works_now: true }).servers.some((s) => s.slug === 'zoom'));
    assert.deepEqual(names(tools.searchMcpServers({ query: 'stripe', min_trust_tier: 'business_ready' }).servers), names([server('stripe')]));
    const stack = tools.buildMcpStack({ goal: 'Stripe and Zoom', min_trust_tier: 'production_verified' });
    assert.deepEqual(stack.servers.map((s) => s.slug), ['stripe']);
    assert.match(stack.gaps[0].message, /passes the trust filters/);
    assert.match(tools.buildMcpStack({ goal: 'Stripe and Zoom' }).recommendation, /Zoom.*trust tier: Caution/);
    const topic = tools.recommendMcpServers({ topic_slug: 'coding-agent-mcp', provenance: 'official_vendor' });
    assert.ok(topic.servers.every((s) => s.trust.provenance === 'official_vendor') && topic.total_matches <= 4, 'topic guides too');
    // Text only hosts see it as well.
    assert.match((await tools.handleToolCall('get_mcp_server', { slug: 'zoom' })).content[0].text, /Trust tier: Caution.*keeps_failing.*Not a safety promise/);
    assert.equal(tools.getMcpServer({ slug: 'zoom' }).server.trust.facts.login_label, 'OAuth');
    assert.equal(tools.getMcpServer({ slug: 'zoom' }).server.install.safety_badge, null);

    // Never an unfiltered list that looks filtered.
    const calls = [['search_mcp_servers', { query: 'stripe' }], ['recommend_mcp_servers', { use_case: 'rag' }], ['build_mcp_stack', { goal: 'Connect Stripe' }]];
    const fails = async (filter) => {
      for (const [name, args] of calls) {
        const { structuredContent: answer } = await tools.handleToolCall(name, { ...args, ...filter });
        assert.ok(answer.error && !answer.servers.length, `${name} ${JSON.stringify(filter)}`);
      }
    };
    await fails({ min_trust_tier: 'safe' });
    await fails({ provenance: 'anyone' });
    await fails({ works_now: 'no' });
    await fails({ min_trust_tier: '' });
    view.useSnapshot(path.join(tmp, 'none.json'));
    await fails({ min_trust_tier: 'business_ready' });
    off();
    await fails({ min_trust_tier: 'business_ready' });
  },

  async 'compare does not lean towards a server with a known problem'() {
    on();
    const [a, b] = ['stripe', 'linear'];
    for (const bad of [a, b]) {
      write({ [a]: DATA.stripe, [b]: DATA.linear, [bad]: DATA.zoom });
      const { recommendation } = await tools.compareMcpServers({ slugs: [a, b] });
      assert.ok(!recommendation.includes(`(${bad})`), recommendation);
    }
    // The reason is the tier, not signals that it does not have.
    write({ stripe: DATA.zoom, filesystem: verdict('unverified') });
    assert.match((await tools.compareMcpServers({ slugs: ['stripe', 'filesystem'] })).recommendation, /Lean Filesystem.*Stripe has stronger.*Caution/);
    write({ [a]: DATA.zoom, [b]: DATA.zoom });
    assert.match((await tools.compareMcpServers({ slugs: [a, b] })).recommendation, /Every server in this set/);
  },

  async 'packs'() {
    on();
    const sales = allowlist.getAllowlistPackById('sales').slugs;
    assert.ok(sales.includes('zoom'));
    write(DATA);
    // Also when the filter leaves the server out.
    for (const options of [{ pack: 'sales' }, { pack: 'sales', status: 'live_ok' }]) {
      const { trust_alerts: alerts } = allowlist.buildAllowlistPack(options);
      assert.deepEqual(alerts.map((alert) => alert.slug), ['zoom']);
      assert.deepEqual(alerts[0].problems.map((flag) => flag.id), ['keeps_failing'], 'an unknown login is no alert');
    }
    const rows = allowlist.formatAllowlistCsv(allowlist.buildAllowlistPack({ pack: 'sales' })).split('\n');
    assert.match(rows[0], /,badge_url,trust_tier,trust_risk_flags$/);
    assert.ok(rows.some((row) => row.startsWith('zoom,') && row.endsWith(',caution,keeps_failing|login_unknown')));
    // Common, so an alert only while it is new.
    const inside = { flags: [['dependency_vulnerability']] };
    write({ zoom: verdict('unverified', inside) });
    assert.equal(allowlist.buildAllowlistPack({ pack: 'sales' }).trust_alerts.length, 0);
    write({ zoom: verdict('unverified', { ...inside, new_problem: { since: '2026-12-20T00:00:00Z', flags: ['dependency_vulnerability'], tier_before: null } }) });
    assert.equal(allowlist.buildAllowlistPack({ pack: 'sales' }).trust_alerts[0].problems.length, 1);
    write({ zoom: DATA.stripe });
    assert.deepEqual(allowlist.buildAllowlistPack({ pack: 'sales' }).trust_alerts, []);
  },

  async 'methodology names every tier'() {
    on();
    const { tiers, facts } = view.trustMethodology();
    assert.deepEqual(tiers.map((tier) => tier.key), view.TIERS.map((tier) => tier.id));
    assert.ok(tiers.every((tier) => tier.meaning && !/undefined|NaN|\[object/.test(tier.meaning)), JSON.stringify(tiers));
    assert.ok(facts.every((fact) => !/undefined|NaN/.test(fact)));
    assert.ok(rules.display.alertFlags.every((id) => rules.flags[id]), 'every alert is a known flag');
  },

  async 'the worker writes what the site reads, and what got worse'() {
    on();
    const db = await openIntelDb(':memory:');
    const T0 = Date.now() - 10 * DAY;
    const subject = (slug) => ({
      slug, listing: { slug }, record: null, provenance: { class: 'verified_community', basis: 'github', publisher: 'acme', borrowedName: null },
      endpoint: null, packages: [{ target: `npm:${slug}@1.0.0`, name: slug, version: '1.0.0' }], repo: null, declaredAuth: 'unknown', transport: 'stdio',
    });
    let gone = false;
    const run = (day, options = {}) => runTrust(db, {
      subjects: ['zoom', 'stripe'].map(subject), kinds: ['package'], snapshotPath: file, now: () => T0 + day * DAY,
      request: async (href) => (href.includes('zoom') && gone ? { status: 404 } : { status: 200, data: { version: '1.0.0', license: 'MIT', dist: {} } }), ...options,
    });
    await run(0);
    gone = true;
    await run(8);
    view.useSnapshot(file);
    const { new_problem: problem } = view.trustDetail(server('zoom'));
    assert.deepEqual([problem.since, problem.flags], [new Date(T0 + 8 * DAY).toISOString(), ['package_not_found']]);
    assert.equal(view.trustDetail(server('stripe')).new_problem, null);
    assert.equal(view.trustAlert(server('zoom')).problems[0].id, 'package_not_found');
    // New rules: we cannot tell whether the server changed, so the count starts again.
    await db.run("UPDATE trust_events SET rules_changed = 1");
    await run(8.1);
    view.useSnapshot(file);
    assert.equal(view.trustDetail(server('zoom')).new_problem, null);
    await db.run('UPDATE trust_events SET rules_changed = 0');
    // Repaired: no longer a problem.
    gone = false;
    await run(16);
    view.useSnapshot(file);
    assert.equal(view.trustDetail(server('zoom')).new_problem, null);
    // The checks stop working on our side: the results get too old and the tier drops, but the server is not worse.
    await run(16 + rules.thresholds.maxAgeDays.package + 2, { request: async () => { throw new ServiceError('HTTP 503', false, 503); } });
    view.useSnapshot(file);
    assert.equal(view.trustSummary(server('zoom')).tier, 'unverified');
    assert.equal(view.trustDetail(server('zoom')).new_problem, null);
    assert.equal(view.trustAlert(server('zoom')), null);
    await db.close();
  },
};

(async () => {
  try {
    for (const [name, test] of Object.entries(tests)) {
      try { await test(); } catch (err) { console.error(`FAILED: ${name}`); throw err; }
    }
  } finally {
    view.useSnapshot();
    fs.rmSync(tmp, { recursive: true });
  }
  console.log(`mcp trust view OK (${Object.keys(tests).length} tests)`);
})().catch((err) => { console.error(err); process.exit(1); });
