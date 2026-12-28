#!/usr/bin/env node
'use strict';

/** The checkers and the worker: missing data, faults, quotas, and where a connection may go. Only local servers. */

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const dns = require('node:dns').promises;
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const https = require('node:https');
const os = require('node:os');
const path = require('node:path');
const rules = require('../config/mcp-trust-rules');
const { openIntelDb } = require('../services/mcpRegistry/db');
const { createHttp } = require('../services/mcpTrust/http');
const { checkPackage, parseImage, packageTarget, parseTarget } = require('../services/mcpTrust/packages');
const { checkVulns, severityOf, cvss3Score } = require('../services/mcpTrust/vulns');
const { createGithub } = require('../services/mcpTrust/github');
const { probeEndpoint, rpcMessage } = require('../services/mcpTrust/endpoint');
const { runTrust, dueTargets, candidateCheck } = require('../services/mcpTrust/worker');
const { loadSubjects } = require('../services/mcpTrust/subjects');
const { loadCandidates } = require('../services/mcpTrust/candidates');
const { assertSafePublicUrl } = require('../services/webmcp/ssrf');

const DAY = 86400000;
const T0 = Date.parse('2026-12-01T00:00:00Z');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-trust-'));

/** Answers by exact address. Unknown addresses are 404. Values: body, or { status, body, headers }. */
function service(routes) {
  const calls = [];
  const fetchImpl = async (href, options) => {
    calls.push({ href, ...options });
    let route = routes[href];
    if (typeof route === 'function') route = route(options);
    if (route instanceof Error) throw route;
    const { status = 200, body = route, headers = {} } = route?.status ? route : { status: route === undefined ? 404 : 200, body: route };
    return new Response([204, 304].includes(status) ? null : JSON.stringify(body ?? {}), { status, headers });
  };
  return { calls, routes, request: createHttp({ fetchImpl, sleep: async () => {}, retries: 2 }) };
}

const NPM = 'https://registry.npmjs.org';
const OSV = 'https://api.osv.dev/v1';
const GH = 'https://api.github.com/repos/acme/x';
const manifest = (version, extra = {}) => ({ version, license: 'MIT', dist: {}, ...extra });

const tests = {
  async 'only known services over https'() {
    const { request, calls } = service({});
    for (const url of ['https://evil.example/x', 'http://pypi.org/x', 'https://pypi.org.evil.example/']) await assert.rejects(request(url), /Not a known service/);
    assert.equal(calls.length, 0);
  },

  async 'faults are repeated, then thrown, and never mistaken for "not there"'() {
    const s = service({ [`${NPM}/a/latest`]: { status: 503 }, [`${NPM}/b/latest`]: new Error('socket hang up'), [`${NPM}/c/latest`]: { status: 401 } });
    await assert.rejects(checkPackage(s.request, 'npm:a'), /HTTP 503/);
    assert.equal(s.calls.length, 3);
    await assert.rejects(checkPackage(s.request, 'npm:b'), /socket hang up/);
    await assert.rejects(checkPackage(s.request, 'npm:c'), /HTTP 401/);
    assert.deepEqual((await checkPackage(s.request, 'npm:gone')).value, { exists: false });
    for (const status of [400, 403, 405, 451]) {
      const refused = service({ [`${NPM}/a/latest`]: { status }, [GH]: { status, headers: { 'x-ratelimit-remaining': '50' } } });
      await assert.rejects(checkPackage(refused.request, 'npm:a'), new RegExp(`HTTP ${status}`));
      await assert.rejects(createGithub(refused.request)('acme/x', null, T0), new RegExp(`HTTP ${status}`));
      assert.equal(refused.calls.length, 2, 'a refusal is not repeated');
    }
    const slow = service({ [`${NPM}/a/latest`]: { status: 429, headers: { 'retry-after': '3600' } } });
    await assert.rejects(checkPackage(slow.request, 'npm:a'), (err) => err.quota === true);
    assert.equal(slow.calls.length, 1, 'an hour is not waited out');
  },

  async 'npm'() {
    const s = service({
      [`${NPM}/%40acme%2Fx/latest`]: manifest('2.0.0', { dist: { attestations: { provenance: { predicateType: 'https://slsa.dev/provenance/v1' } } } }),
      [`${NPM}/%40acme%2Fx/1.0.0`]: manifest('1.0.0', { deprecated: 'use 2' }),
    });
    assert.deepEqual((await checkPackage(s.request, 'npm:@acme/x@1.0.0')).value, { exists: true, version: '1.0.0', latest: '2.0.0', deprecated: true, attested: false, license: 'MIT', license_looked: true });
    const latest = (await checkPackage(s.request, 'npm:@acme/x')).value;
    assert.deepEqual([latest.version, latest.attested, latest.deprecated], ['2.0.0', true, false]);
    assert.equal((await checkPackage(s.request, 'npm:@acme/x@9.9.9')).value.exists, false);
    await checkPackage(s.request, 'npm:../../evil@1/../2');
    assert.ok(s.calls.every((c) => /^https:\/\/registry\.npmjs\.org\/[^/]+\/[^/]+$/.test(c.href)), 'a name cannot change the path');
  },

  async 'PyPI'() {
    const file = 'x-1.0.whl';
    const s = service({
      'https://pypi.org/pypi/x/json': { info: { version: '2.0', license: 'a whole license text '.repeat(9) }, urls: [] },
      'https://pypi.org/pypi/x/1.0/json': { info: { version: '1.0', license_expression: 'Apache-2.0', yanked: true }, urls: [{ filename: file }] },
      [`https://pypi.org/integrity/x/1.0/${file}/provenance`]: {},
    });
    assert.deepEqual((await checkPackage(s.request, 'pypi:x@1.0')).value, { exists: true, version: '1.0', latest: '2.0', deprecated: true, attested: true, license: 'Apache-2.0', license_looked: true });
    const long = (await checkPackage(s.request, 'pypi:x')).value;
    assert.deepEqual([long.license, long.license_looked], [null, false], 'a license we cannot name is not "no license"');
  },

  async 'images, and kinds we do not check'() {
    assert.deepEqual(parseImage('ghcr.io/Acme/x:1.0'), { host: 'ghcr.io', path: 'acme/x', ref: '1.0' });
    assert.deepEqual(parseImage('redis'), { host: 'docker.io', path: 'library/redis', ref: 'latest' });
    for (const other of ['quay.io/a/b:1', 'localhost:5000/x', 'ghcr.io/../../x', 'a b', '169.254.169.254/x']) assert.equal(parseImage(other), null, other);
    const s = service({
      'https://hub.docker.com/v2/repositories/acme/x/tags/1.0': {},
      'https://ghcr.io/token?scope=repository%3Aacme%2Fx%3Apull': { token: 't' },
      'https://ghcr.io/v2/acme/x/manifests/1.0': {},
    });
    assert.equal((await checkPackage(s.request, 'oci:docker.io/acme/x:1.0')).value.exists, true);
    assert.equal((await checkPackage(s.request, 'oci:ghcr.io/acme/x:1.0')).value.exists, true);
    assert.equal((await checkPackage(s.request, 'oci:ghcr.io/acme/x:2.0')).value.exists, false);
    assert.equal(await checkPackage(s.request, 'oci:quay.io/acme/x:1'), null);
    assert.equal(packageTarget('mcpb', 'https://x', null), null);
    assert.deepEqual(parseTarget(packageTarget('npm', '@acme/x', '1.0.0')), { type: 'npm', name: '@acme/x', version: '1.0.0' });
  },

  async 'vulnerabilities of a package and of its dependencies'() {
    const deps = 'https://api.deps.dev/v3/systems/npm/packages/x/versions/1.0.0:dependencies';
    let page = 0;
    const s = service({
      [deps]: { nodes: [{ relation: 'SELF', versionKey: { name: 'x', version: '1.0.0' } }, { relation: 'DIRECT', versionKey: { name: 'zod', version: '3.0.0' } }] },
      [`${OSV}/querybatch`]: ({ body }) => {
        page += 1;
        if (page > 1) {
          assert.deepEqual(JSON.parse(body).queries, [{ package: { name: 'x', ecosystem: 'npm' }, version: '1.0.0', page_token: 'p' }]);
          return { results: [{ vulns: [{ id: 'B' }] }] };
        }
        return { results: [{ vulns: [{ id: 'A' }], next_page_token: 'p' }, { vulns: [{ id: 'C' }, { id: 'W' }] }] };
      },
    });
    const advisory = async (id) => ({ severity: { A: 'HIGH', B: null, C: 'LOW' }[id], withdrawn: id === 'W' });
    assert.deepEqual((await checkVulns(s.request, 'npm:x@1.0.0', advisory)).value, {
      direct: [{ id: 'A', severity: 'HIGH' }, { id: 'B', severity: null }], dependencies: [{ id: 'C', severity: 'LOW' }], dependencyCount: 1,
    });
    delete s.routes[deps];
    s.routes[`${OSV}/querybatch`] = { results: [{}] };
    assert.deepEqual((await checkVulns(s.request, 'npm:x@1.0.0', advisory)).value, { direct: [], dependencies: null, dependencyCount: null }, 'unknown dependencies are not "none"');
    s.routes[`${OSV}/querybatch`] = { results: [] };
    await assert.rejects(checkVulns(s.request, 'npm:x@1.0.0', advisory), /no usable answer/);
    s.routes[`${OSV}/querybatch`] = { status: 400 };
    await assert.rejects(checkVulns(s.request, 'npm:x@1.0.0', advisory), /HTTP 400/);
    assert.equal(severityOf({ id: 'MAL-2026-1' }), 'CRITICAL');
    assert.equal(severityOf({ id: 'GHSA-1', database_specific: { severity: 'moderate' } }), 'MODERATE');
    assert.equal(severityOf({ id: 'PYSEC-1' }), null);
    // Scores published for these vectors
    for (const [vector, score] of [
      ['CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:H/I:H/A:H', 9.6], ['CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H', 9.8], ['CVSS:3.0/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N', 6.1],
      ['CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H', 7.5], ['CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:N', 0], ['CVSS:4.0/AV:N/AC:L', null], ['CVSS:3.1/AV:X', null],
    ]) assert.equal(cvss3Score(vector), score, vector);
    assert.equal(severityOf({ id: 'PYSEC-2', severity: [{ type: 'CVSS_V3', score: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H' }] }), 'CRITICAL');
  },

  async 'GitHub: what is stored, and unchanged answers'() {
    const commit = (days, login, type = 'User') => ({ author: { login, type }, commit: { committer: { date: new Date(T0 - days * DAY).toISOString() }, author: { email: `${login}@private.example` } } });
    const headers = { etag: '"1"', 'x-ratelimit-remaining': '4000' };
    const once = (body) => ({ headers: sent }) => (sent['If-None-Match'] === '"1"' ? { status: 304, headers } : { status: 200, headers, body });
    const s = service({
      [GH]: once({ archived: false, license: { spdx_id: 'NOASSERTION' }, pushed_at: new Date(T0).toISOString() }),
      [`${GH}/security-advisories?state=published&per_page=100`]: once([{}, {}]),
      [`${GH}/commits?per_page=100`]: once([commit(1, 'ann'), commit(2, 'robot', 'Bot'), commit(3, 'bob'), commit(200, 'eve')]),
    });
    const check = createGithub(s.request, { token: 'secret' });
    const first = (await check('acme/x', null, T0)).value;
    assert.deepEqual([first.archived, first.license, first.latest_release_at, first.published_security_advisories, first.contributors_90d], [false, null, null, 2, 2]);
    assert.ok(!/ann|private\.example|secret/.test(JSON.stringify(first)), 'no people and no token in the store');
    const second = (await check('acme/x', first, T0 + 100 * DAY)).value;
    assert.equal(second.last_commit_at, first.last_commit_at);
    assert.equal(second.contributors_90d, 0, 'an old count does not stay true');
    assert.ok(s.calls.filter((c) => c.headers['If-None-Match']).length >= 3);
    assert.equal((await check('acme/gone', null, T0)).value.exists, false);
    // A commit can carry any date. The last push cannot.
    const pushed = new Date(T0 - 900 * DAY).toISOString();
    const faked = service({ [GH]: { archived: false, pushed_at: pushed }, [`${GH}/commits?per_page=100`]: [commit(-26000, 'eve')], [`${GH}/security-advisories?state=published&per_page=100`]: { status: 403 } });
    const fake = (await createGithub(faked.request)('acme/x', null, T0)).value;
    assert.deepEqual([fake.last_commit_at, fake.contributors_90d, fake.published_security_advisories], [pushed, 0, null]);
    faked.routes[`${GH}/commits?per_page=100`] = { status: 502 };
    await assert.rejects(createGithub(faked.request)('acme/x', fake, T0), /HTTP 502/, 'a fault does not erase the last commit');
  },

  async 'GitHub: stops before the quota is gone'() {
    const s = service({ [GH]: { status: 200, headers: { 'x-ratelimit-remaining': '3' }, body: { archived: false } } });
    await assert.rejects(createGithub(s.request, { keepRemaining: 4 })('acme/x', null, T0), (err) => err.quota === true);
    assert.equal(s.calls.length, 1);
    const used = service({ [GH]: { status: 403, headers: { 'x-ratelimit-remaining': '0' } } });
    await assert.rejects(createGithub(used.request)('acme/x', null, T0), (err) => err.quota === true, 'not "repository not found"');
    assert.equal(used.calls.length, 1);
  },

  async 'endpoint checks against a local server'() {
    const file = (name) => path.join(tmp, name);
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '30', '-subj', '/CN=mcp.test', '-addext', 'subjectAltName=DNS:mcp.test',
      '-keyout', file('key.pem'), '-out', file('cert.pem')], { stdio: 'ignore' });
    const [key, ca] = [fs.readFileSync(file('key.pem')), fs.readFileSync(file('cert.pem'))];
    const seen = [];
    const hello = JSON.stringify({ jsonrpc: '2.0', id: 1, result: { serverInfo: { name: 'x' } } });
    let flaky = 0;
    let announced = false;
    const server = https.createServer({ key, cert: ca }, (req, res) => {
      seen.push({ method: req.method, url: req.url, headers: req.headers });
      const send = (status, headers = {}, body = '') => { res.writeHead(status, headers); res.end(body); };
      const routes = {
        '/.well-known/oauth-protected-resource': () => (announced ? send(200, { 'content-type': 'application/json' }, '{"authorization_servers":["https://mcp.test"]}') : send(404)),
        '/ok': () => send(200, { 'content-type': 'application/json' }, hello),
        '/stream': () => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write(`event: message\ndata: ${hello}\n\n`); }, // never ends
        '/old-sse': () => (req.method === 'GET' ? (res.writeHead(200, { 'content-type': 'text/event-stream' }), res.flushHeaders()) : send(405)),
        '/oauth': () => send(401, { 'www-authenticate': 'Bearer resource_metadata="https://mcp.test/m"' }),
        '/login': () => send(401),
        '/forbidden': () => send(403),
        '/gone': () => send(404),
        '/broken': () => send(500),
        '/flaky': () => { flaky += 1; if (flaky === 1) send(502); else send(200, { 'content-type': 'application/json' }, hello); },
        '/website': () => send(200, { 'content-type': 'text/html' }, '<html>'),
        '/huge': () => { res.writeHead(200, { 'content-type': 'text/plain' }); const more = () => { while (!res.destroyed && res.write('x'.repeat(65536))); }; res.on('drain', more); more(); },
        '/silent': () => {},
        '/crumbs': () => { res.writeHead(200, { 'content-type': 'text/event-stream' }); let n = 0; const next = () => { if (res.destroyed || n > 12000) return; n += 1; res.write('data: 1234567890\n'); setImmediate(next); }; next(); },
        '/to-ok': () => send(308, { location: '/ok' }),
        '/to-private': () => send(302, { location: 'https://internal.test/ok' }),
        '/to-sign-in': () => send(302, { location: '/oauth/authorize?x' }),
        '/loop': () => send(302, { location: '/loop' }),
      };
      (routes[req.url] || (() => send(404)))();
    });
    await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
    const { port } = server.address();
    // The real check of an address is replaced, because a local server is never public.
    const resolve = async (url) => {
      const { hostname } = new URL(url);
      if (hostname === 'internal.test') throw new Error('Hostname resolves to a private address');
      if (hostname === 'nowhere.test') throw Object.assign(new Error('Hostname could not be resolved'), { lookupCode: 'ENOTFOUND' });
      if (hostname === 'dnsfault.test') throw Object.assign(new Error('Hostname could not be resolved'), { lookupCode: 'EAI_AGAIN' });
      return { href: url, address: '127.0.0.1' };
    };
    const probe = (route, host = 'mcp.test', options = {}) => probeEndpoint(`https://${host}:${port}${route}`, { ca, resolve, timeoutMs: 1500, retryMs: 1, ...options });
    try {
      const ok = await probe('/ok');
      assert.deepEqual([ok.status, ok.auth, ok.http], ['ok', 'none', 200]);
      const left = (Date.parse(ok.tlsValidTo) - Date.now()) / DAY;
      assert.ok(left > 28 && left < 31, 'the end date of the certificate');
      assert.equal(seen[0].headers.host, `mcp.test:${port}`, 'the name is sent although we connect to a fixed address');
      assert.equal(seen[0].headers.authorization, undefined);
      const expected = {
        '/stream': ['ok', 'none'], '/old-sse': ['ok', 'none'], '/oauth': ['auth_required', 'oauth'], '/login': ['auth_required', null],
        '/forbidden': ['inconclusive'], '/gone': ['unreachable'], '/broken': ['unreachable'], '/flaky': ['ok', 'none'], '/website': ['inconclusive'],
        '/huge': ['inconclusive'], '/silent': ['unreachable'], '/to-ok': ['ok', 'none'], '/to-private': ['inconclusive'], '/to-sign-in': ['auth_required', null], '/loop': ['inconclusive'],
      };
      await Promise.all(Object.entries(expected).map(async ([route, [status, auth]]) => {
        const result = await probe(route);
        assert.deepEqual([result.status, result.auth], [status, auth], route);
      }));
      announced = true;
      assert.equal((await probe('/ok')).auth, 'oauth', 'open for the first call, and says that a login follows');
      announced = false;
      assert.ok(!seen.some((r) => r.headers.host.startsWith('internal')), 'the private address was never called');
      assert.equal((await probe('/ok', 'nowhere.test')).status, 'unreachable');
      assert.equal((await probe('/ok', 'dnsfault.test')).status, 'inconclusive', 'a fault of our DNS is not a dead server');
      assert.equal((await probe('/ok', 'other.test')).status, 'tls_invalid', 'a certificate for another name');
      assert.equal((await probe('/ok', 'mcp.test', { ca: undefined })).status, 'tls_invalid', 'a certificate nobody signed');
      const started = Date.now();
      const { parse } = JSON;
      let parsed = 0;
      JSON.parse = (...args) => { parsed += 1; return parse(...args); };
      let slow;
      try { slow = await probe('/crumbs', 'mcp.test', { timeoutMs: 5000, deadlineMs: 700 }); } finally { JSON.parse = parse; }
      assert.ok(parsed > 0 && parsed < 3 * 12001, `each line is read once, not ${parsed} times`);
      assert.deepEqual([slow.status, slow.reason], ['inconclusive', 'DEADLINE']);
      assert.ok(Date.now() - started < 3000, 'one end for all tries together, also with many small pieces');
      const calls = seen.length;
      const late = await probe('/ok', 'mcp.test', { deadlineMs: 50, resolve: async (url) => { await new Promise((done) => { setTimeout(done, 80); }); return resolve(url); } });
      assert.deepEqual([late.status, seen.length], ['inconclusive', calls], 'a slow DNS answer is not a dead server');
      assert.equal((await probe('/silent', 'mcp.test', { timeoutMs: 100 })).status, 'unreachable', 'it had its full time twice');
      const { request } = https;
      try {
        for (const code of ['ENETUNREACH', 'EHOSTUNREACH', 'ECONNREFUSED']) {
          https.request = () => Object.assign(new EventEmitter(), { destroy() {}, end() { setImmediate(() => this.emit('error', Object.assign(new Error(code), { code }))); } });
          assert.equal((await probe('/ok')).status, code === 'ECONNREFUSED' ? 'unreachable' : 'inconclusive', code);
        }
      } finally { https.request = request; }
      // The name we look up is the name we call.
      const looked = [];
      const { lookup } = dns;
      dns.lookup = async (name) => { looked.push(name); return [{ address: '203.0.113.9', family: 4 }]; };
      try {
        assert.equal((await assertSafePublicUrl('https://www.vendor.example/mcp')).address, '203.0.113.9');
        await assert.rejects(assertSafePublicUrl('https://www.localhost/'), /./);
      } finally { dns.lookup = lookup; }
      assert.equal(looked[0], 'www.vendor.example');
      // The real address check, not the replacement.
      for (const url of [`https://127.0.0.1:${port}/ok`, 'https://169.254.169.254/latest', 'https://localhost/ok', 'https://[::1]/ok']) {
        const before = seen.length;
        assert.equal((await probeEndpoint(url, { ca, timeoutMs: 1000, retryMs: 1 })).status, 'inconclusive', url);
        assert.equal(seen.length, before);
      }
    } finally {
      server.closeAllConnections();
      server.close();
    }
    assert.equal(rpcMessage('data: {"jsonrpc":"2.0","id":1,"resu'), null);
  },

  async 'the order of checks'() {
    const subject = (n) => ({ endpoint: null, repo: `a/${n}`, packages: [] });
    const signals = new Map([1, 2, 3, 4, 5].map((n) => [`repo a/${n}`, { expires_at: new Date(T0 - n * DAY).toISOString() }]));
    signals.get('repo a/3').expires_at = new Date(T0 + DAY).toISOString();
    const subjects = [1, 2, 3, 4, 5, 6, 7, 8, 9, 6].map(subject);
    assert.deepEqual(dueTargets(subjects, 'repo', signals, T0, 4), ['a/5', 'a/4', 'a/6', 'a/7'], 'half for the longest overdue');
    assert.equal(dueTargets(subjects, 'repo', signals, T0, 99).length, 8);
  },

  async 'the worker: store, reuse, faults, events and snapshot'() {
    const db = await openIntelDb(':memory:');
    const put = async (name, slug, { proof = 'domain', status = 'active' } = {}) => {
      await db.run(`INSERT INTO registry_servers (registry_name, registry_version, registry_status, registry_published_at, description, namespace_type, publisher_proof, payload_hash, payload_gz,
        first_seen_at, last_synced_at, last_changed_at, matched_slug, match_method) VALUES (?, '1.0.0', ?, ?, 'Does useful things', 'domain', ?, 'h', 'p', 'a', 'a', 'a', ?, 'registry_name')`,
      [name, status, new Date(T0 - DAY).toISOString(), proof, slug]);
    };
    await put('com.acme/x', 'acme');
    await put('com.other/y', null);
    await db.run("INSERT INTO registry_remotes VALUES ('com.acme/x', 0, 'https://mcp.acme.com/mcp', 'sse', 'unknown'), ('com.other/y', 0, 'https://y.other.com/mcp', 'sse', 'unknown')");
    await db.run("INSERT INTO registry_packages VALUES ('com.acme/x', 0, 'npm', 'x', '1.0.0', 'stdio', 'api_key')");
    const listings = [{ slug: 'acme', name: 'Acme', source: 'manual', mcp_endpoint: 'https://mcp.acme.com/mcp', github_url: 'https://github.com/acme/x', transport: 'http' }];
    const unchanged = JSON.stringify(listings);
    const s = service({
      [`${NPM}/x/latest`]: manifest('1.0.0'),
      'https://api.deps.dev/v3/systems/npm/packages/x/versions/1.0.0:dependencies': { nodes: [] },
      [`${OSV}/querybatch`]: { results: [{ vulns: [{ id: 'GHSA-1' }] }] },
      [`${OSV}/vulns/GHSA-1`]: { id: 'GHSA-1', database_specific: { severity: 'LOW' } },
      [GH]: { archived: false },
      [`${GH}/commits?per_page=100`]: [],
    });
    const clock = { now: T0 };
    let answer = { status: 'auth_required', auth: 'oauth', http: 401, latencyMs: 5, tlsValidTo: new Date(T0 + 90 * DAY).toISOString() };
    const probed = [];
    const snapshotPath = path.join(tmp, 'snapshot.json');
    const candidates = await loadCandidates(db, { slugTaken: () => false });
    assert.deepEqual(candidates.map((c) => c.endpoint), ['https://y.other.com/mcp']);
    const run = async (options = {}) => runTrust(db, {
      subjects: await loadSubjects(db, listings, { handPicked: new Set() }), candidates, request: s.request, snapshotPath, now: () => clock.now,
      probe: async (url) => { probed.push(url); return answer; }, githubToken: 't', ...options,
    });

    const first = await run();
    assert.deepEqual(first.counts.package, { checked: 1, unsupported: 0, faults: 0, not_started: 0 });
    const v = first.verdicts.get('acme');
    assert.equal(v.tier, 'community_active', 'one day of checks is not enough for more');
    assert.deepEqual([v.provenance, v.facts.auth, v.facts.transport], ['official_vendor', 'oauth', 'sse']);
    assert.deepEqual(v.risk_flags.map((f) => f.id).sort(), ['minor_vulnerability']);
    assert.deepEqual(probed, ['https://mcp.acme.com/mcp', 'https://y.other.com/mcp'], 'listings before candidates');
    assert.equal(candidateCheck(candidates[0], first.signals, T0), true);
    assert.equal(candidateCheck(candidates[0], first.signals, T0 + 60 * DAY), null, 'too old to count');
    assert.equal(candidateCheck({ endpoint: 'https://z.example/mcp', packages: [] }, first.signals, T0), null);
    assert.equal(first.changed, 0, 'a first verdict is not a change');
    const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
    assert.deepEqual(Object.keys(snapshot.servers), ['acme'], 'candidates are not published');
    assert.equal(snapshot.servers.acme.tier, 'community_active');
    assert.deepEqual(fs.readdirSync(tmp).filter((name) => name.endsWith('.tmp')), []);

    // Nothing is due: nothing is called.
    const calls = s.calls.length;
    await run();
    assert.equal(s.calls.length, calls);
    assert.equal(probed.length, 2);

    // A changed registry record is checked again at once.
    await db.run("UPDATE registry_servers SET needs_enrichment = 1 WHERE registry_name = 'com.acme/x'");
    await run();
    assert.ok(s.calls.length > calls);
    assert.equal((await db.get("SELECT needs_enrichment AS n FROM registry_servers WHERE registry_name = 'com.acme/x'")).n, 0);

    // Not when a sync changed the record after we read it.
    await db.run("UPDATE registry_servers SET needs_enrichment = 1 WHERE registry_name = 'com.acme/x'");
    const read = await loadSubjects(db, listings, { handPicked: new Set() });
    await db.run("UPDATE registry_servers SET last_changed_at = 'b' WHERE registry_name = 'com.acme/x'");
    await run({ subjects: read });
    assert.equal((await db.get("SELECT needs_enrichment AS n FROM registry_servers WHERE registry_name = 'com.acme/x'")).n, 1);
    await run();

    // A fault keeps the result until it is too old.
    s.routes[`${NPM}/x/latest`] = { status: 500 };
    clock.now += 8 * DAY;
    assert.equal((await run()).counts.package.faults, 1);
    const reason = async () => (await run({ kinds: [] })).verdicts.get('acme').trust_reasons.some((r) => r.id === 'package_exists');
    assert.equal(await reason(), true);
    clock.now += 14 * DAY;
    assert.equal(await reason(), false, 'too old to count');

    // It stops answering: one event, and a flag that grows into caution.
    answer = { status: 'unreachable', http: null, reason: 'ECONNREFUSED' };
    const others = ['c1', 'c2', 'c3', 'c4'].map((slug) => ({ slug, name: slug, source: 'manual', mcp_endpoint: `https://${slug}.example/mcp` }));
    for (let i = 0; i < 3; i += 1) {
      clock.now += DAY + 1;
      await run({
        kinds: ['endpoint'],
        subjects: await loadSubjects(db, [...listings, ...others], { handPicked: new Set() }),
        dailySamples: (slug) => (slug.startsWith('c') ? [{ at: new Date(clock.now).toISOString(), status: 'ok' }] : []),
        probe: async (url) => (/\/\/c\d/.test(url) ? { status: 'ok', auth: 'none', http: 200 } : answer),
      });
    }
    const events = await db.all("SELECT from_tier, to_tier, flags_added, rules_changed FROM trust_events WHERE slug = 'acme' ORDER BY id DESC LIMIT 1");
    assert.deepEqual(events, [{ from_tier: 'unverified', to_tier: 'caution', flags_added: '["keeps_failing"]', rules_changed: 0 }]);

    // An open first call does not show that no login is needed.
    const open = (await run({ kinds: [], dailySamples: () => [], subjects: (await loadSubjects(db, [{ slug: 'c1', name: 'c1', source: 'manual', mcp_endpoint: 'https://c1.example/mcp' }], { handPicked: new Set() })) })).verdicts.get('c1');
    assert.deepEqual([open.facts.auth, open.risk_flags.map((f) => f.text)], ['unknown', ['Connects without a login. Its tools may still ask for one']]);
    // Old login and certificate results do not count, even when the daily check says the server works.
    const later = clock.now + 40 * DAY;
    const aged = (await run({ kinds: [], now: () => later, dailySamples: () => [{ at: new Date(later).toISOString(), status: 'auth_required' }] })).verdicts.get('acme');
    assert.deepEqual([aged.facts.auth, aged.facts.health.tls_valid_to, aged.facts.health.status], ['unknown', null, 'auth_required']);
    await run({ kinds: [] });

    // New rules are applied without new checks.
    const softer = structuredClone(rules);
    softer.version += 1;
    softer.flags.keeps_failing = 'blocking';
    const again = await run({ kinds: [], rules: softer });
    assert.equal(again.verdicts.get('acme').tier, 'unverified');
    assert.equal((await db.get('SELECT rules_changed AS n FROM trust_events ORDER BY id DESC LIMIT 1')).n, 1);

    assert.equal(JSON.stringify(listings), unchanged, 'no listing is changed');
    await db.run("INSERT INTO sync_lock VALUES ('trust', 'x', ?)", [clock.now + DAY]);
    await assert.rejects(run(), /Another trust run/);
    await db.close();
  },

  async 'the worker keeps the daily results longer than the file does'() {
    const db = await openIntelDb(':memory:');
    const T = Date.parse('2027-01-01T08:00:00Z');
    let file = [];
    const run = async (n, { url = 'https://mcp.acme.com/a', check = true } = {}) => {
      const at = T + n * DAY;
      // The file holds the last 10 results.
      if (check) file = [...file, { at: new Date(at - 3600000).toISOString(), status: 'ok' }].slice(-10);
      const subject = { slug: 'acme', listing: { slug: 'acme' }, record: null, provenance: { class: 'official_vendor', basis: 'vendor_address', publisher: 'acme.com', borrowedName: null },
        endpoint: url, packages: [], repo: null, declaredAuth: 'oauth', transport: 'streamable-http' };
      return (await runTrust(db, { subjects: [subject], kinds: [], dailySamples: () => file, snapshotPath: null, now: () => at })).verdicts.get('acme');
    };
    const tiers = [];
    for (let n = 0; n < 60; n += 1) tiers.push((await run(n)).tier);
    assert.equal(tiers.indexOf('production_verified'), 13, 'the 14th day');
    assert.ok(tiers.slice(13).every((tier) => tier === 'production_verified'), 'and it stays');
    assert.equal((await db.get('SELECT COUNT(*) AS n FROM daily_checks')).n, 45, 'older results are deleted');
    assert.equal((await run(59, { check: false })).tier, 'production_verified', 'a second run on one day adds nothing');
    assert.equal((await db.get('SELECT COUNT(*) AS n FROM daily_checks')).n, 45);

    // The runs stopped for a week: the file still has those days.
    for (let n = 60; n < 67; n += 1) file = [...file, { at: new Date(T + n * DAY - 3600000).toISOString(), status: 'ok' }].slice(-10);
    await run(67);
    assert.equal((await db.get('SELECT COUNT(*) AS n FROM daily_checks')).n, 45);

    // Another address starts again: the results in the file were for the old one.
    const moved = await run(68, { url: 'https://mcp.acme.com/b' });
    assert.deepEqual([moved.tier === 'production_verified', moved.facts.health.days_checked], [false, 1]);
    // It moves while no run copies results: nobody knows which of them were for the new address.
    for (let n = 69; n < 76; n += 1) file = [...file, { at: new Date(T + n * DAY - 3600000).toISOString(), status: 'ok' }].slice(-10);
    const gap = await run(76, { url: 'https://mcp.acme.com/c' });
    assert.equal(gap.facts.health.days_checked, 1);
    // A slash at the end is the same address, and a result that arrives late still counts.
    await run(77, { url: 'https://mcp.acme.com/c' });
    file = [...file, { at: new Date(T + 77 * DAY - 7200000).toISOString(), status: 'unreachable' }];
    const late = await run(77, { url: 'https://mcp.acme.com/c/', check: false });
    assert.deepEqual([late.facts.health.days_checked, late.facts.health.uptime_30d], [2, 0.667]);
    await db.close();
  },

  async 'the worker: a fault on our side is not thousands of dead servers'() {
    const db = await openIntelDb(':memory:');
    const subjects = Array.from({ length: 30 }, (_, i) => ({
      slug: `s${i}`, listing: { slug: `s${i}` }, record: null, provenance: { class: 'third_party_unverified', basis: 'no_registry_record' },
      endpoint: `https://s${i}.example/mcp`, packages: [], repo: null, declaredAuth: 'unknown', transport: 'unknown',
    }));
    const run = (probe) => runTrust(db, { subjects, probe, kinds: ['endpoint'], snapshotPath: null, now: () => T0 });
    const dead = await run(async () => ({ status: 'unreachable', reason: 'ENETUNREACH' }));
    assert.deepEqual(dead.counts.endpoint, { checked: 0, unsupported: 0, faults: 0, not_started: 30 });
    assert.equal((await db.get('SELECT COUNT(*) AS n FROM signals')).n, 0);
    const certificates = await run(async () => ({ status: 'tls_invalid', reason: 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY' }));
    assert.equal(certificates.counts.endpoint.checked, 0, 'our own certificate store can be at fault');
    // Servers that worked before decide, also for a small batch of servers that are really down.
    const dailySamples = (slug) => (/^s[0-4]$/.test(slug) ? [{ at: new Date(T0).toISOString(), status: 'ok' }] : []);
    const few = (probe) => runTrust(db, { subjects, probe, dailySamples, kinds: ['endpoint'], limits: { endpoint: 7 }, snapshotPath: null, now: () => T0 });
    assert.equal((await few(async () => ({ status: 'unreachable' }))).counts.endpoint.checked, 0);
    assert.equal((await few(async (url) => (/s[0-4]\./.test(url) ? { status: 'ok', auth: 'none', http: 200 } : { status: 'unreachable' }))).counts.endpoint.checked, 7);
    const rest = await run(async (url) => (/s[0-4]\./.test(url) ? { status: 'ok', auth: 'none', http: 200 } : { status: 'unreachable' }));
    assert.equal(rest.counts.endpoint.checked, 23, '23 dead servers are saved while the working ones answer');
    await db.close();

    // Down for a part of a batch only: the servers that seemed dead are asked again.
    const other = await openIntelDb(':memory:');
    let calls = 0;
    const partly = await runTrust(other, { subjects, dailySamples, kinds: ['endpoint'], snapshotPath: null, now: () => T0, probe: async () => { calls += 1; return calls <= 12 ? { status: 'unreachable', reason: 'TIMEOUT' } : { status: 'ok', auth: 'none', http: 200 }; } });
    assert.equal(partly.counts.endpoint.checked, 30);
    assert.equal((await other.get("SELECT COUNT(*) AS n FROM signals WHERE json_extract(value, '$.status') = 'ok'")).n, 30);

    // One known server that died does not hold up the others, and the lock is renewed during a slow batch.
    await other.run('DELETE FROM signals');
    const clock = { now: T0 };
    const ends = [];
    const slow = await runTrust(other, {
      subjects, dailySamples: (slug) => (slug === 's0' ? dailySamples(slug) : []), kinds: ['endpoint'], snapshotPath: null, now: () => clock.now,
      probe: async (url) => {
        clock.now += 10 * 60000;
        ends.push((await other.get("SELECT expires_at AS at FROM sync_lock WHERE name = 'trust'")).at - clock.now);
        return url.includes('//s0.') ? { status: 'unreachable' } : { status: 'ok', auth: 'none', http: 200 };
      },
    });
    assert.equal(slow.counts.endpoint.checked, 30);
    assert.ok(ends.length >= 30 && clock.now - T0 > 2 * rules.worker.lockMs);
    assert.ok(ends.at(-1) > 0, 'a long batch keeps its lock');
    await other.close();
  },

  async 'the worker: what cannot be checked does not use up every run, and faults wait longer each time'() {
    const db = await openIntelDb(':memory:');
    const subject = (slug, target) => ({
      slug, listing: { slug }, record: null, provenance: { class: 'third_party_unverified', basis: 'no_registry_record' },
      endpoint: null, packages: [{ target, name: slug, version: null }], repo: null, declaredAuth: 'unknown', transport: 'stdio',
    });
    const s = service({ [`${NPM}/a/latest`]: { status: 500 } });
    const clock = { now: T0 };
    const run = () => runTrust(db, { subjects: [subject('q', 'oci:quay.io/a/b:1'), subject('a', 'npm:a')], request: s.request, kinds: ['package'], snapshotPath: null, now: () => clock.now });
    const first = await run();
    assert.deepEqual(first.counts.package, { checked: 0, unsupported: 1, faults: 1, not_started: 0 });
    assert.ok([...first.verdicts.values()].every((v) => !v.risk_flags.some((f) => f.id === 'package_not_found')));
    const waits = [];
    for (let i = 0; i < 7; i += 1) {
      const { expires_at: at } = await db.get("SELECT expires_at FROM signals WHERE target = 'npm:a'");
      waits.push((Date.parse(at) - clock.now) / 3600000);
      clock.now = Date.parse(at);
      assert.equal((await run()).counts.package.unsupported, 0);
    }
    assert.deepEqual(waits, [6, 12, 24, 48, 96, 192, 192]);
    await db.close();
  },

  async 'the worker: a used-up quota stops one kind only and marks nothing'() {
    const db = await openIntelDb(':memory:');
    const subjects = ['a', 'b', 'c', 'd', 'e', 'f'].map((n) => ({
      slug: n, listing: { slug: n }, record: null, provenance: { class: 'third_party_unverified', basis: 'no_registry_record' },
      endpoint: null, packages: [{ target: `npm:${n}`, name: n, version: null }], repo: `acme/${n}`, declaredAuth: 'unknown', transport: 'stdio',
    }));
    const s = service(Object.fromEntries(subjects.flatMap(({ slug }) => [
      [`https://api.github.com/repos/acme/${slug}`, { status: 403, headers: { 'x-ratelimit-remaining': '0' } }],
      [`${NPM}/${slug}/latest`, manifest('1.0.0')],
    ])));
    const { counts, verdicts } = await runTrust(db, { subjects, request: s.request, kinds: ['package', 'repo'], snapshotPath: null, now: () => T0 });
    assert.equal(counts.package.checked, 6);
    assert.deepEqual(counts.repo, { checked: 0, unsupported: 0, faults: 0, not_started: 6 });
    assert.ok([...verdicts.values()].every((v) => !v.risk_flags.some((f) => f.id === 'repository_not_found')));
    await db.close();
  },
};

(async () => {
  try {
    for (const [name, test] of Object.entries(tests)) {
      try { await test(); } catch (err) { console.error(`FAILED: ${name}`); throw err; }
    }
  } finally {
    fs.rmSync(tmp, { recursive: true });
  }
  console.log(`mcp trust checks OK (${Object.keys(tests).length} tests)`);
})().catch((err) => { console.error(err); process.exit(1); });
