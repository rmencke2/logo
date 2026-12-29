/** Run jobs with a global limit, one at a time per host, and a pause between hits on the same host. */
export async function runBatch<T, R>(items: T[], hostOf: (item: T) => string, work: (item: T) => Promise<R>, opts: { concurrency: number; perHostDelayMs: number }): Promise<R[]> {
  const results = new Array<R>(items.length);
  const queues = new Map<string, number[]>();
  items.forEach((item, i) => { const h = hostOf(item); queues.set(h, [...(queues.get(h) ?? []), i]); });
  const hosts = [...queues.values()];
  const worker = async () => {
    for (let queue = hosts.shift(); queue; queue = hosts.shift()) {
      for (const [n, i] of queue.entries()) {
        if (n) await new Promise((r) => setTimeout(r, opts.perHostDelayMs));
        results[i] = await work(items[i]!);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(opts.concurrency, items.length)) }, worker));
  return results;
}
