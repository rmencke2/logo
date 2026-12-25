# Business assessment: public launch

Written 22 December 2026, on branch `launch/business-assessment`, which starts from `release/public-beta` (what production runs today).

**Nothing here is deployed.** Deployment waits for the owner's explicit approval.

## What changed

1. **Positioning.** Customers now see a free, professional service. Nothing calls it beta, early access, a pilot or an experiment. This covers:
   - the assessment page and its confirmation;
   - the "fully booked" message;
   - the homepage call to action;
   - privacy policy section 5;
   - the emailed assessment.

   Every claim matches what the product does: a person reads every request and writes every assessment, and nothing is generated automatically. Internal names (`BUSINESS_BETA`, `business_beta_*` tables) are unchanged, so no migration is needed.
2. **Search engines may index the offer page.** Every other state (confirmation, errors, full, paused) stays `noindex`. The page still loads no analytics.
3. **Email alert on every new request.** Recipients, in order of precedence:
   - `BUSINESS_ASSESSMENT_NOTIFY_EMAIL`;
   - else `MCP_SUBMISSION_EMAIL`;
   - else the founder's address, the same fallback as the site's other founder alerts.

   How the alert behaves:
   - It uses the site's existing mail settings.
   - It carries the reference, the queue size and a link, and none of the customer's answers or address.
   - It never delays or breaks a submission, and a repeated click does not send a second alert.
   - Sent and failed alerts are counted, and the founder page shows the totals.
4. **Founder page at `/admin/assessments`.** It sits behind the existing admin sign-in (an account with `is_admin`). It covers the routine work without a terminal:
   - read a request;
   - accept, hold, decline or close it;
   - write and save the assessment;
   - approve it;
   - **Open in Gmail** (a pre-filled draft) or copy the text;
   - mark it as sent or not sent;
   - record the customer's reply;
   - pause and resume new requests, and set the number of places;
   - delete a request on request;
   - delete requests past their date with one button;
   - tick off the Gmail clean-up.

   Every change goes through the same `store.js` and `retention.js` checks as the command-line tool, which stays available. Every POST needs the session's CSRF token, and pages are never cached or indexed.

## The founder's routine

1. **An email arrives:** "New assessment request BA-…". Click **Open the request** and sign in.
2. Read the answers, then press **Accept**. If the request is outside what you can advise on, press **Decline** and send a short note from Gmail.
3. Write the assessment in the form and press **Save**.
4. Press **Approve and prepare the email**, then **Open in Gmail**. Check the draft and send it.
5. Back on the page, press **I've sent it**. That frees the place in the queue.
6. When the customer replies, paste what they said under **Their reply**.

Also:
- **Deletion request by email:** open the request, then **Delete this request now**. Delete the Gmail thread, then tick it off on the main page.
- **Once a week:** open `/admin/assessments`. Anything due for deletion, or waiting more than 14 days, is listed under **Needs attention**.

## Verification, 22 December 2026

| Check | Result |
| --- | --- |
| `test-business-beta.js` (updated for the new wording, plus a no-beta-wording and indexing check) | 30 checks ok |
| `test-business-beta-prelaunch.js` (ordering check updated for the new `server.js` argument) | 24 passed |
| `test-business-beta-retention.js` | 18 passed |
| `test-business-assessment-founder.js` (new) | 14 passed: alert content and failure, sign-in and admin checks, CSRF, escaping, the whole workflow, stale-save protection, pause/capacity, close, deletion, purge, isolation |

- **Packages:** all four suites pass with real node-sqlite3 6.0.1 and ejs 4.0.1, and with the test stand-ins. No network outside loopback.
- **The real `server.js`,** after `npm ci --omit=dev`, with a throwaway database. 17 of 17 checks passed through the real login, session and CSRF:
  - the homepage link shows;
  - the form is indexable and has no analytics;
  - `/admin/assessments` sends signed-out visitors to the login page and refuses a non-admin;
  - submission, accept, save, approve, the Gmail link, sent, pause and resume all worked;
  - with no mail settings, the alert was counted as failed and the submission still succeeded;
  - no customer text reached the server log.

**Not verified:**
- Production: the agent's sandbox cannot reach the server over SSH.
- Whether the server's mail settings work.
- Whether the founder's account has `is_admin`.
- Whether `origin/main` has moved since 20 December.
- The page on a physical phone.

## Deployment, after approval

1. **Laptop:**
   - commit;
   - `git fetch origin`, then rebase on `origin/main` if it moved;
   - run the four suites;
   - push `launch/business-assessment`, open a pull request to `main`, and merge it.
2. **Server:**
   - back up the database (runbook A3);
   - `npm run deploy:remote`.
3. **Server `.env`:**
   - confirm the mail settings exist (`EMAIL_SERVICE`, plus `RESEND_API_KEY` or Gmail/SMTP);
   - optionally set `BUSINESS_ASSESSMENT_NOTIFY_EMAIL`;
   - add `BUSINESS_BETA_CTA=1`;
   - `pm2 restart logo-generator`.
4. **Browser:**
   - sign in and open `/admin/assessments`;
   - close the earlier synthetic test request ("Launch test");
   - set the number of places;
   - submit one real-looking request of your own and confirm that the alert email arrives, then close it.

**Rollback:** remove `BUSINESS_BETA_CTA` and restart to hide the homepage link, or press **Pause new requests**. Code rollback is in `PUBLIC_BETA_DEPLOYMENT_RUNBOOK.md`.

## Home page wording test
`BUSINESS_BLUEPRINT_HOME_TEST=1` shows each home page view one of three wordings at random: the current text, A or B (`services/businessBeta/blueprint/homeText.js`). It needs `BUSINESS_BETA`, `BUSINESS_BETA_CTA` and `BUSINESS_BLUEPRINT`. It sets no cookie and keeps only daily totals: seen, clicks and orders submitted. Results are on `/admin/assessments`. To stop, remove the line and restart: everyone sees the current text again and the totals are kept.

When automatic delivery (below) is on, the wordings end with the delivery time instead of the review, and their totals are counted apart from the earlier ones.

## Automatic delivery
`BUSINESS_BLUEPRINT_AUTO=1` delivers a paid Blueprint without a person: see `docs/decisions/0013-automatic-blueprint-delivery.md`. It needs AI drafts to be on (`BUSINESS_BLUEPRINT_AI`, `ASSESSMENT_ALLOW_MODEL_SPEND=1`, `OPENAI_API_KEY`) and the mail settings. Each order makes two model calls, at most ten if it keeps failing.

- **Try it first:** `node scripts/try-blueprint-ai.js <new folder> --auto` writes three made-up Blueprints the same way and shows how long each took.
- **What you still get:** an email for each sale, and one that starts with ACTION NEEDED if an order cannot be delivered.
- **To stop one order:** put it on hold on `/admin/assessments`. **To stop all:** remove the line and restart.

## Independent review

**Reviewer:** an independent review agent, not the author. It was given the diff and the requirements, not the author's conclusions. It ran all four suites with the real packages.

**Verdict:** no blockers.

| Finding | Severity | Outcome |
| --- | --- | --- |
| After a save was refused as incomplete, the page offered the newest version as the base. A second tab's newer edits could then be overwritten | Should fix | **Fixed.** A refused save keeps the version it was editing from. A test was added |
| Some error messages used command-line wording, and unexpected errors were shown raw | Nit | **Fixed.** Plain messages, and a generic message for unexpected errors |
| A very long assessment may not pre-fill in Gmail | Nit | **Fixed** with a hint to use "Copy the text" |
| Unsaved edits are lost if "Approve" is pressed first | Nit | Kept. The page says "save your latest edits first" |
| The privacy policy mentioned "the assessment file" | Nit | **Fixed:** "the assessment" |

**After the fixes:** 30 + 24 + 18 + 14 checks pass, with real sqlite3 and ejs and with the stand-ins.
