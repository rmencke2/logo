import type { BadgeData } from './store.ts';

const COLORS: Record<string, string> = { works: '#1f6f43', partial: '#8a5a00', breaks: '#a12b2b', none: '#555555' };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function badge(result: BadgeData | null): string {
  const verdict = result?.verdict;
  const right = !verdict ? 'not checked' : ({ works: 'works', partial: 'partly works', breaks: 'breaks', none: 'not found' }[verdict] ?? 'unknown');
  const left = 'WebMCP in Chrome 162';
  const date = result ? result.checkedAt.slice(0, 10) : '';
  const text = date ? `${right}, ${date}` : right;
  const [a, b] = [left, text].map((s) => Math.round(s.length * 6.6) + 16) as [number, number];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${a + b}" height="22" role="img" aria-label="${esc(`${left}: ${text}`)}"><title>${esc(`${left}: ${text}. Checked by Influzer.`)}</title><rect width="${a}" height="22" fill="#333"/><rect x="${a}" width="${b}" height="22" fill="${COLORS[verdict ?? 'none'] ?? COLORS.none}"/><g fill="#fff" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11" text-anchor="middle"><text x="${a / 2}" y="15">${esc(left)}</text><text x="${a + b / 2}" y="15">${esc(text)}</text></g></svg>`;
}
