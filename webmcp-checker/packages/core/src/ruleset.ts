import { readFileSync } from 'node:fs';
import type { Ruleset, Signal, RuleMatch } from './types.ts';

const DEFAULT_PATH = new URL('../../../rules/chrome-162.json', import.meta.url);

export function loadRuleset(path?: string): Ruleset {
  const file = path ?? process.env.WEBMCP_RULESET ?? DEFAULT_PATH;
  const rules = JSON.parse(readFileSync(file, 'utf8')) as Ruleset;
  validateRuleset(rules);
  return rules;
}

/** Fail loudly on a malformed ruleset: a rule that never matches looks like a pass. */
export function validateRuleset(r: Ruleset): void {
  const known = new Set(['site', 'entry-point', 'registration', 'option-placement', 'tool-shape', 'method-call', 'runtime-registration', 'stale-registration', 'library', 'declarative-form']);
  if (!r.id || !r.version || !Array.isArray(r.rules) || r.rules.length === 0) throw new Error('Ruleset needs id, version and rules');
  const ids = new Set<string>();
  for (const rule of r.rules) {
    if (ids.has(rule.id)) throw new Error(`Duplicate rule ${rule.id}`);
    ids.add(rule.id);
    if (!known.has(rule.match?.signal)) throw new Error(`Rule ${rule.id} matches unknown signal "${rule.match?.signal}"`);
    for (const mode of ['chrome162', 'spec'] as const) {
      const s = rule.severity?.[mode];
      if (s !== null && s !== 'error' && s !== 'warning' && s !== 'info') throw new Error(`Rule ${rule.id} has no valid severity for ${mode}`);
    }
    if (typeof rule.penalty !== 'number' || !rule.explanation || !rule.fix) throw new Error(`Rule ${rule.id} is incomplete`);
  }
}

export function matches(signal: Signal, match: RuleMatch): boolean {
  if (signal.type !== match.signal) return false;
  return Object.entries(match.where).every(([key, want]) => {
    const got = signal.attrs[key];
    return Array.isArray(want) ? want.some((w) => w === got) : got === want;
  });
}
