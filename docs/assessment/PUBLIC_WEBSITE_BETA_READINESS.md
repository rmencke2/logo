# Public website beta: readiness

Written on 22 December 2026, on local branch `fix/public-beta-readiness-and-pilot-fixes` from `2287cc08`.

This memo comes from reading the source and running offline checks. Nothing was deployed or changed on the website, and no production setting, database, email or traffic was touched. Each finding is marked:
- **Source:** read in the code;
- **Shown:** an offline run;
- **Unknown:** a production fact the owner must check.

## Verdicts

**Public self-service intake with founder-reviewed delivery: GO, by a manual path. Do not use the existing in-app assessment.**

Use this path:
1. Visitors find a call to action on the existing site.
2. They fill in a short form or send a structured email, and see a confirmation.
3. The founder screens each request, writes or checks the result privately, and sends it once by email.

The owner needs about half a day to set this up. It needs no code. The in-app `/assessments` route is the wrong vehicle:
- it shows an unreviewed report at once;
- it is a different product: catalog matching, not the reviewed first-step advice;
- it needs a login;
- its paid unlock defaults to $499.

**Automatic delivery: NO-GO.**
- No release gate covers the web path.
- `verify-assessment-release.js` does not exit 0.
- `commercial_ready` is false.
- The R3 text risk check misses most newly worded dangers, so every page needs a person's risk review.

These are existing gates. This memo adds none.

**Shortest route to the first delivered assessment.** It depends on traffic, which is not measured here.
- The owner can publish the call to action, the form and the notice the same day.
- Each request then takes about 60 to 90 minutes of founder time, which is an assumption to measure.
- With a submission on day one, the first useful result can reach a real visitor within 1 to 3 days.

## What the code does today

| Stage | What exists | Evidence |
| --- | --- | --- |
| Landing and call to action | No page or link points to an assessment. `views/assessment.ejs` is reachable only by typing `/assessments` and is marked `noindex` | **Source:** only `assessment.ejs` mentions the route, and it sets `robots` at line 7 |
| Feature flag | Every assessment page and API returns 404 unless `COMMERCIAL_ASSESSMENTS` is on | **Source:** `services/commercialFlags.js:17-19` and the gates in `services/commercialRoutes.js:249-252`. **Shown:** `scripts/test-commercial-flags.js` passed offline. **Unknown:** the production value |
| Access | Login is required. An anonymous visitor goes to `/login` and is not returned afterward | **Source:** `services/commercialRoutes.js:230-244` |
| Form | Six short fields: goal, size band, region, industry, software, budget. No contact field, processing notice or consent | **Source:** `views/assessment.ejs:214-266`, validated in `services/commercialAssessment.js:24-61`, with CSRF |
| Mobile | A viewport tag and a narrow-screen rule | **Source:** `views/assessment.ejs:5` and `public/css/assessment.css:171-180`. Rendering was not shown |
| Storage | Tables `commercial_*` in the main application database. They are created on the first flagged request | **Source:** `services/commercialRoutes.js:26-34` and `scripts/migrations/001_commercial_slice.sql` |
| Generation | Deterministic catalog matching, run in the request. "No model was called." | **Source:** `services/commercialAssessment.js:195-200` |
| Review | **None.** The report shows at once at `/assessments/<id>` | **Source:** the `POST /assessments` handler redirects straight to the result (`services/commercialRoutes.js:280-282`) |
| Checkout | The full report needs an entitlement. Only a signed Stripe webhook grants one, at a default price of $499. Stripe is called only if `LIVE_BILLING`, `STRIPE_SECRET_KEY` and `STRIPE_ASSESSMENT_PRICE_ID` are all set | **Source:** `services/commercialAssessment.js:337-353` and `services/commercialBilling.js:9` and `:112-119`. There is no free or coupon route. `README.md:25` says checkout never calls Stripe, which disagrees with the code |
| Result access | URLs use sequential numbers, and non-members get 404 | **Source:** `services/commercialAssessment.js:378-382`. The tests exist in `scripts/test-commercial-assessment.js` and `test-commercial-page.js`, but **could not run here** because `ejs` and `sqlite3` are missing from this worktree |
| Notifications and jobs | No email, queue, retry or worker on this path | **Source:** read in the code |
| Analytics | First-party `page_views` records the path, IP address, browser and referrer for every page. No third-party script was found on the assessment page | **Source:** `services/analyticsService.js:273` and `:1457-1471`. **Unknown:** whether the proxy or a partial injects anything |
| Abuse controls | Only a global limit of 800 requests per 15 minutes per IP. No captcha, honeypot, capacity cap, pause switch or "full" message | **Source:** `services/core.js:51-95`. `abuseProtection.js` guards only logos and authentication |
| Privacy | The privacy page never mentions assessments. There is no deletion endpoint or retention rule for `commercial_*`. Registration logs the visitor's email | **Source:** `views/privacy.ejs` and `routes/auth.js:106` |
| Experimental code | No runtime file requires `services/advisor`, the pilot, the formal runner, `services/blueprint` or `services/assessmentEngine`. The R3 simulated desk is unreachable from the web, and the proposed path does not use it | **Source:** a search of `server.js`, `services/*.js`, `routes/`, `middleware/` and `utils/` found nothing. **Shown:** the pilot suite asserts that no route loads the pilot |
| Premium blueprint | Command line only, from a profile file. Live assembly needs `ASSESSMENT_ALLOW_MODEL_SPEND` | **Source:** `services/blueprint/generate.js:19-28`. It cannot be presented as a premium report until `verify-assessment-release.js` exits 0 |

## The launch questions

### 1. Can a visitor start and submit unaided, including on mobile?

**Not in the app today.** The visitor would need to know a hidden URL, create an account, and find the page again after logging in.

On the manual path, yes, if the owner tests it on a phone before launch. Visitors could be lost by:
- a `mailto:` link on a computer without a mail program, so show the address as text too;
- a long form, so keep it to 6 fields;
- an unclear promise.

**The deliverable can be described honestly as:**
- a short written note from the founder;
- one suggested first step for one task that costs the owner time;
- what would show whether the step worked;
- sent by email within 2 business days;
- free during the beta.

**Do not call it:**
- a premium assessment or blueprint;
- AI-generated;
- a promise of savings.

### 2. Can we accept public traffic while controlling workload and cost?

**On the manual path, yes.**
- **Cost.** No model or paid service is involved, so the only cost is founder time.
- **Workload.** The founder controls it with a written queue rule:
  - at most **5 requests open** at once;
  - at most **2 new requests a day**;
  - at 5 open, **pause**.
- **How to pause.** Replace the call to action with the "full" message before the form. Visitors then see it before they enter any details.
- **Duplicates.** Merge them by email address in the tracking sheet.
- **Abuse.** Use a honeypot field, if the form tool offers one. Otherwise rely on the manual screen.

**Learning checkpoint.** After **five completed assessments**, review the timing and value before widening the queue. It is not a permanent invitation-only limit.

**In the app, no.** It has no capacity cap, no pause other than restarting with the flag off, and only a coarse rate limit.

### 3. Can the founder screen, inspect, correct, hold or decline before anyone outside sees anything?

**On the manual path, yes.**
- Nothing leaves until the founder sends one email.
- There are no direct result links, previews, retries, queued jobs or automatic notifications.
- **Hold:** reply that the request is in the queue.
- **Decline:** send a polite message without a report.

**Single delivery** is a habit of the operator, not something the software enforces:
- record `delivered_at` in the sheet before pressing send;
- if a send is uncertain, check the Sent folder before sending anything again.

**In the app, no.** The report is shown on submission.

The R3 desk defects, a second incident lost and a page delivered twice, are not on this path. They stay blockers only for automatic delivery.

### 4. Privacy and separation

**Two visitors.**
- **Manual path:** each note goes only as a reply in the visitor's own email thread, and there are no URLs. The risk is a wrong recipient, so reply in the thread and never forward.
- **In the app:** non-members get 404 (from the source). That test could not run here.

**Contact details and business notes:**
- **Manual path:** they stay in the form tool or the inbox, plus the tracking sheet. They appear in no URL or log.
- **In the app:** the request logger records no request bodies (`services/core.js:136-150`), but registration logs the email.
- **Every page:** first-party analytics records page visits. The processing notice should say so.

**Data minimization.** Ask only for:
- an email address;
- an optional first name;
- the trade;
- the team size band;
- the task, with hours a week;
- what has been tried.

Ask visitors to leave out the names of their customers or staff, health details, and account numbers.

**Sensitive or high-stakes requests** (health, legal, money advice, safety, children, anything urgent):
- hold them for manual handling;
- the default answer is a polite decline with a pointer to a qualified professional.

**Retention, proposed for the owner to decide:**
- delete requests and notes 90 days after delivery, unless the visitor agrees to follow-up;
- delete on request within 7 days.

**Failures.** A failed review or an uncertain delivery cannot publish anything automatically on this path, because nothing is automatic.

### 5. What we can learn

Keep one row per request in a private sheet. **No analytics are built for this.**

| Measure | How | Observable? |
| --- | --- | --- |
| Exposure | Count visits to the landing page in the existing `page_views` table. **Unknown:** the owner must confirm the production query and table | Yes |
| Starts | Only if the form tool reports opened forms. Not with `mailto:` | Partial |
| Requests | Count of requests received | Yes |
| Screened out | Count and reason | Yes |
| Delivered | `delivered_at` | Yes |
| Opened | **Do not add tracking pixels.** Count only replies | No |
| Feedback | The one optional question in the delivery email, with nonrespondents counted | Yes |
| Founder minutes | Logged by hand for each request | Yes |
| Founder additions | Yes or no, and what. Anything beyond what software produced or the visitor said | Yes |
| Seven-day follow-up | Only with permission. Did they take the step? | Yes |
| $49 signal | "Would you pay $49 for the next one?" Record what they say separately from what they do | Yes |

Keep three things apart:
- what the software produced;
- what the founder added;
- what the visitor actually did.

Founder additions show the value of a service, not of the software.

**Price.** Plan for a free introductory cohort and keep the **$49 target** visible in the decision. The code has no approved free route: entitlements come only from Stripe. The manual path sells nothing in the app and does not bypass checkout, so offering it free is an **owner decision**.

## Genuine blockers for the manual beta, in order

| # | Blocker | Smallest fix | Effort | Acceptance |
| --- | --- | --- | --- | --- |
| 1 | No supervised intake. The only in-app route shows an unreviewed report at once | Leave `COMMERCIAL_ASSESSMENTS` off. Add a call to action on an existing page that leads to a short form or structured email that reaches only the founder | 1 to 2 h, owner | On a phone and a computer, a synthetic visitor sees only the confirmation, and the request arrives only in the founder's inbox |
| 2 | No processing notice or follow-up consent | Put the notice below in the form. Add an optional follow-up checkbox, unticked by default | 30 min | The notice is visible before submitting, and the box starts unticked |
| 3 | No capacity control or pause | Use the queue rule and the "full" message below, and track open requests in the sheet | 15 min | Swapping the call to action takes under 5 minutes, and the "full" text shows before any field |
| 4 | Retention and deletion are undefined | The owner decides the rule above and writes it into the notice | 15 min | The notice names the retention period and how to ask for deletion |
| 5 | The deliverable must not be presented as a premium assessment, because the release gate does not pass | Use the wording above | None | The copy says "founder-reviewed first-step note", free during the beta |

The owner checks the production state:
- `COMMERCIAL_ASSESSMENTS` and `LIVE_BILLING` are off. A logged-in `GET /assessments` should return 404.
- The landing page source shows no third-party analytics that the notice does not mention.

## Can wait until after launch

- An in-app intake in a pending-review state, and an admin list.
- Returning visitors to the right page after login (`services/commercialRoutes.js:237-243`).
- Removing the email from the registration log (`routes/auth.js:106`).
- The README's statement about Stripe.
- Running the commercial HTTP tests in a full checkout.
- An analytics build.
- Automated email.
- Model-assisted drafting through the pilot.

## First-day checklist for the operator

1. Confirm the production flags are off: a logged-in `/assessments` returns 404.
2. Publish the call to action, the form and the notice. Submit one synthetic request from a phone, then delete it.
3. Open the tracking sheet with the columns in question 5, and set open requests to 0.
4. Screen each request when it arrives:
   - decline anything sensitive or high-stakes;
   - send the confirmation, if the form did not.
5. Write the note, then reread it for risk before sending. Log founder minutes and additions.
6. Record `delivered_at`, then send once as a reply in the visitor's thread.
7. **Pause** at 5 open requests, or at any doubt: replace the call to action with the "full" message.
8. Seven days after delivery, follow up only with those who ticked the box.

## Draft copy

**Call to action**
> **Stuck on a task that eats your week?** Tell me about one, and I'll send you a short written note with a first step to try. Free while I'm testing this with a small number of businesses. I read every request myself and reply within 2 business days.
> [Request a free first-step note]

**Form introduction and notice**
> Describe one recurring task that costs you more time or money than it should. Please leave out names of customers or staff, and any health or account details.
> I use what you send only to write your note. It stays with me, isn't shared or sold, and is deleted 90 days after I reply unless you ask me to keep in touch. You can ask me to delete it at any time. Our site keeps basic visit statistics, as described in the privacy policy.
> ☐ You may check in with me once, about a week after my reply. (optional)

**Confirmation**
> Thanks, your request has arrived. I'll read it myself and reply by email within 2 business days. If it isn't something I can help with responsibly, I'll tell you that instead.

**Queue full**
> I'm working through the current requests and not taking new ones today. Please check back soon.

**Delivery email**
> Here's your note on [task]. It's based only on what you told me, so please check it against what you know about your business. One question if you have a moment: was the first step useful enough to try this week? A one-word reply is perfect. If you'd like to talk it through, reply and we'll find 20 minutes.

**Seven-day follow-up, only with permission**
> A week ago I sent you a first step for [task]. Did you try it, and what happened? Any answer helps, including "not yet".

## Next step, and owner decisions

**Smallest next implementation task.** None is needed to launch. After the five-request checkpoint, if the numbers justify it, the smallest build would be a flag-gated pending-review intake in the existing commercial slice. It would:
- store the request;
- show only the confirmation;
- withhold every report;
- add a manual pause flag and a cap on open requests.

That build needs its own plan and the owner's approval.

**Owner decisions needed:**
1. A free introductory cohort through the manual service, with $49 as the target price to test later.
2. The deliverable's name and the 2-business-day promise.
3. The form tool, or a structured email.
4. The retention period and the follow-up wording.
5. Where the call to action goes on the existing site, and who edits it. This session does not edit the website.
6. The founder as the named risk reviewer for every note.
