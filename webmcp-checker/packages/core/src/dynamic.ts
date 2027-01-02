import { randomBytes } from 'node:crypto';
import { chromium, type Browser, type BrowserContext, type Page, type Response } from 'playwright-core';
import { resolveChrome } from './chrome.ts';
import { USER_AGENT } from './net.ts';
import { recorder, snapshot, type RecorderConfig } from './recorder.ts';
import { CheckError, type DynamicResult, type EntryPoint, type Profile, type Ruleset, type RuntimeCall, type ScriptSource } from './types.ts';

export interface DynamicOptions {
  profile: Profile;
  chromeVersion: string;
  proxyUrl: string;
  /** Extra wait after the network goes quiet. */
  settleMs: number;
  /** Hard limit for the whole run. */
  timeoutMs: number;
  /** Move the pointer and scroll, for tools that load lazily. */
  interact: boolean;
  /** Follow one same-site link, to see whether tools outlive an SPA route change. */
  routeChange: boolean;
}

const ENTRY_POINTS = new Set(['window.toolManager', 'document.modelContext', 'navigator.modelContext']);
const MAX_CALLS = 1000;
const MAX_TOOLS = 300;
const MAX_SCHEMA_CHARS = 1_000_000;
const MAX_HTML_CHARS = 10_000_000;
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 60) : []);

export async function analyzeDynamic(url: string, rules: Ruleset, opts: DynamicOptions): Promise<DynamicResult> {
  const extra = (process.env.WEBMCP_CHROME_ARGS ?? '').split(' ').filter(Boolean);
  let browser: Browser;
  try {
    browser = await chromium.launch({
      ...resolveChrome(opts.chromeVersion),
      headless: true,
      chromiumSandbox: process.env.WEBMCP_CHROME_SANDBOX !== '0',
      proxy: { server: opts.proxyUrl, bypass: '<-loopback>' },
      timeout: 20_000,
      args: [
        ...(opts.profile === 'legacy' ? rules.browser.legacyArgs : rules.browser.chromeArgs),
        '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
        '--js-flags=--max-old-space-size=512',
        ...extra,
      ],
    });
  } catch (e) {
    if (e instanceof CheckError) throw e;
    throw new CheckError('browser-failed', `Chrome could not start: ${(e as Error).message.split('\n')[0]}`);
  }
  let timer: NodeJS.Timeout | undefined;
  try {
    const limit = new Promise<never>((_, fail) => { timer = setTimeout(() => fail(new CheckError('browser-failed', 'The page took too long to check.')), opts.timeoutMs); });
    return await Promise.race([run(browser, url, opts), limit]);
  } finally {
    clearTimeout(timer);
    await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 5_000))]);
  }
}

async function run(browser: Browser, url: string, opts: DynamicOptions): Promise<DynamicResult> {
  const chromeVersion = browser.version();
  const context = await browser.newContext({
    acceptDownloads: false,
    serviceWorkers: 'block',
    permissions: [],
    viewport: { width: 1280, height: 900 },
    userAgent: `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion.split('.')[0]}.0.0.0 Safari/537.36 ${USER_AGENT}`,
  });
  context.setDefaultTimeout(10_000);
  const calls: RuntimeCall[] = [];
  const byId = new Map<string, RuntimeCall>();
  const notes: string[] = [];
  let blockedRequests = 0;

  const cfg: RecorderConfig = { binding: `__c${randomBytes(9).toString('hex')}`, legacyShim: opts.profile === 'legacy' };
  // Everything arriving here is written by the page. Check types and sizes; trust nothing.
  await context.exposeBinding(cfg.binding, ({ frame }, m: Record<string, unknown>) => {
    if (typeof m !== 'object' || m === null) return;
    const where = frame.url();
    const key = `${where}#${String(m.id)}`;
    if (m.type === 'call' && calls.length < MAX_CALLS && ENTRY_POINTS.has(String(m.entry))) {
      const call: RuntimeCall = {
        entry: m.entry as EntryPoint, method: String(m.method).slice(0, 20), native: m.native === true,
        toolName: String(m.toolName ?? '').slice(0, 128), description: String(m.description ?? '').slice(0, 500),
        arg1Keys: strings(m.arg1Keys), arg2Keys: m.arg2Keys === null ? null : strings(m.arg2Keys), nlpKeys: m.nlpKeys === null ? null : strings(m.nlpKeys),
        outcome: 'pending', frame: where, atMs: Number(m.atMs) || 0,
      };
      calls.push(call);
      byId.set(key, call);
    } else if (m.type === 'result') {
      const call = byId.get(key);
      if (call) { call.outcome = m.outcome === 'ok' ? 'ok' : 'rejected'; if (call.outcome === 'rejected') call.error = String(m.error ?? '').slice(0, 350); }
    }
  });
  await context.addInitScript(recorder, cfg);
  await context.route('**/*', (route) => {
    const r = route.request();
    const drop = (r.isNavigationRequest() && r.method() !== 'GET') || r.resourceType() === 'media' || r.resourceType() === 'font';
    if (drop) blockedRequests++;
    return (drop ? route.abort() : route.continue()).catch(() => {});
  });

  const page = await context.newPage();
  context.on('page', (p) => { if (p !== page) void p.close().catch(() => {}); });
  page.on('dialog', (d) => void d.dismiss().catch(() => {}));
  const scriptResponses: Response[] = [];
  page.on('response', (r) => { if (r.request().resourceType() === 'script' && r.status() === 200 && scriptResponses.length < 500) scriptResponses.push(r); });

  let response: Response | null;
  try {
    response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25_000 });
  } catch (e) {
    throw new CheckError('fetch-failed', `The page did not load: ${(e as Error).message.split('\n')[0]!.replace(/^page\.goto: /, '')}`);
  }
  if (!response) throw new CheckError('fetch-failed', 'The page did not load.');
  const html = (await response.text().catch(() => '')).slice(0, MAX_HTML_CHARS);
  const quiet = await page.waitForLoadState('networkidle', { timeout: 10_000 }).then(() => true, () => false);
  if (!quiet) notes.push('The network never went quiet, so the checker stopped waiting after 10 seconds.');
  await page.waitForTimeout(opts.settleMs);
  if (opts.interact) await interact(page);

  const finalUrl = page.url();
  let snap = await collect(context, page);
  let routeChange: DynamicResult['routeChange'] = 'not-tried';
  let staleTools: string[] = [];
  if (opts.routeChange) {
    const before = snap.tools.filter((t) => t.native).map((t) => t.name);
    routeChange = await followOneLink(page);
    if (routeChange === 'spa') {
      await page.waitForTimeout(Math.min(opts.settleMs, 2_000));
      const after = await collect(context, page);
      staleTools = after.tools.filter((t) => t.native && before.includes(t.name)).map((t) => t.name);
      snap = { ...after, tools: [...snap.tools, ...after.tools.filter((t) => !snap.tools.some((x) => x.name === t.name))] };
    }
  }
  const scripts = await readScripts(scriptResponses);
  const header = await response.headerValue('origin-trial').catch(() => null);
  return {
    profile: opts.profile, chromeVersion, finalUrl, httpStatus: response.status(),
    entryPointsPresent: snap.entryPoints as EntryPoint[], calls,
    tools: snap.tools.map((t) => ({ name: t.name, description: t.description, inputSchema: parseJson(t.inputSchema), agentVisible: t.native && t.description !== '' && t.inputSchema !== null, native: t.native, frame: t.frame })),
    staleTools, routeChange, scripts, originTrialTokens: [...(header ? [header] : []), ...snap.tokens], forms: snap.forms, html, blockedRequests, notes,
  };
}

async function collect(_context: BrowserContext, page: Page) {
  const out = { entryPoints: [] as string[], tools: [] as { name: string; description: string; inputSchema: string | null; native: boolean; frame: string }[], tokens: [] as string[], forms: [] as string[] };
  let schemaChars = 0;
  for (const frame of page.frames().slice(0, 20)) {
    const s = await Promise.race([frame.evaluate(snapshot).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 5_000))]);
    if (typeof s !== 'object' || s === null) continue;
    // This ran among the page's own scripts, which can replace built-ins. Check every value again here.
    if (frame === page.mainFrame()) {
      out.entryPoints = strings(s.entryPoints).filter((e) => ENTRY_POINTS.has(e));
      out.tokens = strings(s.tokens).map((x) => x.slice(0, 5_000));
      out.forms = strings(s.forms).map((x) => x.slice(0, 128));
    }
    for (const raw of Array.isArray(s.tools) ? (s.tools as unknown[]) : []) {
      if (out.tools.length >= MAX_TOOLS) break;
      const t = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
      if (typeof t.name !== 'string' || typeof t.description !== 'string') continue;
      const name = t.name.slice(0, 128);
      if (out.tools.some((x) => x.name === name && x.frame === frame.url())) continue;
      let inputSchema = typeof t.inputSchema === 'string' ? t.inputSchema.slice(0, 20_000) : null;
      // Keep the fact that there is a schema when there is no room left for its text.
      if (inputSchema !== null && (schemaChars += inputSchema.length) > MAX_SCHEMA_CHARS) inputSchema = '{}';
      out.tools.push({ name, description: t.description.slice(0, 1000), inputSchema, native: t.native === true, frame: frame.url().slice(0, 2048) });
    }
  }
  return out;
}

function parseJson(s: string | null): unknown {
  if (s === null) return null;
  try { return JSON.parse(s) as unknown; } catch { return null; }
}

/** Pointer movement and scrolling only. No clicks, no typing. */
async function interact(page: Page): Promise<void> {
  try {
    await page.mouse.move(200, 200);
    await page.mouse.move(640, 450, { steps: 5 });
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 900); await page.waitForTimeout(150); }
    await page.mouse.wheel(0, -9000);
    await page.waitForTimeout(800);
  } catch { /* The page navigated or closed. */ }
}

const RISKY = /log-?out|sign-?out|delete|remove|cancel|unsubscribe|cart|checkout|buy|order|book|pay|download|\.(pdf|zip|dmg|exe)$/i;

async function followOneLink(page: Page): Promise<DynamicResult['routeChange']> {
  const mark = randomBytes(6).toString('hex');
  try {
    const href = await page.evaluate(({ risky, mark }) => {
      const re = new RegExp(risky, 'i');
      (window as unknown as Record<string, unknown>)[mark] = true;
      const link = [...document.querySelectorAll<HTMLAnchorElement>('a[href]')].find((a) => a.origin === location.origin && a.pathname !== location.pathname
        && !a.target && !a.hasAttribute('download') && !re.test(a.href + ' ' + a.textContent) && a.getClientRects().length > 0);
      if (!link) return null;
      link.click();
      return link.href;
    }, { risky: RISKY.source, mark });
    if (!href) return 'no-link';
    await page.waitForTimeout(1_500);
    await page.waitForLoadState('domcontentloaded', { timeout: 8_000 });
    return (await page.evaluate((m) => (window as unknown as Record<string, unknown>)[m] === true, mark)) ? 'spa' : 'full-navigation';
  } catch { return 'full-navigation'; }
}

async function readScripts(responses: Response[]): Promise<ScriptSource[]> {
  const out = new Map<string, ScriptSource>();
  await Promise.race([
    Promise.allSettled(responses.map(async (r) => {
      const code = await r.text();
      const url = r.url().split('#')[0]!;
      if (code.length <= 6_000_000) out.set(url, { url, code, kind: r.request().headers()['sec-fetch-mode'] === 'cors' ? 'module' : 'classic', inline: false, via: 'browser' });
    })),
    new Promise((r) => setTimeout(r, 8_000)),
  ]);
  return [...out.values()];
}
