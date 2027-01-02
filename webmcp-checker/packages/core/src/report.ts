import type { CheckResult, Evidence, Mode } from './types.ts';

/** Page content goes into reports as inert text: no links, images, HTML or code fences of its own. */
const md = (s: string) => s.replace(/[\r\n]+/g, ' ').replace(/[\\`*_{}[\]()<>#|!~]/g, '\\$&');
const code = (s: string) => '`' + s.replace(/[\r\n]+/g, ' ').replace(/`/g, "'") + '`';

export const DISCLAIMER = 'This describes one page load at one point in time. The WebMCP spec and Chrome may both change before Chrome 162 ships.';

export function where(e: Evidence): string {
  if (e.kind === 'runtime') return 'Seen in the browser';
  return `${e.file}${e.line ? `:${e.line}${e.column ? `:${e.column}` : ''}` : ''}${e.offset !== undefined && (e.column ?? 0) > 500 ? ` (offset ${e.offset})` : ''}`;
}

export function toMarkdown(r: CheckResult): string {
  const out: string[] = [`# WebMCP check: ${md(r.url)}`, '', `Checked ${r.checkedAt} with ${r.chromeVersion ? `Chrome ${r.chromeVersion}` : 'code analysis only'}, ruleset ${r.ruleset.id} ${r.ruleset.version}.`, ''];
  const names: Record<Mode, string> = { chrome162: 'Chrome 162', spec: 'Spec draft' };
  out.push('| Checked against | Result | Score |', '| --- | --- | --- |');
  for (const [mode, m] of Object.entries(r.modes)) out.push(`| ${names[mode as Mode]} | ${m.verdictLabel} | ${m.score ?? '–'} |`);
  out.push('', `**Ready for Chrome 166:** ${r.m166.ready === null ? 'Unknown' : r.m166.ready ? 'Yes' : 'No'}. ${r.m166.reason}`, '');
  if (r.toolCount !== null) out.push(`**Tools registered in Chrome 162:** ${r.toolCount}${r.legacyToolCount !== null ? ` (${r.legacyToolCount} with the old API turned back on)` : ''}`, '');
  for (const t of r.tools.slice(0, 50)) out.push(`- ${code(t.name)}${t.agentVisible ? '' : ' (not visible to agents)'}`);
  if (r.tools.length) out.push('');
  for (const [mode, m] of Object.entries(r.modes)) {
    out.push(`## ${names[mode as Mode]}: ${m.verdictLabel}`, '', md(m.summary), '');
    if (m.score !== null) out.push(`Score ${m.score}: ${m.scoreBreakdown.map((l) => `${l.reason} ${l.points > 0 && l.reason !== 'Starting score' ? '+' : ''}${l.points}`).join(', ')}.`, '');
    for (const f of m.findings) {
      out.push(`### ${f.severity.toUpperCase()}: ${f.title}`, '', `${code(f.id)}, ${f.confidence} confidence`, '', md(f.explanation), '', `**Fix:** ${md(f.fix)}`, '', '```js', f.example, '```', '');
      for (const e of f.evidence) out.push(`- ${md(where(e))}${e.note ? `: ${md(e.note)}` : ''}${e.snippet ? `<br>${code(e.snippet)}` : ''}`);
      if (f.evidence.length) out.push('');
    }
  }
  if (r.notes.length) out.push('## Notes', '', ...r.notes.map((n) => `- ${md(n)}`), '');
  out.push(DISCLAIMER, '');
  return out.join('\n');
}

/** Quote every cell, and defuse values a spreadsheet would run as a formula. */
const cell = (v: unknown) => { const s = String(v ?? ''); return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };

export const CSV_HEADER = 'url,checked_at,chrome162_verdict,chrome162_score,spec_verdict,spec_score,m166_ready,tools,tools_with_old_api,findings,error';
export function toCsvRow(r: CheckResult | { url: string; error: string }): string {
  if ('error' in r) return [r.url, '', '', '', '', '', '', '', '', '', r.error].map(cell).join(',');
  const c = r.modes.chrome162;
  const s = r.modes.spec;
  return [r.url, r.checkedAt, c?.verdictLabel, c?.score, s?.verdictLabel, s?.score, r.m166.ready ?? 'unknown', r.toolCount, r.legacyToolCount, [...new Set([...(c?.findings ?? []), ...(s?.findings ?? [])].map((f) => f.id))].join(' '), ''].map(cell).join(',');
}
