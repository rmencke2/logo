import { DISCLAIMER, type CheckResult } from '../packages/core/src/index.ts';

export interface Listing { domain: string; url: string }
export interface SiteRecord { verdict: string; label: string; score: number | null; toolCount: number | null; tools: string[]; m166: boolean | null; ruleset: string; checkedAt: string }
export type Outcome = SiteRecord | { error: string; checkedAt: string };
export interface State { ranAt: string | null; sites: Record<string, SiteRecord> }
export interface Change { domain: string; url: string; before: SiteRecord; after: SiteRecord; reasons: string[]; rulesetChanged: boolean }
export interface Report { ranAt: string; previousRun: string | null; checked: number; changed: Change[]; added: { domain: string; url: string; verdict: string }[]; failed: { domain: string; url: string; error: string }[]; unchanged: number }

export function parseListings(text: string): Listing[] {
  const data = JSON.parse(text) as unknown;
  if (!Array.isArray(data)) throw new Error('The listing export must be a JSON array.');
  const seen = new Set<string>();
  return data.flatMap((x: { domain?: unknown; url?: unknown }, i) => {
    if (typeof x?.domain !== 'string' || !x.domain) throw new Error(`Listing ${i + 1} has no domain.`);
    const url = typeof x.url === 'string' && x.url ? x.url : `https://${x.domain}/`;
    if (seen.has(url)) return [];
    seen.add(url);
    return [{ domain: x.domain, url }];
  });
}

export function toRecord(r: CheckResult): SiteRecord {
  const m = r.modes.chrome162!;
  return { verdict: m.verdict, label: m.verdictLabel, score: m.score, toolCount: r.toolCount, tools: r.tools.map((t) => t.name).sort(), m166: r.m166.ready, ruleset: r.ruleset.version, checkedAt: r.checkedAt };
}

/** A site that could not be checked keeps its last known record, so an outage is not reported as a change. */
export function compare(previous: State, listings: Listing[], outcomes: Outcome[], ranAt: string): { report: Report; state: State } {
  const report: Report = { ranAt, previousRun: previous.ranAt, checked: 0, changed: [], added: [], failed: [], unchanged: 0 };
  const state: State = { ranAt, sites: {} };
  listings.forEach(({ domain, url }, i) => {
    const after = outcomes[i]!;
    const before = previous.sites[url];
    if ('error' in after) {
      report.failed.push({ domain, url, error: after.error });
      if (before) state.sites[url] = before;
      return;
    }
    report.checked++;
    state.sites[url] = after;
    if (!before) { report.added.push({ domain, url, verdict: after.label }); return; }
    const reasons: string[] = [];
    if (before.verdict !== after.verdict) reasons.push(`Result: ${before.label} → ${after.label}`);
    const gone = before.tools.filter((t) => !after.tools.includes(t));
    const fresh = after.tools.filter((t) => !before.tools.includes(t));
    if (gone.length) reasons.push(`Tools gone: ${gone.join(', ')}`);
    if (fresh.length) reasons.push(`New tools: ${fresh.join(', ')}`);
    if (before.m166 !== after.m166) reasons.push(`Ready for Chrome 166: ${word(before.m166)} → ${word(after.m166)}`);
    if (reasons.length) report.changed.push({ domain, url, before, after, reasons, rulesetChanged: before.ruleset !== after.ruleset });
    else report.unchanged++;
  });
  return { report, state };
}

const word = (b: boolean | null) => (b === null ? 'unknown' : b ? 'yes' : 'no');
const cell = (s: string) => s.replace(/[\r\n]+/g, ' ').replace(/[\\`*_{}[\]()<>#|!~]/g, '\\$&').slice(0, 500);

export function reportMarkdown(r: Report): string {
  const out = ['# Directory re-verification', '', `Run at ${r.ranAt}. ${r.previousRun ? `Compared with ${r.previousRun}.` : 'This is the first run, so there is nothing to compare with.'}`, '',
    `${r.changed.length} changed, ${r.unchanged} unchanged, ${r.added.length} checked for the first time, ${r.failed.length} could not be checked.`, ''];
  if (r.changed.length) {
    out.push('## Changed', '', '| Site | What changed | Tools before | Tools now |', '| --- | --- | --- | --- |');
    for (const c of r.changed) out.push(`| ${cell(c.domain)} | ${c.reasons.map(cell).join('<br>')}${c.rulesetChanged ? '<br>The ruleset also changed, so the site itself may be the same.' : ''} | ${c.before.toolCount ?? '–'} | ${c.after.toolCount ?? '–'} |`);
    out.push('');
  }
  if (r.failed.length) out.push('## Could not be checked', '', 'These keep their last known result.', '', ...r.failed.map((f) => `- ${cell(f.domain)}: ${cell(f.error)}`), '');
  if (r.added.length) out.push('## Checked for the first time', '', ...r.added.map((a) => `- ${cell(a.domain)}: ${a.verdict}`), '');
  out.push(DISCLAIMER, '');
  return out.join('\n');
}
