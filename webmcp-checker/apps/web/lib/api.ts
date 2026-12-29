import type { CheckResult, Evidence, Finding, ModeResult } from '../../../packages/core/src/types.ts';
export type { CheckResult, Evidence, Finding, ModeResult };
export interface Job { id: string; url: string; host: string; status: 'queued' | 'running' | 'done' | 'failed'; error: string | null; result: CheckResult | null }
export interface HistoryEntry { id: string; checkedAt: string; verdict: string | null; score: number | null; toolCount: number | null; added: string[]; removed: string[] }

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try { res = await fetch(`/api${path}`, init); } catch { throw new Error('Could not reach the checker. Check your connection and try again.'); }
  const body = (await res.json().catch(() => null)) as (T & { error?: { message?: string } }) | null;
  if (!res.ok || !body) throw new Error((body?.error as { message?: string } | undefined)?.message ?? 'The checker is not responding. Try again in a minute.');
  return body;
}
