'use strict';

/**
 * JSON calls to the public package, vulnerability and GitHub services. The hosts are fixed here:
 * a publisher chooses package names, and must never choose where we connect.
 */

const { retryAfterMs, readBody, USER_AGENT } = require('../mcpRegistry/client');

const HOSTS = new Set([
  'registry.npmjs.org', 'pypi.org', 'api.osv.dev', 'api.deps.dev', 'api.github.com', 'hub.docker.com', 'ghcr.io',
]);
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

class ServiceError extends Error {
  /** @param {boolean} [quota] true: the service asks us to stop for now  @param {number} [status] HTTP status, 0 without an answer */
  constructor(message, quota = false, status = 0) {
    super(message);
    this.quota = quota;
    this.status = status;
  }
}

/** @param {{ fetchImpl?: typeof fetch, sleep?: (ms: number) => Promise<void>, retries?: number }} [deps] */
function createHttp({ fetchImpl = fetch, sleep = wait, retries = 3, timeoutMs = 20000, maxBytes = 10 * 1024 * 1024, maxWaitMs = 30000 } = {}) {
  /**
   * @returns {Promise<{ status: number, data: any, headers: Headers }>} for 2xx, 304, and 404 or 410: not there.
   *   Throws ServiceError for everything else, such as a refusal: that says nothing about the target.
   */
  return async function request(href, { method = 'GET', headers = {}, body, json = true } = {}) {
    const url = new URL(href);
    if (url.protocol !== 'https:' || !HOSTS.has(url.hostname)) throw new Error(`Not a known service: ${url.hostname}`);
    for (let tries = 0; ; tries += 1) {
      let failure;
      let pause = 1000 * 2 ** tries;
      try {
        const res = await fetchImpl(url.href, {
          method,
          headers: { Accept: 'application/json', 'User-Agent': USER_AGENT, ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
          body: body ? JSON.stringify(body) : undefined,
          signal: AbortSignal.timeout(timeoutMs),
        });
        // GitHub answers 403 when the quota is used up.
        const limited = res.status === 429 || (res.status === 403 && (res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after')));
        if (res.ok || [304, 404, 410].includes(res.status)) {
          const wanted = json && res.ok;
          const text = wanted ? await readBody(res, maxBytes) : '';
          if (!wanted) await res.body?.cancel?.().catch(() => {});
          return { status: res.status, data: wanted ? JSON.parse(text) : null, headers: res.headers };
        }
        await res.body?.cancel?.().catch(() => {});
        failure = new ServiceError(`${url.hostname} answered HTTP ${res.status}`, limited, res.status);
        if (!limited && res.status < 500 && res.status !== 408) throw failure;
        pause = Math.max(pause, retryAfterMs(res.headers.get('retry-after')) || 0);
        if (limited && !res.headers.has('retry-after')) throw failure;
      } catch (err) {
        if (err === failure) throw err;
        failure = new ServiceError(`${url.hostname}: ${err.message}`);
      }
      if (tries >= retries || pause > maxWaitMs) throw failure;
      await sleep(pause);
    }
  };
}

module.exports = { createHttp, ServiceError };
