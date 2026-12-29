import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { getConnInfo } from '@hono/node-server/conninfo';
import { check } from '@webmcp-checker/core';
import { createApp } from './app.ts';
import { Store } from './store.ts';
import { defaultRunner, Worker } from './worker.ts';

const path = process.env.DB_PATH ?? fileURLToPath(new URL('../../../.data/checks.db', import.meta.url));
mkdirSync(dirname(path), { recursive: true });
const store = new Store(path);
const allowPrivate = process.env.ALLOW_PRIVATE_TARGETS === '1';
const worker = new Worker(store, allowPrivate ? (url) => check(url, { allowPrivate }) : defaultRunner, Number(process.env.CONCURRENCY ?? 2));
const trustProxy = process.env.TRUST_PROXY === '1';
const app = createApp({
  store, worker, allowPrivate,
  // Take the last X-Forwarded-For entry: the one our own proxy added. Earlier ones can be forged.
  clientKey: (c) => (trustProxy ? c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim() : undefined) ?? getConnInfo(c).remote.address ?? 'unknown',
});
const server = serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 8787), hostname: process.env.HOST ?? '127.0.0.1' }, (i) => console.log(`API on http://${i.address}:${i.port}`));
worker.wake();
for (const s of ['SIGINT', 'SIGTERM'] as const) process.once(s, () => { server.close(); void worker.stop().then(() => { store.close(); process.exit(0); }); });
