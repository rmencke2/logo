/** Read URLs from a JSON array (strings, or objects with `url` or `domain`) or from a CSV file. */
export function parseList(text: string, name: string): string[] {
  const pick = (o: unknown): string => (typeof o === 'string' ? o : typeof o === 'object' && o !== null ? String((o as Record<string, unknown>).url || (o as Record<string, unknown>).domain || '') : '');
  if (name.endsWith('.json') || /^\s*\[/.test(text)) {
    const data = JSON.parse(text) as unknown;
    if (!Array.isArray(data)) throw new Error('The JSON file must contain an array.');
    return unique(data.map(pick));
  }
  const rows = parseCsv(text);
  const header = rows[0]?.map((c) => c.trim().toLowerCase()) ?? [];
  const named = header.findIndex((c) => c === 'url');
  const column = named >= 0 ? named : header.indexOf('domain');
  return unique((column >= 0 ? rows.slice(1) : rows).map((r) => r[Math.max(column, 0)] ?? ''));
}

const unique = (urls: string[]) => [...new Set(urls.map((u) => u.trim()).filter(Boolean))];

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1)!.push(cell); cell = ''; } else if (c === '\n') { rows.at(-1)!.push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); } else cell += c;
  }
  rows.at(-1)!.push(cell);
  return rows.filter((r) => r.some((c) => c.trim()));
}
