import { parse, type DefaultTreeAdapterTypes as T } from 'parse5';
import { AnalyzePool } from './analyze-pool.ts';
import { fetchText, type Guard } from './net.ts';
import type { OriginTrialStatus, Ruleset, ScriptSource, Signal, StaticResult } from './types.ts';

/** Scripts the browser already loaded are all read. `fetches` limits the extra requests we make to a site. */
export const LIMITS = { fetches: 60, totalBytes: 80_000_000, scriptBytes: 6_000_000, depth: 4, concurrency: 6 };

export interface PageFacts {
  inline: ScriptSource[];
  external: { url: string; kind: ScriptSource['kind'] }[];
  importMap: Record<string, string>;
  tokens: string[];
  signals: Signal[];
}

export function readHtml(html: string, pageUrl: string): PageFacts {
  const facts: PageFacts = { inline: [], external: [], importMap: {}, tokens: [], signals: [] };
  let base = pageUrl;
  const stack: T.ChildNode[] = [];
  // Not push(...nodes): a page with very many siblings would overflow the call stack.
  const push = (nodes: T.ChildNode[]) => { for (let i = nodes.length - 1; i >= 0; i--) stack.push(nodes[i]!); };
  push(parse(html, { sourceCodeLocationInfo: true }).childNodes);
  while (stack.length) {
    const node = stack.pop()!;
    if ('content' in node) continue; // <template> content does not run.
    if ('childNodes' in node) push(node.childNodes);
    if (!('tagName' in node)) continue;
    const attr = (n: string) => node.attrs.find((a) => a.name === n)?.value;
    if (node.tagName === 'base' && attr('href') && base === pageUrl) base = resolveUrl(attr('href')!, pageUrl) ?? pageUrl;
    if (node.tagName === 'meta' && attr('http-equiv')?.toLowerCase() === 'origin-trial' && attr('content')) facts.tokens.push(attr('content')!);
    if (node.tagName === 'form' && attr('toolname')) {
      const loc = node.sourceCodeLocation;
      const end = loc?.startTag?.endOffset ?? 0;
      facts.signals.push({
        type: 'declarative-form', confidence: 'high',
        attrs: { form: attr('toolname')!.slice(0, 128) },
        evidence: { kind: 'html', file: pageUrl, ...(loc ? { line: loc.startLine, offset: loc.startOffset, snippet: html.slice(loc.startOffset, Math.min(end, loc.startOffset + 240)) } : {}) },
      });
    }
    if (node.tagName === 'link' && attr('rel')?.toLowerCase() === 'modulepreload' && attr('href')) {
      const url = resolveUrl(attr('href')!, base);
      if (url) facts.external.push({ url, kind: 'module' });
    }
    if (node.tagName !== 'script') continue;
    const type = (attr('type') ?? '').trim().toLowerCase();
    const text = node.childNodes.map((c) => ('value' in c ? c.value : '')).join('');
    if (type === 'importmap') {
      try {
        const map = (JSON.parse(text) as { imports?: Record<string, unknown> }).imports ?? {};
        for (const [k, v] of Object.entries(map)) if (typeof v === 'string') facts.importMap[k] = v;
      } catch { /* The browser ignores a broken import map too. */ }
      continue;
    }
    if (type && type !== 'module' && !/^(text|application)\/(x-)?(java|ecma)script$/.test(type)) continue;
    const kind = type === 'module' ? 'module' : 'classic';
    const src = attr('src');
    if (src) {
      const url = resolveUrl(src, base);
      if (url) facts.external.push({ url, kind });
    } else if (text.trim()) {
      const line = node.childNodes[0]?.sourceCodeLocation?.startLine ?? 1;
      facts.inline.push({ url: pageUrl, code: text, kind, inline: true, lineOffset: line - 1, via: 'html' });
    }
  }
  return facts;
}

function resolveUrl(ref: string, base: string): string | null {
  try {
    const u = new URL(ref, base);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    u.hash = '';
    return u.href;
  } catch { return null; }
}

function resolveImport(spec: string, from: string, page: string, map: Record<string, string>): string | null {
  if (map[spec]) return resolveUrl(map[spec], page);
  const prefix = Object.keys(map).filter((k) => k.endsWith('/') && spec.startsWith(k)).sort((a, b) => b.length - a.length)[0];
  if (prefix) return resolveUrl(map[prefix] + spec.slice(prefix.length), page);
  return /^(\.{0,2}\/|https?:)/.test(spec) ? resolveUrl(spec, from) : null;
}

/**
 * Read the claims in an origin trial token. The signature is not checked here,
 * so the browser run has the final say on whether the old API is available.
 */
export function readOriginTrial(tokens: string[], pageUrl: string, now = Date.now()): OriginTrialStatus {
  let best: OriginTrialStatus = { status: 'none' };
  for (const token of tokens.flatMap((t) => t.split(','))) {
    try {
      const raw = Buffer.from(token.trim(), 'base64');
      const length = raw.readUInt32BE(65); // version (1) + signature (64)
      const p = JSON.parse(raw.subarray(69, 69 + length).toString('utf8')) as { feature?: string; expiry?: number; origin?: string; isSubdomain?: boolean; isThirdParty?: boolean };
      if (p.feature !== 'WebMCP' || typeof p.expiry !== 'number') continue;
      const page = new URL(pageUrl);
      const origin = new URL(p.origin ?? '');
      const sameSite = page.origin === origin.origin || (p.isSubdomain === true && page.protocol === origin.protocol && page.hostname.endsWith(`.${origin.hostname}`));
      if (!sameSite && !p.isThirdParty) continue;
      const expires = new Date(p.expiry * 1000).toISOString();
      if (p.expiry * 1000 > now) return { status: 'valid', expires };
      best = { status: 'expired', expires };
    } catch { /* Not a token we can read. */ }
  }
  return best;
}

export interface StaticInput {
  html: string;
  pageUrl: string;
  tokens?: string[];
  /** Scripts the browser loaded. They replace fetching the same address again. */
  browserScripts?: ScriptSource[];
}

export async function analyzeStatic(input: StaticInput, rules: Ruleset, guard: Guard | null): Promise<StaticResult> {
  const page = readHtml(input.html, input.pageUrl);
  const result: StaticResult = {
    signals: [...page.signals], scriptsAnalyzed: 0, scriptsWithWebMcp: [], scriptsFailed: [], scriptsSkipped: 0, minifiedScripts: 0,
    originTrial: readOriginTrial([...page.tokens, ...(input.tokens ?? [])], input.pageUrl),
  };
  const known = new Map((input.browserScripts ?? []).map((s) => [s.url, s]));
  const seen = new Set<string>();
  const pool = new AnalyzePool(rules);
  let bytes = 0;
  let fetches = 0;

  const analyze = async (s: ScriptSource): Promise<string[]> => {
    let a;
    try { a = await pool.analyze(s); } catch (e) { result.scriptsFailed.push({ url: s.url, reason: (e as Error).message }); return []; }
    result.scriptsAnalyzed++;
    if (a.minified) result.minifiedScripts++;
    if (a.relevant && !result.scriptsWithWebMcp.includes(s.url)) result.scriptsWithWebMcp.push(s.url);
    if (a.parseError && a.relevant) result.scriptsFailed.push({ url: s.url, reason: `Could not parse: ${a.parseError}` });
    for (const signal of a.signals) result.signals.push(signal);
    return a.imports.flatMap((i) => resolveImport(i, s.inline ? input.pageUrl : s.url, input.pageUrl, page.importMap) ?? []);
  };

  try {
    let next: { url: string; kind: ScriptSource['kind'] }[] = [...page.external];
    for (const s of page.inline) next.push(...(await analyze(s)).map((url) => ({ url, kind: 'module' as const })));
    for (const s of known.values()) next.push({ url: s.url, kind: s.kind });

    for (let depth = 0; depth < LIMITS.depth && next.length; depth++) {
      const batch = next.filter((n) => !seen.has(n.url) && seen.add(n.url));
      next = [];
      for (let i = 0; i < batch.length; i += LIMITS.concurrency) {
        await Promise.all(batch.slice(i, i + LIMITS.concurrency).map(async ({ url, kind }) => {
          let source = known.get(url);
          if (bytes >= LIMITS.totalBytes || (!source && fetches >= LIMITS.fetches)) { result.scriptsSkipped++; return; }
          if (!source) {
            if (!guard) return;
            fetches++;
            try {
              const r = await fetchText(url, guard, { maxBytes: LIMITS.scriptBytes });
              if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
              if (r.truncated) throw new Error('Larger than the size limit');
              source = { url, code: r.body, kind, inline: false, via: depth ? 'import' : 'html' };
            } catch (e) { result.scriptsFailed.push({ url, reason: (e as Error).message }); return; }
          }
          bytes += source.code.length;
          next.push(...(await analyze(source)).map((u) => ({ url: u, kind: 'module' as const })));
        }));
      }
    }
  } finally { await pool.close(); }
  return result;
}
