'use strict';

/**
 * Asks a remote MCP server for "initialize" and nothing more: no tool is called and no login is sent.
 * The connection goes to the IP address that was checked, so a DNS answer that changes after the
 * check cannot lead to a private address. Every redirect is checked in the same way.
 */

const https = require('node:https');
const { assertSafePublicUrl } = require('../webmcp/ssrf');

const MAX_REDIRECTS = 3;
const MAX_BYTES = 256 * 1024;
const INITIALIZE = JSON.stringify({
  jsonrpc: '2.0', id: 1, method: 'initialize',
  params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'influzer-mcp-validator', version: '1.0.0' } },
});
const JSON_TYPES = 'application/json, text/event-stream';
const CERTIFICATE_ERROR = /^(CERT_|ERR_TLS_CERT|DEPTH_ZERO|SELF_SIGNED|UNABLE_TO_(VERIFY|GET)|ERR_SSL)/;
/** Our side, or the way there. They say nothing about the server. */
const OUR_FAULT = new Set(['ENETUNREACH', 'EHOSTUNREACH', 'ENETDOWN', 'EADDRNOTAVAIL', 'EMFILE', 'ENFILE', 'DEADLINE']);
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** The JSON-RPC message in a JSON or event-stream reply, or null while it is not complete. */
function rpcMessage(body) {
  const candidates = [body, ...body.split(/\r?\n/).filter((line) => line.startsWith('data:')).map((line) => line.slice(5))];
  for (const candidate of candidates) {
    try {
      const message = JSON.parse(candidate);
      const found = (Array.isArray(message) ? message : [message]).find((m) => m?.jsonrpc === '2.0' && (m.result || m.error));
      if (found) return found;
    } catch { /* not complete, or not JSON */ }
  }
  return null;
}

/** One request to one checked address. Resolves with an `error` code instead of rejecting. */
function send(url, address, { method, headers = {}, body, timeoutMs, ca, endsAt }) {
  return new Promise((resolve) => {
    const started = Date.now();
    let settled = false;
    let tlsValidTo = null;
    let text = '';
    let scanned = 0;
    /** Reads each complete line once, however small the pieces are. */
    const complete = (chunk) => {
      if (!chunk.includes('\n')) return false;
      const end = text.lastIndexOf('\n') + 1;
      const lines = text.slice(scanned, end);
      scanned = end;
      return Boolean(rpcMessage(lines));
    };
    const done = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      req.destroy();
      resolve({ status: 0, headers: {}, text, tlsValidTo, latencyMs: Date.now() - started, ...result });
    };
    const family = address.includes(':') ? 6 : 4;
    const req = https.request(url, {
      method,
      agent: false,
      ca,
      lookup: (host, options, callback) => (options.all ? callback(null, [{ address, family }]) : callback(null, address, family)),
      headers: { 'User-Agent': 'influzer-mcp-validator/1.0', ...headers, ...(body ? { 'Content-Length': Buffer.byteLength(body) } : {}) },
    }, (res) => {
      const reply = { status: res.statusCode, headers: res.headers };
      const stream = String(res.headers['content-type'] || '').includes('text/event-stream');
      // An old SSE server keeps the line open and says nothing until it is asked.
      if (method === 'GET' && stream) { done(reply); return; }
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        text += chunk;
        if (text.length > MAX_BYTES || (stream && complete(chunk))) done(reply);
      });
      res.on('end', () => done(reply));
      res.on('error', () => done(reply));
    });
    // When our own time is used up, for example by a slow DNS answer, the server did not get its full chance.
    const left = endsAt - Date.now();
    const timer = setTimeout(() => done({ error: left < timeoutMs ? 'DEADLINE' : 'TIMEOUT' }), Math.max(1, Math.min(timeoutMs, left)));
    req.on('socket', (socket) => socket.on('secureConnect', () => {
      const validTo = Date.parse(socket.getPeerCertificate()?.valid_to || '');
      if (!Number.isNaN(validTo)) tlsValidTo = new Date(validTo).toISOString();
    }));
    req.on('error', (err) => done({ error: err.code || 'NETWORK' }));
    req.end(body);
  });
}

/** Sends to a public address and follows redirects by hand. @returns {{ res?: object, url?: string, blocked?: string, notFound?: boolean }} */
async function follow(start, request, { resolve, timeoutMs, ca, endsAt }) {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    let target;
    try {
      target = await resolve(url);
    } catch (err) {
      return { blocked: err.message, notFound: err.lookupCode === 'ENOTFOUND' };
    }
    const res = await send(target.href, target.address, { ...request, timeoutMs, ca, endsAt });
    if (res.status < 300 || res.status >= 400 || !res.headers.location) return { res, url };
    let next;
    try { next = new URL(res.headers.location, url).href; } catch { return { res, url }; }
    if (/login|signin|sign-in|oauth|authorize|\bsso\b/i.test(next)) return { res: { ...res, status: 401 }, url };
    url = next;
  }
  return { blocked: 'Too many redirects', notFound: false };
}

async function usesOauth(res, url, options) {
  if (/resource_metadata|authorization_uri/i.test(String(res.headers['www-authenticate'] || ''))) return true;
  const meta = await follow(`${new URL(url).origin}/.well-known/oauth-protected-resource`, { method: 'GET', headers: { Accept: 'application/json' } }, options);
  try {
    return meta.res?.status === 200 && Array.isArray(JSON.parse(meta.res.text).authorization_servers);
  } catch {
    return false;
  }
}

async function attempt(url, options) {
  const first = await follow(url, {
    method: 'POST', body: INITIALIZE, headers: { 'Content-Type': 'application/json', Accept: JSON_TYPES },
  }, options);
  // A name that does not exist is down. An address we may not call, or a DNS fault on our side, is not known.
  if (first.blocked) return { status: first.notFound ? 'unreachable' : 'inconclusive', reason: first.blocked };
  let { res } = first;
  const base = { http: res.status || null, latencyMs: res.latencyMs, tlsValidTo: res.tlsValidTo };
  if (OUR_FAULT.has(res.error)) return { ...base, status: 'inconclusive', reason: res.error };
  if (res.error) return { ...base, status: CERTIFICATE_ERROR.test(res.error) ? 'tls_invalid' : 'unreachable', reason: res.error, retry: !CERTIFICATE_ERROR.test(res.error) };
  // Many servers answer this first call for everyone and ask for a login later. Some of them announce it.
  const openAuth = async () => (await usesOauth(res, first.url, options) ? 'oauth' : 'none');
  if (res.status === 200 && rpcMessage(res.text)?.result) return { ...base, status: 'ok', auth: await openAuth() };
  if ([400, 404, 405].includes(res.status)) {
    // The older SSE transport is opened with GET.
    const old = await follow(url, { method: 'GET', headers: { Accept: 'text/event-stream' } }, options);
    if (old.res?.status === 200 && String(old.res.headers['content-type'] || '').includes('text/event-stream')) return { ...base, http: 200, status: 'ok', auth: await openAuth() };
    if (old.res?.status === 401) res = old.res;
  }
  if (res.status === 401 || (res.status === 403 && res.headers['www-authenticate'])) {
    return { ...base, http: res.status, status: 'auth_required', auth: await usesOauth(res, first.url, options) ? 'oauth' : null };
  }
  if (res.status === 404 || res.status === 410) return { ...base, status: 'unreachable', reason: `HTTP ${res.status}` };
  if (res.status >= 500) return { ...base, status: 'unreachable', reason: `HTTP ${res.status}`, retry: true };
  return { ...base, status: 'inconclusive', reason: `HTTP ${res.status}` };
}

/**
 * @param {object} options
 * @param {(url: string) => Promise<{ href: string, address: string }>} [options.resolve] throws for an address that is not public
 *   auth 'none': no login for this first call. It does not say that the tools need none.
 * @returns {Promise<{ status: 'ok'|'auth_required'|'unreachable'|'tls_invalid'|'inconclusive', auth?: 'none'|'oauth'|null, http, latencyMs, tlsValidTo, reason? }>}
 */
async function probeEndpoint(url, { timeoutMs = 15000, retryMs = 3000, deadlineMs = 60000, ca, resolve = assertSafePublicUrl } = {}) {
  // One end for all redirects, extra requests and the second try together.
  const options = { timeoutMs, ca, resolve, endsAt: Date.now() + deadlineMs };
  let result = await attempt(url, options);
  if (result.retry) {
    await wait(retryMs);
    result = await attempt(url, options);
  }
  delete result.retry;
  return result;
}

module.exports = { probeEndpoint, rpcMessage };
