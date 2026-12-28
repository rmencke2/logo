#!/usr/bin/env node
'use strict';

/** The registry mirror: paging, resuming, incremental runs, backoff, and what it must never touch. No network. */

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const config = { ...require('../config/mcp-registry-sync'), pageSize: 2, pageDelayMs: 0, minServers: 1 };
const { openIntelDb } = require('../services/mcpRegistry/db');
const { createRegistryClient, retryAfterMs } = require('../services/mcpRegistry/client');
const { syncRegistry, COUNTS } = require('../services/mcpRegistry/sync');
const { META_KEY, normalizeRow, namespaceOf, publisherProof, endpointKey } = require('../services/mcpRegistry/normalize');

const T0 = Date.parse('2026-12-01T00:00:00Z');
const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;

const entry = (name, { status = 'active', version = '1.0.0', at = T0 - DAY, ...server } = {}) => ({
  server: { name, version, description: `${name} does useful things`, remotes: [{ type: 'streamable-http', url: `https://${name.split('/')[1]}.example/mcp` }], ...server },
  _meta: { [META_KEY]: { status, updatedAt: new Date(at).toISOString(), isLatest: true } },
});

/** Behaves like the real API: sorted by name, opaque cursor, deleted rows only when asked or with updated_since. */
function fakeRegistry(rows) {
  const state = { rows, requests: [], fail: [] };
  state.fetch = async (href) => {
    const q = new URL(href).searchParams;
    state.requests.push(Object.fromEntries(q));
    const failure = state.fail.shift();
    if (failure instanceof Error) throw failure;
    if (failure) return new Response('', failure);
    const since = q.get('updated_since');
    const list = state.rows
      .filter((r) => !since || Date.parse(r._meta[META_KEY].updatedAt) >= Date.parse(since))
      .filter((r) => since || q.get('include_deleted') === 'true' || r._meta[META_KEY].status !== 'deleted')
      .sort((a, b) => (a.server.name < b.server.name ? -1 : 1));
    const start = q.has('cursor') ? list.findIndex((r) => `after:${r.server.name}` === q.get('cursor')) + 1 : 0;
    const servers = list.slice(start, start + Number(q.get('limit')));
    const more = start + servers.length < list.length;
    return Response.json({ servers, metadata: { count: servers.length, ...(more ? { nextCursor: `after:${servers.at(-1).server.name}` } : {}) } });
  };
  return state;
}

async function setup(rows) {
  const registry = fakeRegistry(rows);
  const sleeps = [];
  const clock = { now: T0 };
  const db = await openIntelDb(':memory:');
  const client = createRegistryClient({ config, fetchImpl: registry.fetch, sleep: async (ms) => { if (ms) sleeps.push(ms); }, random: () => 0.5 });
  const sync = (options = {}) => syncRegistry(db, { config, client, now: () => clock.now, ...options });
  const row = (name) => db.get('SELECT * FROM registry_servers WHERE registry_name = ?', [name]);
  return { registry, sleeps, clock, db, sync, row };
}

const counts = (run) => Object.fromEntries(COUNTS.map((key) => [key, run[key]]));
const none = Object.fromEntries(COUNTS.map((key) => [key, 0]));
const names = ['com.a/one', 'com.b/two', 'com.c/three', 'com.d/four', 'com.e/five'];

const tests = {
  async 'backfill reads every page with the same filters'() {
    const t = await setup([...names.map((n) => entry(n)), entry('com.z/gone', { status: 'deleted' })]);
    const run = await t.sync({ mode: 'backfill' });
    assert.equal(run.status, 'completed');
    assert.equal(run.pages, 3);
    assert.deepEqual(counts(run), { ...none, inserted: 6 });
    assert.deepEqual(t.registry.requests, [
      { version: 'latest', limit: '2', include_deleted: 'true' },
      { version: 'latest', limit: '2', include_deleted: 'true', cursor: 'after:com.b/two' },
      { version: 'latest', limit: '2', include_deleted: 'true', cursor: 'after:com.d/four' },
      { version: 'latest', limit: '2', include_deleted: 'true', cursor: 'after:com.d/four' }, // the end is read twice
    ]);
    assert.equal((await t.row('com.z/gone')).registry_status, 'deleted');
  },

  async 'a second backfill changes nothing'() {
    const t = await setup(names.map((n) => entry(n)));
    await t.sync({ mode: 'backfill' });
    await t.db.run('UPDATE registry_servers SET needs_enrichment = 0');
    const before = await t.row('com.a/one');
    t.clock.now += DAY;
    assert.deepEqual(counts(await t.sync({ mode: 'backfill' })), { ...none, skipped: 5 });
    const after = await t.row('com.a/one');
    assert.equal(after.last_changed_at, before.last_changed_at);
    assert.equal(after.needs_enrichment, 0, 'an unchanged server is not enriched again');
    assert.notEqual(after.last_synced_at, before.last_synced_at);
  },

  async 'a stopped backfill goes on from the saved page'() {
    const t = await setup(names.map((n) => entry(n)));
    assert.equal((await t.sync({ maxPages: 1 })).status, 'paused');
    const gone = Array.from({ length: config.maxRetries + 1 }, () => new Error('socket hang up'));
    t.registry.fail = gone;
    await assert.rejects(t.sync(), /did not answer/);
    assert.equal((await t.db.get('SELECT status FROM sync_runs')).status, 'failed');
    t.registry.requests.length = 0;
    const run = await t.sync();
    assert.equal(run.resumed, true);
    assert.equal(run.status, 'completed');
    assert.equal(t.registry.requests[0].cursor, 'after:com.b/two');
    assert.equal(t.registry.requests[0].include_deleted, 'true');
    assert.deepEqual(counts(run), { ...none, inserted: 5 });
    assert.equal((await t.db.get('SELECT COUNT(*) AS n FROM sync_runs')).n, 1);
  },

  async 'a killed process leaves a run that can go on, once its lock has expired'() {
    const t = await setup(names.map((n) => entry(n)));
    await t.sync({ maxPages: 1 });
    await t.db.run("UPDATE sync_runs SET status = 'running'");
    await t.db.run('INSERT INTO sync_lock VALUES (?, ?, ?)', ['registry', 'killed', t.clock.now + config.lockMs]);
    await assert.rejects(t.sync(), /Another registry sync/);
    t.clock.now += config.lockMs + 1;
    assert.equal((await t.sync()).status, 'completed');
  },

  async 'a refused cursor or an old run starts again'() {
    const t = await setup(names.map((n) => entry(n)));
    await t.sync({ maxPages: 1 });
    t.registry.fail = [{ status: 400 }];
    await assert.rejects(t.sync(), /HTTP 400/);
    assert.equal((await t.sync({ maxPages: 1 })).resumed, false);
    t.clock.now += config.resumeWithinMs + 1;
    assert.equal((await t.sync()).resumed, false);
  },

  async 'incremental asks for changes since the last completed run started'() {
    const t = await setup([...names.map((n) => entry(n)), entry('com.y/old', { at: T0 - 3 * DAY })]);
    await t.sync();
    const started = t.clock.now;
    t.clock.now += DAY;
    const at = t.clock.now - MIN;
    t.registry.rows = [
      entry('com.a/one', { status: 'deleted', at }), entry('com.b/two', { status: 'deprecated', at }),
      entry('com.c/three', { version: '2.0.0', at }), entry('com.d/four'), entry('com.f/new', { at }), entry('com.y/old', { at: T0 - 3 * DAY }),
    ];
    t.registry.requests.length = 0;
    const run = await t.sync();
    assert.equal(run.mode, 'incremental');
    assert.deepEqual(counts(run), { ...none, inserted: 1, updated: 1, deprecated: 1, deleted: 1 });
    for (const request of t.registry.requests) {
      assert.equal(request.updated_since, new Date(started - config.overlapMs).toISOString());
      assert.equal(request.version, 'latest');
    }
    const deleted = await t.row('com.a/one');
    assert.equal(deleted.registry_status, 'deleted', 'the row stays');
    assert.equal(deleted.needs_enrichment, 1);
    assert.equal((await t.row('com.e/five')).missing_since, null, 'an incremental run says nothing about servers it does not list');
  },

  async 'only a completed run moves the start of the next one'() {
    const t = await setup(names.map((n) => entry(n)));
    await t.sync();
    const started = t.clock.now;
    t.clock.now += DAY;
    t.registry.rows.push(...['com.p/a', 'com.p/b', 'com.p/c'].map((n) => entry(n, { at: t.clock.now })));
    assert.equal((await t.sync({ maxPages: 1 })).status, 'paused');
    t.clock.now += 2 * DAY; // too old to go on with
    t.registry.requests.length = 0;
    const run = await t.sync();
    assert.equal(run.resumed, false);
    assert.equal(t.registry.requests[0].updated_since, new Date(started - config.overlapMs).toISOString());
    assert.equal(run.inserted, 1);
    assert.equal(run.skipped, 2);
  },

  async 'incremental needs a backfill first'() {
    const t = await setup(names.map((n) => entry(n)));
    await assert.rejects(t.sync({ mode: 'incremental' }), /No completed backfill/);
  },

  async 'servers that a full listing no longer has are marked, unless too many are gone'() {
    const many = Array.from({ length: 30 }, (_, i) => entry(`com.many/s${String(i).padStart(2, '0')}`));
    const t = await setup(many);
    await t.sync({ mode: 'backfill' });
    t.clock.now += DAY;
    t.registry.rows = many.slice(1);
    assert.equal((await t.sync({ mode: 'backfill' })).missing, 0, 'one listing without it is not enough');
    t.clock.now += DAY;
    assert.equal((await t.sync({ mode: 'backfill' })).missing, 1);
    assert.ok((await t.row('com.many/s00')).missing_since);
    assert.equal((await t.row('com.many/s00')).registry_status, 'active', 'we do not claim the registry deleted it');
    t.clock.now += DAY;
    t.registry.rows = many;
    await t.sync({ mode: 'backfill' });
    assert.equal((await t.row('com.many/s00')).missing_since, null, 'back again');
    t.clock.now += DAY;
    t.registry.rows = many.slice(0, 10);
    await assert.rejects(t.sync({ mode: 'backfill' }), /lacks 20 of 30/);
    assert.equal((await t.db.get('SELECT COUNT(*) AS n FROM registry_servers WHERE missing_since IS NOT NULL')).n, 0);
    assert.equal((await t.sync({ mode: 'backfill', maxPages: 1 })).resumed, false, 'a listing that was too short starts again');
  },

  async 'a bad row is counted and the rest is saved'() {
    const odd = entry('com.b/two');
    odd._meta[META_KEY].status = 'frozen';
    const t = await setup([entry('com.a/one'), odd, entry('com.c/three')]);
    const run = await t.sync();
    assert.deepEqual(counts(run), { ...none, inserted: 2, failed: 1 });
    assert.match(run.row_errors, /com\.b\/two.*frozen/);
  },

  async 'broken replies fail the run instead of ending it early'() {
    for (const body of ['<html>', '{}', '{"servers":[]}']) {
      const t = await setup([]);
      const client = createRegistryClient({ config: { ...config, maxRetries: 0 }, fetchImpl: async () => new Response(body), sleep: async () => {} });
      await assert.rejects(t.sync({ client }));
      assert.equal((await t.db.get('SELECT status FROM sync_runs')).status, 'failed');
    }
    const t = await setup([]);
    const loop = createRegistryClient({ config, sleep: async () => {}, fetchImpl: async () => Response.json({ servers: [entry('com.a/one')], metadata: { nextCursor: 'same' } }) });
    await assert.rejects(t.sync({ client: loop }), /repeated a cursor/);
  },

  async 'a listing that ends early is not a complete backfill'() {
    const t = await setup(names.map((n) => entry(n)));
    let calls = 0;
    const cut = createRegistryClient({ config, sleep: async () => {}, fetchImpl: async (href) => {
      calls += 1;
      return calls === 2 ? Response.json({ servers: [], metadata: {} }) : t.registry.fetch(href);
    } });
    assert.deepEqual(counts(await t.sync({ client: cut })), { ...none, inserted: 5 }, 'backfill');
    t.clock.now += DAY;
    t.registry.rows = names.map((n) => entry(n, { at: t.clock.now, version: '2.0.0' }));
    calls = 0;
    assert.deepEqual(counts(await t.sync({ client: cut })), { ...none, updated: 5 }, 'incremental');
    const few = await setup(names.map((n) => entry(n)));
    await assert.rejects(few.sync({ config: { ...config, minServers: 6 } }), /only 5 servers/);
  },

  async 'a failure while the end is read again keeps the last page to go on from'() {
    const t = await setup(names.map((n) => entry(n)));
    await t.sync({ maxPages: 2 });
    let calls = 0;
    const flaky = createRegistryClient({ config, sleep: async () => {}, fetchImpl: async (href) => {
      calls += 1;
      if (calls > 1) throw new Error('socket hang up');
      return t.registry.fetch(href);
    } });
    await assert.rejects(t.sync({ client: flaky }), /did not answer/);
    const run = await t.sync();
    assert.equal(run.resumed, true);
    assert.equal(run.inserted, 5);
  },

  async 'servers marked missing do not add up until every backfill fails'() {
    const many = Array.from({ length: 100 }, (_, i) => entry(`com.many/s${String(i).padStart(3, '0')}`));
    const t = await setup(many);
    const backfill = () => { t.clock.now += DAY; return t.sync({ mode: 'backfill' }); };
    await backfill();
    t.registry.rows = many.slice(6);
    await backfill();
    assert.equal((await backfill()).missing, 6);
    t.registry.rows = many.slice(12);
    await backfill();
    assert.equal((await backfill()).missing, 6);
  },

  async 'a new date alone is stored without new work, and a new normalizer writes every row again'() {
    const t = await setup([entry('com.a/one')]);
    await t.sync();
    await t.db.run('UPDATE registry_servers SET needs_enrichment = 0');
    t.clock.now += DAY;
    t.registry.rows = [entry('com.a/one', { at: t.clock.now })];
    assert.equal((await t.sync()).skipped, 1);
    const row = await t.row('com.a/one');
    assert.equal(row.registry_updated_at, new Date(t.clock.now).toISOString());
    assert.equal(row.needs_enrichment, 0);
    const plain = crypto.createHash('sha256').update(normalizeRow(t.registry.rows[0]).payload).digest('hex');
    assert.notEqual(row.payload_hash, plain, 'the hash covers the version of the normalizer');
  },

  async 'a page that is too large is read in smaller parts'() {
    const t = await setup([entry('com.a/one'), entry('com.b/two', { title: 'x'.repeat(900) }), entry('com.c/three', { title: 'x'.repeat(900) }), entry('com.d/four')]);
    const small = { ...config, pageSize: 4, maxResponseBytes: 1800 };
    const client = createRegistryClient({ config: small, fetchImpl: t.registry.fetch, sleep: async () => {} });
    assert.equal((await t.sync({ client, config: small })).inserted, 4);
    assert.deepEqual(t.registry.requests.slice(0, 3).map((q) => [q.limit, q.cursor]), [['4', undefined], ['2', undefined], ['4', 'after:com.b/two']]);
  },

  async 'a row that could not be read is asked for again, for a week'() {
    const t = await setup(names.map((n) => entry(n)));
    await t.sync();
    const clean = t.clock.now;
    t.clock.now += DAY;
    const odd = entry('com.a/one', { at: t.clock.now });
    odd._meta[META_KEY].status = 'frozen';
    t.registry.rows[0] = odd;
    assert.equal((await t.sync()).failed, 1);
    t.clock.now += DAY;
    odd._meta[META_KEY].status = 'deprecated';
    const run = await t.sync();
    assert.equal(JSON.parse(run.filters).updated_since, new Date(clean - config.overlapMs).toISOString());
    assert.equal(run.deprecated, 1);
    odd._meta[META_KEY].status = 'frozen';
    odd._meta[META_KEY].updatedAt = new Date(t.clock.now + 30 * DAY).toISOString();
    for (let i = 0; i < 9; i += 1) { t.clock.now += DAY; await t.sync(); }
    const started = t.clock.now;
    t.clock.now += DAY;
    assert.equal(JSON.parse((await t.sync()).filters).updated_since, new Date(started - config.retryFailedRowsMs - config.overlapMs).toISOString());
  },

  async 'a process that lost its lock does not touch the run of its successor'() {
    const t = await setup(names.map((n) => entry(n)));
    await t.sync({ maxPages: 1 });
    const slow = createRegistryClient({ config, sleep: async () => {}, fetchImpl: async (href) => {
      t.clock.now += config.lockMs + 1;
      if (!slow.done) { slow.done = true; assert.equal((await t.sync()).status, 'completed'); }
      return t.registry.fetch(href);
    } });
    await assert.rejects(t.sync({ client: slow }), /Lost the sync lock/);
    assert.equal((await t.db.get('SELECT status FROM sync_runs')).status, 'completed');
  },

  async 'a refusal that may pass keeps the cursor'() {
    const t = await setup(names.map((n) => entry(n)));
    await t.sync({ maxPages: 1 });
    t.registry.fail = [{ status: 403 }];
    await assert.rejects(t.sync(), /HTTP 403/);
    assert.equal((await t.sync()).resumed, true);
  },

  async 'backoff grows, follows Retry-After, and gives up'() {
    const t = await setup(names.slice(0, 1).map((n) => entry(n)));
    t.registry.fail = [{ status: 503 }, { status: 502 }, { status: 429, headers: { 'retry-after': '30' } }];
    await t.sync();
    assert.deepEqual(t.sleeps, [1000, 2000, 30000]);
    t.registry.fail = [{ status: 429, headers: { 'retry-after': '3600' } }];
    await assert.rejects(t.sync(), /HTTP 429/);
    assert.equal(t.sleeps.length, 3, 'an hour is not waited out');
    const before = t.registry.requests.length;
    t.registry.fail = [{ status: 404 }];
    await assert.rejects(t.sync(), /HTTP 404/);
    assert.equal(t.registry.requests.length, before + 1, 'a wrong request is not repeated');
    assert.equal(retryAfterMs(new Date(T0 + 5000).toUTCString(), T0), 5000);
  },

  async 'provenance fields, connections and declared login'() {
    const t = await setup([entry('com.acme/tool', {
      websiteUrl: 'https://acme.com/', repository: { url: 'https://github.com/acme/tool' },
      remotes: [{ type: 'sse', url: 'https://mcp.acme.com/sse', headers: [{ name: 'X-API-Key', isSecret: true }] }],
      packages: [{ registryType: 'npm', identifier: '@acme/tool', version: '1.0.0', transport: { type: 'stdio' } }],
    })]);
    await t.sync();
    const row = await t.row('com.acme/tool');
    assert.equal(row.registry_version, '1.0.0');
    assert.equal(row.publisher_proof, 'domain');
    assert.equal(row.payload_hash.length, 64);
    assert.deepEqual(await t.db.get('SELECT transport, declared_auth FROM registry_remotes'), { transport: 'sse', declared_auth: 'api_key' });
    assert.deepEqual(await t.db.get('SELECT transport, declared_auth FROM registry_packages'), { transport: 'stdio', declared_auth: 'unknown' });
    const a = normalizeRow({ server: { name: 'a.b/c', version: '1' }, _meta: { [META_KEY]: { status: 'active' } } });
    const b = normalizeRow({ server: { version: '1', name: 'a.b/c' }, _meta: { [META_KEY]: { status: 'active', updatedAt: 'x' } } });
    assert.equal(a.payloadHash, b.payloadHash, 'key order and upstream dates do not count as a change');
  },

  async 'publisher proof follows control of the name'() {
    const proof = (name, extra) => publisherProof(name, { remotes: [], ...extra });
    const at = (url) => ({ remotes: [{ url }] });
    assert.equal(proof('com.stripe/mcp', at('https://mcp.stripe.com')), 'domain');
    assert.equal(proof('com.stripe.www/mcp', at('https://stripe.com/mcp')), 'domain');
    assert.equal(proof('app.vercel.www/mcp', at('https://yours.vercel.app/mcp')), 'none', 'www does not own its neighbours');
    assert.equal(proof('com.evilstripe/mcp', at('https://stripe.com/mcp')), 'none');
    assert.equal(proof('com.stripe/mcp', at('https://stripe.com.evil.example/mcp')), 'none');
    assert.equal(proof('app.vercel.mine/mcp', at('https://yours.vercel.app/mcp')), 'none', 'a shared host is not one publisher');
    assert.equal(proof('io.github.acme/x', { repositoryUrl: 'https://github.com/Acme/x' }), 'github');
    assert.equal(proof('io.github.evil/x', { repositoryUrl: 'https://github.com/stripe/agent-toolkit' }), 'none');
    assert.equal(proof('io.github.evil/x', at('https://mcp.stripe.com')), 'none');
    assert.deepEqual(namespaceOf('io.github.acme/x'), { type: 'github', owner: 'acme', domain: null });
    assert.equal(endpointKey('https://{tenant}.example.com/mcp'), null);
  },

  async 'sync, matching and report touch no file in data/'() {
    const root = path.join(__dirname, '..', 'data');
    const files = fs.readdirSync(root, { recursive: true }).filter((name) => /\.(json|js|gz)$/.test(name)).map((name) => path.join(root, name));
    const digest = () => files.map((file) => crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex'));
    const before = digest();
    const t = await setup(names.map((n) => entry(n)));
    await t.sync();
    const { loadListings } = require('../services/mcpRegistry/listings');
    const { updateMatches } = require('../services/mcpRegistry/match');
    const { buildReport } = require('../services/mcpRegistry/report');
    const catalog = loadListings();
    const listing = JSON.stringify(catalog.listings[0]);
    await updateMatches(t.db, catalog.listings, catalog);
    const report = await buildReport(t.db, catalog);
    assert.equal(report.publishing.states.ready, 0);
    assert.equal(JSON.stringify(catalog.listings[0]), listing);
    assert.deepEqual(digest(), before);
  },
};

(async () => {
  for (const [name, test] of Object.entries(tests)) {
    try { await test(); } catch (err) { console.error(`FAILED: ${name}`); throw err; }
  }
  console.log(`mcp registry sync OK (${Object.keys(tests).length} tests)`);
})().catch((err) => { console.error(err); process.exit(1); });
