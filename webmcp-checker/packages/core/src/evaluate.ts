import { matches } from './ruleset.ts';
import type { CheckResult, Confidence, DynamicResult, Evidence, Finding, Mode, ModeResult, Ruleset, RuntimeCall, Signal, StaticResult, Verdict } from './types.ts';

const RANK: Record<Confidence, number> = { low: 0, medium: 1, high: 2 };
const SEVERITY = { error: 0, warning: 1, info: 2 } as const;
const LABELS: Record<Verdict, string> = { works: 'Works in Chrome 162', partial: 'Partially works', breaks: 'Breaks in Chrome 162', none: 'No WebMCP detected' };
const SPEC_LABELS: Record<Verdict, string> = { works: 'Matches the spec draft', partial: 'Partially matches the spec draft', breaks: 'Does not match the spec draft', none: 'No WebMCP detected' };
const quote = (s: string) => JSON.stringify(s.length > 80 ? `${s.slice(0, 80)}…` : s);

function runtimeSignals(run: DynamicResult, rules: Ruleset): Signal[] {
  const out: Signal[] = [];
  const add = (c: RuntimeCall, type: string, attrs: Signal['attrs'], note: string) => out.push({ type, attrs, confidence: 'high', evidence: { kind: 'runtime', file: c.frame, note } });
  const nativeNames = new Set(run.calls.filter((c) => c.native && c.method === 'registerTool').map((c) => c.toolName));
  const live = new Set<string>();
  for (const c of run.calls) {
    const label = `${c.entry}.${c.method}(${quote(c.toolName)})`;
    if (c.method !== 'registerTool') { add(c, 'method-call', { method: c.method, entry: c.entry }, `Called ${label}`); continue; }
    add(c, 'entry-point', { entry: c.entry, generation: rules.entryPoints[c.entry]?.generation ?? 'legacy', role: 'use' }, `Called ${label}`);
    add(c, 'registration', { entry: c.entry }, `Called ${label}`);
    for (const option of [...rules.options.current, ...Object.keys(rules.options.deprecated)]) {
      const in1 = c.arg1Keys.includes(option);
      const in2 = c.arg2Keys?.includes(option) ?? false;
      if (in1) add(c, 'option-placement', { entry: c.entry, option, arg: 1, alsoInOtherArg: in2 }, `${label} passed ${option} in the first argument`);
      if (in2) add(c, 'option-placement', { entry: c.entry, option, arg: 2, alsoInOtherArg: in1 }, `${label} passed ${option} in the second argument`);
    }
    const missing = c.nlpKeys ? rules.toolShape.requiredNaturalLanguageKeys.filter((k) => !c.nlpKeys!.includes(k)) : [];
    const topLevel = rules.toolShape.legacyTopLevelKeys.filter((k) => c.arg1Keys.includes(k));
    add(c, 'tool-shape', {
      entry: c.entry, hasNaturalLanguageProperties: c.nlpKeys !== null, legacyTopLevel: topLevel.length > 0,
      missingRequired: missing.length > 0, missing: missing.join(', '), name: c.toolName,
    }, topLevel.length && !c.nlpKeys ? `${label} has ${topLevel.join(' and ')} at the top level` : `${label} keys: ${c.arg1Keys.join(', ')}`);
    // The legacy pass changes what the browser offers, so its outcomes say nothing about Chrome 162.
    if (run.profile !== 'chrome162') continue;
    const duplicate = /duplicate tool name/i.test(c.error ?? '');
    add(c, 'runtime-registration', { entry: c.entry, native: c.native, outcome: c.outcome, duplicate, alsoNative: nativeNames.has(c.toolName), error: c.error ?? '' }, c.error ? `${label} failed: ${c.error}` : `${label} resolved`);
    if (duplicate) add(c, 'stale-registration', { reason: `${quote(c.toolName)} was registered twice`, name: c.toolName }, `${label} failed: ${c.error}`);
    if (c.outcome === 'ok') live.add(c.toolName);
  }
  for (const name of run.staleTools) {
    out.push({ type: 'stale-registration', confidence: 'low', attrs: { reason: `${quote(name)} stayed registered after moving to another page of the site`, name }, evidence: { kind: 'runtime', file: run.finalUrl, note: `${quote(name)} was still listed after a route change. This is fine if the tool is meant for the whole site.` } });
  }
  for (const form of run.forms) out.push({ type: 'declarative-form', confidence: 'high', attrs: { form }, evidence: { kind: 'runtime', file: run.finalUrl, note: `Form with toolname=${quote(form)} in the rendered page` } });
  return out;
}

/** Did the browser show the same option in the same place, or the same tool shape? */
function reproduced(s: Signal, runtime: Signal[]): boolean {
  const keys = s.type === 'option-placement' ? ['option', 'arg', 'alsoInOtherArg'] : ['hasNaturalLanguageProperties', 'legacyTopLevel', 'missingRequired'];
  return runtime.some((r) => r.type === s.type && r.attrs.entry === s.attrs.entry && keys.every((k) => r.attrs[k] === s.attrs[k]));
}

export interface EvaluateInput {
  url: string;
  checkedAt: string;
  static: StaticResult;
  chrome162: DynamicResult | null;
  legacy: DynamicResult | null;
  modes: Mode[];
  notes?: string[];
}

export function evaluate(input: EvaluateInput, rules: Ruleset): CheckResult {
  const main = input.chrome162;
  const runtime = [...(main ? runtimeSignals(main, rules) : []), ...(input.legacy ? runtimeSignals(input.legacy, rules) : [])];
  const sawToolManager = main?.calls.some((c) => c.entry === 'window.toolManager' && c.method === 'registerTool' && c.outcome === 'ok') ?? false;
  const formsInHtml = new Set(input.static.signals.filter((s) => s.type === 'declarative-form').map((s) => s.attrs.form));
  const signals: Signal[] = [
    // Once we have watched real toolManager calls, a problem seen only in the code is a guess:
    // it may sit in a branch that never runs in Chrome 162.
    ...input.static.signals.map((s) => (sawToolManager && s.attrs.entry === 'window.toolManager' && (s.type === 'option-placement' || s.type === 'tool-shape') && !reproduced(s, runtime) ? { ...s, confidence: 'low' as const } : s)),
    ...runtime.filter((s) => s.type !== 'declarative-form' || !formsInHtml.has(s.attrs.form!)),
  ];

  const registers = signals.some((s) => (s.type === 'registration' && (s.confidence !== 'low' || signals.some((e) => e.type === 'entry-point'))) || s.type === 'declarative-form' || (s.type === 'method-call' && s.attrs.method === 'provideContext'));
  const path = (entry: string) => signals.some((s) => (s.type === 'entry-point' && s.attrs.role === 'use' || s.type === 'registration') && s.attrs.entry === entry && (s.confidence !== 'low' || registers));
  // Tools held by a polyfill are not registered with Chrome.
  const tools = main?.tools.filter((t) => t.native) ?? [];
  const site = {
    hasToolManagerPath: path('window.toolManager'),
    documentPath: path('document.modelContext'),
    navigatorPath: path('navigator.modelContext'),
    hasLegacyPath: path('document.modelContext') || path('navigator.modelContext'),
    codePresent: registers,
    toolsRegistered: main ? tools.length : null,
    originTrial: input.static.originTrial.status,
  };
  signals.push({ type: 'site', attrs: site, confidence: 'high' });

  const modes: CheckResult['modes'] = {};
  for (const mode of input.modes) modes[mode] = evaluateMode(mode, signals, site, main, registers, input.static.scriptsFailed.length + input.static.scriptsSkipped, rules);

  const viaManager = main?.calls.some((c) => c.entry === 'window.toolManager' && c.native && c.outcome === 'ok') ?? false;
  const chrome = modes.chrome162?.verdict;
  const m166: CheckResult['m166'] = !registers ? { ready: null, reason: 'No WebMCP registration was found.' }
    : !site.hasToolManagerPath ? { ready: false, reason: 'The page has no window.toolManager path, so its tools stop working when Chrome removes the old API, planned for around Chrome 166.' }
    : chrome === 'breaks' ? { ready: false, reason: 'The page uses window.toolManager, but its tools do not work there yet.' }
    : viaManager ? { ready: true, reason: 'Tools register through window.toolManager and do not need the old API.' }
    : { ready: null, reason: 'The code uses window.toolManager, but the checker did not see a tool register through it.' };

  const { static: st } = input;
  const minifiedNote = st.minifiedScripts ? [`${st.minifiedScripts} of ${st.scriptsAnalyzed} scripts are minified. Code findings in them are less certain than what the checker saw in the browser.`] : [];
  return {
    url: input.url, finalUrl: main?.finalUrl ?? input.url, checkedAt: input.checkedAt,
    ruleset: { id: rules.id, version: rules.version, verifiedAt: rules.verifiedAt },
    chromeVersion: main?.chromeVersion ?? null, modes, m166,
    tools: tools.map(({ name, description, inputSchema, agentVisible }) => ({ name, description, inputSchema, agentVisible })),
    toolCount: main ? tools.length : null,
    legacyToolCount: input.legacy ? new Set([...input.legacy.tools.map((t) => t.name), ...input.legacy.calls.filter((c) => c.method === 'registerTool').map((c) => c.toolName)]).size : null,
    entryPoints: [...new Set(signals.filter((s) => (s.type === 'entry-point' && s.attrs.role === 'use' || s.type === 'registration') && s.attrs.entry).map((s) => s.attrs.entry))] as CheckResult['entryPoints'],
    originTrial: st.originTrial,
    stats: { scriptsAnalyzed: st.scriptsAnalyzed, scriptsWithWebMcp: st.scriptsWithWebMcp, scriptsFailed: st.scriptsFailed.length, scriptsSkipped: st.scriptsSkipped, minifiedScripts: st.minifiedScripts, calls: main?.calls.length ?? 0 },
    notes: [...(input.notes ?? []), ...(main?.notes ?? []), ...minifiedNote, ...(st.scriptsFailed.length ? [`${st.scriptsFailed.length} ${st.scriptsFailed.length === 1 ? 'script' : 'scripts'} could not be read.`] : []),
      ...(st.scriptsSkipped ? [`${st.scriptsSkipped} linked scripts that the page did not load were left unread, to limit requests to the site.`] : [])],
  };
}

function evaluateMode(mode: Mode, signals: Signal[], site: Record<string, unknown>, main: DynamicResult | null, registers: boolean, unread: number, rules: Ruleset): ModeResult {
  const labels = mode === 'spec' ? SPEC_LABELS : LABELS;
  if (!registers) {
    const mentions = signals.some((s) => s.type === 'entry-point');
    return { verdict: 'none', verdictLabel: labels.none, summary: (mentions ? 'The page mentions the WebMCP API but has no code that registers a tool.' : 'No WebMCP code or form markup was found.') + (unread ? ' Some scripts were not read, so WebMCP code could have been missed.' : ''), score: null, scoreBreakdown: [], findings: [] };
  }
  const findings: Finding[] = [];
  const scoreBreakdown = [{ reason: 'Starting score', points: rules.scoring.start }];
  for (const rule of rules.rules) {
    const severity = rule.severity[mode];
    if (!severity) continue;
    const hits = signals.filter((s) => matches(s, rule.match));
    if (!hits.length) continue;
    const support = rule.evidenceFrom ? signals.filter((s) => matches(s, rule.evidenceFrom!)) : hits;
    const confidence = hits.reduce<Confidence>((best, s) => (RANK[s.confidence] > RANK[best] ? s.confidence : best), 'low');
    findings.push({
      id: rule.id, severity, title: rule.title, confidence,
      explanation: fill(rule.explanation, [...hits, ...support]), fix: rule.fix, example: rule.example,
      evidence: pickEvidence(support), occurrences: support.length,
    });
    const points = -Math.round(rule.penalty * rules.scoring.confidenceMultiplier[confidence]);
    if (points) scoreBreakdown.push({ reason: rule.id, points });
  }
  findings.sort((a, b) => SEVERITY[a.severity] - SEVERITY[b.severity]);

  const certain = findings.filter((f) => f.severity === 'error' && f.confidence !== 'low');
  const has = (id: string) => certain.some((f) => f.id === id);
  const shapes = signals.filter((s) => s.type === 'tool-shape' && s.attrs.entry === 'window.toolManager' && s.confidence !== 'low');
  const allOldShape = has('LEGACY_TOOL_SHAPE') && shapes.every((s) => s.attrs.legacyTopLevel === true && s.attrs.hasNaturalLanguageProperties === false);
  const breaking = certain.some((f) => rules.rules.find((r) => r.id === f.id)?.breaks);
  let verdict: Verdict;
  if (mode === 'chrome162' && main) {
    const nativeTools = main.tools.filter((t) => t.native);
    const visible = nativeTools.filter((t) => t.agentVisible).length;
    if (nativeTools.length === 0) verdict = site.hasToolManagerPath && certain.every((f) => f.id === 'NO_TOOLS_REGISTERED') ? 'partial' : 'breaks';
    else if (visible === 0) verdict = 'breaks';
    else verdict = certain.length ? 'partial' : 'works';
  } else verdict = breaking || allOldShape ? 'breaks' : certain.length || !site.hasToolManagerPath ? 'partial' : 'works';

  const raw = scoreBreakdown.reduce((n, l) => n + l.points, 0);
  const cap = rules.scoring.verdictCaps[verdict as 'works' | 'partial' | 'breaks'];
  const score = Math.max(0, Math.min(raw, cap));
  if (raw > cap) scoreBreakdown.push({ reason: `Limit for "${labels[verdict]}"`, points: cap - raw });
  else if (raw < 0) scoreBreakdown.push({ reason: 'Scores stop at 0', points: -raw });
  return { verdict, verdictLabel: labels[verdict], summary: summarize(mode, verdict, main, certain.length ? certain : verdict === 'partial' ? findings : []), score, scoreBreakdown, findings };
}

function summarize(mode: Mode, verdict: Verdict, main: DynamicResult | null, errors: Finding[]): string {
  const first = errors[0]?.title;
  if (mode === 'spec') return verdict === 'works' ? 'The code matches the current spec draft.' : `Main problem: ${first}.`;
  if (!main) return `${first ? `Main problem: ${first}.` : 'No problems found.'} Based on the code only; the page was not run in Chrome.`;
  const total = main.tools.filter((t) => t.native).length;
  const visible = main.tools.filter((t) => t.agentVisible).length;
  const count = total === 0 ? 'No tools registered' : visible === total ? `${total} ${total === 1 ? 'tool' : 'tools'} registered` : `${total} ${total === 1 ? 'tool' : 'tools'} registered, ${visible} of them usable by an agent`;
  return first ? `${count}. Main problem: ${first}.` : `${count}.`;
}

function fill(template: string, hits: Signal[]): string {
  const list = (attr: string, wrap = (s: string) => s) => [...new Set(hits.map((h) => h.attrs[attr]).filter((v) => v !== null && v !== undefined && v !== ''))].slice(0, 5).map((v) => wrap(String(v).slice(0, 200))).join(', ');
  const values: Record<string, string> = {
    entries: list('entry'), options: list('option'), missing: list('missing'), errors: list('error'),
    reasons: list('reason'), libraries: list('label'), forms: list('form', quote),
  };
  return template.replace(/\{(\w+)\}/g, (all, k: string) => values[k] || (k in values ? 'unknown' : all));
}

function pickEvidence(hits: Signal[]): Evidence[] {
  const seen = new Set<string>();
  return [...hits].sort((a, b) => RANK[b.confidence] - RANK[a.confidence]).flatMap((h) => {
    const e = h.evidence;
    const key = e && `${e.kind}|${e.file}|${e.offset ?? ''}|${e.note ?? ''}`;
    if (!e || !key || seen.has(key)) return [];
    seen.add(key);
    return [e];
  }).slice(0, 6);
}
