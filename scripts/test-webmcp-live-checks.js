#!/usr/bin/env node
'use strict';

/** Robots rules, the guarded proxy, status rules and the stored file. No browser and no outside network. */

const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const { parseRobots, isAllowed } = require('../services/webmcp/robots');
const { publicResolver, startPublicProxy } = require('../services/webmcp/publicProxy');
const { pagesToOpen, judge, nextRecord, mergeResults, sitesDue, serializeChecks, readChecks, liveCheckOf } = require('../services/webmcp/liveChecks');
const { checkSites, problemOf, onlyReads, AGENT } = require('../services/webmcp/siteVerifier');

// --- which requests of a page are sent
const sends = (method, body) => onlyReads({ method: () => method, postData: () => body });
const message = (method, more) => ({ jsonrpc: '2.0', id: 1, method, ...more });
for (const method of ['GET', 'HEAD', 'OPTIONS']) assert.equal(sends(method), true);
for (const method of ['initialize', 'notifications/initialized', 'tools/list']) assert.equal(sends('POST', JSON.stringify(message(method))), true, method);
assert.equal(sends('POST', JSON.stringify([message('initialize'), message('tools/list')])), true);
for (const body of [
  undefined, '', 'x', 'null', '[]', '{}', '"tools/list"', 'method=tools/list', '{"method":"tools/list"}',
  JSON.stringify(message('tools/call', { params: { name: 'buy' } })), JSON.stringify([message('tools/list'), message('tools/call')]), JSON.stringify([[message('tools/list')], null]),
]) assert.equal(sends('POST', body), false, String(body));
for (const method of ['PUT', 'PATCH', 'DELETE']) assert.equal(sends(method, JSON.stringify(message('tools/list'))), false);

// --- robots.txt
const allowed = (text, path) => isAllowed(parseRobots(text), AGENT, path);
assert.equal(allowed('', '/'), true);
assert.equal(allowed('User-agent: *\nDisallow: /', '/'), false);
assert.equal(allowed('User-agent: *\nDisallow:', '/'), true, 'an empty Disallow allows everything');
assert.equal(allowed('User-agent: *\nDisallow: /a\nAllow: /a/b', '/a/b/c'), true, 'the longest rule wins');
assert.equal(allowed(`User-agent: *\nDisallow: /\n\nUser-agent: ${AGENT}\nDisallow: /private`, '/'), true, 'our own group replaces *');
assert.equal(allowed(`User-agent: *\nAllow: /\n\nUser-agent: other\nUser-agent: ${AGENT.toUpperCase()}\nDisallow: / # stay out`, '/'), false);
assert.equal(allowed('User-agent: other\nDisallow: /', '/'), true);
assert.equal(allowed(`User-agent: ${AGENT}/1.3\nDisallow: /`, '/'), false);
assert.equal(allowed('User-agent: *\r\nDisallow: /*.php$\r\n', '/x.php'), false);
assert.equal(allowed('User-agent: *\nDisallow: /*.php$', '/x.php?a'), true);
assert.equal(allowed('User-agent: *\nDisallow: /a*b*c', '/a1b2'), true);
assert.equal(allowed('Disallow: /', '/'), true, 'a rule without an agent belongs to nobody');
const slow = Date.now();
allowed(`User-agent: *\nDisallow: /${'*a'.repeat(5000)}$`, `/${'a'.repeat(5000)}b`);
assert.ok(Date.now() - slow < 500, 'a hostile pattern stays fast');

// --- Pages
const site = (extra) => ({ host: 'a.com', canonical_url: 'https://a.com/tr', tools: [], ...extra });
assert.deepEqual(pagesToOpen(site({ tools: [{ name: 'x', page_url: '/one' }, { name: 'y' }, { name: 'z', page_url: '/tr' }] })), [
  { url: 'https://a.com/tr', expected: ['y', 'z'] }, { url: 'https://a.com/one', expected: ['x'] },
]);
assert.equal(pagesToOpen(site({ tools: [1, 2, 3, 4].map((n) => ({ name: `t${n}`, page_url: `/${n}` })) })).length, 2);
assert.deepEqual(pagesToOpen(site({ tools: [{ name: 'x', page_url: '/' }] })).map((p) => p.url), ['https://a.com/', 'https://a.com/tr'], 'the listed address gets the spare visit');
assert.equal(judge([{ expected: ['x'], observed: [] }, { expected: [], observed: ['x'] }]).status, 'verified_live');
assert.deepEqual(pagesToOpen(site()), [{ url: 'https://a.com/tr', expected: [] }]);
assert.deepEqual(pagesToOpen(site({ tools: [{ name: 'x', page_url: 'https://evil.com/' }] })), [{ url: 'https://a.com/tr', expected: [] }]);
assert.deepEqual(pagesToOpen({ host: 'react-chess', tools: [] }), []);
assert.deepEqual(pagesToOpen(site({ canonical_url: 'file:///etc/passwd' })), []);

// --- Status
const verdict = (...visits) => { const { status, reason } = judge(visits); return reason ? `${status}:${reason}` : status; };
const page = (expected, observed) => ({ expected, observed });
assert.equal(verdict(page(['a', 'b'], ['a'])), 'verified_live');
assert.equal(verdict(page(['a', 'b', 'c'], ['a'])), 'degraded');
assert.equal(verdict(page(['a'], ['z'])), 'degraded:other_tools');
assert.equal(verdict(page([], ['z'])), 'verified_live');
assert.equal(verdict(page(['a'], [])), 'not_detected');
assert.equal(verdict(page(['a'], []), { expected: ['b'], problem: 'blocked' }), 'not_checked:blocked');
assert.equal(verdict(page(['a'], []), { expected: ['b'], problem: 'timeout' }), 'not_detected');
assert.equal(verdict({ expected: ['a'], problem: 'robots' }), 'not_checked:robots');
assert.equal(verdict({ expected: ['a'], problem: 'dns' }), 'unreachable:dns');
assert.equal(verdict(page(['a'], ['a']), { expected: ['b', 'c'], problem: 'http_error' }), 'degraded', 'tools on a failed page were not seen');
assert.equal(verdict(page(['a'], ['a']), { expected: ['b', 'c'], problem: 'blocked' }), 'not_checked:blocked');
assert.equal(judge([page([], Array.from({ length: 200000 }, (_, i) => `t${i}`))]).observed, 10000);
assert.equal(problemOf(new Error('net::ERR_NAME_NOT_RESOLVED at x')), 'dns');
assert.equal(problemOf(new Error('Navigation timeout of 20000 ms exceeded')), 'timeout');

// --- History
const row = (status, extra = {}) => ({ host: 'a.com', status, reason: null, expected: 2, matched: 0, observed: 0, ...extra });
const live = nextRecord(null, row('verified_live', { matched: 2, observed: 2 }), '2026-12-01');
assert.deepEqual([live.status, live.last_live_at, live.fails], ['verified_live', '2026-12-01', 0]);
const once = nextRecord(live, row('unreachable', { reason: 'timeout' }), '2026-12-08');
assert.deepEqual([once.status, once.checked_at, once.tried_at, once.fails], ['verified_live', '2026-12-01', '2026-12-08', 1], 'one bad run changes nothing');
const twice = nextRecord(once, row('unreachable', { reason: 'timeout' }), '2026-12-09');
assert.deepEqual([twice.status, twice.last_live_at], ['unreachable', '2026-12-01']);
assert.deepEqual([nextRecord(once, row('not_detected'), '2026-12-09').status, nextRecord(once, row('not_detected'), '2026-12-09').fails], ['verified_live', 1], 'two runs must agree');
assert.equal(nextRecord(once, row('verified_live'), '2026-12-09').fails, 0);
assert.equal(nextRecord(null, row('unreachable', { reason: 'dns' }), '2026-12-01').status, 'not_checked');
assert.equal(nextRecord(null, row('not_detected'), '2026-12-01').status, 'not_detected');
assert.equal(nextRecord(live, row('not_detected'), '2026-12-08').status, 'verified_live');
assert.equal(nextRecord(live, row('not_checked', { reason: 'blocked' }), '2026-12-08').status, 'verified_live', 'being kept out says nothing about the tools');

// --- Merge: scan output is untrusted
const hosts = new Set(['a.com', 'b.com']);
const merged = mergeResults({ 'b.com': live, 'gone.com': live }, [row('verified_live'), row('verified_live', { host: 'stranger.com' })], hosts, '2026-12-02');
assert.deepEqual(Object.keys(merged).sort(), ['a.com', 'b.com']);
for (const bad of [[row('safe')], [row('degraded', { reason: '<script>' })], [row('degraded', { matched: -1 })], [row('degraded', { reason: undefined })], [null], {}]) {
  assert.throws(() => mergeResults({}, bad, hosts, '2026-12-02'));
}
assert.deepEqual(Object.keys(mergeResults({}, [row('verified_live', { html: 'x' })], hosts, '2026-12-02')['a.com']).includes('html'), false);
const good = Array.from({ length: 30 }, (_, i) => row('verified_live', { host: `${i}.com` }));
assert.ok(mergeResults({}, [...good, row('safe'), row('verified_live')], hosts, '2026-12-02')['a.com'], 'one odd row does not cost the others');
const many = (failed) => Array.from({ length: 20 }, (_, i) => row(i < failed ? 'unreachable' : 'verified_live', { host: `${i}.com`, reason: i < failed ? 'network' : null }));
assert.throws(() => mergeResults({}, many(13), hosts, '2026-12-02'), /our network/);
assert.doesNotThrow(() => mergeResults({}, many(12), hosts, '2026-12-02'));

// --- Queue
const at = (host, extra) => site({ host, canonical_url: `https://${host}/`, ...extra });
const record = (tried_at, fails = 0) => ({ ...live, tried_at, fails });
const queue = sitesDue(
  [at('old.com'), at('recent.com'), at('new.com'), at('older.com'), at('failed.com'), at('failed-today.com'), at('app.com', { entity_type: 'mcp_app_webmcp' }), at('off.com', { published: false })],
  { 'old.com': record('2026-12-10'), 'older.com': record('2026-12-01'), 'recent.com': record('2026-12-19'), 'failed.com': record('2026-12-19', 1), 'failed-today.com': record('2026-12-20', 1) },
  '2026-12-20', 10,
).map((s) => s.host);
assert.deepEqual(queue, ['failed.com', 'new.com', 'older.com', 'old.com']);
assert.equal(sitesDue([at('constructor.com'), at('b.com')], {}, '2026-12-20', 1).length, 1);

assert.deepEqual(JSON.parse(serializeChecks({ 'b.com': live, 'a.com': live })).sites, { 'a.com': live, 'b.com': live });
assert.deepEqual(JSON.parse(serializeChecks({})).sites, {});
assert.deepEqual(readChecks('/nowhere.json'), {});
assert.equal(liveCheckOf('constructor').status, 'not_checked');
for (const stored of Object.values(readChecks())) assert.ok(stored.tried_at);

async function network() {
  // One answer is checked and used. A second, different answer never matters.
  const answers = { 'ok.com': ['93.184.216.34'], 'mixed.com': ['93.184.216.34', '10.0.0.1'], 'meta.com': ['169.254.169.254'], 'none.com': [], 'v6.com': ['::ffff:127.0.0.1'], 'ok6.com': ['2606:4700::1111'] };
  let lookups = 0;
  const resolve = publicResolver(async (host) => { lookups += 1; return answers[host].map((address) => ({ address })); });
  assert.equal(await resolve('OK.com.'), '93.184.216.34');
  await resolve('ok.com');
  assert.equal(lookups, 1);
  for (const host of ['mixed.com', 'meta.com', 'none.com', 'v6.com', '127.0.0.1', '[::1]', '192.168.1.1', '168.63.129.16', '192.0.0.192', '198.18.0.1', '[::7f00:1]', '[2002:7f00:1::]', '[fe90::1]', '[fec0::1]', '[ff02::1]']) await assert.rejects(resolve(host), { code: 'EPRIVATE' }, host);

  assert.equal(await resolve('ok6.com'), '2606:4700::1111');

  const target = http.createServer((req, res) => res.end(`hello ${req.headers.host}${req.url}`));
  await new Promise((done) => { target.listen(0, '127.0.0.1', done); });
  const { port } = target.address();
  const ports = new Set([port]);
  const proxy = await startPublicProxy({ ports, resolve: async (host) => { if (host !== 'ok.com') throw new Error('no'); return '127.0.0.1'; } });
  const plain = (url) => new Promise((done, fail) => {
    http.get({ host: '127.0.0.1', port: proxy.port, path: url, agent: false }, (res) => { let body = ''; res.on('data', (d) => { body += d; }).on('end', () => done(`${res.statusCode} ${body}`)); }).on('error', fail);
  });
  const tunnel = (to) => new Promise((done, fail) => {
    const socket = net.connect(proxy.port, '127.0.0.1', () => socket.write(`CONNECT ${to} HTTP/1.1\r\nHost: ${to}\r\n\r\n`));
    socket.once('data', (d) => { socket.destroy(); done(String(d).split('\r\n')[0]); }).on('error', fail);
  });
  try {
    assert.equal(await plain(`http://ok.com:${port}/a?b=1`), `200 hello ok.com:${port}/a?b=1`);
    assert.match(await plain(`http://private.com:${port}/`), /^502/);
    assert.match(await plain('http://ok.com:22/'), /^502/);
    assert.match(await plain('/not-a-proxy-request'), /^502/);
    // Replies Node refuses to send on must not stop the process.
    for (const [reply, expected] of [['HTTP/1.1 099 x\r\n\r\n', /^502/], ['HTTP/1.1 000 x\r\n\r\n', /^502/], ['HTTP/1.1 200 OK\r\nTrailer: x\r\nContent-Length: 2\r\n\r\nhi', /^200 hi/]]) {
      const odd = net.createServer((socket) => { socket.on('error', () => {}); socket.once('data', () => socket.end(reply)); });
      await new Promise((done) => { odd.listen(0, '127.0.0.1', done); });
      ports.add(odd.address().port);
      assert.match(await plain(`http://ok.com:${odd.address().port}/`), expected);
      odd.close();
    }
    assert.match(await tunnel(`ok.com:${port}`), / 200 /);
    assert.match(await tunnel('ok.com:22'), / 502 /);
    assert.match(await tunnel(`private.com:${port}`), / 502 /);
  } finally {
    await proxy.close();
    target.close();
  }

  // Two sites of one owner are never open together; two owners are.
  let open = [];
  let together = 0;
  const results = await checkSites([at('a.one.com'), at('b.one.com'), at('two.com')], async (s) => {
    open.push(s.host);
    together = Math.max(together, open.length);
    assert.ok(open.filter((host) => host.endsWith('one.com')).length <= 1);
    await new Promise((done) => { setTimeout(done, 30); });
    open = open.filter((host) => host !== s.host);
    return { host: s.host };
  }, { concurrency: 3 });
  assert.deepEqual([results.length, together], [3, 2]);
  assert.equal((await checkSites([at('a.com')], async () => ({}), { deadline: 0 })).length, 0);
  // Our own failures lose one site, and many in a row end the run.
  const { error } = console;
  console.error = () => {};
  const partly = await checkSites([at('a.com'), at('b.com'), at('c.com')], async (s) => { if (s.host === 'b.com') throw new Error('Chrome stopped'); return s.host; }, { concurrency: 1 });
  let tries = 0;
  await checkSites(Array.from({ length: 50 }, (_, i) => at(`${i}.com`)), async () => { tries += 1; throw new Error('no Chrome'); }, { concurrency: 1 });
  console.error = error;
  assert.deepEqual([partly, tries], [['a.com', 'c.com'], 10]);
}

network().then(() => {
  console.log('webmcp live checks ok');
  process.exit(0);
}, (err) => {
  console.error(err);
  process.exit(1);
});
