import { analyzeDynamic } from './dynamic.ts';
import { evaluate } from './evaluate.ts';
import { assertPublicName, fetchText, parseTarget, startGuard } from './net.ts';
import { robotsAllows } from './robots.ts';
import { loadRuleset } from './ruleset.ts';
import { analyzeStatic } from './static.ts';
import { CheckError, type CheckResult, type DynamicResult, type Mode, type Ruleset } from './types.ts';

export interface CheckOptions {
  mode?: Mode | 'both';
  chromeVersion?: string;
  /** Skip the browser and read the code only. */
  staticOnly?: boolean;
  /** Skip the second load that turns the old API back on to count the tools a site used to offer. */
  skipLegacyPass?: boolean;
  settleMs?: number;
  timeoutMs?: number;
  interact?: boolean;
  routeChange?: boolean;
  ignoreRobots?: boolean;
  /** For local fixtures only. Never set this from user input. */
  allowPrivate?: boolean;
  ruleset?: Ruleset;
}

export async function check(input: string, options: CheckOptions = {}): Promise<CheckResult> {
  const rules = options.ruleset ?? loadRuleset();
  const target = parseTarget(input);
  if (!options.allowPrivate) assertPublicName(target);
  const modes: Mode[] = !options.mode || options.mode === 'both' ? ['chrome162', 'spec'] : [options.mode];
  const upstream = process.env.WEBMCP_UPSTREAM_PROXY;
  const guard = await startGuard({ allowPrivate: options.allowPrivate ?? false, ...(upstream ? { upstream } : {}) });
  const notes: string[] = [];
  try {
    if (!options.ignoreRobots && !(await robotsAllows(target, guard))) {
      throw new CheckError('robots', "This site's robots.txt does not allow automated checks of this page.");
    }
    const run = (profile: 'chrome162' | 'legacy'): Promise<DynamicResult> => analyzeDynamic(target.href, rules, {
      profile, proxyUrl: guard.url,
      chromeVersion: options.chromeVersion ?? rules.target.chromeVersion,
      settleMs: options.settleMs ?? 2_500, timeoutMs: options.timeoutMs ?? 60_000,
      interact: options.interact ?? true, routeChange: profile === 'chrome162' && (options.routeChange ?? false),
    });

    let main: DynamicResult | null = null;
    let html: string;
    let pageUrl: string;
    let tokens: string[] = [];
    let status: number;
    if (options.staticOnly) {
      const r = await fetchText(target.href, guard, { accept: 'text/html' }).catch((e: Error) => { throw new CheckError('fetch-failed', `The page did not load: ${e.message}`); });
      html = r.body; pageUrl = r.url; status = r.status;
      const header = r.headers['origin-trial'];
      tokens = header ? [String(header)] : [];
    } else {
      main = await run('chrome162');
      html = main.html; pageUrl = main.finalUrl; tokens = main.originTrialTokens; status = main.httpStatus;
    }
    if (status >= 400) throw new CheckError('fetch-failed', `The page returned HTTP ${status}, so there was nothing to check.`);

    const st = await analyzeStatic({ html, pageUrl, tokens, browserScripts: main?.scripts ?? [] }, rules, guard);
    let legacy: DynamicResult | null = null;
    const usesOld = st.signals.some((s) => s.type === 'entry-point' && s.attrs.generation === 'legacy') || main?.calls.some((c) => c.entry !== 'window.toolManager') || st.signals.some((s) => s.type === 'declarative-form');
    if (main && usesOld && !options.skipLegacyPass) {
      legacy = await run('legacy').catch((e: Error) => { notes.push(`The comparison run with the old API failed: ${e.message}`); return null; });
    }
    return evaluate({ url: target.href, checkedAt: new Date().toISOString(), static: st, chrome162: main, legacy, modes, notes }, rules);
  } finally {
    await guard.close();
  }
}
