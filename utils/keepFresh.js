'use strict';

/**
 * Wraps a slow async function without arguments so its result is reused for `ttlMs`. After that, callers still get the kept
 * result at once while one refresh runs in the background. Only the first call ever waits, and simultaneous calls share it.
 * A failure is never kept: with an older result it is logged and the older result stays, without one the caller gets the error.
 * `version` (optional) returns a value; when it changes, the kept result is dropped.
 */
function keepFresh(load, { ttlMs, version = () => null, keep = () => true, now = Date.now, name = 'value' }) {
  let kept = null;
  let running = null;
  const refresh = () => {
    if (running) return running;
    const madeFor = version();
    running = Promise.resolve().then(load).then((value) => {
      if (keep(value)) kept = { value, at: now(), madeFor };
      return value;
    }).finally(() => { running = null; });
    return running;
  };
  return async function get() {
    if (kept && kept.madeFor !== version()) kept = null;
    if (!kept) return refresh();
    if (now() - kept.at >= ttlMs) refresh().catch((err) => console.error(`Refreshing ${name} failed:`, err.message));
    return kept.value;
  };
}

/** The result if it comes within `ms`, otherwise an error. The work goes on, so a kept result is there for the next caller. */
function within(ms, promise, name = 'value') {
  let timer;
  const late = new Promise((resolve, reject) => { timer = setTimeout(() => reject(Object.assign(new Error(`${name} not ready after ${ms} ms`), { stillRunning: true })), ms); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

module.exports = { keepFresh, within };
