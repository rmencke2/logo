import { describe, expect, inject, test } from 'vitest';
import { check } from '../src/index.ts';

const base = inject('fixtures');
const run = (name: string, options = {}) => check(`${base}/${name}/`, { allowPrivate: true, settleMs: 300, ...options });

// name, Chrome 162 verdict, its findings, spec verdict, tools in 162, tools with the old API back on
const cases: [string, string, string[], string, number, number | null][] = [
  ['navigator-only', 'breaks', ['LEGACY_ONLY_ENTRY_POINT', 'NO_TOOLS_REGISTERED'], 'breaks', 0, 1],
  ['document-only', 'breaks', ['LEGACY_ONLY_ENTRY_POINT', 'NO_TOOLS_REGISTERED', 'M166_REMOVAL_RISK'], 'breaks', 0, 1],
  ['first-arg', 'works', [], 'partial', 1, null],
  ['second-arg', 'partial', ['OPTIONS_IN_SECOND_ARG'], 'works', 1, null],
  ['fallback-chain', 'works', [], 'works', 2, 2],
  ['naive-fallback', 'breaks', ['LEGACY_TOOL_SHAPE'], 'breaks', 1, 1],
  ['deprecated-names', 'works', ['DEPRECATED_OPTION_NAME'], 'works', 1, null],
  ['unregister-tool', 'works', ['UNREGISTER_TOOL_USED'], 'works', 1, null],
  ['no-webmcp', 'none', [], 'none', 0, null],
];
describe.each(['', '-min'])('fixtures%s', (suffix) => {
  test.concurrent.each(cases)('%s', async (name, verdict, ids, spec, tools, legacy) => {
    const r = await run(name + suffix);
    expect({ verdict: r.modes.chrome162!.verdict, ids: r.modes.chrome162!.findings.map((f) => f.id), spec: r.modes.spec!.verdict, tools: r.toolCount, legacy: r.legacyToolCount })
      .toEqual({ verdict, ids, spec, tools, legacy });
  });
});
