import { fetchText, type Guard } from './net.ts';

/** robots.txt matching per RFC 9309: the longest matching rule wins, and Allow wins ties. */
export function isAllowed(robots: string, path: string, agent = 'influzerwebmcpcheck'): boolean {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = [];
  let open = false;
  for (const raw of robots.split(/\r?\n/)) {
    const m = /^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i.exec(raw.replace(/#.*$/, ''));
    if (!m) continue;
    const key = m[1]!.toLowerCase();
    const value = m[2]!;
    if (key === 'user-agent') {
      if (!open) groups.push({ agents: [], rules: [] });
      groups.at(-1)!.agents.push(value.toLowerCase());
      open = true;
    } else if (key === 'allow' || key === 'disallow') {
      open = false;
      if (value && groups.length) groups.at(-1)!.rules.push({ allow: key === 'allow', path: value });
    }
  }
  const named = groups.filter((g) => g.agents.includes(agent));
  const rules = (named.length ? named : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules);
  let best = { length: -1, allow: true };
  for (const r of rules) {
    if (!matchPath(r.path, path)) continue;
    if (r.path.length > best.length || (r.path.length === best.length && r.allow)) best = { length: r.path.length, allow: r.allow };
  }
  return best.allow;
}

/** `*` and a final `$`, matched without a regex so a hostile file cannot cause backtracking. */
function matchPath(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$');
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split('*');
  if (!path.startsWith(parts[0]!)) return false;
  let at = parts[0]!.length;
  for (let i = 1; i < parts.length; i++) {
    const part = parts[i]!;
    if (anchored && i === parts.length - 1) return path.length - part.length >= at && path.endsWith(part);
    const found = path.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  return !anchored || at === path.length;
}

export async function robotsAllows(url: URL, guard: Guard): Promise<boolean> {
  try {
    const r = await fetchText(new URL('/robots.txt', url).href, guard, { maxBytes: 512_000, timeoutMs: 8_000 });
    if (r.status >= 500) return false;
    if (r.status >= 400) return true;
    return isAllowed(r.body, url.pathname + url.search);
  } catch {
    // The page fetch that follows reports an unreachable site with a better message.
    return true;
  }
}
