'use strict';

/**
 * A local proxy that only connects to public addresses.
 *
 * The verifier opens thousands of pages it does not control. Checking a URL and then letting the browser look the
 * name up again leaves a gap: the second answer can be a private address. Here one lookup is both checked and used,
 * for every request the browser makes, including redirects, workers and WebSockets.
 */

const dns = require('dns').promises;
const http = require('http');
const net = require('net');
const { isPrivateIp } = require('./ssrf');

const PORTS = new Set([80, 443]);
const IDLE_MS = 30000;
const DNS_TTL_MS = 60000;
// They describe one connection, so a proxy does not pass them on.
const HOP_HEADERS = ['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'proxy-connection', 'te', 'trailer', 'upgrade'];

/** Ranges that are not the public internet and that isPrivateIp does not know. */
const SPECIAL = new net.BlockList();
for (const [range, bits] of [['192.0.0.0', 24], ['192.0.2.0', 24], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24]]) SPECIAL.addSubnet(range, bits, 'ipv4');
SPECIAL.addAddress('168.63.129.16', 'ipv4'); // Azure's host service. GitHub runs its jobs on Azure.
const PUBLIC_V6 = new net.BlockList();
PUBLIC_V6.addSubnet('2000::', 3, 'ipv6');
for (const [range, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) SPECIAL.addSubnet(range, bits, 'ipv6');

function isPublic(address) {
  const family = net.isIP(address);
  if (!family || isPrivateIp(address)) return false;
  if (family === 4) return !SPECIAL.check(address, 'ipv4');
  return PUBLIC_V6.check(address, 'ipv6') && !SPECIAL.check(address, 'ipv6');
}

function withoutHopHeaders(headers) {
  const kept = { ...headers };
  for (const name of HOP_HEADERS) delete kept[name];
  return kept;
}

/** Looks a hostname up once and refuses it when any answer is private. */
function publicResolver(lookup = (host) => dns.lookup(host, { all: true, verbatim: true })) {
  const cache = new Map();
  return async function resolve(rawHost) {
    const host = String(rawHost || '').toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
    if (net.isIP(host)) {
      if (!isPublic(host)) throw Object.assign(new Error('Private address'), { code: 'EPRIVATE' });
      return host;
    }
    const cached = cache.get(host);
    if (cached && cached.until > Date.now()) return cached.address;
    const records = await lookup(host);
    if (!records.length || !records.every((record) => isPublic(record.address))) {
      throw Object.assign(new Error('Private address'), { code: 'EPRIVATE' });
    }
    const { address } = records.find((record) => net.isIPv4(record.address)) || records[0];
    if (cache.size > 5000) cache.clear();
    cache.set(host, { address, until: Date.now() + DNS_TTL_MS });
    return address;
  };
}

/** @returns {Promise<{port: number, close: () => Promise<void>}>} */
async function startPublicProxy({ resolve = publicResolver(), ports = PORTS } = {}) {
  const sockets = new Set();
  const track = (socket) => {
    sockets.add(socket);
    socket.setTimeout(IDLE_MS, () => socket.destroy());
    socket.on('error', () => socket.destroy());
    socket.on('close', () => sockets.delete(socket));
    return socket;
  };

  const server = http.createServer(async (req, res) => {
    const refuse = () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    };
    try {
      const url = new URL(req.url);
      const port = Number(url.port || 80);
      if (url.protocol !== 'http:' || !ports.has(port)) return refuse();
      const address = await resolve(url.hostname);
      const headers = { ...withoutHopHeaders(req.headers), host: url.host };
      const upstream = http.request({ host: address, port, method: req.method, path: url.pathname + url.search, headers, timeout: IDLE_MS });
      upstream.on('response', (answer) => {
        answer.on('error', () => res.destroy());
        try {
          res.writeHead(answer.statusCode, withoutHopHeaders(answer.headers));
          answer.pipe(res);
        } catch { // a status or header that Node refuses to send on
          upstream.destroy();
          refuse();
        }
      });
      upstream.on('timeout', () => upstream.destroy());
      upstream.on('error', refuse);
      res.on('close', () => upstream.destroy());
      return req.pipe(upstream);
    } catch {
      return refuse();
    }
  });
  server.on('connection', track);

  server.on('connect', async (req, client, head) => {
    try {
      const url = new URL(`http://${req.url}`);
      const port = Number(url.port || 80);
      if (!ports.has(port)) throw new Error('Port not allowed');
      const address = await resolve(url.hostname);
      if (client.destroyed) return;
      const upstream = track(net.connect(port, address));
      upstream.once('connect', () => {
        client.write('HTTP/1.1 200 OK\r\n\r\n');
        if (head.length) upstream.write(head);
        upstream.pipe(client);
        client.pipe(upstream);
      });
      upstream.on('error', () => client.destroy());
      upstream.on('close', () => client.destroy());
      client.on('close', () => upstream.destroy());
    } catch {
      client.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
    }
  });

  await new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', done);
  });
  return {
    port: server.address().port,
    close: () => new Promise((done) => {
      server.close(done);
      for (const socket of sockets) socket.destroy();
    }),
  };
}

module.exports = { publicResolver, startPublicProxy, isPublic };
