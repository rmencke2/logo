# Public beta: launch readiness

Written 22 December 2026.
- **Working branch:** `fix/public-beta-readiness-and-pilot-fixes`.
- **Release branch:** local `release/public-beta`, which holds the beta alone on `origin/main` `67fe1d05`.
- **Nothing is deployed, pushed or switched on.**
- No production system, credential or database was accessed.
- No model call, email or payment was made.

**Verdict: ready for controlled deployment, awaiting the owner's approval.** That approval covers:
1. pushing the release branch;
2. merging it to `main`;
3. running Stage A of `PUBLIC_BETA_DEPLOYMENT_RUNBOOK.md`.

## Settings as prepared

| Setting | Value | Where |
| --- | --- | --- |
| Offer | Free early access. $49 stays a price hypothesis and appears nowhere on the page | Page |
| Open requests at once | 5 | `BUSINESS_BETA_MAX_OPEN` default; `capacity <n>` |
| Registration, payment | None | Routes |
| Delivery | Founder-reviewed, exported once, sent by hand | `export`, `delivered` |
| Turnaround wording | "usually within three business days" | Page and confirmation (changed from "a few days") |
| Follow-up | Optional unticked box: one check-in about a week later | Page |
| Indexing | `noindex` (meta tag and `X-Robots-Tag`) | Page |
| Third-party analytics on the page | **None.** This needed a fix, see below | Page |
| Public route | `/business-assessment` | `services/businessBeta/routes.js` |
| Switches | `BUSINESS_BETA`, `BUSINESS_BETA_CTA`, both off by default; `COMMERCIAL_ASSESSMENTS`, `LIVE_BILLING` untouched | `.env` |

## Complete

1. **90-day retention and deletion.**
   - Operator commands: `retention-status`, `purge --dry-run|--confirm`, `delete-request`, `verify-deletion`, `confirm-manual`, `backup`.
   - Migration 004 adds a deletion log with no personal data.
   - Secure deletion; recorded files removed first; aggregate counts kept.
   - Policy and procedure: `PUBLIC_BETA_RETENTION.md`.
2. **Privacy wording:**
   - the page lists what is collected, why, who reviews it, how long it is kept, backups, early deletion and withdrawal, and that visit statistics and Google Fonts apply to the page;
   - the privacy policy has a new section 5, plus matching lines in the sections on use, processors, cookies, retention and rights;
   - the delivered note now states the 90-day deletion and how to ask sooner;
   - the page's old "unless you ask us to keep in touch" was removed: there is no way to keep a request longer, so it promised something that does not exist.
3. **New defect found and fixed: Google Analytics was loading on the assessment page.**
   - Main commit `d5f31481` put the tag into the shared favicon partial, so it reached every page, including this one.
   - Earlier documents said it did not load. The stand-in renderer and the real one both rendered it, but no test looked for it.
   - The page now lists its icons itself, and test R11 asserts that the rendered page holds no analytics tag. The test was shown to fail with the old include.
4. **The release branch.** It carries the beta and retention on `origin/main` alone, because production deploys `main` and this working branch carries 271 unreleased commits.
5. **Runbook** (`PUBLIC_BETA_DEPLOYMENT_RUNBOOK.md`) and **founder guide** (`PUBLIC_BETA_FOUNDER_GUIDE.md`).

## Verified

### By me, the author, on 22 December 2026

| Check | Result |
| --- | --- |
| `test-business-beta.js` | 30 checks ok |
| `test-business-beta-prelaunch.js` | 24 passed, 0 failed |
| `test-business-beta-retention.js` (new) | 18 passed, 0 failed |

- **Packages:** all three suites ran with real **node-sqlite3 6.0.1** and **ejs 4.0.1** (installed into a scratch folder, the lockfile versions). The retention suite also passes with the stand-ins.
- **Network:** 0 attempts outside loopback.
- **On the release tree** (`origin/main` + beta): the same 72 checks pass, and `test-commercial-flags` passes.
- **Retention faults:** 14 deliberate faults were each caught by at least one check. See `public-beta/logs/retention-mutations.txt`.
- **The real `server.js` from the release tree,** after `npm ci --omit=dev` (canvas skipped, sqlite3 rebuilt), with a throwaway database:
  - `/healthz`, `/`, `/business-assessment`, `/privacy`, `/mcp` and `/support` answered 200;
  - the home call to action showed;
  - after the fix, the page had `noindex` and no analytics tag.
- **A real anonymous submission** went through the real session, CSRF and body parsers. No request text reached the server log.
- **The founder flow** against the running server's database: screen, draft, save, approve, export, confirm, feedback, pause and resume, early deletion, verification (exit 0 after the manual steps), and backup.
- **The read-only backup one-liner** for Stage A3 works with node-sqlite3.

### Independently, before this assignment

As reported to the owner:
- 30/30 beta checks;
- 24/24 pre-launch checks;
- 97/97 pilot checks;
- real SQLite and EJS;
- desktop and mobile submissions;
- five defects corrected.

## Unverified

- **Production facts:**
  - the SSH user and app path;
  - `DB_PATH`;
  - the Node version (≥ 22.23.4 required; tests here ran on Node 20.20);
  - the server's current `.env` values;
  - whether Lightsail snapshots exist.

  Stage A1 checks these without changing anything.
- **Main has not been refreshed since 20 December.** `origin/main` could not be fetched: the remote is SSH, and this sandbox has no SSH key. If main moved, rebase and rerun the tests.
- **The page after these wording changes** has not been seen on a physical phone or a real desktop browser. Headless browsers cannot run here. Stage B2 covers it.
- **ESLint** was not run (unchanged from before).
- **The support mailbox:** whether `support@influzer.ai` exists, is monitored, and can send.
- **Retention timing in production.** The clocks were tested with controlled time only.

## Blockers to controlled deployment

None in the code. Before Stage A:
1. **Owner approval** to push `release/public-beta`, open the pull request and merge it to `main`. Merging is effectively deploying: the 06:15 UTC sync pulls `main` and restarts the app. With both switches unset, the beta stays dormant.
2. **A working support mailbox** that can receive deletion requests and send notes. Needed before Stage B, because the page names it.

## Decisions needed from the owner

1. **Route:** deploy the beta through `release/public-beta`, a beta-only pull request to `main` (**recommended**), rather than merging the Phase 7 stack.
2. **Mailbox:** the page and the policy name `support@influzer.ai` for this service, while the rest of the policy uses `hello@influzer.ai`. Confirm both are monitored, or choose one.
3. **Operational commitments.** The page promises weekly deletion and 30-day backups. Nothing automatic enforces them: the founder's Monday routine does. Accept this, or ask for an installed cron job.
4. **Retention rules:**
   - 90 days from the reply, decline or close;
   - unanswered requests flagged at 14 days and deleted at 120;
   - a withdrawal treated as a deletion request;
   - backups kept 30 days.
5. **Backups:** where they live (the runbook uses `~/influzer-backups` on the same server) and whether any Lightsail snapshot exists. A snapshot must also follow 30 days, or the wording changes.
6. **Visit statistics on this page.** The site-wide `page_views` table records IP address and browser for this page too, and sends the IP to ip-api.com. It is disclosed, not changed. The alternative is to exclude `/business-assessment` from `trackPageViews` (a one-line, site-wide change, not made here).
7. **Google Fonts** on the page send the visitor's IP to Google. It is disclosed. The alternative is to self-host the two fonts.
8. **Wording to confirm:**
   - "three business days";
   - "The founder of Influzer reads every request";
   - the privacy policy's effective date, set to 22 December 2026. Change it to the publish date if that differs.
9. **The founder's use of AI tools on submissions.** The page says requests are not shared and not used to train any model. The guide therefore forbids pasting them into outside AI tools. If you want that option, the wording must change first.

## Exact deployment sequence

From `PUBLIC_BETA_DEPLOYMENT_RUNBOOK.md`:
1. **Laptop:**
   - `git fetch origin`;
   - check `origin/main` and rebase if it moved;
   - `npm ci`, then the three suites;
   - `git push origin release/public-beta`;
   - open a pull request to `main`.
2. **A1–A3, server:** record the state, confirm both switches are off, back up the database.
3. **A4:** merge the pull request; `npm run deploy:remote`. It fails unless `/healthz` is 200.
4. **A5:** backup, `init` (check the printed path), `status`, `pause`.
5. **A6:** existing pages are 200, `/business-assessment` is 404, no call to action.
6. **B1–B6:**
   - set `BUSINESS_BETA=1`, restart, `resume`;
   - check desktop and a physical phone;
   - submit one fictional request;
   - screen, draft, save, approve, export, send by hand to yourself, confirm;
   - check the slot is back;
   - delete and verify (exit 0);
   - pause and resume.
7. **C1–C4:** set `BUSINESS_BETA_CTA=1`, restart, check the home page, `status` shows accepting, start the daily routine.

**Customer-facing URL:** `https://influzer.ai/business-assessment`. It is linked from the home page once Stage C is done.

**Estimated time from approval to public:** about half a day of owner time, if the mailbox is ready.
- **Stage A:** about 1 hour. The deploy's sqlite3 rebuild alone takes about 2–8 minutes.
- **Stage B:** 1–2 hours, mostly the test assessment and the phone check.
- **Stage C:** 15 minutes.
- **Before that:** the pull-request review.

## Rollback

In order of size:
1. `pause`: immediate, no restart.
2. Remove `BUSINESS_BETA_CTA` from `.env` and restart: the call to action is hidden.
3. Remove both switches and restart: `/business-assessment` answers 404 and the data is kept. Keep running the weekly purge until it is empty.
4. **Code:** `git reset --hard <recorded commit>` on the server, reinstall, restart, and revert the merge on `main` before 06:15 UTC.
5. **Database:** restore the Stage A3 backup, then re-apply deletions.

Exact commands are in the runbook's rollback table.

## Independent review of this change

**Reviewer:** an independent review agent in this session, not the author. It was given the code, the requirements and the tests, not the author's conclusions. It ran the suite (16/16) and its own privacy checks: an old and a new address, a concern and a note were all gone from the file bytes after deletion.

**Verdict:** no blockers.

| Finding | Severity | Outcome |
| --- | --- | --- |
| An exported note with an unrecorded outcome stayed `approved`, so it was deleted as "abandoned" 120 days after arrival, not 90 days after the export. Reproduced | Should fix | **Fixed.** Its clock now starts at the export. R17 added; it fails without the fix |
| No way to match a customer's email to a reference | Should fix | **Fixed.** `find --email`. R18; guide step 12 |
| The deletion log kept founder-typed file paths, which could name a business | Should fix | **Fixed.** A path is kept only when its name is the reference. R18 fails without the fix |
| "Deletion runs weekly" and 30-day backups are not enforced by code | Should fix | **Recorded** as an operational commitment and owner decision 3 |
| "Stored on our own server" disagreed with the policy | Nit | **Fixed:** "our hosting provider's servers" |
| The note said "90 days from today", although deletion can run a little later | Nit | **Fixed:** "about 90 days" |
| Files are removed before the in-transaction due re-check (a tiny race) | Nit | Kept. A due check also runs before the files are touched, and the race needs a delivery during a purge |
| Files written before migration 004 are not tracked | Nit | Kept. Nothing is deployed, so no such files exist in production |
| `backup` (`VACUUM INTO`) holds a read lock | Nit | Kept. The reviewer's 240 MB test took 363 ms and a concurrent write succeeded |
| `secure_delete` is on only during deletion, so earlier updates may leave text in free pages | Nit | Kept and documented. `verify-deletion --email` scans the file bytes for the address |

Review of the deployment documents: not independently reviewed. The owner reads them before Stage A.
