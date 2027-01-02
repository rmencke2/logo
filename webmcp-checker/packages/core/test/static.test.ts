import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { describe, expect, test } from 'vitest';
import { AnalyzePool } from '../src/analyze-pool.ts';
import { analyzeScript, analyzeStatic, evaluate, loadRuleset, type Mode, type ScriptSource, type StaticResult } from '../src/index.ts';

const rules = loadRuleset();
const src = (name: string) => new URL(`../../../fixtures/src/${name}.js`, import.meta.url).pathname;
const script = (code: string): ScriptSource => ({ url: 'https://x.test/a.js', code, kind: 'classic', inline: false, via: 'html' });

async function bundle(name: string, minify: boolean): Promise<string> {
  const r = await build({ entryPoints: [src(name)], bundle: true, minify, write: false, format: 'iife', logLevel: 'error' });
  return r.outputFiles[0]!.text;
}
const judge = (st: StaticResult, mode: Mode) => evaluate({ url: 'https://x.test/', checkedAt: '', static: st, chrome162: null, legacy: null, modes: [mode] }, rules).modes[mode]!;
async function run(code: string, mode: Mode = 'chrome162') {
  const st = await analyzeStatic({ html: '<script src="/a.js"></script>', pageUrl: 'https://x.test/', browserScripts: [script(code)] }, rules, null);
  const m = judge(st, mode);
  return { verdict: m.verdict, ids: m.findings.map((f) => f.id), findings: m.findings };
}

// The same expectations hold for readable and minified code.
const cases: [string, Mode, string, string[]][] = [
  ['navigator-only', 'chrome162', 'breaks', ['LEGACY_ONLY_ENTRY_POINT']],
  ['document-only', 'chrome162', 'breaks', ['LEGACY_ONLY_ENTRY_POINT', 'M166_REMOVAL_RISK']],
  ['first-arg', 'chrome162', 'works', []],
  ['first-arg', 'spec', 'partial', ['OPTIONS_IN_FIRST_ARG']],
  ['second-arg', 'chrome162', 'partial', ['OPTIONS_IN_SECOND_ARG']],
  ['second-arg', 'spec', 'works', []],
  ['fallback-chain', 'chrome162', 'works', []],
  ['fallback-chain', 'spec', 'works', []],
  ['naive-fallback', 'chrome162', 'breaks', ['LEGACY_TOOL_SHAPE']],
  ['deprecated-names', 'chrome162', 'works', ['DEPRECATED_OPTION_NAME']],
  ['unregister-tool', 'chrome162', 'works', ['UNREGISTER_TOOL_USED']],
  ['delayed', 'chrome162', 'works', []],
  ['no-webmcp', 'chrome162', 'none', []],
];
describe.each([['readable', false], ['minified', true]] as const)('%s bundles', (_label, minify) => {
  test.each(cases)('%s in %s mode', async (name, mode, verdict, ids) => {
    const r = await run(await bundle(name, minify), mode);
    expect({ verdict: r.verdict, ids: r.ids }).toEqual({ verdict, ids });
  });
});

describe('following values through code', () => {
  const tool = "{ name: 'a', execute, naturalLanguageProperties: { description: 'd', inputSchema: {}, outputSchema: {} } }";
  test.each([
    ['alias', `const n = navigator; n.modelContext.registerTool({ name: 'a', description: 'd', execute })`, 'navigator.modelContext'],
    ['destructuring', `const { modelContext: m } = document; m.registerTool({ name: 'a', execute })`, 'document.modelContext'],
    ['helper function', `const get = () => window.toolManager; get().registerTool(${tool})`, 'window.toolManager'],
    ['argument', `function reg(m) { m.registerTool(${tool}) } reg(window.toolManager)`, 'window.toolManager'],
    ['computed name', `window['toolManager']['registerTool'](${tool})`, 'window.toolManager'],
    ['bound method', `const r = toolManager.registerTool.bind(toolManager); r(${tool})`, 'window.toolManager'],
    ['wrapped global', `(function (w) { w.toolManager.registerTool(${tool}) })(window)`, 'window.toolManager'],
  ])('%s', (_n, code, entry) => {
    const found = analyzeScript(script(code), rules).signals.filter((s) => s.type === 'registration').map((s) => s.attrs.entry);
    expect(found).toEqual([entry]);
  });

  test('ignores an app object that happens to be called toolManager', async () => {
    expect((await run(`class Editor { constructor() { this.toolManager = make(); } go() { this.toolManager.registerTool({ name: 'pen', execute }) } }`)).ids).not.toContain('LEGACY_TOOL_SHAPE');
  });
  test('ignores the MCP server SDK', async () => {
    expect((await run(`server.registerTool('a', { description: 'x' }, async () => {})`)).verdict).toBe('none');
  });
  test('options in the second argument are correct on document.modelContext', async () => {
    expect((await run(`document.modelContext.registerTool({ name: 'a', description: 'd', execute }, { signal })`)).ids).not.toContain('OPTIONS_IN_SECOND_ARG');
  });
  test('keeps branches apart', async () => {
    const r = await run(`const m = window.toolManager || document.modelContext; if (window.toolManager) { m.registerTool({ ...${tool}, signal }) } else { m.registerTool({ name: 'a', description: 'd', execute }, { signal }) }`);
    expect(r.ids).toEqual([]);
  });
  test('keeps code after an early return apart', async () => {
    const r = await run(`function go() { const m = window.toolManager ?? document.modelContext; if (window.toolManager) { m.registerTool(${tool}); return } m.registerTool({ name: 'a', description: 'd', execute }, { signal }) } go()`);
    expect(r.ids).toEqual([]);
  });
  test('circular assignments do not hang', () => {
    const code = 'var a,b,c,d,e;' + ['a=b;', 'b=c;', 'c=d;', 'd=e;', 'e=a;'].map((s) => s.repeat(150)).join('') + 'a();a.registerTool(a)';
    const start = Date.now();
    analyzeScript(script(code), rules);
    expect(Date.now() - start).toBeLessThan(1_000);
  });
  test('reports a missing outputSchema', async () => {
    const r = await run(`toolManager.registerTool({ name: 'a', execute, naturalLanguageProperties: { description: 'd', inputSchema: {} } })`);
    expect(r.ids).toEqual(['INCOMPLETE_NATURAL_LANGUAGE_PROPERTIES']);
    expect(r.findings[0]!.explanation).toContain('outputSchema');
  });
  test('evidence points at the line', async () => {
    const r = await run(`\n\nwindow.toolManager.registerTool(${tool}, { signal: s })`);
    expect(r.findings[0]!.evidence[0]).toMatchObject({ line: 3, file: 'https://x.test/a.js' });
  });
  test('survives code that does not parse', async () => {
    const a = analyzeScript(script('window.toolManager.registerTool({{{'), rules);
    expect(a.parseError).toBeTruthy();
    expect(a.signals.every((s) => s.confidence === 'low')).toBe(true);
  });
  test('survives deep nesting', () => {
    expect(() => analyzeScript(script(`window.toolManager;${'a+'.repeat(3000)}1`), rules)).not.toThrow();
  });
  test('flags known libraries', async () => {
    const r = await run(`/* @mcp-b/global@7.1.2 */ document.modelContext.registerTool({ name: 'a', description: 'd', execute })`);
    expect(r.ids).toContain('OUTDATED_POLYFILL');
    expect(r.findings.find((f) => f.id === 'OUTDATED_POLYFILL')!.explanation).toContain('@mcp-b/global 7.1.2');
  });
});

test('reads every script the browser loaded, however many there are', async () => {
  const many = Array.from({ length: 300 }, (_, i) => ({ ...script('1'), url: `https://x.test/${i}.js` }));
  many.push({ ...script(`document.modelContext.registerTool({ name: 'a', description: 'd', execute })`), url: 'https://x.test/last.js' });
  const st = await analyzeStatic({ html: '', pageUrl: 'https://x.test/', browserScripts: many }, rules, null);
  expect(st.scriptsWithWebMcp).toEqual(['https://x.test/last.js']);
  expect(judge(st, 'chrome162').verdict).toBe('breaks');
});

test('one worker reads many scripts, and recovers after a crash or a timeout', async () => {
  const pool = new AnalyzePool(rules, 2_000);
  const ok = script('document.modelContext.registerTool(x)');
  for (let i = 0; i < 5; i++) expect((await pool.analyze(ok)).relevant).toBe(true);
  await expect(pool.analyze({ ...ok, code: null as unknown as string })).rejects.toThrow(/Could not be read/);
  await expect(pool.analyze(script(`document.modelContext;${'f(1);'.repeat(3_000_000)}`))).rejects.toThrow(/too long|Could not be read/);
  expect((await pool.analyze(ok)).relevant).toBe(true);
  await pool.close();
});

test('a script that takes too long is stopped, and the next one still runs', async () => {
  const pool = new AnalyzePool(rules, 1);
  await expect(pool.analyze(script(`document.modelContext;${'f(1);'.repeat(300_000)}`))).rejects.toThrow(/too long/);
  await pool.close();
  const next = new AnalyzePool(rules);
  expect((await next.analyze(script('document.modelContext.registerTool(x)'))).relevant).toBe(true);
  await next.close();
});

test('every rule id is documented', () => {
  const docs = readFileSync(new URL('../../../docs/rules.md', import.meta.url), 'utf8');
  for (const r of rules.rules) expect(docs).toContain(`\`${r.id}\``);
});
