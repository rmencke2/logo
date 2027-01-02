import { parse, type AnyNode, type CallExpression, type Function as FnNode } from 'acorn';
import { analyzeScopes, isFunction, propertyName, type ScopeInfo, type Source } from './scope.ts';
import type { Confidence, EntryPoint, Evidence, Ruleset, ScriptSource, Signal } from './types.ts';

const INTERESTING = /modelContext|toolManager|registerTool|unregisterTool|provideContext/;
const GLOBALS = new Set(['window', 'globalThis', 'self', 'top', 'parent']);
const METHODS = new Set(['registerTool', 'unregisterTool', 'provideContext']);
const MAX_DEPTH = 12;
/** A page repeating one mistake thousands of times learns nothing from the rest. */
const MAX_SIGNALS = 1000;

export interface ScriptAnalysis {
  signals: Signal[];
  imports: string[];
  relevant: boolean;
  minified: boolean;
  parseError?: string;
}

/** Where a value can come from. `unknown` marks a `.modelContext` read on an object we could not identify. */
interface Entries { found: Map<EntryPoint, Confidence>; unknown: boolean }

export function looksMinified(code: string): boolean {
  if (code.length < 500) return false;
  let lines = 1;
  for (let i = code.indexOf('\n'); i >= 0; i = code.indexOf('\n', i + 1)) lines++;
  return code.length / lines > 250;
}

export function analyzeScript(src: ScriptSource, rules: Ruleset): ScriptAnalysis {
  const { code } = src;
  lineIndex = null;
  const minified = looksMinified(code);
  const signals = librarySignals(src, rules);
  const relevant = INTERESTING.test(code);
  const mayImport = /\bimport\b/.test(code);
  const out: ScriptAnalysis = { signals, imports: [], relevant, minified };
  if (!relevant && !mayImport) return out;

  let ast: AnyNode;
  try {
    ast = parseAny(code, src.kind);
  } catch (e) {
    out.parseError = (e as Error).message;
    if (relevant) signals.push(...textFallback(src, rules));
    return out;
  }
  const info = analyzeScopes(ast);
  out.imports = findImports(info);
  if (relevant) signals.push(...new Analyzer(src, rules, info, minified).run());
  return out;
}

function parseAny(code: string, kind: ScriptSource['kind']): AnyNode {
  const base = { ecmaVersion: 'latest', allowHashBang: true, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true } as const;
  try {
    return parse(code, { ...base, sourceType: kind === 'module' ? 'module' : 'script' });
  } catch (first) {
    try { return parse(code, { ...base, sourceType: kind === 'module' ? 'script' : 'module' }); } catch { throw first; }
  }
}

function findImports(info: ScopeInfo): string[] {
  const out = new Set<string>();
  for (const node of info.scopeOf.keys()) {
    if ((node.type === 'ImportDeclaration' || node.type === 'ExportNamedDeclaration' || node.type === 'ExportAllDeclaration') && node.source) out.add(String(node.source.value));
    else if (node.type === 'ImportExpression') {
      const s = propertyName(node.source, true);
      if (s) out.add(s);
    }
  }
  return [...out];
}

/** Start offset of each line, kept for the script being analyzed. */
let lineIndex: { code: string; starts: number[] } | null = null;

export function evidenceAt(src: ScriptSource, offset: number, end = offset, note?: string): Evidence {
  if (lineIndex?.code !== src.code) {
    const starts = [0];
    for (let i = src.code.indexOf('\n'); i >= 0; i = src.code.indexOf('\n', i + 1)) starts.push(i + 1);
    lineIndex = { code: src.code, starts };
  }
  const { starts } = lineIndex;
  let lo = 0;
  for (let hi = starts.length; hi - lo > 1;) { const mid = (lo + hi) >> 1; if (starts[mid]! <= offset) lo = mid; else hi = mid; }
  const line = lo + 1;
  const column = offset - starts[lo]! + 1;
  const from = Math.max(starts[lo]!, offset - 60);
  const snippet = src.code.slice(from, Math.min(end + 40, offset + 240)).replace(/\s+/g, ' ').trim();
  return { kind: 'code', file: src.url, line: line + (src.lineOffset ?? 0), column, offset, snippet, ...(note ? { note } : {}) };
}

function librarySignals(src: ScriptSource, rules: Ruleset): Signal[] {
  const out: Signal[] = [];
  for (const lib of rules.libraries) {
    for (const pattern of lib.patterns) {
      const haystack = `${src.url}\n${src.code}`;
      const at = haystack.indexOf(pattern);
      if (at < 0) continue;
      const escaped = pattern.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
      const version = new RegExp(`${escaped}@(?:npm:)?v?(\\d+\\.\\d+\\.\\d+)`).exec(haystack)?.[1] ?? null;
      const supports = lib.firstToolManagerVersion !== null && (version === null || compareVersions(version, lib.firstToolManagerVersion) >= 0);
      const offset = at - src.url.length - 1;
      // Newer than what we checked: say nothing rather than guess.
      if (version && compareVersions(version, lib.checkedVersion) > 0) break;
      out.push({
        type: 'library',
        attrs: { library: lib.id, version, supportsToolManager: supports, label: version ? `${lib.id} ${version}` : `${lib.id} (version not detected)` },
        confidence: version ? 'high' : 'medium',
        evidence: offset >= 0 ? evidenceAt(src, offset, offset + pattern.length) : { kind: 'code', file: src.url, note: 'Matched by script address' },
      });
      break;
    }
  }
  return out;
}

export function compareVersions(a: string, b: string): number {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number)) as [number[], number[]];
  for (let i = 0; i < 3; i++) { const d = (x[i] ?? 0) - (y[i] ?? 0); if (d) return Math.sign(d); }
  return 0;
}

/** Used only when a script does not parse. Everything it reports is low confidence. */
function textFallback(src: ScriptSource, rules: Ruleset): Signal[] {
  const out: Signal[] = [];
  for (const [name, { generation }] of Object.entries(rules.entryPoints)) {
    const at = src.code.indexOf(name);
    if (at >= 0) out.push({ type: 'entry-point', attrs: { entry: name, generation, role: 'use' }, confidence: 'low', evidence: evidenceAt(src, at, at + name.length, 'Text match; the script did not parse') });
  }
  return out;
}

const exits = (n: AnyNode): boolean => n.type === 'ReturnStatement' || n.type === 'ThrowStatement' || (n.type === 'BlockStatement' && n.body.length > 0 && exits(n.body.at(-1)!));

interface Shape { keys: Map<string, AnyNode | null>; complete: boolean }

class Analyzer {
  private out: Signal[] = [];
  private src: ScriptSource;
  private rules: Ruleset;
  private info: ScopeInfo;
  private minified: boolean;
  private callSites = new Map<FnNode, CallExpression[]>();
  private memo = new Map<AnyNode, Entries>();
  private fnMemo = new Map<AnyNode, FnNode[]>();
  private globalMemo = new Map<AnyNode, string | null>();
  private shapeMemo = new Map<AnyNode, Shape | null>();

  constructor(src: ScriptSource, rules: Ruleset, info: ScopeInfo, minified: boolean) {
    this.src = src; this.rules = rules; this.info = info; this.minified = minified;
  }

  run(): Signal[] {
    for (const c of this.info.calls as CallExpression[]) {
      for (const fn of this.functionsOf(c.callee, 0)) {
        const list = this.callSites.get(fn) ?? [];
        list.push(c);
        this.callSites.set(fn, list);
      }
    }
    this.entryPoints();
    for (const c of this.info.calls as CallExpression[]) this.call(c);
    return this.out;
  }

  private emit(type: string, attrs: Signal['attrs'], confidence: Confidence, node: AnyNode, note?: string) {
    if (this.out.length < MAX_SIGNALS) this.out.push({ type, attrs, confidence, evidence: evidenceAt(this.src, node.start, node.end, note) });
  }

  // ---- values -------------------------------------------------------------

  private sources(node: AnyNode): Source[] | null {
    return node.type === 'Identifier' ? (this.info.scopeOf.get(node)?.lookup(node.name) ?? null) : null;
  }

  private functionsOf(node: AnyNode, depth: number): FnNode[] {
    if (isFunction(node)) return [node];
    if (depth > 4) return [];
    const cached = this.fnMemo.get(node);
    if (cached) return cached;
    this.fnMemo.set(node, []); // Stops cycles, and keeps the work linear.
    const out = new Set<FnNode>();
    if (node.type === 'Identifier') for (const s of this.sources(node) ?? []) { if (s.kind === 'node') for (const f of this.functionsOf(s.node, depth + 1)) out.add(f); }
    if (node.type === 'SequenceExpression') for (const f of this.functionsOf(node.expressions.at(-1)!, depth + 1)) out.add(f);
    const result = [...out].slice(0, 20);
    this.fnMemo.set(node, result);
    return result;
  }

  /** Is this expression the global `navigator`, `document` or `window`? */
  private globalName(node: AnyNode, depth = 0): string | null {
    const cached = this.globalMemo.get(node);
    if (cached !== undefined) return cached;
    if (depth > MAX_DEPTH) return null;
    this.globalMemo.set(node, null);
    const name = this.findGlobal(node, depth);
    this.globalMemo.set(node, name);
    return name;
  }

  private findGlobal(node: AnyNode, depth: number): string | null {
    if (node.type === 'ChainExpression' || node.type === 'ParenthesizedExpression') return this.globalName(node.expression, depth + 1);
    if (node.type === 'Identifier') {
      const src = this.sources(node);
      if (!src) return GLOBALS.has(node.name) ? 'window' : node.name;
      for (const s of src) {
        let g: string | null = null;
        if (s.kind === 'node' && s.node !== node) g = this.globalName(s.node, depth + 1);
        else if (s.kind === 'member' && this.globalName(s.object, depth + 1) === 'window') g = s.property;
        else if (s.kind === 'param') g = this.args(s).map((a) => this.globalName(a, depth + 1)).find(Boolean) ?? null;
        if (g) return g;
      }
      return null;
    }
    if (node.type === 'MemberExpression') {
      const name = propertyName(node.property, node.computed);
      if (name && this.globalName(node.object, depth + 1) === 'window') return GLOBALS.has(name) ? 'window' : name;
    }
    if (node.type === 'LogicalExpression') return this.globalName(node.left, depth + 1) ?? this.globalName(node.right, depth + 1);
    if (node.type === 'ConditionalExpression') return this.globalName(node.consequent, depth + 1) ?? this.globalName(node.alternate, depth + 1);
    return null;
  }

  private args(s: Extract<Source, { kind: 'param' }>): AnyNode[] {
    return (this.callSites.get(s.fn) ?? []).slice(0, 20).flatMap((c) => {
      const a = c.arguments[s.index];
      return a && a.type !== 'SpreadElement' ? [a] : [];
    });
  }

  private member(object: AnyNode, property: string, direct: boolean): Entries {
    const found = new Map<EntryPoint, Confidence>();
    const g = property === 'modelContext' || property === 'toolManager' ? this.globalName(object) : null;
    const sure: Confidence = direct ? 'high' : 'medium';
    if (property === 'toolManager') {
      // Apps have their own `toolManager` properties, so only the global one counts.
      if (g === 'window') found.set('window.toolManager', sure);
      return { found, unknown: false };
    }
    if (property === 'modelContext') {
      if (g === 'navigator') found.set('navigator.modelContext', sure);
      else if (g === 'document') found.set('document.modelContext', sure);
      else return { found, unknown: g === null };
    }
    return { found, unknown: false };
  }

  entries(node: AnyNode, depth = 0): Entries {
    const cached = this.memo.get(node);
    if (cached) return cached;
    const result: Entries = { found: new Map(), unknown: false };
    if (depth > MAX_DEPTH) return result;
    this.memo.set(node, result); // Also stops cycles such as `a = b; b = a`.
    const add = (e: Entries, weaken = false) => {
      for (const [k, c] of e.found) {
        const next: Confidence = weaken && c === 'high' && this.minified ? 'medium' : c;
        if (!result.found.has(k) || next === 'high') result.found.set(k, next);
      }
      result.unknown ||= e.unknown;
    };
    const go = (n: AnyNode) => add(this.entries(n, depth + 1), true);
    switch (node.type) {
      case 'ChainExpression': case 'ParenthesizedExpression': go(node.expression); break;
      case 'AwaitExpression': go(node.argument); break;
      case 'AssignmentExpression': go(node.right); break;
      case 'SequenceExpression': go(node.expressions.at(-1)!); break;
      case 'LogicalExpression': go(node.left); go(node.right); break;
      case 'ConditionalExpression': go(node.consequent); go(node.alternate); break;
      case 'CallExpression':
        for (const fn of this.functionsOf(node.callee, 0)) for (const r of this.info.returns.get(fn) ?? []) go(r);
        break;
      case 'MemberExpression': {
        const name = propertyName(node.property, node.computed);
        if (name) add(this.member(node.object, name, node.object.type === 'Identifier' && !this.sources(node.object)));
        break;
      }
      case 'Identifier': {
        const src = this.sources(node);
        if (!src) { if (node.name === 'toolManager') result.found.set('window.toolManager', 'high'); break; }
        for (const s of src) {
          if (s.kind === 'node') go(s.node);
          else if (s.kind === 'member') add(this.member(s.object, s.property, true));
          else for (const a of this.args(s)) go(a);
        }
      }
    }
    return result;
  }

  private shape(node: AnyNode | undefined, depth = 0): Shape | null {
    if (!node || depth > MAX_DEPTH) return null;
    const cached = this.shapeMemo.get(node);
    if (cached !== undefined) return cached;
    this.shapeMemo.set(node, null);
    const shape = this.findShape(node, depth);
    this.shapeMemo.set(node, shape);
    return shape;
  }

  private findShape(node: AnyNode, depth: number): Shape | null {
    if (node.type === 'ObjectExpression') {
      const s: Shape = { keys: new Map(), complete: true };
      for (const p of node.properties) {
        if (p.type === 'SpreadElement') this.merge(s, this.shape(p.argument, depth + 1));
        else {
          const name = propertyName(p.key, p.computed);
          if (name) s.keys.set(name, p.value); else s.complete = false;
        }
      }
      return s;
    }
    if (node.type === 'Identifier') {
      const src = this.sources(node) ?? [];
      const values = src.flatMap((s) => (s.kind === 'node' ? [s.node] : s.kind === 'param' ? this.args(s) : []));
      if (!values.length) return null;
      if (values.length === 1) return this.shape(values[0], depth + 1);
      const s: Shape = { keys: new Map(), complete: false };
      for (const v of values) this.merge(s, this.shape(v, depth + 1));
      return s;
    }
    if (node.type === 'ConditionalExpression' || node.type === 'LogicalExpression') {
      const s: Shape = { keys: new Map(), complete: false };
      for (const n of node.type === 'LogicalExpression' ? [node.left, node.right] : [node.consequent, node.alternate]) this.merge(s, this.shape(n, depth + 1));
      return s.keys.size ? s : null;
    }
    if (node.type === 'CallExpression') {
      const callee = node.callee;
      if (callee.type === 'MemberExpression' && propertyName(callee.property, callee.computed) === 'assign') {
        const s: Shape = { keys: new Map(), complete: true };
        for (const a of node.arguments) this.merge(s, a.type === 'SpreadElement' ? null : this.shape(a, depth + 1));
        return s;
      }
      const returned = this.functionsOf(callee, 0).flatMap((f) => this.info.returns.get(f) ?? []);
      if (returned.length === 1) return this.shape(returned[0], depth + 1);
    }
    return null;
  }

  private merge(into: Shape, from: Shape | null) {
    if (!from) { into.complete = false; return; }
    for (const [k, v] of from.keys) into.keys.set(k, v);
    into.complete &&= from.complete;
  }

  // ---- facts --------------------------------------------------------------

  /** Record each entry point once per script, and whether it is used or only tested for. */
  private entryPoints() {
    const best = new Map<EntryPoint, { node: AnyNode; confidence: Confidence; role: string }>();
    const note = (entry: EntryPoint, confidence: Confidence, node: AnyNode, role: string) => {
      const old = best.get(entry);
      if (!old || (old.role === 'detect' && role === 'use')) best.set(entry, { node, confidence, role });
    };
    for (const node of this.info.scopeOf.keys()) {
      if (node.type === 'MemberExpression') {
        const name = propertyName(node.property, node.computed);
        if (name !== 'modelContext' && name !== 'toolManager') continue;
        const e = this.entries(node);
        const role = this.isTest(node) ? 'detect' : 'use';
        for (const [k, c] of e.found) note(k, c, node, role);
        if (e.unknown) note('document.modelContext', 'low', node, role);
      } else if (node.type === 'Identifier' && node.name === 'toolManager' && !this.sources(node)) {
        const p = this.info.parentOf.get(node);
        if (p?.type === 'MemberExpression' && p.object === node) note('window.toolManager', 'high', node, 'use');
      } else if (node.type === 'ObjectPattern') {
        const p = this.info.parentOf.get(node);
        const init = p?.type === 'VariableDeclarator' ? p.init : null;
        if (init) for (const prop of node.properties) {
          const name = prop.type === 'Property' ? propertyName(prop.key, prop.computed) : null;
          if (name) for (const [k, c] of this.member(init, name, true).found) note(k, c, node, 'use');
        }
      }
    }
    for (const [entry, v] of best) {
      this.emit('entry-point', { entry, generation: this.rules.entryPoints[entry]?.generation ?? 'legacy', role: v.role }, v.confidence, v.node);
    }
  }

  private isTest(node: AnyNode): boolean {
    let child = node;
    let p = this.info.parentOf.get(node);
    while (p && (p.type === 'ChainExpression' || p.type === 'UnaryExpression' || p.type === 'ParenthesizedExpression')) {
      if (p.type === 'UnaryExpression') return true;
      child = p;
      p = this.info.parentOf.get(p);
    }
    if (!p) return false;
    if (p.type === 'IfStatement' || p.type === 'ConditionalExpression') return p.test === child;
    if (p.type === 'BinaryExpression') return true;
    if (p.type === 'LogicalExpression' && p.operator === '&&') return p.left === child;
    return p.type === 'ExpressionStatement';
  }

  private call(c: CallExpression) {
    const target = this.methodCall(c.callee);
    if (!target) return;
    const { method, object } = target;
    const e = object ? this.entries(object) : { found: new Map<EntryPoint, Confidence>(), unknown: false };
    const first = c.arguments[0] as AnyNode | undefined;
    if (!e.found.size && !e.unknown) {
      // `registerTool('name', ...)` is the MCP server SDK, not WebMCP.
      if (method !== 'registerTool' || !first || (first.type === 'Literal' && typeof first.value === 'string')) return;
      const s = this.shape(first);
      if (!s?.keys.has('name') || !s.keys.has('execute')) return;
    }
    const unsure = !e.found.size;
    const targets: [EntryPoint | null, Confidence][] = unsure ? [[null, 'low']] : [...e.found];
    if (method !== 'registerTool') {
      for (const [entry, conf] of targets.slice(0, 1)) this.emit('method-call', { method, entry }, conf, c);
      return;
    }
    if (first?.type === 'SpreadElement') return;
    const tool = this.shape(first);
    const options = this.shape(c.arguments[1] as AnyNode | undefined);
    const names = [...this.rules.options.current, ...Object.keys(this.rules.options.deprecated)];
    for (const [entry, conf] of targets) {
      const guarded = entry === null ? conf : this.reachable(c, entry) ? conf : null;
      if (guarded === null) continue;
      this.emit('registration', { entry }, guarded, c);
      for (const option of names) {
        const in1 = tool?.keys.has(option) ?? false;
        const in2 = options?.keys.has(option) ?? false;
        const node = (n: AnyNode | null | undefined) => n ?? c;
        if (in1) this.emit('option-placement', { entry, option, arg: 1, alsoInOtherArg: in2 }, guarded, node(tool!.keys.get(option)), `${option} is in the first argument`);
        if (in2) this.emit('option-placement', { entry, option, arg: 2, alsoInOtherArg: in1 }, guarded, node(options!.keys.get(option)), `${option} is in the second argument`);
      }
      if (tool) this.toolShape(tool, entry, guarded, c);
    }
  }

  private toolShape(tool: Shape, entry: EntryPoint | null, conf: Confidence, c: CallExpression) {
    const cfg = this.rules.toolShape;
    const hasNlp = tool.keys.has(cfg.naturalLanguageKey);
    const topLevel = cfg.legacyTopLevelKeys.filter((k) => tool.keys.has(k));
    let missing: string[] = [];
    if (hasNlp) {
      const nlp = this.shape(tool.keys.get(cfg.naturalLanguageKey) ?? undefined);
      if (nlp?.complete) missing = cfg.requiredNaturalLanguageKeys.filter((k) => !nlp.keys.has(k));
    }
    const nameNode = tool.keys.get('name');
    this.emit('tool-shape', {
      entry,
      hasNaturalLanguageProperties: hasNlp || !tool.complete ? hasNlp || null : false,
      legacyTopLevel: topLevel.length > 0,
      missingRequired: missing.length > 0,
      missing: missing.join(', '),
      name: nameNode ? propertyName(nameNode, true) : null,
    }, conf, c);
  }

  /**
   * In `if (window.toolManager) {...} else {...}` the same variable can hold different
   * objects per branch. Drop an entry point when an enclosing branch rules it out.
   */
  private reachable(node: AnyNode, entry: EntryPoint): boolean {
    let child: AnyNode = node;
    for (let p = this.info.parentOf.get(node); p; child = p, p = this.info.parentOf.get(p)) {
      if (p.type === 'BlockStatement' || p.type === 'Program') {
        // `if (window.toolManager) { ...; return }` rules toolManager out for the code after it.
        for (const s of p.body) {
          if (s === child) break;
          if (s.type !== 'IfStatement' || s.alternate || !exits(s.consequent)) continue;
          const [test, negated] = this.testedEntry(s.test);
          if (test !== null && (negated ? test === 'window.toolManager' && entry !== test : test === entry)) return false;
        }
        continue;
      }
      if (p.type !== 'IfStatement' && p.type !== 'ConditionalExpression') continue;
      const [test, negated] = this.testedEntry(p.test);
      if (test === null || child === p.test) continue;
      const truthy = (child === p.consequent) !== negated;
      if (truthy ? test !== entry && test === 'window.toolManager' : test === entry) return false;
    }
    return true;
  }

  private testedEntry(test: AnyNode): [EntryPoint | null, boolean] {
    if (test.type === 'UnaryExpression' && test.operator === '!') { const [e, n] = this.testedEntry(test.argument); return [e, !n]; }
    if (test.type === 'BinaryExpression' && test.operator === 'in') {
      const name = propertyName(test.left as AnyNode, true);
      const e = name ? this.member(test.right, name, true) : null;
      return [e ? ([...e.found.keys()][0] ?? null) : null, false];
    }
    if (test.type === 'BinaryExpression' && /^[!=]==?$/.test(test.operator)) {
      // `context === window.toolManager`. The side with one possible value is the one being compared to.
      for (const side of [test.right, test.left] as AnyNode[]) {
        const e = this.entries(side);
        if (e.found.size === 1 && !e.unknown) return [[...e.found.keys()][0]!, test.operator.startsWith('!')];
      }
      return [null, false];
    }
    if (test.type === 'Identifier') {
      const src = this.sources(test);
      const only = src?.length === 1 && src[0]!.kind === 'node' ? src[0]!.node : null;
      if (only && (only.type === 'BinaryExpression' || only.type === 'UnaryExpression')) return this.testedEntry(only);
    }
    const e = this.entries(test);
    return [e.found.size === 1 && !e.unknown ? [...e.found.keys()][0]! : null, false];
  }

  /** `x.registerTool(...)`, `x.registerTool.call(x, ...)` is skipped, `const r = x.registerTool.bind(x); r(...)`. */
  private methodCall(callee: AnyNode, depth = 0): { method: string; object: AnyNode | null } | null {
    if (depth > 4) return null;
    if (callee.type === 'ChainExpression' || callee.type === 'ParenthesizedExpression') return this.methodCall(callee.expression, depth + 1);
    if (callee.type === 'MemberExpression') {
      const name = propertyName(callee.property, callee.computed);
      return name && METHODS.has(name) ? { method: name, object: callee.object } : null;
    }
    if (callee.type === 'Identifier') {
      for (const s of this.sources(callee) ?? []) {
        if (s.kind === 'member' && METHODS.has(s.property)) return { method: s.property, object: s.object };
        if (s.kind !== 'node') continue;
        const v = s.node;
        const inner = v.type === 'CallExpression' && v.callee.type === 'MemberExpression' && propertyName(v.callee.property, v.callee.computed) === 'bind' ? v.callee.object : v;
        if (inner.type === 'MemberExpression' || inner.type === 'ChainExpression') { const m = this.methodCall(inner, depth + 1); if (m) return m; }
      }
    }
    return null;
  }
}
