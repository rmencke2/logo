/**
 * All outbound traffic, from the fetcher and from Chrome, goes through one local proxy.
 * It resolves each host itself and connects to the address it checked, so a redirect,
 * a subresource or a changed DNS answer cannot reach a private network.
 */
import dns from 'node:dns/promises';
import http from 'node:http';
import net from 'node:net';
import tls from 'node:tls';
import { brotliDecompressSync, gunzipSync, inflateSync } from 'node:zlib';
import { CheckError } from './types.ts';

export const USER_AGENT = 'InfluzerWebMCPCheck/0.1 (+https://influzer.ai/webmcp)';

// Two lists: Node also tests IPv4 addresses against IPv6 ranges, as ::ffff:a.b.c.d.
const blocked4 = new net.BlockList();
const blocked6 = new net.BlockList();
for (const [addr, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked4.addSubnet(addr, bits, 'ipv4');
// Global unicast is 2000::/3. Everything else, plus the ranges that embed IPv4, is refused.
for (const [addr, bits] of [
  ['::', 3], ['4000::', 2], ['8000::', 1], ['2001::', 32], ['2001:db8::', 32], ['2002::', 16],
] as const) blocked6.addSubnet(addr, bits, 'ipv6');

export function isPrivateAddress(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 0) return true;
  return family === 6 ? blocked6.check(ip, 'ipv6') : blocked4.check(ip, 'ipv4');
}

export function parseTarget(input: string): URL {
  const raw = input.trim();
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new CheckError('invalid-url', 'That is not a valid URL.');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new CheckError('invalid-url', 'Only http and https URLs can be checked.');
  if (url.username || url.password) throw new CheckError('invalid-url', 'URLs with a username or password are not allowed.');
  url.hash = '';
  return url;
}

const bareHost = (h: string) => h.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();

/** Cheap check on the name alone, for early rejection. The proxy does the real one. */
export function assertPublicName(url: URL): void {
  const host = bareHost(url.hostname);
  const local = host === 'localhost' || /\.(localhost|local|internal|home\.arpa)$/.test(host);
  if (local || (net.isIP(host) ? isPrivateAddress(host) : !host.includes('.'))) {
    throw new CheckError('blocked-target', 'Private and local addresses cannot be checked.');
  }
}

const HOP_BY_HOP = ['connection', 'keep-alive', 'proxy-authenticate', 'proxy-connection', 'trailer', 'transfer-encoding', 'upgrade'];

export interface GuardOptions {
  /** Allow private addresses. For local fixtures only. */
  allowPrivate?: boolean;
  /** Forward through this proxy, which then does the DNS lookups. */
  upstream?: string;
}
export interface Guard { url: string; blocked: () => number; close: () => Promise<void> }

export async function startGuard(opts: GuardOptions = {}): Promise<Guard> {
  const upstream = opts.upstream ? new URL(opts.upstream) : null;
  const upstreamAuth: Record<string, string> = upstream?.username
    ? { 'proxy-authorization': 'Basic ' + Buffer.from(`${decodeURIComponent(upstream.username)}:${decodeURIComponent(upstream.password)}`).toString('base64') }
    : {};
  let refused = 0;
  const sockets = new Set<net.Socket>();

  async function resolve(hostname: string, port: number): Promise<{ address: string; viaUpstream: boolean }> {
    const host = bareHost(hostname);
    if (opts.allowPrivate && (host === 'localhost' || net.isIP(host))) return { address: host === 'localhost' ? '127.0.0.1' : host, viaUpstream: false };
    assertPublicName(new URL(`http://${net.isIPv6(host) ? `[${host}]` : host}/`));
    if (![80, 443, 8080, 8443].includes(port)) throw new Error('port not allowed');
    if (net.isIP(host)) return { address: host, viaUpstream: upstream !== null };
    if (upstream) return { address: host, viaUpstream: true };
    const records = await dns.lookup(host, { all: true });
    if (!records.length || records.some((r) => isPrivateAddress(r.address))) throw new Error('private address');
    return { address: (records.find((r) => r.family === 4) ?? records[0]!).address, viaUpstream: false };
  }

  const server = http.createServer((req, res) => {
    void (async () => {
      const target = new URL(req.url ?? '');
      if (target.protocol !== 'http:') throw new Error('bad scheme');
      const port = Number(target.port || 80);
      const { address, viaUpstream } = await resolve(target.hostname, port);
      const headers = { ...req.headers };
      delete headers['proxy-connection'];
      delete headers['proxy-authorization'];
      const out = viaUpstream && upstream
        ? http.request({ host: upstream.hostname, port: upstream.port, method: req.method, path: target.href, headers: { ...headers, ...upstreamAuth } })
        : http.request({ host: address, port, method: req.method, path: target.pathname + target.search, headers });
      out.setTimeout(30_000, () => out.destroy(new Error('timeout')));
      out.on('response', (r) => {
        r.on('error', () => res.destroy());
        // writeHead throws on a malformed status or header, and an exception here would end the process.
        try {
          const headers = { ...r.headers };
          for (const h of HOP_BY_HOP) delete headers[h];
          res.writeHead(r.statusCode ?? 502, headers);
          r.pipe(res);
        } catch { r.destroy(); if (!res.headersSent) res.writeHead(502); res.end(); }
      });
      out.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
      req.pipe(out);
    })().catch(() => { refused++; if (!res.headersSent) res.writeHead(403); res.end(); });
  });

  server.on('connect', (req, client: net.Socket, head: Buffer) => {
    client.on('error', () => client.destroy());
    void (async () => {
      const m = /^(.*):(\d+)$/.exec(req.url ?? '');
      if (!m) throw new Error('bad target');
      const port = Number(m[2]);
      const { address, viaUpstream } = await resolve(m[1]!, port);
      let remote: net.Socket;
      if (viaUpstream && upstream) {
        remote = await new Promise<net.Socket>((ok, fail) => {
          const c = http.request({ host: upstream.hostname, port: upstream.port, method: 'CONNECT', path: `${m[1]}:${port}`, headers: { host: `${m[1]}:${port}`, ...upstreamAuth } });
          c.setTimeout(20_000, () => c.destroy(new Error('timeout')));
          c.on('connect', (r, s) => (r.statusCode === 200 ? ok(s) : (s.destroy(), fail(new Error(`upstream ${r.statusCode}`)))));
          c.on('response', () => fail(new Error('upstream refused')));
          c.on('error', fail);
          c.end();
        });
      } else {
        remote = net.connect(port, address);
        await new Promise<void>((ok, fail) => { remote.once('connect', ok); remote.once('error', fail); remote.setTimeout(20_000, () => fail(new Error('timeout'))); });
        remote.setTimeout(0);
      }
      sockets.add(remote);
      remote.on('close', () => { sockets.delete(remote); client.destroy(); });
      remote.on('error', () => client.destroy());
      client.on('close', () => remote.destroy());
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head.length) remote.write(head);
      remote.pipe(client);
      client.pipe(remote);
    })().catch(() => { refused++; client.end('HTTP/1.1 403 Forbidden\r\n\r\n'); });
  });
  server.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });

  await new Promise<void>((ok, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', ok); });
  const { port } = server.address() as net.AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    blocked: () => refused,
    close: () => new Promise((ok) => { for (const s of sockets) s.destroy(); server.close(() => ok()); }),
  };
}

export interface Fetched { url: string; status: number; headers: http.IncomingHttpHeaders; body: string; truncated: boolean }

export async function fetchText(target: string, guard: Guard, opts: { maxBytes?: number; timeoutMs?: number; userAgent?: string; accept?: string } = {}): Promise<Fetched> {
  const maxBytes = opts.maxBytes ?? 5_000_000;
  const deadline = Date.now() + (opts.timeoutMs ?? 15_000);
  let current = target;
  for (let hop = 0; hop < 6; hop++) {
    const r = await once(current, guard, maxBytes, Math.max(1, deadline - Date.now()), opts);
    const location = r.headers.location;
    if (r.status >= 300 && r.status < 400 && location) {
      current = parseTarget(new URL(location, current).href).href;
      continue;
    }
    return r;
  }
  throw new Error('Too many redirects');
}

/** Open a tunnel through the guard. Done by hand, so no Node version can quietly connect directly. */
function tunnel(target: URL, guard: Guard, timeoutMs: number): Promise<net.Socket> {
  const host = `${target.hostname}:${target.port || 443}`;
  const proxy = new URL(guard.url);
  return new Promise((ok, fail) => {
    const req = http.request({ host: proxy.hostname, port: proxy.port, method: 'CONNECT', path: host, headers: { host }, agent: false });
    req.setTimeout(timeoutMs, () => req.destroy(new Error('Timed out')));
    req.on('connect', (r, socket) => {
      if (r.statusCode !== 200) { socket.destroy(); fail(new Error('The address was refused or unreachable')); return; }
      const servername = bareHost(target.hostname);
      const secure = tls.connect({ socket, ...(net.isIP(servername) ? {} : { servername }) });
      secure.setTimeout(timeoutMs, () => secure.destroy(new Error('Timed out')));
      secure.once('secureConnect', () => { secure.setTimeout(0); secure.off('error', fail); ok(secure); });
      secure.once('error', fail);
      socket.once('error', fail);
    });
    req.on('response', () => fail(new Error('The address was refused or unreachable')));
    req.on('error', fail);
    req.end();
  });
}

async function once(target: string, guard: Guard, maxBytes: number, timeoutMs: number, opts: { userAgent?: string; accept?: string }): Promise<Fetched> {
  const url = new URL(target);
  const proxy = new URL(guard.url);
  const deadline = Date.now() + timeoutMs;
  const socket = url.protocol === 'https:' ? await tunnel(url, guard, timeoutMs) : null;
  return new Promise((ok, fail) => {
    const finish = (fn: () => void) => { clearTimeout(timer); socket?.destroy(); fn(); };
    const req = http.request({
      ...(socket ? { createConnection: () => socket, path: url.pathname + url.search } : { host: proxy.hostname, port: proxy.port, path: url.href, agent: false }),
      headers: { host: url.host, 'user-agent': opts.userAgent ?? USER_AGENT, accept: opts.accept ?? '*/*', 'accept-encoding': 'gzip, deflate, br', connection: 'close' },
    }, (res) => {
      const chunks: Buffer[] = [];
      let size = 0;
      let truncated = false;
      const done = () => finish(() => {
        try {
          let buf: Buffer = Buffer.concat(chunks);
          const enc = res.headers['content-encoding'];
          const limit = { maxOutputLength: maxBytes * 4 };
          if (!truncated && buf.length) {
            if (enc === 'gzip') buf = gunzipSync(buf, limit);
            else if (enc === 'br') buf = brotliDecompressSync(buf, limit);
            else if (enc === 'deflate') buf = inflateSync(buf, limit);
          } else if (truncated && enc) buf = Buffer.alloc(0);
          ok({ url: target, status: res.statusCode ?? 0, headers: res.headers, body: buf.toString('utf8'), truncated });
        } catch (e) { fail(e as Error); }
      });
      res.on('data', (c: Buffer) => {
        if (truncated) return;
        size += c.length;
        if (size > maxBytes) { truncated = true; res.destroy(); done(); } else chunks.push(c);
      });
      res.on('end', done);
      res.on('error', (e) => { if (!truncated) finish(() => fail(e)); });
    });
    const timer = setTimeout(() => req.destroy(new Error('Timed out')), Math.max(1, deadline - Date.now()));
    req.on('error', (e) => finish(() => fail(e)));
    req.end();
  });
}
