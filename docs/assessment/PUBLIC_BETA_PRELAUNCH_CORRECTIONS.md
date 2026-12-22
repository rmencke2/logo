# Public beta: pre-launch corrections

Written on 22 December 2026 by the implementer, on branch `fix/public-beta-readiness-and-pilot-fixes` (draft pull request #280).

**Status.**
- All five confirmed beta defects and the one confirmed pilot defect are fixed and tested offline.
- **The beta is ready for independent pre-launch review.** It is not ready to switch on until the launch blockers below are cleared.
- Committed locally, **not pushed**. Not deployed. The switches `BUSINESS_BETA` and `BUSINESS_BETA_CTA` stay off by default.
- No model call, no spend, no external request, no mail, no payment, no production database, no real customer data. All tests use fictional data in temporary SQLite files.

| Commit | What |
| --- | --- |
| `c44dfda9` | Starting point: the reviewed beta (`19e27345`) plus the two commits of documents after it |
| `eea03fcb` | Beta: the five defects |
| `4e39e053` | Reasoning pilot: the lost-baseline gap, stronger tests, the new freeze |
| this report's commit | This report, the handoff and `START_HERE.md` |

## 1. Consolidated findings from both reviews

Two independent offline reviewers read the code, not the author's conclusions. "Confirmed" means the defect was reproduced against the code before any fix.

### Public beta

| # | Finding | Reviewer's severity | Confirmed | Fixed |
| --- | --- | --- | --- | --- |
| 1 | After an export, an edit, recipient change or concern did not stop the stale note being recorded as delivered. The request was then stuck and held its slot | Blocker | Yes (1a–1d, 1f, 1h fail on the original) | Yes |
| 2 | Approval and a new concern at the same moment could leave an approval beside an open concern. Export did not re-check concerns. Two concerns at once could lose one | Should fix | Yes (2a–2c fail) | Yes |
| 3 | A mistyped `--db` path silently created a new, empty database | Should fix | Yes (3a–3e fail) | Yes |
| 4 | A draft file made from an older version silently overwrote newer edits | Should fix | Yes (4a–4c fail) | Yes |
| 5 | The 32 KB form limit never applied: the site-wide 1 MB parser ran first. Repeated fields reached the handler as lists | Should fix | Yes (5a, 5b fail) | Yes |
| 6 | Minor items: `draft --out` overwrite permissions; an existing outbox keeps its permissions; an uncertain delivery holds up only its own request; `closed` was never set; the "full" page wording after a refused post; digit runs refused as phone numbers | Nit | Not reproduced as defects | `closed` is now set by `close`. The rest are listed under limitations |

### Reasoning pilot

| # | Finding | Reviewer's severity | Confirmed | Outcome |
| --- | --- | --- | --- | --- |
| P1 | A lost B (baseline) record scored as complete and gave C and D free wins | Should fix | Yes. Worse than reported: **both** C and D advanced | Fixed |
| P2 | Run-level backstop tests used a hand-built authorizer; the CLI's own check never failed in a test | Should fix (tests) | Yes: removing either real check left the old suite passing | Tests added |
| P3 | Two tests proved less than their names said | Nit (tests) | Yes | Tests corrected |
| P4 | The unknown-charge condition can never decide on its own | Nit | Yes | Kept on purpose as a second guard. Documented |
| P5 | The score's local `money` hid the `money()` formatter | Nit | Yes | Renamed to `accounts` |
| P6 | A call settled but never recorded makes the score throw instead of reporting inconclusive | Nit, predates the fixes | Yes | Kept: it fails closed, and changing it would loosen the accounting check. Documented |

## 2. Corrections

### Defect 1: stale approval and delivery confirmation

An approval is bound to the review status, the exact latest founder version, that version's content (its digest is re-computed), the recipient, and no open concern.

- **While an exported note waits for its outcome,** edits, recipient changes, new concerns, holds, declines, closes and a second approval are all refused. The message says nothing changed and names the next step: `delivered <ref> confirmed|not_sent`. So the file in the outbox always matches its approval.
- **Confirming a delivery re-checks the whole approval** and compares it with the exported note: version, digest and recipient. If anything changed around the store (for example, a direct database edit), the confirmation is refused, the delivery record is left as it was, and the message gives the way forward.
- **Recovery without losing a slot:**
  - record `not_sent`, correct the request, approve again, export again and confirm;
  - or `close <ref> --by <name> --note <why>`, a new command. It ends an open request without delivery and frees its slot.

  Both keep every delivery record and event.
- **No duplicate delivery.** The partial unique index still allows one live delivery per request. Confirmation now also requires the request to move from `approved` to `delivered` in the same transaction.

### Defect 2: approval and concern concurrency

- Every founder action runs in one SQLite `BEGIN IMMEDIATE` transaction (`services/businessBeta/db.js` `transaction`):
  - screen, close, concern, resolve, save, recipient, approve, export and delivery records.
  - The write lock is taken before anything is read, so the checks and the writes see the same state. Another connection waits its turn (5 s busy timeout).
  - Transactions on one connection are queued, because SQLite cannot nest them.
- Export and confirmation both re-check open concerns.
- Concern ids are now max + 1, so ids stay unique.

### Defect 3: wrong database path

- **Operational commands** need an existing file that already holds all seven beta tables and the recorded `003_business_beta` migration.
  - Otherwise they print the full path they refused and say that nothing was opened or changed. A folder is refused too.
  - The sqlite3 open mode is read-write without create.
- **Every command prints `Database: <full path>` first.** `pause` and `resume` also print the path and the slots in use.
- **`init`** adds the tables to an existing database on purpose. Only `init --create` makes a new file.

### Defect 4: stale draft overwrites

- `save` requires the draft file's `based_on_version`. A save from anything but the latest version is refused with this message:

  > Version 3 was saved after this file was made from version 2. Nothing was saved, and version 3 is unchanged. To keep both sets of edits, run: draft <ref> --out <new file>, copy your changes into it, and save that file.

- The check and the insert are in one transaction, so two saves from the same version cannot both land. The second gets the same message, not a raw database error.
- A file with no `based_on_version` is refused.

### Defect 5: form-size enforcement

- The site-wide parsers moved, unchanged, from `services/core.js` into `middleware/bodyParsers.js` (`mountBodyParsers`), which `core.js` now calls.
  - They skip `/business-assessment`, matched the way Express matches routes: without regard to case or a trailing slash.
  - Every other route keeps the 1 MB JSON and extended form parsing it had.
- The beta form's own parser has a 32 KB limit, plain fields only, and at most 40 fields.
  - A body over the limit gets the page with status 413: "Your answers are too long to send in one go. Nothing was stored…".
  - Any field that arrives as a list, such as a key sent twice, is refused with 400.

### Pilot P1–P3, P5

- **The gap rule** (`scripts/reasoning-pilot.js`, in `scorePilot`) counts a missing B record as a gap. B never calls a model and is written for every case before any call, so a missing one is always a loss. B halts are not counted, because B cannot halt. The verdict now says "position(s)" rather than "model positions".
- **New test:** the live authorizer (`createPilotAuthorizer`) halts a stub run with 0 calls when the provider limit is one micro-dollar short of the plan, and passes when it fits.
- **CLI test:** `run --live` refuses a $0.01 limit with its own backstop check, before the key check and before any ledger exists.
- **Corrected tests:**
  - The "too little room" case is renamed to what it tests: usage that the ledger does not explain.
  - The secondary-view test now checks the decision against the primary counts (C −2, D −1). It also checks that the eligible-only view would differ (C −1, D 0).
- **The rename (P5),** `money` to `accounts`, had a lesson. A half-done rename would have made every arm fail with "costs not reconciled". The line was found, fixed, and the reproduction rerun after it.

The method, the spending limits, the decision rule, its thresholds and the approval requirements are unchanged. The sealed benchmark, its key and the independent eight cases were not located, opened or used.

## 3. Files changed (`c44dfda9..4e39e053`, plus this report's commit)

**Beta:**
- `services/businessBeta/store.js`: transactions, the shared guards, `closeRequest`, confirmation re-check, `basedOn`;
- `services/businessBeta/db.js`: `transaction`, `checkBusinessBetaSchema`, `openFile` without create, busy timeout;
- `services/businessBeta/routes.js`: the form's own parser, 413 and 400 pages;
- `middleware/bodyParsers.js` (new) and `services/core.js`: the site-wide parsers, skipping the beta path;
- `scripts/business-beta.js`: path checks, `Database:` line, `init`, `close`, `based_on_version`;
- `scripts/test-business-beta-prelaunch.js` (new, 24 checks); `scripts/test-business-beta.js` (path and wording, plus one workflow step); `scripts/testing/business-beta-harness.js` (busy timeout); `scripts/verify-native.sh` (runs the new suite);
- `docs/assessment/public-beta/logs/`: `prelaunch-before.txt`, `prelaunch-after.txt`, `prelaunch-mutations.txt`.

**Pilot:**
- `scripts/reasoning-pilot.js`, `scripts/test-reasoning-pilot.js`;
- `docs/assessment/reasoning-pilot/freeze.json` (refreshed), `freeze-history/2026-12-22-b687c4e6.json` (moved, unchanged), `rehearsal/summary.json` (re-run under the new freeze);
- `docs/assessment/reasoning-pilot/logs/`: `prelaunch-reproduction.js`, `-before.txt`, `-after.txt`, and the third pass in `fix-mutations.txt`;
- `docs/assessment/REASONING_PILOT.md`, `REASONING_PILOT_FIXES.md` (section 5).

**Docs in this report's commit:** this file, `PUBLIC_BETA_IMPLEMENTATION.md` (founder steps, preview, launch checklist), `START_HERE.md`.

## 4. Regression evidence

### Beta: the same 24 checks, before and after

"Before" ran the new suite against the store, database helpers, routes and operator command from `c44dfda9`, and the site-wide parsers exactly as `core.js` mounted them. "After" ran it against the corrected code. Full output: `public-beta/logs/prelaunch-before.txt` and `prelaunch-after.txt`.

| Check | Before | After |
| --- | --- | --- |
| 1a Export, then recipient change, then confirm | FAIL: confirmed for the old recipient | PASS: change refused; the unchanged note is confirmed |
| 1b Export, then content change, then confirm | FAIL: version 2 confirmed after version 3 | PASS |
| 1c Export, then new concern, then confirm | FAIL: confirmed with the concern open | PASS |
| 1d Confirm after recipient, content, newer version, status or concern changed around the store | FAIL | PASS: each refused, delivery record unchanged |
| 1e Recovery by `not_sent`, capacity 1: re-approve, deliver, slot released, history kept | PASS | PASS |
| 1f A request stuck by the old defect is closed, slot released, history kept | FAIL: no close | PASS |
| 1g Duplicate delivery: two exports at once on two connections; nothing after confirmation | PASS (the unique index) | PASS |
| 1h While exported, recipient, draft, concern, hold, decline and close are refused, and nothing changes | FAIL | PASS |
| 2a Approval and concern at once, two connections, forced interleaving, 3 rounds | FAIL: approved with 1 open concern | PASS |
| 2b Export with an open concern beside an approval | FAIL: exported | PASS |
| 2c Two concerns at once | FAIL: one of the two concerns lost | PASS |
| 3a Missing path, for pause, resume, status, queue, screen, delivered | FAIL: file created | PASS: refused, named, no file |
| 3b Existing database without beta tables | FAIL: accepted (the original applies the schema on open) | PASS: refused, no table added |
| 3c A folder | FAIL: a raw open error that does not name the path | PASS: refused, path named |
| 3d Commands name the database | FAIL | PASS |
| 3e `init` only on purpose; `--create` for a new file | FAIL | PASS |
| 4a Stale draft file saved after a newer one | FAIL: silently saved as version 4 | PASS: refused, version 3 kept |
| 4b Two saves from one version at once | FAIL: raw UNIQUE error | PASS: one kept, a clear conflict for the other |
| 4c Save without a base version | FAIL | PASS |
| 5a Exactly 32 768 bytes stored; 32 769 refused, nothing stored | FAIL: 32 769 stored | PASS |
| 5b A field sent twice | FAIL: stored | PASS: 400 |
| 5c Another route still parses 200 KB extended forms and JSON | PASS | PASS |
| 5d `core.js` uses the module, before the beta routes | PASS | PASS |
| End to end (section 5) | PASS | PASS |

**Before: 5 passed, 19 failed. After: 24 passed, 0 failed.** The five that already passed are expected:
- 1e and 1g worked before;
- 5c and 5d are structural;
- the end-to-end run shows the happy path, which already worked.

Each of the two concurrency layers was also broken on purpose (`prelaunch-mutations.txt`):
- **No transaction lock:** 2a, 2c and 4b fail.
- **No re-check at confirmation:** 1d fails.
- **Changes allowed while exported:** 1h fails.

1a–1c pass under either of the last two faults alone, because the other layer still holds. That is deliberate.

**How concurrency was tested.** Two separate connections (separate processes) on one file. A third connection holds the write lock while both operations start, then lets go, so both have begun before either can write. On the original code this reproduced the race every time. 1g, 2a, 2c and 4b were each run three times on the corrected code, and passed every time.

### Pilot

| Evidence | Before | After |
| --- | --- | --- |
| `logs/prelaunch-reproduction.js`: two B records removed, every answer judged useful | `status: complete`, B 6 / C 8 / D 8, C and D +2 net, **both advance** | `status: inconclusive`, no advance, missing `B:no_record` × 2 |
| Old gap rule put back | old 95-check file passes | new file fails at "a lost B record is a gap" |
| Decision counted on the secondary cases | old file passes | new file fails at the secondary-view test |
| Live authorizer skips its room check | old file passes | new file fails at "the authorizer the live run uses halts a run…" |
| `run --live` skips its own room check | old file passes | new file fails at "the live step" |

## 5. End-to-end verification (fictional)

The `end to end` check in `test-business-beta-prelaunch.js` runs one session through the real routes over loopback HTTP and the production parser sequence, and through the operator command on a real file. Capacity is 1.

1. **Visitor:**
   - an anonymous visitor loads the form and submits;
   - the request is stored as `received`;
   - the page then shows "full", with no form.
2. **No access:**
   - `/business-assessment/<ref>`, `?ref=`, `/<id>` and `/outbox/<ref>` show nothing private;
   - after the founder writes the draft, none of those pages shows its text.
3. **Founder review:** `screen accept`, `draft`, `save` (version 2), `draft` again, edit, then `save` (version 3).
4. **Approval:**
   - approving version 2 is refused as not the latest;
   - approving with another recipient is refused;
   - version 3 for the right recipient is approved.
5. **Export:**
   - `export` writes `<ref>-v3-d<n>.txt`, addressed to the right recipient, with the edit and without internal notes;
   - the request stays `approved`;
   - a second export is refused.
6. **Delivery:**
   - `delivered confirmed` is recorded once, and a second confirmation is refused;
   - one delivery row: confirmed, version 3, the right recipient.
7. **Feedback** is recorded, and the summary counts it.
8. **Capacity:** the open count is 0, and a new visitor's submission is stored.
9. **Pause** removes the form, and a direct post gets 503 and stores nothing.

Every command printed `Database: <the test file's full path>`.

## 6. Test results (final run, after both commits)

| Command | Result |
| --- | --- |
| `node scripts/test-business-beta.js` | ok, 30 checks |
| `node scripts/test-business-beta-prelaunch.js` | 24 passed, 0 failed |
| `node scripts/test-reasoning-pilot.js` | ok, 97 checks, 0 network attempts |
| `node -r ./scripts/offline-guard.js scripts/reasoning-pilot.js check` | matches `d722db9c…` |
| `node -r ./scripts/offline-guard.js scripts/reasoning-pilot.js rehearse --write` | 16 stub calls, 24 positions, accounting complete |
| `test-commercial-flags.js` (under a loopback guard) | ok |
| `node --check` on every changed JavaScript file | pass |
| Network outside loopback, in every suite | 0 |

**What ran:**
- **Stand-ins, because the packages aren't installed in this worktree:** Python's built-in SQLite 3.54 behind the same callback API, a minimal EJS stand-in, and a small cookie session. `ejs`, `sqlite3` and `express-session` are not installed, and installing them needs the network.
- **Not run:**
  - `test-commercial-assessment` and `test-commercial-page`, which need those packages;
  - ESLint, whose config does not load here;
  - screenshots, because headless Chrome cannot run in this sandbox.

## 7. Updated pilot freeze

`d722db9cadc63dc9bf809764c0eddb83c6b805a628de983a642f9465b656fdc7`
- **What changed:** only `scripts/reasoning-pilot.js` changed among the 31 frozen files. The C and D prompts are identical.
- **Old freezes:** the previous freeze `b687c4e6…` is kept unchanged in `freeze-history/2026-12-22-b687c4e6.json`.
- **Approvals:** none exists, and none carries over. Any future review or approval must name `d722db9c…`.

## 8. Remaining launch blockers

1. **Real packages.** On a full checkout, run `npm ci`, then both beta suites. The suites switch to the real `ejs` and `sqlite3` automatically and say so in their last line. This also confirms the transaction, busy-timeout and open-mode behaviour on node-sqlite3, which was not available here.
2. **Look at the page** on a real phone and a desktop, using the local preview below.
3. **Production database:** back it up, then run `node scripts/business-beta.js --db <prod db> init` and check that it prints the expected path. Confirm the founder can run the command on the server.
4. **Owner decisions:**
   - the free offer and its wording, with $49 kept as the price hypothesis;
   - 90-day retention;
   - turnaround wording;
   - Google Analytics on this page;
   - `noindex` during the beta.
5. **Deployment** needs the owner's separate approval. Nothing here deploys.

The reasoning pilot is not a launch blocker. It is not connected to the beta.

## 9. Known limitations

- **The site's own database connection has no busy timeout.** `database.js` was not changed, to keep the site-wide connection untouched. Founder commands hold the lock for milliseconds. A visitor's submission that lands in that window gets "We could not confirm that your request was saved. Please press Send again". Retrying is safe, because the form key makes it idempotent.
- **The production parser sequence** is tested by mounting the same `mountBodyParsers` function. A static check confirms that `core.js` calls it and has no other body parser. `core.js` itself cannot load here without `express-session`.
- **A 413 page cannot refill the answers,** because the body was never read. The message tells the visitor to go back.
- **Concurrency** was tested between separate Python SQLite processes, not two node-sqlite3 processes. See blocker 1.
- **A stale note that was actually sent** before anyone noticed cannot be recorded as confirmed. The founder records `uncertain` with a note, tells the owner, and closes the request. That is honest, but it is a manual incident path.
- **No production database could hold the original defect's stuck state,** because the beta has never been deployed. `close` is the recovery if a local database does.
- **Nits left as they are:**
  - `draft --out` overwrites an existing file and keeps its permissions;
  - an existing outbox folder keeps its permissions;
  - an uncertain delivery holds up only its own request;
  - long runs of digits are refused as phone numbers;
  - the "full" page says "No details have been asked for or stored" even after a refused post;
  - `CREATE TABLE IF NOT EXISTS` would keep an older table of the same name.
- **Pilot P4 and P6** are kept, as above.

## 10. Commands for independent verification

All offline, from the repository root:

```bash
git checkout fix/public-beta-readiness-and-pilot-fixes
npm ci                                                    # needs the network; this worktree did not run it
node scripts/test-business-beta.js                        # 30 checks
node scripts/test-business-beta-prelaunch.js              # 24 checks; add words to run a subset, e.g. "2a 4b"
node scripts/test-reasoning-pilot.js                      # 97 checks
node -r ./scripts/offline-guard.js scripts/reasoning-pilot.js check
node -r ./scripts/offline-guard.js docs/assessment/reasoning-pilot/logs/prelaunch-reproduction.js .
```

To see the beta checks fail on the original code, use a throwaway copy:

```bash
repo=$(pwd); tmp=$(mktemp -d)
git archive HEAD | tar -x -C "$tmp" && ln -s "$repo/node_modules" "$tmp/node_modules"
for f in services/businessBeta/store.js services/businessBeta/db.js services/businessBeta/routes.js scripts/business-beta.js; do git show c44dfda9:$f > "$tmp/$f"; done
cat > "$tmp/middleware/bodyParsers.js" <<'EOF'
'use strict';
const express = require('express');
function mountBodyParsers(app) { app.use(express.json({ limit: '1mb' })); app.use(express.urlencoded({ extended: true, limit: '1mb' })); }
module.exports = { mountBodyParsers };
EOF
(cd "$tmp" && node scripts/test-business-beta-prelaunch.js)   # expect 5 passed, 19 failed
```

For the pilot, put `git show eea03fcb:scripts/reasoning-pilot.js` into a throwaway copy the same way, then run the reproduction with that copy as its argument. It shows `status: complete` and both arms advancing.

## 11. Local preview of the page

On a full checkout with dependencies, and a throwaway database only:

```bash
BUSINESS_BETA=1 BUSINESS_BETA_CTA=1 DB_PATH=/tmp/beta-preview.db PORT=4000 npm start
# visit http://localhost:4000/business-assessment, and http://localhost:4000/ for the call to action
node scripts/business-beta.js --db /tmp/beta-preview.db queue   # the first visit adds the tables; otherwise run init first
```

Never point a preview at the production database. To see the full and paused states, run `capacity 0` or `pause` against the same file.
