#!/usr/bin/env node
/** The daily validator must probe manual listings that have an HTTPS endpoint. */
const assert = require('assert');
const {
  withManualEndpoints, selectTargets, checkEndpoint, looksLikeOutage, newsworthyEvents, toolNamesFingerprint,
} = require('./validate-mcp-catalog');
const { restoreEndpoints, carryCheckedTools, catalogEndpoint, catalogJson, runPoolByHost } = require('./utils/catalog-endpoints');
const { fetchLiveMcpTools } = require('./utils/mcp-live-client');
const { validateServer } = require('./utils/mcp-validator');

const servers = [
  { slug: 'remote', source: 'manual', tools: [] },
  { slug: 'local', source: 'manual', tools: [] },
  { slug: 'hidden', source: 'manual', tools: [] },
  { slug: 'own-url', source: 'manual', tools: [], mcp_endpoint: 'https://kept.example/mcp' },
  { slug: 'registry', source: 'official-registry', tools: [] },
];
const manual = [
  { slug: 'remote', mcp_endpoint: 'https://remote.example/mcp' },
  { slug: 'local' },
  { slug: 'hidden', hidden: true, mcp_endpoint: 'https://hidden.example/mcp' },
  { slug: 'own-url', mcp_endpoint: 'https://other.example/mcp' },
  { slug: 'registry', mcp_endpoint: 'https://registry.example/mcp' },
];

const merged = withManualEndpoints(servers, manual);
const bySlug = Object.fromEntries(merged.map((s) => [s.slug, s]));
assert.strictEqual(bySlug.remote.mcp_endpoint, 'https://remote.example/mcp');
assert.strictEqual(bySlug.local.mcp_endpoint, undefined);
assert.strictEqual(bySlug.hidden.mcp_endpoint, undefined, 'hidden listings are not probed');
assert.strictEqual(bySlug['own-url'].mcp_endpoint, 'https://kept.example/mcp');
assert.strictEqual(bySlug.registry.mcp_endpoint, undefined, 'only manual rows take the manual URL');
assert.strictEqual(servers[0].mcp_endpoint, undefined, 'the catalog rows are not changed');

const targets = selectTargets(merged, { liveOnly: true, limit: 0 }).map((s) => s.slug);
assert.deepStrictEqual(targets, ['remote', 'own-url']);

// Rows saved before the refresh kept addresses get theirs back.
const lost = [
  { slug: 'reg', source: 'official-registry', docs_url: 'https://reg.example/mcp' },
  { slug: 'reg-local', source: 'official-registry', docs_url: 'https://registry.modelcontextprotocol.io/?q=x' },
  { slug: 'reg-template', source: 'official-registry', docs_url: 'https://{shop}.example/mcp' },
  { slug: 'reg-http', source: 'official-registry', docs_url: 'http://plain.example/mcp' },
  { slug: 'disc', source: 'discovered', docs_url: 'https://docs.example/readme' },
  { slug: 'docs-only', source: 'discovered', docs_url: 'https://docs.example/readme' },
  { slug: 'man', source: 'manual', docs_url: 'https://docs.example/readme' },
];
assert.strictEqual(restoreEndpoints(lost, [
  { slug: 'disc', mcp_endpoint: 'https://disc.example/mcp' }, { slug: 'docs-only' }, { slug: 'man', mcp_endpoint: 'https://man.example/mcp' },
]), 2);
assert.deepStrictEqual(lost.filter((s) => s.mcp_endpoint).map((s) => [s.slug, s.mcp_endpoint]),
  [['reg', 'https://reg.example/mcp'], ['disc', 'https://disc.example/mcp']]);

// A refresh keeps checked tools only while the address is the same.
const tools = [{ name: 'a', description: '' }];
const old = ['same', 'moved'].map((slug) => ({ slug, mcp_endpoint: 'https://a.example/mcp', tools, tools_validated_at: 'T' }));
const fresh = [
  { slug: 'same', mcp_endpoint: 'https://a.example/mcp', tools: [] },
  { slug: 'moved', mcp_endpoint: 'https://b.example/mcp', tools: [] },
];
assert.strictEqual(carryCheckedTools(fresh, old), 1);
assert.deepStrictEqual([fresh[0].tools, fresh[0].tools_validated_at, fresh[1].tools], [tools, 'T', []]);

for (const c of [{ a: 1, servers: [{ slug: 'x', t: ['[]}'] }, { slug: 'y' }], top100_slugs: [] }, { servers: [] }]) {
  assert.deepStrictEqual(JSON.parse(catalogJson(c)), c);
}

// A checker without network must not publish thousands of dead servers.
const probes = (ok, bad) => [...Array(ok).fill('auth_required'), ...Array(bad).fill('unreachable')].map((status) => ({ liveProbe: { status } }));
assert.strictEqual(looksLikeOutage(probes(5, 195)), true);
assert.strictEqual(looksLikeOutage(probes(100, 100)), false);
assert.strictEqual(looksLikeOutage(probes(0, 5)), false);

// Real changes are reported. A first bulk check, or a result from months ago, is not.
const now = Date.parse('2026-12-27T00:00:00Z');
const row = (kind, prev) => ({ event: { kind }, prev });
const recentPrev = { endpoint_status: 'ok', validated_at: '2026-12-26T00:00:00Z', tool_fingerprint: 'a|b' };
assert.strictEqual(newsworthyEvents([row('handshake', recentPrev), row('tools', recentPrev), row('handshake')], now).length, 3);
assert.strictEqual(newsworthyEvents([row('handshake', { ...recentPrev, validated_at: '2026-08-09T00:00:00Z' })], now).length, 0);
assert.strictEqual(newsworthyEvents([row('tools', { ...recentPrev, tool_fingerprint: 'a:old text|b:text' })], now).length, 0);
assert.strictEqual(newsworthyEvents([...Array(51).fill(row('handshake')), row('handshake', recentPrev)], now).length, 1);
assert.strictEqual(toolNamesFingerprint([{ name: 'b', description: 'x|y' }, { name: 'a' }]), 'a|b');

(async () => {
  // Down only after a second try; private addresses are never called.
  const replies = [{ status: 'unreachable', reason: 'timeout', httpStatus: 0 }, { status: 'ok', tools: [] }];
  let calls = 0;
  const deps = { retryDelayMs: 0, assertSafe: async () => {}, fetchLive: async () => replies[calls++] };
  assert.strictEqual((await checkEndpoint('https://a.example/mcp', {}, deps)).status, 'ok');
  assert.strictEqual(calls, 2);
  let once = 0;
  await checkEndpoint('https://a.example/mcp', {}, { ...deps, fetchLive: async () => { once += 1; return { status: 'error', httpStatus: 404 }; } });
  assert.strictEqual(once, 1, 'a clear answer is not retried');
  const blocked = await checkEndpoint('https://127.0.0.1/mcp', {}, { retryDelayMs: 0, fetchLive: async () => assert.fail('called a private address') });
  assert.strictEqual(blocked.status, 'unreachable');

  // A failed tool list is tried again. A redirect is followed only to a public address.
  let lists = 0;
  await checkEndpoint('https://a.example/mcp', {}, { ...deps, fetchLive: async () => { lists += 1; return { status: 'error', reason: 'timeout', serverInfo: { name: 's' } }; } });
  assert.strictEqual(lists, 2);
  const hops = [];
  const hopDeps = (to) => ({
    retryDelayMs: 0,
    assertSafe: async (u) => { if (u.includes('127.0.0.1')) throw new Error('private'); },
    fetchLive: async (u, o) => {
      assert.strictEqual(o.redirect, 'manual'); hops.push(u);
      return u === 'https://a.example/mcp' ? { status: 'error', httpStatus: 307, location: to } : { status: 'ok', httpStatus: 200, tools: [] };
    },
  });
  assert.strictEqual((await checkEndpoint('https://a.example/mcp', {}, hopDeps('/v2/mcp'))).status, 'ok');
  assert.deepStrictEqual(hops, ['https://a.example/mcp', 'https://a.example/v2/mcp']);
  hops.length = 0;
  assert.strictEqual((await checkEndpoint('https://a.example/mcp', {}, hopDeps('https://127.0.0.1/x'))).status, 'unreachable');
  assert.ok(!hops.some((u) => u.includes('127.0.0.1')));

  // "Unreachable" needs proof. A rate limit or a protocol mismatch is not proof.
  const statusFor = async (live, extra = {}) => (await validateServer(
    { slug: 'x', source: 'official-registry', transport: 'http', tools: [], mcp_endpoint: 'https://a.example/mcp', ...extra },
    { fetchLiveMcpTools: async () => ({ tools: [], ...live }) },
  )).endpointStatus;
  for (const httpStatus of [400, 405, 429]) assert.strictEqual(await statusFor({ status: 'error', httpStatus }), 'inconclusive');
  assert.strictEqual(await statusFor({ status: 'error', httpStatus: 404 }), 'unreachable');
  assert.strictEqual(await statusFor({ status: 'error', httpStatus: 404 }, { mcp_endpoint: 'https://a.example/sse' }), 'inconclusive');
  assert.strictEqual(await statusFor({ status: 'error', httpStatus: 502 }), 'unreachable');
  assert.strictEqual(await statusFor({ status: 'unreachable', reason: 'timeout' }), 'unreachable');
  const { computeQualitySignals } = require('./utils/mcp-quality');
  assert.strictEqual(computeQualitySignals({ transport: 'http' }, { endpoint_status: 'inconclusive', validation_method: 'live_mcp' }).live_status, 'not_probed');

  // A refresh saves only fixed HTTPS addresses.
  assert.deepStrictEqual(['https://a.example/mcp', 'https://{shop}.example/mcp', 'http://a.example/mcp']
    .map((mcp_endpoint) => catalogEndpoint({ source: 'official-registry', mcp_endpoint }).mcp_endpoint), ['https://a.example/mcp', undefined, undefined]);

  // Never more than two calls at once to one domain, and every item runs once.
  const busy = {}; let peak = 0; const done = [];
  const items = Array.from({ length: 40 }, (_, i) => `https://s${i}.${i < 30 ? 'big' : `d${i}`}.example-${i < 30 ? 'x' : i}.com/mcp`);
  await runPoolByHost(items, (u) => u, async (u) => {
    const key = u.split('.').slice(-2).join('.');
    busy[key] = (busy[key] || 0) + 1; peak = Math.max(peak, busy[key]);
    await new Promise((r) => setTimeout(r, 2)); busy[key] -= 1; done.push(u);
  }, { concurrency: 12 });
  assert.strictEqual(peak, 2); assert.strictEqual(new Set(done).size, 40); assert.strictEqual(done.length, 40);

  // A server that answers and keeps the event stream open is working, not timed out.
  const open = require('http').createServer((req, res) => {
    let body = ''; req.on('data', (c) => { body += c; }); req.on('end', () => {
      const msg = JSON.parse(body);
      if (msg.id == null) { res.writeHead(202).end(); return; }
      const result = msg.method === 'initialize' ? { serverInfo: { name: 's' } } : { tools: [{ name: 'hello' }] };
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write(`event: message\r\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: msg.id, result })}\r\n\r\n`);
    });
  });
  await new Promise((r) => open.listen(0, '127.0.0.1', r));
  const live = await fetchLiveMcpTools(`http://127.0.0.1:${open.address().port}/mcp`, { timeoutMs: 2000 });
  open.closeAllConnections(); open.close();
  assert.strictEqual(live.status, 'ok'); assert.strictEqual(live.tools[0].name, 'hello');

  // A huge or endless reply cannot block the process past its timeout.
  const hostile = require('http').createServer((req, res) => {
    req.resume(); res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.on('error', () => {});
    res.write('\n'.repeat(1_000_000)); res.write(`x${'\n'.repeat(1_000_000)}x`);
  });
  await new Promise((r) => hostile.listen(0, '127.0.0.1', r));
  const began = Date.now();
  const stuck = await fetchLiveMcpTools(`http://127.0.0.1:${hostile.address().port}/mcp`, { timeoutMs: 500 });
  hostile.closeAllConnections(); hostile.close();
  assert.strictEqual(stuck.status, 'unreachable'); assert.ok(Date.now() - began < 2500, `took ${Date.now() - began} ms`);

  // Smithery is asked only about its own listings, never by a matching slug.
  const skipped = await validateServer({ slug: 'x', source: 'official-registry', transport: 'http', tools: [] });
  assert.strictEqual(skipped.status, 'skipped_no_endpoint');

  const seen = [];
  const result = await validateServer(bySlug.remote, {
    fetchLiveMcpTools: async (url) => {
      seen.push(url);
      return { status: 'ok', tools: [] };
    },
  });
  assert.deepStrictEqual(seen, ['https://remote.example/mcp']);
  assert.strictEqual(result.endpointStatus, 'ok');
  console.log('validate targets OK');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
