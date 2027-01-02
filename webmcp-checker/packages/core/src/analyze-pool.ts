import { Worker } from 'node:worker_threads';
import type { ScriptAnalysis } from './analyze-script.ts';
import type { Ruleset, ScriptSource } from './types.ts';

/**
 * Reads scripts in a worker thread. Parsing cannot be interrupted, so a hostile script
 * would otherwise freeze every other check in the process.
 */
export class AnalyzePool {
  private worker: Worker | null = null;
  private job: { ok: (r: ScriptAnalysis) => void; fail: (e: Error) => void } | null = null;
  private last: Promise<unknown> = Promise.resolve();
  private deadline: number;
  private rules: Ruleset;
  private perScriptMs: number;
  constructor(rules: Ruleset, perScriptMs = 10_000, totalMs = 45_000) { this.rules = rules; this.perScriptMs = perScriptMs; this.deadline = Date.now() + totalMs; }

  /** One script at a time. */
  analyze(src: ScriptSource): Promise<ScriptAnalysis> {
    const next = this.last.then(() => this.run(src));
    this.last = next.catch(() => {});
    return next;
  }

  private run(src: ScriptSource): Promise<ScriptAnalysis> {
    const ms = Math.min(this.perScriptMs, this.deadline - Date.now());
    if (ms <= 0) return Promise.reject(new Error('Skipped: out of time'));
    const worker = (this.worker ??= this.start());
    return new Promise((ok, fail) => {
      const timer = setTimeout(() => this.drop(worker, 'Took too long to read'), ms);
      this.job = { ok: (r) => { clearTimeout(timer); this.job = null; ok(r); }, fail: (e) => { clearTimeout(timer); this.job = null; fail(e); } };
      worker.postMessage(src);
    });
  }

  /** Listeners stay for the worker's whole life: removing them all between messages stops delivery. */
  private start(): Worker {
    const worker = new Worker(new URL('./analyze-worker.ts', import.meta.url), { workerData: this.rules, resourceLimits: { maxOldGenerationSizeMb: 768 } });
    worker.on('message', (r: ScriptAnalysis) => { if (this.worker === worker) this.job?.ok(r); });
    worker.on('error', (e) => this.drop(worker, `Could not be read: ${(e as Error).message}`));
    worker.on('exit', () => this.drop(worker, 'Could not be read'));
    return worker;
  }

  /** Ignores late events from a worker that was already replaced. */
  private drop(worker: Worker, message: string): void {
    if (this.worker !== worker) return;
    this.worker = null;
    void worker.terminate();
    this.job?.fail(new Error(message));
  }

  async close(): Promise<void> {
    const worker = this.worker;
    if (!worker) return;
    this.drop(worker, 'Stopped');
    await worker.terminate();
  }
}
