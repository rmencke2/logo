# 0023 — When a restarted app is ready

28 Dec 2026. Status: in review.

## What happened

After a deploy that said "Live", the homepage did not answer within 25 seconds and `/mcp` took 14.

1. Every page waits until the directory is loaded. That work blocks the app: 2.2 s on a fast laptop, 13 to 23 s there with the process paused 80% of the time to imitate a small server.
2. After that, counting weeks of page views for the homepage held it up again. All queries share one SQLite connection. While one runs, any other query makes the whole app wait, not only the page that asked.
3. The deploy only looked at `/healthz`, which answers during all of this.

## Decision

- Views are counted one hour at a time, so other queries run in between. The figures are the same.
- The homepage waits at most 150 ms for each of its two counts. Until the first count is done it shows the directory's own order and leaves the audience figures out.
- The search index is built one second after pages start to answer, not by the first person who searches.
- `/readyz` answers 503 until all of that is done, then 200. `deploy.sh` and `ship.sh` wait for it, and the deploy says how long it took. `/healthz` is unchanged: the watchdog restarts the app when it fails, and must not do so while the app is loading.

## Measured

Same laptop, a database with one million made-up page views, old and new code run side by side with the process paused 80% of the time. Seconds after the start until a request sent as soon as `/healthz` answered got its page. Three pairs:

| Page | Before | After |
|---|---|---|
| `/` | 30.4, 32.6, 38.6 | 24.0, 21.7, 31.3 |
| `/mcp` | 16.1, 17.8, 24.1 | 17.9, 16.0, 24.9 |
| `/healthz` (when the deploy said OK) | 1.4 | 1.4 |
| `/readyz` (when it says so now) | none | 23.8, 21.5, 31.1 |

These runs do not imitate a slow disk. The live server was not measured.

## Not chosen

- A second connection for the counts. The database does not use WAL, so a long read there blocks writes, and after one second they fail. Turning WAL on would keep deleted customer data in a side file, which the retention checks look for.
- An index over the counted columns. It changes the live database and takes time to build during a start.

## Later: faster loading

29 Dec 2026. Loading took 2.1 s on the same laptop and now takes 1.4 s, with the same result for every listing. Texts get a quick test before the checks of tool texts and topics, and sites are found in the file by their first characters instead of byte by byte. `scripts/test-directory-load.js` compares each shortcut with the slow way.

## Still true

Pages wait while the directory loads. Shortening that much further needs trust and quality scores that are worked out before the deploy, or a second process that takes over once it is ready, which needs memory the server may not have.

Rollback: revert the commit. Nothing is stored.
