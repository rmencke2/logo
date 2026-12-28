#!/usr/bin/env node
'use strict';

/** Runs the verifier in real Chrome against pages served from this machine. Needs Chrome and openssl. */

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const os = require('node:os');
const path = require('node:path');
const { publicResolver } = require('../services/webmcp/publicProxy');
const { startVerifier } = require('../services/webmcp/siteVerifier');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'webmcp-verifier-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=test', '-keyout', `${dir}/key.pem`, '-out', `${dir}/cert.pem`], { stdio: 'ignore' });

const register = (names, delay = 0) => `<!doctype html><title>Shop</title><script>
  setTimeout(() => { for (const name of ${JSON.stringify(names)}) document.modelContext.registerTool({
    name, description: name, inputSchema: { type: 'object' }, execute: () => fetch('/tool-was-run') }); }, ${delay});
</script>`;

let port;
let canaryPort;
const PAGES = {
  'live.example': { '/': () => register(['search', 'buy'], 1500) },
  'degraded.example': { '/': () => register(['search']) },
  'renamed.example': { '/': () => register(['other']) },
  'hanging.example': { '/': () => `${register(['search', 'buy'])}<script>document.modelContext.getTools = () => new Promise(() => {});</script>` },
  'frozen.example': { '/': () => '<title>Busy</title><script>setTimeout(() => { for (;;); }, 100);</script>' },
  'popup.example': { '/': () => `${register(['search', 'buy'])}<script>window.open('/popup');</script>` },
  // Asks its own MCP server which tools exist, as camarasa.net does. It also tries to run one.
  'listing.example': {
    '/': () => `<title>Homes</title><script>
      const ask = (method) => fetch('/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method }) });
      ask('tools/call').catch(() => {}).then(() => ask('tools/list')).then((res) => res.json()).then(({ result }) => {
        for (const { name } of result.tools) document.modelContext.registerTool({ name, description: name, inputSchema: { type: 'object' }, execute: () => {} });
      });
    </script>`,
    '/mcp': () => JSON.stringify({ jsonrpc: '2.0', id: 1, result: { tools: [{ name: 'search' }, { name: 'buy' }] } }),
  },
  'silent.example': { '/': () => '<title>Nothing here</title>' },
  'second.example': { '/': () => '<title>Home</title>', '/tools': () => register(['a']) },
  'closed.example': { '/robots.txt': () => 'User-agent: *\nDisallow: /', '/': () => register(['search']) },
  'jump.example': { '/': () => [302, { location: `https://www.jump.example:${port}/in` }] },
  'www.jump.example': { '/robots.txt': () => 'User-agent: *\nDisallow: /in', '/in': () => register(['search']) },
  'away.example': { '/': () => [302, { location: `https://live.example:${port}/` }] },
  'forbidden.example': { '/': () => [403, {}] },
  'missing.example': {},
  'broken-robots.example': { '/robots.txt': () => [503, {}], '/': () => register(['search']) },
  'attack.example': {
    '/': () => `${register(['search'])}<iframe src="http://127.0.0.1:${canaryPort}/frame"></iframe><script>
      alert('hello');
      fetch('/order', { method: 'POST', body: 'x' }).catch(() => {});
      navigator.sendBeacon('/track', 'x');
      fetch('http://127.0.0.1:${canaryPort}/fetch', { mode: 'no-cors' }).catch(() => {});
      fetch('http://localhost:${canaryPort}/name', { mode: 'no-cors' }).catch(() => {});
      new WebSocket('ws://127.0.0.1:${canaryPort}/socket');
    </script>`,
  },
};

const requests = [];
const listen = (server) => new Promise((done) => { server.listen(0, '127.0.0.1', () => done(server.address().port)); });

async function main() {
  const server = https.createServer({ key: fs.readFileSync(`${dir}/key.pem`), cert: fs.readFileSync(`${dir}/cert.pem`) }, (req, res) => {
    const host = req.headers.host.split(':')[0];
    const entry = { method: req.method, url: `${host}${req.url}`, agent: req.headers['user-agent'], body: '' };
    requests.push(entry);
    req.on('data', (chunk) => { entry.body += chunk; });
    const answer = PAGES[host]?.[req.url]?.() ?? [404, {}];
    const [status, headers] = Array.isArray(answer) ? answer : [200, { 'content-type': req.url === '/robots.txt' ? 'text/plain' : 'text/html' }];
    res.writeHead(status, headers);
    res.end(Array.isArray(answer) ? '' : answer);
  });
  let canaryHits = 0;
  const canary = http.createServer((req, res) => { canaryHits += 1; res.end(); });
  canary.on('upgrade', (req, socket) => { canaryHits += 1; socket.destroy(); });
  port = await listen(server);
  canaryPort = await listen(canary);

  // Our test names live on this machine. Everything else goes through the real rule.
  const real = publicResolver(async (host) => {
    if (host === 'localhost') return [{ address: '127.0.0.1' }];
    throw Object.assign(new Error('unknown'), { code: 'ENOTFOUND' });
  });
  const verifier = await startVerifier({
    sandbox: process.env.WEBMCP_TEST_NO_SANDBOX !== '1',
    toolsMs: 3000,
    args: ['--ignore-certificate-errors'],
    ports: new Set([port, canaryPort]),
    resolve: async (host) => (Object.hasOwn(PAGES, host) ? '127.0.0.1' : real(host)),
  });
  const check = async (host, tools = ['search', 'buy', 'pay']) => {
    const { status, reason } = await verifier.check({
      host, canonical_url: `https://${host}:${port}/`, tools: tools.map((tool) => (typeof tool === 'string' ? { name: tool } : tool)),
    });
    return reason ? `${status}:${reason}` : status;
  };
  try {
    const cases = {
      'live.example': 'verified_live',
      'degraded.example': 'degraded',
      'renamed.example': 'degraded:other_tools',
      'hanging.example': 'verified_live',
      'frozen.example': 'unreachable:timeout',
      'popup.example': 'verified_live',
      'listing.example': 'verified_live',
      'silent.example': 'not_detected',
      'closed.example': 'not_checked:robots',
      'jump.example': 'not_checked:robots',
      'away.example': 'unreachable:moved',
      'forbidden.example': 'not_checked:blocked',
      'missing.example': 'unreachable:http_error',
      'broken-robots.example': 'not_checked:robots',
      'nowhere.example': 'unreachable:dns',
      'attack.example': 'degraded',
    };
    const got = Object.fromEntries(await Promise.all(Object.keys(cases).map(async (host) => [host, await check(host)])));
    assert.deepEqual(got, cases);
    assert.equal(await check('second.example', [{ name: 'home' }, { name: 'home2' }, { name: 'a', page_url: '/tools' }]), 'degraded');

    const urls = requests.map((request) => request.url);
    assert.ok(!urls.some((url) => url.endsWith('/tool-was-run')), 'a tool was run');
    assert.ok(!urls.includes('closed.example/') && !urls.includes('www.jump.example/in') && !urls.includes('broken-robots.example/'), 'a page robots.txt closes was opened');
    assert.equal(urls.filter((url) => url === 'live.example/robots.txt').length >= 1, true);
    assert.ok(requests.every((request) => /InfluzerWebMcpScanner\/[\d.]+ \(\+https:/.test(request.agent)), 'every request says who we are');
    assert.ok(!urls.includes('popup.example/popup'), 'a popup was opened');
    const sent = requests.filter((request) => request.method !== 'GET');
    assert.ok(sent.length > 0);
    for (const { method, url, body } of sent) assert.deepEqual([method, url, JSON.parse(body).method], ['POST', 'listing.example/mcp', 'tools/list'], 'a request that does not only read was sent');
    assert.equal(canaryHits, 0, 'a page reached a private address');
  } finally {
    await verifier.close();
    server.close();
    canary.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

main().then(() => {
  console.log('webmcp site verifier ok (real Chrome)');
  process.exit(0);
}, (err) => {
  console.error(err);
  process.exit(1);
});
