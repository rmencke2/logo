'use strict';

/**
 * Requests to addresses that strangers give us.
 * One DNS answer is checked and then used for the connection, so a second answer cannot lead inside.
 * Every redirect is checked again. Time and size are limited. Only https is contacted.
 */

const https = require('node:https');
const { assertSafePublicUrl } = require('../webmcp/ssrf');
const { isPublic } = require('../webmcp/publicProxy');

const MAX_REDIRECTS = 3;
const USER_AGENT = 'influzer-mcp-validator/1.0 (+https://www.influzer.ai/methodology)';

class AddressError extends Error {
  /** @param {'private'|'not_found'|'invalid'|'dns'} code */
  constructor(code) { super(code); this.code = code; }
}

/** @returns {Promise<{ href: string, address: string }>} throws AddressError */
async function resolvePublic(raw) {
  let target;
  try {
    target = await assertSafePublicUrl(String(raw).replace(/^http:/i, 'https:'));
  } catch (err) {
    if (err.lookupCode) throw new AddressError(['ENOTFOUND', 'ENODATA'].includes(err.lookupCode) ? 'not_found' : 'dns');
    if (/private|local hostname|numeric|invalid hostname/i.test(err.message)) throw new AddressError('private');
    throw new AddressError('invalid');
  }
  if (!isPublic(target.address)) throw new AddressError('private');
  const port = Number(new URL(target.href).port || 443);
  if (port !== 443 && port < 1024) throw new AddressError('invalid'); // no mail, SSH or other system services
  return { href: target.href, address: target.address };
}

function send(url, address, { method, headers, body, timeoutMs, maxBytes, ca, until }) {
  return new Promise((resolve) => {
    let settled = false;
    let text = '';
    let size = 0;
    const done = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      req.destroy();
      resolve({ status: 0, headers: {}, text, tooLarge: false, ...result });
    };
    const family = address.includes(':') ? 6 : 4;
    const req = https.request(url, {
      method, ca, agent: false,
      lookup: (host, options, callback) => (options.all ? callback(null, [{ address, family }]) : callback(null, address, family)),
      headers: { 'User-Agent': USER_AGENT, 'Accept-Encoding': 'identity', ...headers, ...(body ? { 'Content-Length': Buffer.byteLength(body) } : {}) },
    }, (res) => {
      const reply = { status: res.statusCode, headers: res.headers };
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        size += Buffer.byteLength(chunk);
        if (size > maxBytes) { done({ ...reply, tooLarge: true }); return; }
        text += chunk;
        // Some servers keep the stream open after the answer.
        if (until && until(text, reply, chunk)) done(reply);
      });
      res.on('end', () => done(reply));
      res.on('error', () => done(reply));
      if (until && until('', reply)) done(reply);
    });
    const timer = setTimeout(() => done({ error: 'TIMEOUT' }), Math.max(1, timeoutMs));
    req.on('error', (err) => done({ error: err.code || 'NETWORK' }));
    req.end(body);
  });
}

/**
 * @param {string} start
 * @param {{ method?: string, headers?: object, body?: string, bearer?: string, timeoutMs?: number, endsAt?: number, maxBytes?: number,
 *   until?: (text: string, reply: object) => boolean, resolve?: typeof resolvePublic, ca?: Buffer }} [options]
 *   bearer goes to the origin it was given for and nowhere else.
 * @returns {Promise<{ status: number, headers: object, text: string, url: string, error?: string, tooLarge: boolean }>} throws AddressError
 */
async function safeFetch(start, { method = 'GET', headers = {}, body, bearer, timeoutMs = 10000, endsAt = Infinity, maxBytes = 512 * 1024, until, resolve = resolvePublic, ca } = {}) {
  let url = String(start).replace(/^http:/i, 'https:');
  const { origin } = new URL(url);
  const deadline = Math.min(endsAt, Date.now() + timeoutMs * 2);
  for (let hop = 0; ; hop += 1) {
    const target = await resolve(url);
    const left = deadline - Date.now();
    if (left <= 0) return { status: 0, headers: {}, text: '', url, error: 'TIMEOUT', tooLarge: false };
    const auth = bearer && new URL(url).origin === origin ? { Authorization: `Bearer ${bearer}` } : {};
    const res = await send(target.href, target.address, { method, headers: { ...headers, ...auth }, body, timeoutMs: Math.min(timeoutMs, left), maxBytes, ca, until });
    if (res.status < 300 || res.status >= 400 || !res.headers.location) return { ...res, url };
    let next;
    try { next = new URL(res.headers.location, url); } catch { return { ...res, url }; }
    if (/login|signin|sign-in|oauth|authorize|\bsso\b/i.test(next.href)) return { ...res, status: 401, url };
    // A key was given for one place. Following it elsewhere would only fail.
    if (bearer && next.origin !== origin) return { ...res, url, error: 'KEY_REDIRECT' };
    if (hop >= MAX_REDIRECTS) return { ...res, url, error: 'REDIRECTS' };
    url = next.href;
  }
}

module.exports = { safeFetch, resolvePublic, AddressError };
