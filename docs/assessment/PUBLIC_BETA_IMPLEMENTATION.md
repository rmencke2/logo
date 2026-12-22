# Public business-assessment beta: implementation handoff

Written on 22 December 2026, on local branch `fix/public-beta-readiness-and-pilot-fixes`. The work is uncommitted, on top of `2287cc08` and the earlier uncommitted pilot fixes.

**Status.**
- Built and tested locally. **Off by default.** Not deployed. Committed on this branch; the pre-launch corrections are in `PUBLIC_BETA_PRELAUNCH_CORRECTIONS.md`.
- No model call and no spend.
- No mail, payment, analytics event or other network traffic.
- No production database was touched.

## Two kinds of readiness

| | Status |
| --- | --- |
| **The founder-reviewed service.** Visitors ask on the website, and the founder screens, writes, approves and sends | **Ready to launch after the owner checks below.** The intake, the private queue, approval and once-only delivery are built and tested |
| **Product-generated drafts.** Influzer writes the assessment | **Not built, and not claimed.** No permitted engine writes personalized advice |

On product-generated drafts:
- **What is permitted today.** Influzer builds the intake sheet: the owner's words as numbered facts, one computed monthly figure, missing details, and a screening checklist. The founder writes every assessment field, and each version is labeled `founder`.
- **What is not used, and why:**
  - **The experimental advisor:** it stays disconnected from customer pages, as AGENTS.md and the R3 review require.
  - **The catalog ranking:** it is not an assessment.
  - **The premium blueprint:** it needs model spend, and its release gate does not pass.
- **The smallest missing integration.** An owner-approved decision to let a deterministic engine write a private draft as version 2, labeled with its own provenance. The best candidate is the advisor's rule path, arm B of the reasoning pilot. The founder would then edit and approve it, and `compare` already measures the difference. This needs its own review and approval.

## What a visitor can do

**Today, locally**, with `BUSINESS_BETA=1`:
1. **On the home page**, also with `BUSINESS_BETA_CTA=1`, see a call to action after the business band: "Where could your business save time?"
2. **Open `/business-assessment`.** It needs no account, checkout or sales call. The page shows:
   - what they receive;
   - that a person reviews it;
   - that delivery is by email;
   - one example, marked fictional;
   - how their data is used, kept for 90 days and deleted on request.
3. **Fill in one short form.** It has 5 required answers and 5 optional ones, plus an unticked follow-up box.
4. **Submit and see the confirmation.** It appears only after the request is stored, shows no detail of the request and no result, and makes no promise of speed.
5. **When the queue is full or paused,** see a message instead of the form, before giving any detail.

**After launch.** The same, at the production URL. Nothing else is visible to visitors: no result page, preview, download or API.

## What the founder does for each request

All steps use `node scripts/business-beta.js --db <file> …`, on the machine that holds the database.

1. `queue`: see new requests.
2. `show <ref>`: read one. Then `screen <ref> accept|hold|decline --by <name>`:
   - hold anything ambiguous or high-stakes;
   - accepting builds Influzer's intake sheet.
3. `draft <ref> --out <file>`: edit the `draft` block. Choose one of three answers:
   - a first action and a decision criterion;
   - one clarifying question;
   - leave it alone.

   Then `save <ref> <file> --by <name>`. Every save is a new version. A file made from an older version is refused, so newer edits are never overwritten: run `draft` again and copy your changes in.
4. Optionally `concern` / `resolve`. An unresolved concern blocks approval.
5. `approve <ref> --version <n> --recipient <email> --by <name>`. The approval is bound to that exact version, its content, the recipient, the review status and no open concern. Any edit, recipient change, hold or new concern withdraws it.
6. `export <ref> --outbox <dir>` prepares the note once as a file. It is **not sent**. Send it by hand to the recipient shown, then record `delivered <ref> confirmed`.
   - If unsure whether it went, record `uncertain`, check the Sent folder, and reconcile to `confirmed` or `not_sent`.
   - Only `not_sent` allows a new export.
   - While an exported note waits for its outcome, edits, recipient changes, concerns, holds and closes are refused. Record what happened first.
   - Confirming re-checks the whole approval. If anything changed around the store, the confirmation is refused with the way forward.
   - `close <ref> --by <name> --note <why>` ends an open request without a delivery and frees its slot. History is kept.
7. Record what happens next:
   - `response <ref> feedback|conversation|no_response "<text>"`;
   - `effort <ref> <minutes>`;
   - after 7 days, `followups` lists those who gave permission.
8. Check the queue:
   - `summary` for the learning checkpoint;
   - `pause` or `resume` and `capacity <n>` at any time.

**Example** (fictional, recipient redacted):
- `public-beta/example-delivered-note.txt` is the note as exported.
- `public-beta/example-provenance.json` shows what Influzer built, the first founder draft, and that only `first_action` changed before approval.

## Routes and switches

| | |
| --- | --- |
| `GET /business-assessment` | The offer and the form, or a full or paused message. Returns 404 unless `BUSINESS_BETA` is on |
| `POST /business-assessment` | Stores one request. Same switch. Has CSRF, a trap field, 10 posts per 15 minutes per IP, server validation and an idempotency key |
| Home page call to action | Needs both `BUSINESS_BETA` and `BUSINESS_BETA_CTA` |
| Open-request limit | Default 5 (`BUSINESS_BETA_MAX_OPEN`). `capacity <n>` overrides it and takes effect at once |
| Pause | `pause` / `resume`. Takes effect at once, with no restart |

**Not touched:**
- the login-only `/assessments`;
- entitlements, checkout, `COMMERCIAL_ASSESSMENTS`, `LIVE_BILLING`;
- every release gate.

The tests show that the beta loads no commercial, billing, mail, model, advisor or blueprint code.

**Data.** Migration `scripts/migrations/003_business_beta.sql` creates the `business_beta_*` tables. They are created on the first request to the beta page, in the database the app already uses (`DB_PATH`).
- **Rollback:** switch `BUSINESS_BETA` off, export anything to keep, then drop the `business_beta_*` tables.
- **Code rollback:** revert the files listed below. `server.js`, `views/home.ejs` and `services/staticService.js` have one or two lines each.

## Tests

`node scripts/test-business-beta.js` passes 30 checks, with 0 network attempts outside loopback. It also runs in `scripts/verify-native.sh`. It drives:
- the real Express routes over loopback HTTP;
- the real `views/business-assessment.ejs`;
- a real SQLite file;
- the operator command;
- a local outbox.

The data is two fictional businesses, two dummy recipients at `example.test`, and an unauthorized visitor. The checks cover:
- **Switches:** off gives 404 and no call to action; a call to action never points at a closed intake.
- **Anonymous completion:** no login, checkout, paid report or overpromise; the mobile viewport and narrow-screen rules are present.
- **Server validation:** invalid input is refused with answers kept and escaped; contact details and links in free text are refused.
- **CSRF:** a missing or wrong token stores nothing; a filled trap field stores nothing.
- **Storage and confirmation:** the confirmation exists only after storage and shows no private detail; nothing a visitor wrote reaches the logs.
- **Duplicates:** a double click and a retry each store one request.
- **Capacity:** two simultaneous requests for the last slot store exactly one, and the other is told it was not stored.
- **Full and paused:** the message comes before any field, and direct posts store nothing.
- **Pause:** existing requests stay in the queue.
- **The unauthorized visitor:** no web route exposes a request, draft, approval or result. The beta adds only the GET and POST of the public page.
- **Screening:** comes before any draft; a hold and a decline block release.
- **Approval:** needs the latest version, the stored recipient and no open concern.
- **Withdrawing approval:** an edit, a recipient change or a hold after approval prevents release. Export also re-checks the version and recipient by itself.
- **Exporting:** export is once only, including two simultaneous exports. It holds no internal notes and is not marked sent.
- **Delivery records:** an uncertain delivery must be reconciled first; `not_sent` allows exactly one new export; a delivered request cannot be exported again.
- **After delivery:** feedback, no response and effort are recorded; a follow-up needs permission.
- **Summary:** it counts only what was observed.

Deliberate faults were caught by the tests:
- capacity removed from the insert;
- the unique delivery index removed;
- the stale-approval re-check removed;
- the recipient re-check removed;
- CSRF removed;
- concerns ignored;
- a recipient change that kept the approval;
- a call to action shown without intake.

**What this machine could not run, and what stood in:**
- **`ejs`, `sqlite3` and `express-session` are not installed in this worktree.** Installing them needs the network, which this assignment rules out. The suite therefore used:
  - a minimal EJS stand-in for the views;
  - Python's built-in SQLite behind the same callback API, so the real SQL and migration ran on a real file;
  - a small cookie session.

  When the packages are installed, the suite uses the real `ejs` and `sqlite3` automatically, and says which ran. **Run it once after `npm ci`.**
- **The home page itself was not rendered.** Its new lines are checked as text.
- **Screenshots could not be taken.** Headless Chrome exits with code 21 inside this sandbox. Use the local preview below, then open `http://localhost:<port>/business-assessment` at phone and desktop widths.
- **ESLint** could not load its config here.
- **Other suites:** `test-commercial-flags` passes; `test-commercial-assessment` and `test-commercial-page` still cannot load without `sqlite3` and `ejs`; the pilot suite passes 97 checks. The pre-launch corrections add `test-business-beta-prelaunch.js`, 24 checks (see `PUBLIC_BETA_PRELAUNCH_CORRECTIONS.md`).

## Local preview

On a full checkout with dependencies:

```bash
npm ci
node scripts/test-business-beta.js
BUSINESS_BETA=1 BUSINESS_BETA_CTA=1 DB_PATH=/tmp/beta-preview.db npm start
# open http://localhost:4000/business-assessment once (it adds the beta tables), or run init yourself:
node scripts/business-beta.js --db /tmp/beta-preview.db init
node scripts/business-beta.js --db /tmp/beta-preview.db queue
```

Use only a throwaway `DB_PATH`. Never point a preview at the production database. Every operator command prints `Database: <full path>` first, and refuses a path with no file or no beta tables.

## Before promotion

**Genuine launch blockers:**
1. Run `npm ci` and `node scripts/test-business-beta.js` on a full checkout, so the real `ejs` and `sqlite3` run.
2. Look at the page on a real phone and a desktop.
3. Back up the production database, then add the beta tables on purpose with `node scripts/business-beta.js --db <prod db> init`.
4. Make sure the founder can run `scripts/business-beta.js` against the production database on the server, without copying it elsewhere.

**Owner decisions:**
- the free early-access offer and the wording. The $49 target remains the price hypothesis, and nothing here charges;
- the 90-day retention and the deletion address `support@influzer.ai`;
- the "a few days" turnaround wording;
- the follow-up wording;
- the founder as the named reviewer of every note;
- whether the shared header's existing Google Analytics tag should also load on this page. It receives only the URL and title, and the privacy policy already discloses it;
- whether the page should stay `noindex` during the beta. It is `noindex` now.

**Production checks:**
- `BUSINESS_BETA` and `BUSINESS_BETA_CTA` are unset until launch;
- `COMMERCIAL_ASSESSMENTS` and `LIVE_BILLING` are unchanged;
- the proxy passes the client IP, for the rate limit (`trust proxy` is 1);
- the session cookie works for anonymous visitors, because the CSRF token needs it.

## Checklist for a later, explicitly authorized deployment

1. **Launch:**
   - back up the database;
   - deploy;
   - run `init` against the production database and check that it prints the expected path;
   - set `BUSINESS_BETA=1` only;
   - restart.
2. **Smoke test:**
   - check the page in a private window on a phone;
   - submit one request marked TEST with your own address;
   - confirm with `queue`, then `screen … decline --note test`;
   - check the server log shows no request text.
3. **Turn on the call to action:** set `BUSINESS_BETA_CTA=1` and restart, then check the home page.
4. **Pause:**
   - `node scripts/business-beta.js --db <prod db> pause` stops new intake at once;
   - `resume` reopens it;
   - at 5 open requests the page says it is full by itself.
5. **Roll back:**
   - unset both switches and restart, and the routes answer 404;
   - the tables stay until you choose to drop them.

**First URL to promote:** `https://influzer.ai/business-assessment`, after the smoke test passes live.

## Separate: the pilot correction

The runner already halted on an unknown charge, but the score did not. The score now uses the same rule and refuses advancement on any unknown charge. This was reproduced first. A later pass, after a second independent review, also made a lost baseline record a gap. The pilot suite passes 97 checks, the method freeze is now `d722db9c…`, and the old freezes are kept. Details are in `REASONING_PILOT_FIXES.md`.

## Changed files

**New:**
- `services/businessBeta/flags.js`, `db.js`, `intake.js`, `draft.js`, `store.js`, `routes.js`
- `views/business-assessment.ejs`
- `views/partials/business-assessment-cta.ejs`
- `public/css/business-assessment.css`
- `scripts/migrations/003_business_beta.sql`
- `scripts/business-beta.js`
- `scripts/test-business-beta.js`
- `scripts/testing/business-beta-harness.js`
- `docs/assessment/public-beta/`
- this file

**Changed:**
- `server.js`: registers the routes;
- `views/home.ejs`: the call to action and its stylesheet, behind the switch;
- `services/staticService.js`: passes the switch;
- `scripts/verify-native.sh`: runs the new suite;
- `START_HERE.md`.

**Pilot:**
- `scripts/reasoning-pilot.js`
- `scripts/test-reasoning-pilot.js`
- the freeze and its history
- the logs
- `REASONING_PILOT.md`
- `REASONING_PILOT_FIXES.md`
