import { describe, expect, inject, test } from 'vitest';
import { check, toMarkdown } from '../src/index.ts';

const base = inject('fixtures');
const run = (name: string, options = {}) => check(`${base}/${name}/`, { allowPrivate: true, settleMs: 300, ...options });
const ids = (r: Awaited<ReturnType<typeof run>>) => r.modes.chrome162!.findings.map((f) => f.id);

describe('runtime behavior', () => {
  test.concurrent('reads the tool back from Chrome', async () => {
    const r = await run('first-arg');
    expect(r.tools).toEqual([{ name: 'search', description: 'Search the product catalog', inputSchema: { type: 'object', properties: { q: { type: 'string' } }, required: ['q'] }, agentVisible: true }]);
    expect(r.m166.ready).toBe(true);
    expect(r.chromeVersion).toMatch(/^162\./);
  });
  test.concurrent('an old-shape tool is registered but not visible to agents', async () => {
    expect((await run('naive-fallback')).tools).toMatchObject([{ name: 'search', description: '', inputSchema: null, agentVisible: false }]);
  });
  test.concurrent('late tools are missed without waiting', async () => {
    const r = await run('delayed', { settleMs: 0, interact: false });
    expect(r.modes.chrome162!.verdict).toBe('partial');
    expect(ids(r)).toEqual(['NO_TOOLS_REGISTERED']);
  });
  test.concurrent('late tools are found after waiting and scrolling', async () => {
    const r = await run('delayed', { settleMs: 2_500 });
    expect(r.tools.map((t) => t.name).sort()).toEqual(['after-delay', 'after-scroll']);
    expect(r.modes.chrome162!.verdict).toBe('works');
  });
  test.concurrent('a second registration of one name', async () => expect(ids(await run('duplicate'))).toEqual(['STALE_OR_DUPLICATE_REGISTRATION']));
  test.concurrent('a tool that outlives an SPA route change', async () => {
    const r = await run('spa', { routeChange: true });
    expect(r.modes.chrome162!.findings).toMatchObject([{ id: 'STALE_OR_DUPLICATE_REGISTRATION', confidence: 'low' }]);
  });
  test.concurrent('tools that reach only a polyfill', async () => {
    const r = await run('polyfill');
    expect(r.modes.chrome162!.verdict).toBe('breaks');
    expect(ids(r)).toContain('POLYFILL_ONLY_REGISTRATION');
  });
  test.concurrent('form markup needs the trial', async () => {
    const r = await run('declarative');
    expect(ids(r)).toContain('DECLARATIVE_TOOLS_TRIAL_ONLY');
    expect([r.toolCount, r.legacyToolCount]).toEqual([0, 1]);
    expect(r.modes.spec).toMatchObject({ verdict: 'partial', score: 85, summary: expect.stringContaining('Form-based tools') });
  });
  test.concurrent('a tool without a description is no use to an agent', async () => {
    const r = await run('undescribed');
    expect([r.modes.chrome162!.verdict, ids(r)]).toEqual(['breaks', ['NO_AGENT_DESCRIPTION']]);
  });
  test.concurrent('a polyfill installed by assignment does not count as registered', async () => {
    const r = await run('assigned-polyfill');
    expect([r.modes.chrome162!.verdict, r.toolCount]).toEqual(['breaks', 0]);
  });
  test.concurrent('a correct fallback has no errors', async () => {
    const r = await run('compared-fallback');
    expect([r.modes.chrome162!.verdict, r.modes.chrome162!.score, ids(r)]).toEqual(['works', 100, []]);
  });
  test.concurrent('a page that replaces built-ins cannot break the report', async () => {
    const r = await run('hostile-builtins');
    expect([r.modes.chrome162!.verdict, r.tools.map((t) => t.name)]).toEqual(['works', ['search']]);
    expect(() => toMarkdown(r)).not.toThrow();
  });
  // The server fails the whole run if /submitted is requested.
  test.concurrent.each(['shadow-form', 'shadow-form-min'])('%s: a form in a shadow root is not sent', async (name) => {
    expect((await run(name)).finalUrl).toBe(`${base}/${name}/`);
  });
  test.concurrent('code-only mode', async () => {
    const r = await run('second-arg', { staticOnly: true });
    expect([r.modes.chrome162!.verdict, r.toolCount]).toEqual(['partial', null]);
  });
  test.concurrent('obeys robots.txt', async () => { await expect(run('blocked')).rejects.toMatchObject({ code: 'robots' }); });
  test.concurrent('reports a missing page', async () => { await expect(run('missing')).rejects.toMatchObject({ code: 'fetch-failed' }); });
  test.concurrent('stops at the time limit', async () => { await expect(run('first-arg', { settleMs: 20_000, timeoutMs: 4_000 })).rejects.toMatchObject({ code: 'browser-failed' }); });
});
