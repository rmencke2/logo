'use strict';

/** Reads pages of the Official MCP Registry, with backoff. */

const defaults = require('../../config/mcp-registry-sync');

const USER_AGENT = 'InfluzerMcpCatalog/1.0 (+https://www.influzer.ai/mcp)';
const RETRY_STATUS = new Set([408, 425, 429]);
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

class RegistryError extends Error {
  /** @param {'busy'|'rejected'|'bad_response'|'too_large'} code busy: worth resuming later. rejected: the request itself is wrong. */
  constructor(message, code, status = null) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

/** Retry-After is seconds or an HTTP date. */
function retryAfterMs(value, now = Date.now()) {
  if (!value) return null;
  if (/^\d+$/.test(value.trim())) return Number(value) * 1000;
  const at = Date.parse(value);
  return Number.isNaN(at) ? null : Math.max(0, at - now);
}

async function readBody(res, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > maxBytes) throw new RegistryError('The registry reply is too large', 'too_large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function parsePage(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new RegistryError('The registry reply is not JSON', 'bad_response');
  }
  if (!data || !Array.isArray(data.servers)) throw new RegistryError('The registry reply has no server list', 'bad_response');
  const next = data.metadata?.nextCursor;
  return { servers: data.servers, nextCursor: next ? String(next) : null };
}

function createRegistryClient({ config = defaults, fetchImpl = fetch, sleep = wait, random = Math.random } = {}) {
  async function attempt(url) {
    const res = await fetchImpl(url, {
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(config.timeoutMs),
    });
    if (res.ok) return parsePage(await readBody(res, config.maxResponseBytes));
    await res.body?.cancel?.().catch(() => {});
    const busy = RETRY_STATUS.has(res.status) || res.status >= 500;
    const err = new RegistryError(`The registry answered HTTP ${res.status}`, busy ? 'busy' : 'rejected', res.status);
    err.retryAfter = retryAfterMs(res.headers.get('retry-after'));
    throw err;
  }

  /** @param {Record<string, string>} filters sent unchanged with every cursor. Only a too large page is asked for in smaller parts. */
  async function fetchPage(filters, cursor) {
    const url = new URL(config.baseUrl);
    for (const [key, value] of Object.entries(filters)) url.searchParams.set(key, value);
    if (cursor) url.searchParams.set('cursor', cursor);
    for (let tries = 0; ; tries += 1) {
      try {
        return await attempt(url.href);
      } catch (err) {
        if (err.code === 'rejected') throw err;
        if (err.code === 'too_large') {
          const limit = Math.floor(Number(url.searchParams.get('limit')) / 2);
          if (!(limit >= 1)) throw err;
          url.searchParams.set('limit', String(limit));
          tries = -1;
          continue;
        }
        // A cut-off reply, a timeout or no connection: all worth another try.
        const failure = err instanceof RegistryError ? err : new RegistryError(`The registry did not answer: ${err.message}`, 'busy');
        const backoff = config.retryBaseMs * 2 ** tries * (0.75 + random() / 2);
        const pause = Math.max(backoff, failure.retryAfter || 0);
        if (tries >= config.maxRetries || pause > config.maxRetryWaitMs) throw failure;
        await sleep(pause);
      }
    }
  }

  return { fetchPage, sleep };
}

module.exports = { createRegistryClient, RegistryError, retryAfterMs, readBody, USER_AGENT };
