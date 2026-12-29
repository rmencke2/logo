/**
 * A small scope analysis, enough to follow `const n = navigator; n.modelContext`,
 * helper functions and arguments through bundled code. It over-approximates: a name
 * resolves to every value assigned to it, in any order.
 */
import type { AnyNode, Function as FnNode, Pattern } from 'acorn';

export type Source =
  | { kind: 'node'; node: AnyNode }
  /** A property pulled out of a value by destructuring. */
  | { kind: 'member'; object: AnyNode; property: string }
  | { kind: 'param'; fn: FnNode; index: number };

export class Scope {
  readonly bindings = new Map<string, Source[]>();
  readonly parent: Scope | null;
  readonly isFunction: boolean;
  constructor(parent: Scope | null, isFunction: boolean) {
    this.parent = parent;
    this.isFunction = isFunction;
  }
  declare(name: string): Source[] {
    let b = this.bindings.get(name);
    if (!b) this.bindings.set(name, (b = []));
    return b;
  }
  lookup(name: string): Source[] | null {
    for (let s: Scope | null = this; s; s = s.parent) {
      const b = s.bindings.get(name);
      if (b) return b;
    }
    return null;
  }
  functionScope(): Scope {
    let s: Scope = this;
    while (!s.isFunction && s.parent) s = s.parent;
    return s;
  }
}

export interface ScopeInfo {
  scopeOf: Map<AnyNode, Scope>;
  parentOf: Map<AnyNode, AnyNode>;
  calls: AnyNode[];
  /** Call sites whose callee is a plain name or an inline function. */
  returns: Map<FnNode, AnyNode[]>;
}

const isNode = (v: unknown): v is AnyNode => typeof v === 'object' && v !== null && typeof (v as AnyNode).type === 'string';

export function children(node: AnyNode): AnyNode[] {
  const out: AnyNode[] = [];
  for (const key in node) {
    const v = (node as unknown as Record<string, unknown>)[key];
    if (Array.isArray(v)) { for (const x of v) if (isNode(x)) out.push(x); } else if (isNode(v)) out.push(v);
  }
  return out;
}

export const isFunction = (n: AnyNode): n is FnNode & AnyNode =>
  n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression';

export function propertyName(key: AnyNode, computed: boolean): string | null {
  if (!computed && key.type === 'Identifier') return key.name;
  if (key.type === 'Literal' && typeof key.value === 'string') return key.value;
  if (key.type === 'TemplateLiteral' && key.expressions.length === 0) return key.quasis[0]?.value.cooked ?? null;
  return null;
}

/** Iterative, because minified bundles nest deeply enough to overflow the stack. */
export function analyzeScopes(root: AnyNode): ScopeInfo {
  const info: ScopeInfo = { scopeOf: new Map(), parentOf: new Map(), calls: [], returns: new Map() };
  const assignments: { scope: Scope; pattern: Pattern; value: AnyNode }[] = [];
  const stack: { node: AnyNode; scope: Scope; fn: FnNode | null }[] = [{ node: root, scope: new Scope(null, true), fn: null }];

  const bind = (scope: Scope, pattern: AnyNode, source: Source | null, resolve: boolean): void => {
    const target = (name: string) => (resolve ? scope.lookup(name) : null) ?? scope.declare(name);
    if (pattern.type === 'Identifier') {
      const b = target(pattern.name);
      if (source) b.push(source);
    } else if (pattern.type === 'AssignmentPattern') {
      bind(scope, pattern.left, source, resolve);
      bind(scope, pattern.left, { kind: 'node', node: pattern.right }, resolve);
    } else if (pattern.type === 'ObjectPattern') {
      for (const p of pattern.properties) {
        if (p.type === 'RestElement') { bind(scope, p.argument, null, resolve); continue; }
        const name = propertyName(p.key, p.computed);
        bind(scope, p.value, name && source?.kind === 'node' ? { kind: 'member', object: source.node, property: name } : null, resolve);
      }
    } else if (pattern.type === 'ArrayPattern') {
      for (const e of pattern.elements) if (e) bind(scope, e.type === 'RestElement' ? e.argument : e, null, resolve);
    }
  };

  while (stack.length) {
    let { node, scope, fn } = stack.pop()!;
    if (node.type === 'FunctionDeclaration' && node.id) scope.declare(node.id.name).push({ kind: 'node', node });
    if (node.type === 'ClassDeclaration' && node.id) scope.declare(node.id.name);
    if (isFunction(node)) {
      scope = new Scope(scope, true);
      if (node.type === 'FunctionExpression' && node.id) scope.declare(node.id.name).push({ kind: 'node', node });
      node.params.forEach((p, index) => bind(scope, p.type === 'RestElement' ? p.argument : p, { kind: 'param', fn: node as FnNode, index }, false));
      fn = node;
      if (node.type === 'ArrowFunctionExpression' && node.body.type !== 'BlockStatement') info.returns.set(node, [node.body]);
    } else if (node.type === 'BlockStatement' || node.type.startsWith('For') || node.type === 'CatchClause') {
      scope = new Scope(scope, false);
      if (node.type === 'CatchClause' && node.param) bind(scope, node.param, null, false);
    }
    info.scopeOf.set(node, scope);
    if (node.type === 'VariableDeclaration') {
      const home = node.kind === 'var' ? scope.functionScope() : scope;
      for (const d of node.declarations) bind(home, d.id, d.init ? { kind: 'node', node: d.init } : null, false);
    } else if (node.type === 'AssignmentExpression' && ['=', '??=', '||='].includes(node.operator) && node.left.type !== 'MemberExpression') {
      assignments.push({ scope, pattern: node.left, value: node.right });
    } else if (node.type === 'ReturnStatement' && fn && node.argument) {
      const list = info.returns.get(fn) ?? [];
      list.push(node.argument);
      info.returns.set(fn, list);
    } else if (node.type === 'CallExpression') info.calls.push(node);
    else if (node.type === 'ImportDeclaration') for (const s of node.specifiers) scope.declare(s.local.name);

    const kids = children(node);
    for (let i = kids.length - 1; i >= 0; i--) {
      info.parentOf.set(kids[i]!, node);
      stack.push({ node: kids[i]!, scope, fn });
    }
  }
  for (const a of assignments) bind(a.scope, a.pattern, { kind: 'node', node: a.value }, true);
  return info;
}
