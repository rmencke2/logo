/* Runs inside the page, before any page script. It must stay self-contained:
   Playwright sends its source text to the browser. */
/* eslint-disable @typescript-eslint/no-explicit-any */
export interface RecorderConfig { binding: string; legacyShim: boolean }

export function recorder(cfg: RecorderConfig): void {
  const w = window as any;
  const send = w[cfg.binding] as ((m: unknown) => void) | undefined;
  if (typeof send !== 'function') return;
  delete w[cfg.binding];

  const { apply, defineProperty, getOwnPropertyDescriptor, getPrototypeOf, ownKeys } = Reflect;
  const objectDefine = Object.defineProperty;
  const objectDefineAll = Object.defineProperties;
  const later = w.setTimeout.bind(w) as (f: () => void, ms: number) => void;
  const started = performance.now();
  const METHODS = ['registerTool', 'unregisterTool', 'provideContext'];
  const ENTRIES: [string, any, string][] = [
    ['window.toolManager', w, 'toolManager'],
    ['document.modelContext', document, 'modelContext'],
    ['navigator.modelContext', navigator, 'modelContext'],
  ];
  let id = 0;

  // Read names and plain values only. Getters are never run, so watching has no side effects.
  const plain = (o: any, key: string): unknown => {
    for (let p = o, i = 0; p && i < 5; p = getPrototypeOf(p), i++) {
      const d = getOwnPropertyDescriptor(p, key);
      if (d) return 'value' in d ? d.value : undefined;
    }
    return undefined;
  };
  const isObject = (v: unknown): v is object => (typeof v === 'object' && v !== null) || typeof v === 'function';
  const keys = (o: unknown): string[] => {
    const out: string[] = [];
    try {
      for (let p: any = isObject(o) ? o : null, i = 0; p && p !== Object.prototype && i < 5; p = getPrototypeOf(p), i++) {
        for (const k of ownKeys(p)) if (typeof k === 'string' && k !== 'constructor' && out.length < 40) out.push(k.slice(0, 64));
      }
    } catch { /* A hostile proxy. */ }
    return out;
  };
  const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
  const post = (m: unknown) => { try { send(m); } catch { /* The page is closing. */ } };

  const report = (entry: string, method: string, native: boolean, args: any[]): number => {
    const call = ++id;
    try {
      const tool = args[0];
      const nlp = isObject(tool) ? plain(tool, 'naturalLanguageProperties') : undefined;
      post({
        type: 'call', id: call, entry, method, native,
        toolName: isObject(tool) ? text(plain(tool, 'name'), 128) : text(tool, 128),
        description: isObject(tool) ? text(plain(isObject(nlp) ? nlp : tool, 'description'), 500) : '',
        arg1Keys: keys(tool), arg2Keys: args.length > 1 ? keys(args[1]) : null, nlpKeys: isObject(nlp) ? keys(nlp) : null,
        atMs: Math.round(performance.now() - started),
      });
    } catch { /* Never break the page. */ }
    return call;
  };
  const settle = (call: number, result: unknown) => {
    const fail = (e: any) => { let m = 'Unknown error'; try { m = `${text(e?.name, 40)}: ${text(e?.message, 300)}`; } catch { /* keep default */ } post({ type: 'result', id: call, outcome: 'rejected', error: m }); };
    if (isObject(result) && typeof (result as any).then === 'function') {
      Promise.prototype.then.call(Promise.resolve(result), () => post({ type: 'result', id: call, outcome: 'ok' }), fail);
    } else post({ type: 'result', id: call, outcome: 'ok' });
  };

  const wrapped = new WeakSet<object>();
  const wrap = (owner: any, entry: string, native: boolean) => {
    for (const method of METHODS) {
      const original = (() => { try { return owner[method]; } catch { return undefined; } })();
      if (typeof original !== 'function' || wrapped.has(original)) continue;
      const proxy = new Proxy(original, {
        apply(target, self, args) {
          const call = report(entry, method, native, args);
          let result: unknown;
          try { result = apply(target, self, args); } catch (e: any) { settle(call, Promise.reject(e)); throw e; }
          settle(call, result);
          return result;
        },
      });
      wrapped.add(proxy);
      try {
        const old = getOwnPropertyDescriptor(owner, method);
        defineProperty(owner, method, { configurable: true, enumerable: old?.enumerable ?? true, writable: true, value: proxy });
      } catch { /* Frozen object: the final tool list still shows what registered. */ }
    }
  };

  const nativeRegister = w.ModelContext?.prototype?.registerTool; // Before wrapping, so the stand-in below is not recorded twice.
  const nativeProtos = [w.ToolManager?.prototype, w.ModelContext?.prototype].filter(Boolean) as object[];
  if (w.ToolManager) wrap(w.ToolManager.prototype, 'window.toolManager', true);
  if (w.ModelContext) wrap(w.ModelContext.prototype, 'document.modelContext', true);

  // With the old API switched on, stand in for navigator.modelContext, which Chrome 162 no longer has.
  if (cfg.legacyShim && !('modelContext' in navigator)) {
    const names = new Set<string>();
    const shim = {
      registerTool: async (tool: any, options?: any) => { names.add(String(tool?.name)); try { if (nativeRegister) await apply(nativeRegister, (document as any).modelContext, [tool, options]); } catch { /* recorded separately */ } },
      unregisterTool: (tool: any) => { names.delete(String(tool?.name ?? tool)); },
      provideContext: (ctx: any) => { for (const t of Array.isArray(ctx?.tools) ? ctx.tools : []) void shim.registerTool(t); },
      clearContext: () => names.clear(),
    };
    wrap(shim, 'navigator.modelContext', false);
    objectDefine(navigator, 'modelContext', { configurable: true, value: shim });
  }

  const scan = () => {
    for (const [entry, owner, key] of ENTRIES) {
      let value: any;
      try { value = owner[key]; } catch { continue; }
      if (!isObject(value) || nativeProtos.some((p) => Object.prototype.isPrototypeOf.call(p, value))) continue;
      wrap(value, entry, false);
    }
  };
  // Polyfills usually install with defineProperty. Catch that at once, and plain assignment soon after.
  const watched = (k: PropertyKey) => k === 'modelContext' || k === 'toolManager';
  objectDefine(Object, 'defineProperty', { configurable: true, writable: true, value: function defineProperty(o: any, k: PropertyKey, d: any) { const r = objectDefine(o, k, d); if (watched(k)) scan(); return r; } });
  objectDefine(Object, 'defineProperties', { configurable: true, writable: true, value: function defineProperties(o: any, d: any) { const r = objectDefineAll(o, d); if (isObject(d) && ownKeys(d).some(watched)) scan(); return r; } });
  objectDefine(Reflect, 'defineProperty', { configurable: true, writable: true, value: function (o: any, k: PropertyKey, d: any) { const r = defineProperty(o, k, d); if (watched(k)) scan(); return r; } });
  const poll = (n: number) => { scan(); if (n < 400) later(() => poll(n + 1), n < 100 ? 10 : 100); };
  poll(0);

  // The checker never submits forms, whatever the page's own code does. Chrome enforces this policy
  // itself, also inside shadow roots, where events do not reach the window. It has to be in <head>,
  // and an observer runs before the first script there.
  const forbidForms = () => {
    if (!document.head) return false;
    const meta = document.createElement('meta');
    meta.httpEquiv = 'Content-Security-Policy';
    meta.content = "form-action 'none'";
    document.head.prepend(meta);
    meta.remove(); // The policy stays in force.
    return true;
  };
  if (!forbidForms()) {
    const observer = new MutationObserver(() => { if (forbidForms()) observer.disconnect(); });
    observer.observe(document, { childList: true, subtree: true });
  }
  w.addEventListener('submit', (e: Event) => { e.preventDefault(); e.stopImmediatePropagation(); }, true);
  HTMLFormElement.prototype.submit = function () {};
  HTMLFormElement.prototype.requestSubmit = function () {};
}

/** Lists registered tools. Reads names, descriptions and schemas; never runs a tool. */
export async function snapshot(): Promise<{ entryPoints: string[]; tools: { name: string; description: string; inputSchema: string | null; native: boolean }[]; tokens: string[]; forms: string[] }> {
  const w = window as any;
  const d = document as any;
  const n = navigator as any;
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const limit = <T,>(p: Promise<T>, fallback: T) => Promise.race([p.catch(() => fallback), wait(1500).then(() => fallback)]);
  const read = (list: any, native: boolean) => Array.from(list ?? []).slice(0, 500).map((t: any) => {
    let schema: string | null = null;
    try { if (t.inputSchema != null) schema = (typeof t.inputSchema === 'string' ? t.inputSchema : JSON.stringify(t.inputSchema)).slice(0, 20_000); } catch { /* unreadable */ }
    // No String() here: the page may have replaced it. The caller checks types and lengths.
    return { name: t.name, description: t.description ?? '', inputSchema: schema, native };
  });
  const entryPoints = [['window.toolManager', w.toolManager], ['document.modelContext', d.modelContext], ['navigator.modelContext', n.modelContext]]
    .filter(([, v]) => v != null).map(([k]) => k as string);
  let tools: ReturnType<typeof read> = [];
  if (typeof w.ToolSource === 'function') {
    try {
      const source = new w.ToolSource(window);
      await limit(new Promise<void>((r) => { source.onchange = () => r(); setTimeout(r, 400); }), undefined);
      tools = read(source.tools, true);
    } catch { /* fall through */ }
  }
  for (const ctx of [d.modelContext, n.modelContext]) {
    if (!ctx || typeof ctx.getTools !== 'function') continue;
    const native = typeof w.ModelContext === 'function' && ctx instanceof w.ModelContext && /\[native code\]/.test(Function.prototype.toString.call(ctx.getTools));
    const more = read(await limit(Promise.resolve().then(() => ctx.getTools()), []), native);
    tools.push(...more.filter((t) => !tools.some((x) => x.name === t.name)));
  }
  return {
    entryPoints, tools,
    tokens: [...document.querySelectorAll('meta[http-equiv="origin-trial" i]')].map((m) => (m as HTMLMetaElement).content).slice(0, 20),
    forms: [...document.querySelectorAll('form[toolname]')].map((f) => f.getAttribute('toolname')!.slice(0, 128)).slice(0, 100),
  };
}
