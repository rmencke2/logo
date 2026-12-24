'use strict';

const dns = require('dns').promises;
const https = require('https');
const net = require('net');
const { isPrivateIp } = require('./webmcp/ssrf');

const CONNECT_TIMEOUT_MS = Number(process.env.MCP_SUBMIT_CONNECT_TIMEOUT_MS) || 5000;
const TOTAL_TIMEOUT_MS = Number(process.env.MCP_SUBMIT_TOTAL_TIMEOUT_MS) || 15000;
const MAX_REDIRECTS = Number(process.env.MCP_SUBMIT_MAX_REDIRECTS) || 3;
const MAX_BYTES = Number(process.env.MCP_SUBMIT_MAX_BYTES) || 1024 * 1024;

function normalizeSubmitUrl(raw) {
  const parsed = new URL(String(raw || '').trim());
  if (parsed.protocol !== 'https:') {
    throw new Error('Only https URLs are allowed');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with credentials are not allowed');
  }
  parsed.hash = '';
  let href = parsed.toString();
  if (href.endsWith('/') && parsed.pathname === '/') href = href.slice(0, -1);
  return href;
}

async function resolvePinnedAddress(hostname, lookup = dns.lookup) {
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) throw new Error('Private IP addresses are not allowed');
    return hostname;
  }
  const records = await lookup(hostname, { all: true, verbatim: true });
  if (!records.length) throw new Error('Hostname could not be resolved');
  for (const rec of records) {
    if (isPrivateIp(rec.address)) {
      throw new Error('Hostname resolves to a private address');
    }
  }
  const v4 = records.find((rec) => net.isIPv4(rec.address));
  return (v4 || records[0]).address;
}

function requestPinned(url, address, { method, body, headers, deadline }) {
  return new Promise((resolve, reject) => {
    const remaining = Math.max(1, deadline - Date.now());
    const req = https.request(
      {
        host: address,
        servername: url.hostname,
        path: `${url.pathname}${url.search}`,
        method,
        headers: {
          Host: url.hostname,
          Accept: 'application/json, text/event-stream',
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body || ''),
          ...headers,
        },
        timeout: Math.min(CONNECT_TIMEOUT_MS, remaining),
      },
      (res) => {
        const chunks = [];
        let size = 0;
        res.on('data', (chunk) => {
          size += chunk.length;
          if (size > MAX_BYTES) {
            req.destroy();
            reject(new Error('Response exceeded 1 MB'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Connect timeout'));
    });
    req.on('error', reject);
    const timer = setTimeout(() => {
      req.destroy();
      reject(new Error('Total timeout'));
    }, remaining);
    req.on('close', () => clearTimeout(timer));
    if (body) req.write(body);
    req.end();
  });
}

async function fetchPinned(rawUrl, { method = 'POST', body = '', headers = {}, lookup } = {}) {
  const deadline = Date.now() + TOTAL_TIMEOUT_MS;
  let current = normalizeSubmitUrl(rawUrl);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (Date.now() > deadline) throw new Error('Total timeout');
    const url = new URL(current);
    const address = await resolvePinnedAddress(url.hostname, lookup);
    const res = await requestPinned(url, address, { method, body, headers, deadline });
    if (res.status >= 300 && res.status < 400 && res.headers.location) {
      if (hop === MAX_REDIRECTS) throw new Error('Too many redirects');
      current = normalizeSubmitUrl(new URL(res.headers.location, current).toString());
      continue;
    }
    return { ...res, finalUrl: current, address };
  }
  throw new Error('Too many redirects');
}

module.exports = {
  CONNECT_TIMEOUT_MS,
  TOTAL_TIMEOUT_MS,
  MAX_REDIRECTS,
  MAX_BYTES,
  normalizeSubmitUrl,
  resolvePinnedAddress,
  fetchPinned,
};
