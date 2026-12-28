'use strict';

/** Settings for the Official MCP Registry sync. Change numbers here, not in the code. */
module.exports = {
  baseUrl: 'https://registry.modelcontextprotocol.io/v0.1/servers',
  pageSize: 100,
  pageDelayMs: 100,
  timeoutMs: 30000,
  maxResponseBytes: 20 * 1024 * 1024,

  // Waits of about 1, 2, 4, 8, 16 and 32 seconds. A longer Retry-After pauses the run instead.
  maxRetries: 6,
  retryBaseMs: 1000,
  maxRetryWaitMs: 120000,

  // Incremental runs start this long before the last completed run started: rows can change
  // while pages are read, and clocks differ. Seeing a row twice costs nothing.
  overlapMs: 15 * 60 * 1000,
  // An unfinished run older than this starts again, because its cursor may be stale. More than a day, so that
  // the next night can go on with it.
  resumeWithinMs: 36 * 60 * 60 * 1000,
  // Longer than the worst case for one page with all its retries.
  lockMs: 30 * 60 * 1000,
  // A row we could not read is asked for again for this long.
  retryFailedRowsMs: 7 * 24 * 60 * 60 * 1000,
  // A full listing with fewer servers was cut short. The registry had 110,897 on 27 Dec 2026.
  minServers: 50000,
  // A backfill that misses more than this share of known servers fails: that is a broken listing, not removals.
  maxMissingRatio: 0.1,

  publish: {
    // A namespace with more active servers than this is a bulk publisher and needs a person's decision.
    maxPerNamespace: 25,
    maxPerDay: 200,
    maxListings: 20000,
  },
};
