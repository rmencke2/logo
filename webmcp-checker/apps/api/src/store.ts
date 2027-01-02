import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { CheckResult } from '@webmcp-checker/core';

export type Status = 'queued' | 'running' | 'done' | 'failed';
export interface Job { id: string; url: string; host: string; status: Status; createdAt: string; finishedAt: string | null; error: string | null; result: CheckResult | null }
export interface HistoryEntry { id: string; checkedAt: string; verdict: string | null; score: number | null; toolCount: number | null; added: string[]; removed: string[] }
export interface BadgeData { verdict: string | null; checkedAt: string }
interface Row { id: string; url: string; host: string; status: Status; created_at: string; finished_at: string | null; error: string | null; result: string | null }

const MAX_ATTEMPTS = 2;
const MAX_RESULT_CHARS = 5_000_000;

/** Queue and history in one SQLite file. One API process owns it. */
export class Store {
  private db: DatabaseSync;
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS checks (
        id TEXT PRIMARY KEY, url TEXT NOT NULL, host TEXT NOT NULL, status TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, finished_at TEXT, error TEXT, result TEXT,
        checked_at TEXT, verdict TEXT, verdict_label TEXT, score INTEGER, tool_count INTEGER, tool_names TEXT
      ) STRICT;
      CREATE INDEX IF NOT EXISTS checks_queue ON checks (status, created_at);
      CREATE INDEX IF NOT EXISTS checks_url ON checks (url, created_at);
      CREATE INDEX IF NOT EXISTS checks_host ON checks (host, created_at);
    `);
    // Jobs that were running when the process stopped get one more try.
    this.db.prepare(`UPDATE checks SET status = 'failed', error = 'The check stopped unexpectedly.', finished_at = ? WHERE status = 'running' AND attempts >= ?`).run(new Date().toISOString(), MAX_ATTEMPTS);
    this.db.exec(`UPDATE checks SET status = 'queued' WHERE status = 'running'`);
  }

  /** Reuse a recent or unfinished check of the same page instead of loading the site again. */
  enqueue(url: string, host: string, reuseMs: number): { id: string; reused: boolean } {
    const since = new Date(Date.now() - reuseMs).toISOString();
    const recent = this.db.prepare(`SELECT id FROM checks WHERE url = ? AND (status IN ('queued', 'running') OR (status = 'done' AND finished_at >= ?)) ORDER BY created_at DESC LIMIT 1`).get(url, since) as { id: string } | undefined;
    if (recent) return { id: recent.id, reused: true };
    const id = randomUUID();
    this.db.prepare(`INSERT INTO checks (id, url, host, status, created_at) VALUES (?, ?, ?, 'queued', ?)`).run(id, url, host, new Date().toISOString());
    return { id, reused: false };
  }

  queued(): number { return (this.db.prepare(`SELECT count(*) AS n FROM checks WHERE status = 'queued'`).get() as { n: number }).n; }

  /** Take the oldest job whose host is not already being checked. */
  claim(): { id: string; url: string } | null {
    return (this.db.prepare(`
      UPDATE checks SET status = 'running', attempts = attempts + 1 WHERE id = (
        SELECT id FROM checks WHERE status = 'queued' AND host NOT IN (SELECT host FROM checks WHERE status = 'running') ORDER BY created_at LIMIT 1
      ) RETURNING id, url`).get() as { id: string; url: string } | undefined) ?? null;
  }
  /** The columns beside `result` let history and badges skip parsing whole results. */
  finish(id: string, r: CheckResult) {
    const json = JSON.stringify(r);
    if (json.length > MAX_RESULT_CHARS) { this.fail(id, 'The result for this page is too large to store.'); return; }
    const m = r.modes.chrome162;
    this.db.prepare(`UPDATE checks SET status = 'done', result = ?, finished_at = ?, checked_at = ?, verdict = ?, verdict_label = ?, score = ?, tool_count = ?, tool_names = ? WHERE id = ?`)
      .run(json, new Date().toISOString(), r.checkedAt, m?.verdict ?? null, m?.verdictLabel ?? null, m?.score ?? null, r.toolCount, JSON.stringify(r.tools.map((t) => t.name)), id);
  }
  fail(id: string, error: string) { this.db.prepare(`UPDATE checks SET status = 'failed', error = ?, finished_at = ? WHERE id = ?`).run(error, new Date().toISOString(), id); }

  get(id: string): Job | null {
    const r = this.db.prepare(`SELECT * FROM checks WHERE id = ?`).get(id) as Row | undefined;
    return r ? { id: r.id, url: r.url, host: r.host, status: r.status, createdAt: r.created_at, finishedAt: r.finished_at, error: r.error, result: r.result ? (JSON.parse(r.result) as CheckResult) : null } : null;
  }

  /** Looked up by exact page, so checking another page on the site cannot change a badge. */
  latest(url: string): BadgeData | null {
    return (this.db.prepare(`SELECT verdict, checked_at AS checkedAt FROM checks WHERE url = ? AND status = 'done' ORDER BY finished_at DESC LIMIT 1`).get(url) as BadgeData | undefined) ?? null;
  }

  /** Newest first. Each entry says which tools appeared or went away since the check before it. */
  history(url: string, limit = 50): HistoryEntry[] {
    const rows = this.db.prepare(`SELECT id, checked_at, verdict_label, score, tool_count, tool_names FROM checks WHERE url = ? AND status = 'done' ORDER BY finished_at DESC LIMIT ?`).all(url, limit + 1) as { id: string; checked_at: string; verdict_label: string | null; score: number | null; tool_count: number | null; tool_names: string }[];
    const tools = rows.map((r) => JSON.parse(r.tool_names) as string[]);
    return rows.slice(0, limit).map((r, i) => {
      const names = tools[i]!;
      const before = tools[i + 1];
      return { id: r.id, checkedAt: r.checked_at, verdict: r.verdict_label, score: r.score, toolCount: r.tool_count, added: before ? names.filter((n) => !before.includes(n)) : [], removed: before ? before.filter((n) => !names.includes(n)) : [] };
    });
  }
  close() { this.db.close(); }
}
