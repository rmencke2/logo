# AI Business Blueprint ($49): restoration

Started 22 December 2026 on `launch/business-assessment` (HEAD `7c6e914a` plus the uncommitted founder page and alert work, which this change keeps and builds on).

**Scope:** local implementation only. Nothing is pushed or deployed, and no model, payment provider or mail server is called. Every new switch is off by default.

## 1. Requirements mapping (recorded before implementation)

| Promised | Existing on this branch | Gap | Acceptance test |
| --- | --- | --- | --- |
| `/business-assessment` sells the $49 Blueprint, with the price shown before the first question | Free one-task request page (`services/businessBeta`) | Paid offer page, copy, metadata, homepage call to action | Landing page shows "$49 USD · One-time payment" above the form; no "free"/"nothing to pay" claims about the full product |
| Business-wide questionnaire | One-task form, 9 fields | Business, goals, constraints, up to three workflows mapped to the engine's task types, systems, budget, rates, review step | Two synthetic businesses submit; inputs are stored versioned; conflicts and missing figures are flagged |
| Useful complimentary preview | None | Descriptive preview from the customer's own answers: hours, what is unknown, what the paid plan adds | The preview reflects the inputs, contains no recommendation, and is not the paid content |
| Actual engine output | `services/assessmentEngine` deterministic pipeline (profile, closed 17-type taxonomy, research from stored evidence, architecture paths, finance, plan) | Not connected to any customer path | A paid order produces an engine draft version (`provenance: engine`) before any founder edit |
| Model-quality Blueprint (Phase 7B, 89/100) | **Not on this branch.** `services/blueprint`, playbooks and intelligence are on the unreleased Phase 7 stack and need model calls | No model is approved; the stack is not approved for release | Report plainly: no publishable generated Blueprint without a model and the founder |
| $49 checkout with a distinct SKU | `commercialBilling.js`: org-based intent, default 49900 cents | Separate Blueprint SKU fixed at 4900 USD, reservation, idempotency, config verification, simulated provider | Wrong amount (49900), currency, product, replay, forgery, abandonment, late payment, refund and dispute tests |
| Verified payment, not the browser redirect | Signed webhook at `/api/v1/billing/webhook` | Route Blueprint events to an order handler with the same signature check | A return URL without an event grants nothing |
| Founder review in a browser, Gmail alerts | `/admin/assessments`, alert on submission (uncommitted) | Blueprint editor, payment state, engine draft, package downloads, "paid" alert, alert retry, dedupe | Founder flow over HTTP; two distinct alerts; no answers in email or URL |
| PDF and toolkit from the exact approved version | Engine HTML only; no PDF library; headless Chrome blocked in this sandbox | Dependency-free PDF writer and toolkit zip, bound to the approved version's hash | Downloads refused before approval or after an edit; the PDF parses and has pages |
| Private customer access | None | Order status page behind a per-order secret link and cookie | Another customer's link or a wrong token gets 404 |
| Retention and deletion | `retention.js` (90/120 days) | New rows deleted with the request; payment records kept apart, without content | Deletion removes the Blueprint versions and alerts; payment record keeps no email or answers |
| Earlier free requests unchanged | `offer` not recorded | `offer` column, defaulting existing rows to the free first-step offer | Migrated rows keep their status, drafts and promises; never asked to pay |

### Deviations from the mapping above

- The engine draft is stored on the order (`business_blueprint_orders.engine_json`, `engine_sha256`), not as a `business_beta_versions` row with `provenance: engine`. The versions table's provenance CHECK allows only `influzer_intake_sheet` and `founder`, and changing it needs a table rebuild, which is destructive. The founder's editor starts from the engine draft and every save is a `founder` version.
- Earlier free requests are told apart by having no order row (and an intake without `schema: 'blueprint-intake-1'`), not by a new `offer` column on `business_beta_requests`. No existing row changes. Each order row records `offer = 'blueprint_49_v1'` and `intake_version = 1`.

## 2. What was built

| Part | Where | What it does |
| --- | --- | --- |
| Offer | `services/businessBeta/blueprint/offer.js` | `blueprint_49_v1`: 4900 USD cents, one-time, `product_tag: ai_blueprint`, 60-minute reservation, "within five business days of payment". `businessBlueprintEnabled` needs `BUSINESS_BETA` and `BUSINESS_BLUEPRINT`. |
| Checkout settings | `blueprint/checkoutConfig.js` | `checkoutMode`: `simulated` (local only; refused when `NODE_ENV=production` or `LIVE_BILLING` is on), `stripe` (needs `LIVE_BILLING`, `STRIPE_SECRET_KEY`, `STRIPE_BLUEPRINT_PRICE_ID`, `STRIPE_BLUEPRINT_PRODUCT_ID`, `COMMERCIAL_WEBHOOK_SECRET`), otherwise `unavailable`. `priceProblems` refuses any configured price that is not exactly 4900 / usd / one-time / the Blueprint product / active. |
| Questionnaire | `blueprint/questionnaire.js`, `views/business-blueprint.ejs` | Four steps (business, up to three tasks, tools and resources, delivery), progressive with a no-JavaScript fallback, back and edit, a review page. Contact details in free text are refused; conflicting figures are flagged. Scope (medical, legal, investment advice, monitoring people), sufficiency, a working checkout and a free place are all checked before any order is stored. |
| Free preview | `questionnaire.preview` | The customer's own figures added up (hours, monthly hours, time value at their rate), the unknowns, and which tasks are outside the researched patterns. No recommendation, vendor or price. |
| Orders and payment | `blueprint/orders.js`, `blueprint/signature.js`, `blueprint/webhook.js`, 3 lines in `services/commercialRoutes.js` | Idempotent order creation inside one transaction with the capacity check (reservations count). A per-order access token, stored as a SHA-256 hash, in a path-scoped HttpOnly cookie plus a private link shown once. Checkouts: one open at a time; an older one is superseded. Payment only by a signed event on `/api/v1/billing/webhook` (same Stripe signature scheme and 5-minute tolerance as `commercialBilling.verifyStripeSignature`; a test proves they agree). Every event is recorded once by id. |
| Hosted checkout (not used locally) | `blueprint/stripeProvider.js` | Creates a Stripe Checkout Session with the configured price and the metadata on both the session and the payment intent. Loaded only by `server.js`; used only in `stripe` mode. Never called in any test or check. |
| Engine draft | `blueprint/generate.js`, `blueprint/document.js` | After a verified payment, `runAssessment` with an empty configuration (deterministic provider, no model). Refused if the engine reports any cost or model use. Failure is recorded without customer text and the founder can rerun it. `fromEngine` maps the engine report into nine sections and leaves `[[FOUNDER: …]]` markers wherever judgment is needed. |
| Founder alerts | `blueprint/alerts.js` | Kinds: `blueprint_submitted`, `blueprint_paid`, `payment_mismatch`, `payment_paid_twice`, `payment_refunded`, `payment_disputed`. At most one of each kind per order. Reference, what happened and a sign-in link only. Failures are recorded and shown with a "Send again" button. |
| Founder page | `services/businessBeta/admin.js`, `views/admin-assessments.ejs` | Payment panel and events, alert states, the private engine draft before acceptance, a nine-section editor (part-written versions save; approval needs no marker and no empty section), approval bound to version, hash and recipient, then the Gmail draft link plus the PDF and toolkit of exactly the approved version. Queue shows offer, payment state, payment problems, failed alerts and unpaid orders. |
| PDF | `blueprint/pdf.js` | Dependency-free PDF 1.4: Helvetica metrics, wrapping, headings kept with their text, bullets, ruled tables, clickable links, "reference · page n of N" footers. |
| Toolkit | `blueprint/toolkit.js` | Zip (deflate, CRC-32): README, the PDF, roadmap checklist, a 12-week measurement CSV, playbooks and prompts, open questions and sources, the full text. Every file names the reference and version. |
| Downloads | `blueprint/package.js` | The founder: only the version bound to a prepared, uncertain or confirmed delivery. The customer: only a confirmed (sent) delivery, only while the payment is `paid`. Both re-check the stored hash. |
| Customer pages | `blueprint/routes.js`, `views/business-blueprint-order.ejs` | Offer, questionnaire, review, simulated checkout (labelled "SIMULATED PAYMENT"), order status, downloads. A browser return from checkout shows "confirming", never "paid". |
| Retention | `services/businessBeta/retention.js` | Deleting a request also clears its order's answers, email, access hash and engine draft, and deletes its alerts; the payment fields stay. Unpaid orders are cleared 120 days after they were started (part of `purge`). An unpaid order can be deleted on request. `verifyDeletion` and `find` cover orders. |
| Home page, privacy | `views/partials/business-assessment-cta.ejs`, `views/privacy.ejs`, `services/staticService.js` | Blueprint copy and a payment section, shown only while the Blueprint switch is on. |

Smaller changes: the store lets a Blueprint be saved part-written (`draft.saveProblems`) and its approval refusal now names what is unfinished; approval and delivery require a paid order for Blueprint intakes (`store.requirePaid`); the engine input ends sentences properly and unassessed readiness reads "not assessed".

## 3. Schema and switches

**Migration** `scripts/migrations/005_business_blueprint.sql`, additive only, applied by `applyBusinessBetaSchema`. Four new tables: `business_blueprint_orders`, `business_blueprint_checkouts`, `business_blueprint_payment_events`, `business_beta_notifications`. No existing table or row changes.

**Switches** (all off unless set):

| Name | Effect |
| --- | --- |
| `BUSINESS_BLUEPRINT` | With `BUSINESS_BETA`, `/business-assessment` sells the Blueprint; the free routes are bypassed and the home page and privacy copy change |
| `BUSINESS_BLUEPRINT_SIMULATED_PAYMENTS` | Local simulated checkout. Ignored in production or with `LIVE_BILLING` |
| `COMMERCIAL_WEBHOOK_SECRET` | Existing; signs the webhook. Needed in both modes |
| `LIVE_BILLING`, `STRIPE_SECRET_KEY`, `STRIPE_BLUEPRINT_PRICE_ID`, `STRIPE_BLUEPRINT_PRODUCT_ID` | Hosted checkout. Not set anywhere by this change |
| `BUSINESS_ASSESSMENT_NOTIFY_EMAIL`, then `MCP_SUBMISSION_EMAIL` (existing) | Alert recipient; defaults to mencke@gmail.com |

**Rollback:** unset `BUSINESS_BLUEPRINT`. The free page returns unchanged; orders stay in their tables. Payment records must be kept while they may be needed; then the four tables can be dropped. No `business_beta_*` data depends on them.

**Prior free requests:** untouched. They have no order row, are never asked to pay, and keep their first-step format, subject line and promises (tested).

## 4. Commands run and results (22 December 2026, this sandbox)

| Command | Result |
| --- | --- |
| `node scripts/test-business-blueprint.js` with the real `sqlite3` 6.0.1 and `ejs` 4.0.1 (`NODE_PATH`), real `/api/v1/billing/webhook` route | 20 passed, 0 failed, network outside loopback 0 (after the review fixes). Repeated runs: all pass |
| the same with the test stand-ins (Python SQLite bridge, mini-EJS) | 20 passed |
| `scripts/test-business-beta.js` / `-prelaunch.js` / `-retention.js` / `test-business-assessment-founder.js` (real packages) | 30 ok / 24 passed / 18 passed / 14 passed |
| `scripts/test-commercial-assessment.js` (real packages) | ok (the shared webhook route is unchanged for non-Blueprint events) |
| Real `server.js` booted on 127.0.0.1 with a throwaway database, switches on, simulated payments, no mail settings; scripted browser journey with real login, sessions and CSRF | 29 of 29 checks, before and again after the review fixes: price before the first question, preview, order at 4900 usd, isolation, a forged and a $499 event on the real webhook refused, simulated payment, engine draft, alerts recorded as failed (no mail settings), founder 302/403/admin, save, approve, PDF and zip, customer download only after sending, byte-identical to the founder's |
| `node scripts/verify-assessment-harness.js` | exit 0, 11 checks |
| `node scripts/verify-assessment-release.js` | **exit 1, release blocked**: `model_evaluation_unconfigured`, `degraded_fallback`, `not_publishable`, `prompt_unversioned`, `independent_review_missing`. Expected: no model is approved, so the generated draft is not a premium report on its own |
| Sample files | `docs/assessment/blueprint-49-samples/` (fictional business, founder sections replaced by labelled test text). PDF checked with `pdfinfo`, `pdftotext` and rendered with `pdftoppm`; zip checked with `unzip -t` |

Not run here: browser screenshots (headless Chrome cannot start in this sandbox). `scripts/capture-business-blueprint-screens.js` takes 26 desktop and mobile screenshots of the whole journey on your machine; it is **untested**. Run: `npm ci`, then `CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node scripts/capture-business-blueprint-screens.js`.

The real server's existing startup probe of MCP servers tried to reach the network and was blocked by the sandbox; that is existing behaviour, not part of this change.

## 5. What is honest to say about the product

- A customer gets a free preview of their own figures, then, for $49, a nine-section Blueprint, PDF and toolkit that a person has reviewed and approved.
- The engine writes a structured first draft from the customer's answers and stored, dated evidence: readiness, the six-path comparison per task, rejected options with reasons, time value at the customer's rate, unknown costs left unknown, a 30-day start, and sources. It never states a price as verified unless the evidence is.
- The engine does **not** write the decision summary, the readiness judgment, the 60- and 90-day steps, playbooks beyond its plan steps, or anything for tasks outside its 17 researched patterns. Those are `[[FOUNDER]]` markers, and approval is blocked until each is written. Without an approved model, this is a founder-written product with an engine draft, not a generated premium report (decisions 0010 and 0012; the release gate above).

## 6. Owner decisions still open

1. **Refund policy** (and what the order page and confirmation say about it). The code handles refund and dispute events; it promises nothing.
2. **Turnaround** promised: "within five business days of payment" is a placeholder in `offer.js`.
3. **Payment record retention** (tax, chargebacks) versus the 90-day content rule. The code keeps payment fields without content indefinitely; that period needs a decision and a purge rule.
4. **Sales tax / VAT** on a $49 digital service sold to EU and UK customers (Stripe Tax or not).
5. **Capacity**: reservations count against `BUSINESS_BETA_MAX_OPEN` (default 5).
6. **The free-launch changes** still on this branch (the free page can be indexed, new wording, founder alert on each free request). They are what the earlier free-product brief asked for, but they change the free page even with the Blueprint off.
7. Whether to approve model spend later (Phase 7 generator), which is the only route to a premium report that passes `verify-assessment-release.js`.

## 7. Cutover plan (not executed; each step needs explicit approval)

1. Commit on a branch, open a PR, independent review.
2. Stripe (test mode first): create the Blueprint product and a one-time $49 USD price; set `STRIPE_BLUEPRINT_PRODUCT_ID`, `STRIPE_BLUEPRINT_PRICE_ID`; add `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, `charge.dispute.created`, `charge.dispute.closed` to the existing webhook endpoint (`https://www.influzer.ai/api/v1/billing/webhook`).
3. Rehearsal with Stripe test keys, on staging or a laptop, never production: `BUSINESS_BLUEPRINT_STRIPE_TEST=1`, `NODE_ENV` not `production`, `LIVE_BILLING` unset, a `sk_test_` key, the test price and product, `BASE_URL`, and the webhook secret from `stripe listen --forward-to localhost:4000/api/v1/billing/webhook`. One test-card purchase end to end, then a refund.
4. Confirm transactional mail works (alerts reach the founder's Gmail).
5. Production deploy with `BUSINESS_BLUEPRINT` **off**; migration 005 applies on start; check the free page and existing requests are unchanged.
6. First check that `STRIPE_ASSESSMENT_PRICE_ID` is unset: `/assessments` is on in production, and `LIVE_BILLING` with that price would also open the older commercial checkout. With approval for live charges: set the live Stripe settings and `LIVE_BILLING`, leave `BUSINESS_BLUEPRINT_SIMULATED_PAYMENTS` unset, turn on `BUSINESS_BLUEPRINT`, make one real purchase by the founder, refund it.
7. Turn on `BUSINESS_BETA_CTA` for the home page.

Rollback at any step: unset `BUSINESS_BLUEPRINT`.

## 8. Independent review

A separate agent that did not write the code reviewed the diff against nine invariants (payment, release, isolation, switches, no model, retention, alerts, escaping and races, earlier requests). **No blockers.** It confirmed each invariant and ran the suites itself.

| Finding | Status |
| --- | --- |
| S1. A payment arriving after the unpaid order was deleted made the webhook fail (500) and was never recorded | Fixed: deleting an unpaid order cancels it; a later payment is recorded as `paid_after_cancel` and the founder is told to refund. Tested |
| S2. One visitor could hold every review place by renewing reservations | Fixed: at most 2 unpaid orders per address; a reservation never lasts beyond 3 hours after the order; repeat checkouts are rate-limited. Tested |
| S3. The free page changed even with the Blueprint off (indexable, new copy, founder alert) | **Not changed: these are the free-launch changes you asked for earlier.** Needs your confirmation; see section 6 |
| S4. A Blueprint database error could block other billing events | Fixed: the event is classified before the database is touched; non-Blueprint events always fall through. Tested |
| S5. A partial refund withheld the order; a won dispute could not restore it | Fixed: partial refund keeps it paid (alerted), a won dispute restores it. Tested. A full refund does not close the request automatically: the founder closes it |
| N1 overlapping alert sends | Fixed (in-process claim) |
| N2 test events accepted under live billing | Fixed: refused. Tested |
| N3 checkout bound only by metadata | Fixed: also compares the provider session id when known |
| N4 Host header used for links without BASE_URL | Fixed: hosted checkout requires BASE_URL. Tested |
| N5 limiter counted free-page posts | Fixed |
| N6 non-transactional writes inside another flow's transaction on a shared connection | Not changed: this was already the case before this change |
| N7 engine hash kept after deletion | Fixed: cleared |
| N8 refund alert wording | Fixed |

## 9. Launch corrections, 23 December 2026

Found while preparing the $49 launch. The simulated checkout could not show the first two.

| Problem | Fix |
| --- | --- |
| The site's `form-action 'self'` policy blocks the redirect from the Buy form to `checkout.stripe.com` in browsers that enforce it on redirects | That host is now allowed in `middleware/cspNonce.js` |
| No Stripe test purchase could complete: hosted checkout needed `LIVE_BILLING`, which refuses test events | `BUSINESS_BLUEPRINT_STRIPE_TEST`, refused in production. The key's own mode must match |
| Stripe's local-currency pricing could make a payment differ from 4900 usd | Turned off for each checkout session. A tax-exclusive price would have the same effect, so the price must include any tax |
| The private link vanished on the refresh the page asks for | Shown until the payment is confirmed |
| No refund terms at the point of sale | The review page links to the site's terms, whose section 6 covers refunds |
| Found with the founder's own purchase: for a task outside the researched patterns, the draft was filled with tasks guessed from the industry (Stripe refunds, GitHub, a wiki) and the customer's own task was a footnote. A second task of the same kind was dropped | The draft covers only described work, every described task has its own entry, and guesses are listed in the internal notes. Tested |

An independent agent reviewed these corrections and found no blockers. Its findings, all fixed:

| Finding | Fix |
| --- | --- |
| With `BUSINESS_BLUEPRINT` unset, a checkout still open could be paid and the payment ignored | Blueprint payment, refund and dispute events are handled whatever that switch says. Keep `LIVE_BILLING` and the webhook secret set when rolling back. Order pages are still off while it is unset, so prefer **Pause new requests** |
| A double click on Buy could lose the access cookie and end in a 404 | A second submit is ignored |
| A dispute inquiry closed without a dispute left the order on hold | `warning_closed` restores it |
| Bank debits could leave an order looking unpaid and invite a second payment | Cards only |
| A padded webhook secret passed the settings check but failed every signature | Trimmed |
| Found in the 23 December test-mode rehearsal: with the payment event late, the order page sold the same order again and the card was charged twice | An earlier checkout must be closed before a new one opens. If Stripe says it was already paid, the customer sees that the payment is being confirmed. Two tabs opening a checkout at once leave one payable. Tested |

Not proven by any test here: that Stripe accepts the request, and the live endpoint's secret, events and key permissions. The rehearsal and the founder's own purchase cover those.

## 10. AI-written drafts, reviewed by the founder (23 December 2026)

The owner chose "AI drafts, I review". Built and tested with a stand-in provider, then run once against the real one with three made-up businesses. **Off.**

- `blueprint/aiDraft.js`: one request to OpenAI per paid order, after the engine draft. The model writes the advice; labor math and the customer's own facts stay the engine's. The request shape, model and data limits come from `product/blueprint-fulfillment`. That branch's automatic sending was not brought over, because the offer promises a person's review.
- **Switch:** `BUSINESS_BLUEPRINT_AI` set to exactly `gpt-5.4-mini-2026-03-17` or `gpt-6.2-sol`, with `ASSESSMENT_ALLOW_MODEL_SPEND=1` and `OPENAI_API_KEY` (or `ASSESSMENT_MODEL_API_KEY`). Any one missing keeps it off. Rollback: unset it.
- **Limits:** at most 3 requests per order, 14,000 output tokens (reasoning included) and four minutes each. Never repeated once a draft exists.
- **Privacy:** the questionnaire and the privacy page name OpenAI only while the switch is on. Only orders placed from a page with that notice are sent. Email, reference and the business name field are not sent. The name is also removed from other answers where it is recognized; a different spelling can get through, and the form asks customers to leave it out.
- **Checks:** a line that looks like a price, percentage, link, address or regular hours the customer never gave becomes a `[[FOUNDER: …]]` note, which blocks approval. The sources section always keeps one. Approving also needs a tick that every section was read. The checks catch common wording, not every invented claim, and cannot prove advice right; the founder's reading does that.
- **First real test (prompt version 2):** not good enough to sell. One draft claimed a spreadsheet the customer never mentioned, parts of the requests went unanswered, and the advice was generic. The engine's own titles, ids, form-completeness scores and unrelated sources also showed. Version 3 rewrites the instructions, raises the reasoning effort from low to medium and flags claims about tools the customer did not mention. The engine draft now uses the customer's words and facts instead of scores, with or without AI.
- **Second real test (version 3):** clearly better, not yet good enough. One of three ran into the two-minute limit. Prevention came too late in the plan and the pottery got no method for a reorder level. Version 4 asks for both, and `gpt-6.2-sol` can be chosen for comparison.
- **Third real test (version 4), both models:** `gpt-6.2-sol` is the recommendation. It wrote all three drafts, answered every part of the requests and gave correct, usable methods, at about 2,000 output tokens each against about 8,000 for `gpt-5.4-mini-2026-03-17`, which failed on one business in two tests running. The task choices on the form have plain names since that test.
- **Storage:** migration `006_blueprint_ai_drafts.sql`, one new table. Deleted with the order's answers.
- **Before turning it on:** run `node scripts/try-blueprint-ai.js <new folder>` (three made-up businesses, three paid calls), judge the drafts, and confirm data sharing for training is off in the OpenAI account. This is not a premium report in the sense of `MASTER_PRODUCT_SPEC.md`: `verify-assessment-release.js` still exits 1.
