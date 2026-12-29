import { describe, expect, test } from 'vitest';
import { CheckError, type CheckResult } from '@webmcp-checker/core';
import { createApp } from '../src/app.ts';
import { badge } from '../src/badge.ts';
import { Store } from '../src/store.ts';
import { Worker, type Runner } from '../src/worker.ts';

const result = (url: string, tools: string[], verdict = 'works') => ({
  url, checkedAt: new Date().toISOString(), modes: { chrome162: { verdict, verdictLabel: verdict, score: 90 } },
  tools: tools.map((name) => ({ name, description: '', inputSchema: null, agentVisible: true })), toolCount: tools.length,
}) as unknown as CheckResult;

function setup(run: Runner, opts: Partial<Parameters<typeof createApp>[0]> = {}) {
  const store = new Store(':memory:');
  const worker = new Worker(store, run, 1);
  const app = createApp({ store, worker, ...opts });
  const post = (url: unknown) => app.request('/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url }) });
  const finished = async (id: string) => { for (;;) { const j = await (await app.request(`/check/${id}`)).json() as { status: string }; if (j.status === 'done' || j.status === 'failed') return j as Record<string, unknown>; await new Promise((r) => setTimeout(r, 2)); } };
  return { store, app, post, finished };
}

describe('API', () => {
  test('runs a check and reuses a recent one', async () => {
    let runs = 0;
    const { post, finished } = setup(async (u) => { runs++; return result(u, ['a']); });
    const r = await post('x.test');
    expect(r.status).toBe(202);
    const { id } = await r.json() as { id: string };
    expect(await finished(id)).toMatchObject({ status: 'done', url: 'https://x.test/', result: { toolCount: 1 } });
    expect(await (await post('https://x.test/')).json()).toMatchObject({ id, reused: true });
    expect(runs).toBe(1);
  });
  test.each([['http://localhost:3000'], ['http://169.254.169.254/'], ['ftp://x.test'], [''], [42], [null]])('refuses %s', async (u) => {
    expect((await setup(async (x) => result(x, [])).post(u)).status).toBe(400);
  });
  test('shows known errors and hides internal ones', async () => {
    const known = setup(async () => { throw new CheckError('robots', 'Not allowed'); });
    expect(await known.finished(((await (await known.post('x.test')).json()) as { id: string }).id)).toMatchObject({ status: 'failed', error: 'Not allowed' });
    const unknown = setup(async () => { throw new Error('secret path /etc'); });
    expect(JSON.stringify(await unknown.finished(((await (await unknown.post('x.test')).json()) as { id: string }).id))).not.toContain('secret');
  });
  test('limits each client', async () => {
    const { post } = setup(async (u) => result(u, []), { rateLimit: { max: 2, windowMs: 60_000 } });
    expect([(await post('a.test')).status, (await post('b.test')).status, (await post('c.test')).status]).toEqual([202, 202, 429]);
  });
  test('history says which tools went away', async () => {
    let n = 0;
    const { app, post, finished } = setup(async (u) => result(u, n++ ? ['b', 'c'] : ['a', 'b']), { reuseMs: -1 });
    for (let i = 0; i < 2; i++) { await finished(((await (await post('x.test')).json()) as { id: string }).id); await new Promise((r) => setTimeout(r, 5)); }
    const { history } = await (await app.request('/history?url=x.test')).json() as { history: unknown[] };
    expect(history).toMatchObject([{ toolCount: 2, added: ['c'], removed: ['a'] }, { added: [], removed: [] }]);
  });
  test('404 for an unknown check', async () => expect((await setup(async (u) => result(u, [])).app.request('/check/nope')).status).toBe(404));
  test('badge for a checked and an unknown site', async () => {
    const { app, post, finished } = setup(async (u) => result(u, ['a'], 'breaks'));
    await finished(((await (await post('x.test')).json()) as { id: string }).id);
    const at = async (url: string) => (await app.request(`/badge.svg?url=${encodeURIComponent(url)}`)).text();
    expect(await at('https://x.test/')).toContain('breaks');
    expect(await at('https://y.test/')).toContain('not checked');
    expect(badge(null)).not.toContain('<script');
  });
});

test('checking another page on the host leaves the badge alone', () => {
  const s = new Store(':memory:');
  for (const [url, verdict] of [['https://x.test/', 'works'], ['https://x.test/robots.txt', 'none']] as const) s.finish(s.enqueue(url, 'x.test', 0).id, result(url, [], verdict));
  expect(s.latest('https://x.test/')?.verdict).toBe('works');
});

test('an oversized result is refused', () => {
  const s = new Store(':memory:');
  const { id } = s.enqueue('https://x.test/', 'x.test', 0);
  s.finish(id, result('https://x.test/', ['a'.repeat(6_000_000)]));
  expect(s.get(id)).toMatchObject({ status: 'failed', result: null });
});

test('one job per host at a time', () => {
  const s = new Store(':memory:');
  s.enqueue('https://x.test/1', 'x.test', 0);
  s.enqueue('https://x.test/2', 'x.test', 0);
  s.enqueue('https://y.test/', 'y.test', 0);
  expect([s.claim()?.url, s.claim()?.url, s.claim()]).toEqual(['https://x.test/1', 'https://y.test/', null]);
});
