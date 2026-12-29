import { check, CheckError, type CheckResult } from '@webmcp-checker/core';
import type { Store } from './store.ts';

export type Runner = (url: string) => Promise<CheckResult>;
export const defaultRunner: Runner = (url) => check(url);

export class Worker {
  private active = 0;
  private stopped = false;
  private idle: (() => void)[] = [];
  private store: Store;
  private run: Runner;
  private concurrency: number;
  constructor(store: Store, run: Runner, concurrency: number) { this.store = store; this.run = run; this.concurrency = concurrency; }

  /** Start as many jobs as allowed. Call after adding a job. */
  wake(): void {
    while (!this.stopped && this.active < this.concurrency) {
      const job = this.store.claim();
      if (!job) return;
      this.active++;
      void this.run(job.url).then(
        (r) => this.store.finish(job.id, r),
        (e: unknown) => {
          // Only messages written for people reach the client.
          if (!(e instanceof CheckError)) console.error(`Check ${job.id} failed`, e);
          this.store.fail(job.id, e instanceof CheckError ? e.message : 'The check failed because of an internal error.');
        },
      ).finally(() => { this.active--; this.wake(); if (!this.active) for (const f of this.idle.splice(0)) f(); });
    }
  }
  async stop(): Promise<void> { this.stopped = true; if (this.active) await new Promise<void>((r) => this.idle.push(r)); }
}
