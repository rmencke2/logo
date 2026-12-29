import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { assertPublicName, CheckError, parseTarget } from '@webmcp-checker/core';
import { badge } from './badge.ts';
import type { Store } from './store.ts';
import type { Worker } from './worker.ts';

export interface AppOptions {
  store: Store;
  worker: Worker;
  /** New checks allowed per client in each window. */
  rateLimit?: { max: number; windowMs: number };
  maxQueue?: number;
  reuseMs?: number;
  clientKey?: (c: Context) => string;
  /** For local fixtures only. */
  allowPrivate?: boolean;
}

export function createApp({ store, worker, rateLimit = { max: 10, windowMs: 60_000 }, maxQueue = 200, reuseMs = 10 * 60_000, clientKey = () => 'all', allowPrivate = false }: AppOptions): Hono {
  const app = new Hono();
  const hits = new Map<string, { count: number; reset: number }>();
  const limited = (key: string): boolean => {
    const now = Date.now();
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
    const h = hits.get(key);
    if (!h || h.reset <= now) { hits.set(key, { count: 1, reset: now + rateLimit.windowMs }); return false; }
    return ++h.count > rateLimit.max;
  };
  const target = (input: unknown): URL => {
    if (typeof input !== 'string' || !input.trim() || input.length > 2048) throw new CheckError('invalid-url', 'Enter a web address.');
    const url = parseTarget(input);
    if (!allowPrivate) assertPublicName(url);
    return url;
  };

  app.use(async (c, next) => { await next(); c.header('x-content-type-options', 'nosniff'); });
  app.onError((e, c) => {
    if (e instanceof CheckError) return c.json({ error: { code: e.code, message: e.message } }, 400);
    console.error(e);
    return c.json({ error: { code: 'internal', message: 'Something went wrong.' } }, 500);
  });
  app.notFound((c) => c.json({ error: { code: 'not-found', message: 'Not found.' } }, 404));

  app.get('/health', (c) => c.json({ ok: true, queued: store.queued() }));
  app.post('/check', bodyLimit({ maxSize: 8_192, onError: (c) => c.json({ error: { code: 'too-large', message: 'The request is too large.' } }, 413) }), async (c) => {
    const body = await c.req.json<{ url?: unknown }>().catch(() => null);
    const url = target(body?.url);
    if (limited(clientKey(c))) return c.json({ error: { code: 'rate-limited', message: 'Too many checks. Wait a minute and try again.' } }, 429);
    if (store.queued() >= maxQueue) return c.json({ error: { code: 'busy', message: 'The checker is busy. Try again in a few minutes.' } }, 503);
    const { id, reused } = store.enqueue(url.href, url.hostname, reuseMs);
    worker.wake();
    return c.json({ id, reused, status: store.get(id)!.status }, 202);
  });
  app.get('/check/:id', (c) => { const job = store.get(c.req.param('id')); return job ? c.json(job) : c.notFound(); });
  app.get('/history', (c) => { const url = target(c.req.query('url')); return c.json({ url: url.href, history: store.history(url.href) }); });
  app.get('/badge.svg', (c) => {
    return c.body(badge(store.latest(target(c.req.query('url')).href)), 200, { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'public, max-age=3600', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" });
  });
  return app;
}
