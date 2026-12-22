# Phase 6S independent commercial review — final Harbor Ledger supplier-bill playbook

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the Harbor Ledger supplier-bill playbook and did not edit product files. The only file written for this review is this document.

Scope: buyer-value review of one revised single-opportunity playbook at commit `5e18c7a` on branch `cursor/phase-6s-playbook-2ae6`. This is the final independent review of that commit. It follows the earlier review of commit `8e33318` in `/tmp/phase6s-revision-commercial-review.md`. This is not a complete assessment review. Product files were not modified. No assessment was regenerated. Nothing was deployed, billed, or merged. The Harbor Ledger profile was treated as synthetic and was not rewritten. **Owner acceptance is not claimed.**

This evaluation uses `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md`. It is not comparable to a complete Harbor assessment scored against the 85/100 release gate. No 85/100 complete-assessment score is assigned or implied.

Reviewed checkout: `cursor/phase-6s-playbook-2ae6` at `5e18c7a` (`Align the client-count branch and decision diagram with the playbook sequence.`).

Customer facts used, without rewriting the profile: Harbor Ledger is a 15-person US accounting firm using QuickBooks Online, Gmail, and Google Drive. One bookkeeper retypes supplier bills and client receipts, about 6 hours a week at $45, about 80 bills a month. No engineer. $200 monthly budget. Human approval required. No automatic ledger post, send, or refund. Profile is synthetic.

Artifacts read in full:

- `git show 5e18c7a --stat` and the text diff against `8e33318`
- `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md`
- `docs/assessment/phase-6s/Harbor-Ledger-Supplier-Bill-Playbook.md`
- `docs/assessment/phase-6s/harbor-supplier-bill-playbook.json`
- `docs/assessment/phase-6s/Harbor-Ledger-Supplier-Bill-Playbook.html`
- PDF text from `pdftotext -layout docs/assessment/phase-6s/Harbor-Ledger-Supplier-Bill-Playbook.pdf -` (13 pages)
- `docs/assessment/phase-6s/toolkit/synthetic-pilot-documents.html`
- Remaining toolkit files, evidence ledger, and `INTERNAL-RELEASE.md`
- Customer profile: `services/assessmentEngine/fixtures.js` export `harbor`
- Previous review: `/tmp/phase6s-revision-commercial-review.md`

Commit `5e18c7a` changed five files: markdown, HTML, PDF, `toolkit/synthetic-pilot-documents.html`, and `scripts/render-phase-6s-playbook.js`. JSON and the evidence ledger were unchanged from `8e33318`.

## Verdict

| Question | Answer |
| --- | --- |
| Playbook quality score | **84 / 100** |
| Score at `8e33318` | **83 / 100** |
| One decision across JSON, markdown, HTML, and PDF? | **Yes** |
| Fewer-than-10-clients branch now agrees with the default sequence? | **Yes** |
| Decision diagram now includes classify-first and native-success? | **Yes** |
| Automatic commercial failures found? | **No** |
| Useful as a component of the complete $49 blueprint? | **Yes, as one opportunity chapter** |
| Independently justifies the entire $49 blueprint price? | **Not required, and not claimed** |
| Standalone commercial value | **Partial. Stronger than the first packet. Not a closed purchase decision.** |
| Actual customer willingness to pay known? | **No** |
| Review type | Independent model review |

The playbook keeps one decision: keep QuickBooks Online, keep a person on every ledger write, classify documents before capture, test native QuickBooks bill upload first, evaluate Dext only if native capture fails, keep AutoEntry as the published-price alternative, and buy nothing yet. JSON, markdown, HTML, and PDF keep that decision.

The `5e18c7a` delta repairs the two decision-usefulness defects named in the `8e33318` review. The fewer-than-10-clients branch no longer skips Dext. The HTML and PDF decision diagram now starts with classify, time, and record plans, and it shows the native-success keep path.

This is an independent model review of a synthetic benchmark. It is not a human bookkeeper review. It is not real customer willingness to pay.

## What changed since `8e33318`

| Item | `8e33318` | `5e18c7a` |
| --- | --- | --- |
| Fewer-than-10-clients branch | Prefer native capture, then AutoEntry if native fails | Still test native first. If native fails, ask Dext whether a quote is available below the 10-client minimum. If it is not, evaluate AutoEntry next |
| HTML/PDF decision diagram | Started at native test. Omitted classify-first and native-success | Starts with classify, time, and record plans. Shows keep-native if native creates a reviewable unpaid bill and time falls. Then Dext, AutoEntry, and manual fallback |
| Toolkit sentence | Files listed | Files listed. PDF now says the files sit beside the playbook |
| `SYN-BAD-001` | CSS striped placeholder | Garbled vendor, bill number, and total. Instruction to print or save the page |
| JSON, finance, evidence, click-paths | Unchanged | Unchanged |

The old skip-Dext sentence is gone from markdown, HTML, and PDF.

## Playbook quality scores

Scores follow the five dimensions in `PLAYBOOK_QUALITY_STANDARD.md`. Each dimension is out of 20. Scores are not inflated. A playbook score is not a complete-assessment score.

| Dimension | `8e33318` | `5e18c7a` | Pass condition | Judgment |
| --- | ---: | ---: | --- | --- |
| Business relevance | 18 / 20 | 18 / 20 | Uses the confirmed problem, stack, constraints, budget, and posting rule. Does not invent customer facts. | Unchanged. Uses Harbor’s stack, 6-hour pool, $45 rate, 80-bill volume, no-engineer constraint, $200 new-software ceiling, and human posting rule. Unknowns stay unknown. Deducted because the opening value figure uses a labeled 60% eligible-workload assumption, and the JSON workflow trigger states Gmail or Drive intake without repeating that label. |
| Decision usefulness | 16 / 20 | 17 / 20 | Names a preferred strategy, alternatives, stop rules, and conditional branches. | Raised by 1. The fewer-than-10 branch now keeps native first and considers Dext before AutoEntry. The diagram now shows classify-first and native-success. Deducted because JSON still stores no conditional branches, the checklist and Dext trial steps do not repeat the under-10 quote check, and the diagram still omits Simple Start, the under-10 quote check, and Hubdoc. |
| Evidence quality | 17 / 20 | 17 / 20 | Material claims trace to official sources or labeled assumptions. Published prices, applicable plans, and customer quotes stay distinct. | Unchanged. Official pages were rechecked on 20 Dec 2026. Deducted because evidence remains documentation, AutoEntry’s publish page still does not say “unpaid bill,” and Hubdoc human-hold control is still unproven. Those gaps are labeled. |
| Implementation actionability | 16 / 20 | 16 / 20 | A bookkeeper can start the next action with checklists, tests, and worksheets. Unverified click paths have a validation procedure. | Unchanged. `SYN-BAD-001` is more usable, but it is still an HTML page. The native upload path accepts PDF, JPEG, JPG, GIF, or PNG. The PDF and HTML still list toolkit files without attaching them. PDF test IDs still wrap. |
| Customer effort eliminated | 16 / 20 | 16 / 20 | Research, comparison, pricing conditions, and pilot design are already done. Remaining work is account-specific, not open-ended search. | Unchanged. Product comparison, credit sizing, trial terms, quote request, demo questions, synthetic documents, and stop rules are already written. The customer still classifies a real sample, answers five account questions, runs the supervised pilot, and obtains a Dext quote if native capture fails. Those remaining actions are account-specific. They are still real work. |

Arithmetic:

- 18 + 17 = 35
- 35 + 17 = 52
- 52 + 16 = 68
- 68 + 16 = **84**

**Playbook quality total: 84 / 100.**

Change from the `8e33318` review: 83 + 1 = 84. The added point is decision usefulness only.

This 84 is a playbook quality score only. It does not authorize complete-assessment release. It is not an 85/100 result. The complete-assessment gate remains `node scripts/verify-assessment-release.js` at 85/100.

## Five value distinctions required by this review

### 1. Value of this playbook as a component of the complete $49 blueprint

As one opportunity chapter, the playbook is useful. A complete $49 blueprint still has to cover the rest of Harbor’s confirmed work. This packet covers only supplier-bill retyping. It does not assess email, filing, or month-end work, and it does not claim to.

Inside that narrow scope, the chapter does the work a blueprint component should do:

- It uses the confirmed Harbor facts and leaves unknowns blank.
- It names one first action and one fallback sequence.
- It separates combined labor capacity from eligible bill capacity.
- It gives a bookkeeper click-paths, synthetic tests, and stop rules.
- It drafts the vendor questions and the Dext or AutoEntry quote request.
- The client-count branch and the decision diagram now follow the same sequence as the written decision.

That is enough for this playbook to function as a quality benchmark and as one component of the $49 blueprint. It is not required to carry the entire $49 price by itself. Whether the complete blueprint is worth $49 remains unvalidated.

### 2. Potential standalone commercial value

Standalone value is partial.

A practice lead can use the packet this week to classify documents, time a batch, and run a native non-production test. The toolkit removes pilot-design work. The repaired branch and diagram make the sequence easier to follow. That is more than a generic “try OCR” answer.

Standalone value still stops before a purchase decision. No product is approved for purchase. Dext’s core practice price is unpublished. Native, Dext, AutoEntry, and Hubdoc behavior in a Harbor company is untested. Cash savings are unknown. A buyer who received only the PDF would see toolkit filenames without the synthetic documents and worksheets. The PDF now says those files sit beside the playbook. That sentence does not attach them.

This reviewer would not treat the packet as a finished standalone consulting deliverable. Influzer does not sell completed consulting, live account configuration, a negotiated vendor contract, or guaranteed production implementation. Standalone willingness to pay is unknown.

### 3. Product research completed on the customer’s behalf

Influzer has already done the research that can be done without Harbor account access:

- Separated unpaid supplier bills from sales invoices and paid receipts.
- Compared native QuickBooks bill upload, Dext, AutoEntry, Hubdoc, and an improved manual control.
- Deprioritized MCP, Zapier, n8n, and custom builds for a no-engineer firm, without claiming those tools can never work.
- Confirmed Simple Start blocks on Dext and AutoEntry unpaid-bill publish from official pages.
- Sized AutoEntry credits against 80 bills, with and without line items.
- Recorded AutoEntry USD plans, the 25-credit trial, and unlimited accountant clients.
- Separated Dext’s $25.21 US business example, published practice add-on prices, and the unpublished core practice plan price.
- Recorded the Dext 14-day practice trial and AutoEntry 25-credit trial, with sources.
- Recorded Hubdoc $12 standalone and $12 per advisor client, and the automatic-publish language.
- Wrote click-paths, including Intuit’s For review step, and a stop rule if menu names differ.
- Drafted clarification questions, conditional paths, synthetic documents, a measurement sheet, a configuration checklist, demo questions, a quotation request, and a go/no-go worksheet.
- Split combined $270 / $468 capacity from eligible bill capacity and labeled cash as unknown.
- Aligned the under-10-client path with the native-first, Dext-then-AutoEntry sequence.

A retrieved page is documentation. It is not Harbor account proof. The playbook says that.

### 4. Remaining unavoidable customer-specific actions

These actions need Harbor access or Harbor answers. They are not open-ended product search:

- Classify a redacted real sample into unpaid supplier bills, sales invoices, and paid receipts.
- Time one normal bill batch and later a pilot week.
- Record each client company’s QuickBooks Online plan, client count, bill-versus-receipt split, line-item need, and current software spend, or mark those answers unknown.
- Name a non-production company or an approved test file.
- Run the supervised native test, and a specialist trial only if native capture fails.
- If fewer than 10 client companies would use capture and native capture fails, ask Dext whether a quote is available below the 10-client minimum.
- Obtain a written Dext practice quote if native capture fails and Dext remains in play.
- Decide go, no-go, or hold from the worksheet. Buy nothing while remaining budget or the Dext quote is unknown.

A supervised pilot is expected. A vendor sales quote is expected where the public page has no core practice price. Those remaining actions do not by themselves make the playbook a commercial failure.

### 5. Actual customer willingness to pay

**Unknown.**

No Harbor Ledger customer was asked to pay $49. No bookkeeper ran this playbook. No live QuickBooks, Dext, AutoEntry, or Hubdoc account was tested by this reviewer. This reviewer’s commercial judgment is not a substitute for a real purchase decision.

## Targeted confirmation requested for this final review

### Fewer-than-10-clients branch versus the default sequence

**Yes. The branch now agrees with the default sequence.**

Default sequence, in markdown, HTML, PDF, and JSON strategy:

1. Classify, time, and record plans.
2. Test native QuickBooks bill upload.
3. If native creates a reviewable unpaid bill and time falls, keep native capture.
4. If native fails, evaluate Dext with a written practice quote.
5. If Dext is unfit, evaluate AutoEntry.
6. If no option passes, keep the improved manual process.
7. Buy nothing yet.

`8e33318` under-10 branch: “Prefer native capture, then AutoEntry if native fails.” That skipped Dext.

`5e18c7a` under-10 branch, identical in markdown, HTML, and PDF: “Still test native capture first. If native fails, do not assume Dext fits the 10-client practice minimum. Ask Dext whether a quote is available below that minimum. If it is not, evaluate AutoEntry next.”

That branch now keeps native first, considers Dext before AutoEntry, and moves to AutoEntry only if Dext will not quote below the published minimum. The default sequence already requires a written Dext quote. Asking whether a below-minimum quote exists is a pricing-fit check inside that Dext step.

JSON was not changed. JSON never stored the old skip-Dext branch. JSON strategy still says evaluate Dext first among specialists if native capture fails. JSON `pricing.dext_practice.minimum_clients` remains 10. JSON does not encode the under-10 quote-check sentence. That is a missing machine field. It is not a second decision.

Remaining carry-through gap: checklist step 6, implementation step C, and roadmap days 6–8 still say that if native fails, send the Dext quotation request and run the Dext trial. They do not repeat the under-10 sentence. A reader who follows the checklist still evaluates Dext before AutoEntry. The under-10 path is in the conditional-paths section. The gap is incomplete repetition, not a return of the old skip-Dext instruction.

### Decision diagram: classify-first and native-success

**Yes. The HTML and PDF decision diagram now includes both.**

The diagram now shows:

- start: Classify, time, and record QuickBooks plans
- 1: Test native QuickBooks bill upload
- keep: If native creates a reviewable unpaid bill and time falls, keep native capture
- 2: If native fails, evaluate Dext with a written quote
- 3: If Dext is unfit, evaluate AutoEntry
- fallback: If no option passes, keep improved manual processing

PDF text extraction shows the same six boxes and the “native fails” label. The markdown ASCII tree already had classify-first and native-success at `8e33318`. The diagram now matches that tree on those two points.

The diagram remains a simplified view. It does not draw Simple Start, the under-10 quote check, Hubdoc, or a labeled success arrow on the keep path. The keep box states the success condition in its own text. The written sequence still controls.

### One decision across JSON, markdown, HTML, and PDF

**Yes. JSON, markdown, HTML, and PDF keep one decision.**

| Decision | JSON | Markdown | HTML | PDF |
| --- | --- | --- | --- | --- |
| First action | Classify, time, record plans | Same | Same | Same |
| First baseline | Native QuickBooks bill upload | Same | Same | Same |
| Native success | Keep native; Dext not needed if native works | Same | Same | Same |
| Preferred product for purchase | `null` | Native is not the preferred vendor | Same | Same |
| Specialist if native fails | Dext | Same | Same | Same |
| Priced alternative | AutoEntry | Same | Same | Same |
| Under 10 clients | Not encoded as a branch. Minimum clients stored as 10 | Native first; ask Dext for a below-minimum quote; AutoEntry if Dext will not quote | Same | Same |
| Hubdoc | Later comparison | Same | Same | Same |
| Status | `promising_conditional` | Promising conditional | Same | Same |
| Purchase | `purchase_authorized: false` | Do not buy a paid subscription yet | Same | Same |
| Combined capacity | $270 weekly; $468 monthly base of combined pool | Same | Same | Same |
| Base recoverable bill capacity | $280.80 | Same | Same | Same |
| Dext practice core price | `null` | Unpublished | Same | Same |
| Implementation-ready / verified | `verified_ready: false` | Promising conditional; buy nothing yet | Same | Same |

HTML and PDF diagrams do not change the written decision. JSON `preferred_product` is `null`. The narrative names Dext as the specialist to evaluate if native capture fails. Those statements agree: no product is preferred for purchase.

## Harbor unknowns

**Harbor unknowns were not invented.**

Confirmed facts match `fixtures.js` export `harbor`: 15 people, US, accounting, QuickBooks Online / Gmail / Google Drive, no engineer, one bookkeeper, 6 hours a week at $45, about 80 bills a month, human ledger post, forbidden automatic post/send/refund, $200 monthly budget, 30-day horizon, goal to reduce retyping of supplier bills.

Unknowns retained:

- Client count and whether each client is a separate QuickBooks company
- QuickBooks plan on each client company
- Current software spend
- Split of the 6 hours between bills and receipts
- How documents arrive
- Who can save a bill in each file
- Whether line items must be extracted
- Current duplicate and rework rates

JSON clarification answers are all `null`. The quotation request leaves client count, plans, and line-item need as placeholders.

Labeled assumptions, not profile facts:

- A non-production company or approved test file can be made available.
- Gmail and Drive remain intake stores unless the sample shows otherwise.
- Eligible shares of 40%, 60%, and 80% are planning assumptions.

The 60% base share is used in the executive summary. It is labeled. It is not presented as a measured Harbor split.

Synthetic Northwind Paper, Client A, Client B, and Harbor Office Supply documents are labeled fixtures. `SYN-BAD-001` is labeled synthetic and unreadable.

## Finance

**Labor math is correct. Cash savings remain unknown. $200 is treated as the new-software ceiling.**

Independent recomputation:

| Figure | Playbook | Recalculation | Result |
| --- | --- | --- | --- |
| Weekly combined pool | $270 | 1 × 6 × $45 = $270 | Match |
| Annual combined capacity | $14,040 | $270 × 52 = $14,040 | Match |
| Combined 25% / 40% / 55% monthly | $292.50 / $468 / $643.50 | $14,040 × share / 12 | Match |
| Eligible 40% / 60% / 80% weekly | $108 / $162 / $216 | $270 × share | Match |
| Eligible annual | $5,616 / $8,424 / $11,232 | weekly × 52 | Match |
| Conservative recoverable | $117 monthly / $1,404 annual | $270 × 0.40 × 0.25 = $27 weekly; × 52 / 12 | Match |
| Base recoverable | $280.80 monthly / $3,369.60 annual | $270 × 0.60 × 0.40 = $64.80 weekly; × 52 / 12 | Match |
| Optimistic recoverable | $514.80 monthly / $6,177.60 annual | $270 × 0.80 × 0.55 = $118.80 weekly; × 52 / 12 | Match |
| Base native net capacity | $280.80 | $280.80 − $0 | Match |
| Base AutoEntry Silver net | $256.80 | $280.80 − $24 | Match |
| Base AutoEntry Gold net | $234.80 | $280.80 − $46 | Match |
| Hubdoc 16 / 17 clients | $192 / $204 | 16 × $12; 17 × $12 | Match |
| AutoEntry 80 bills | Silver if 1 credit; Gold if 2 credits | 80 credits fit Silver 100; 160 credits need Gold 200 | Match |

Required finance checks:

- Combined $270 / $468 versus eligible bill capacity: the playbook states that $270 and $468 cover bills and receipts together, and that $468 is not supplier-bill value. Eligible bill capacity is shown separately.
- Base recoverable $280.80: arithmetic is correct. It uses labeled 60% eligible and 40% recovery shares. It is capacity, not cash.
- Cash versus capacity: cash savings, payback, and Dext net capacity stay blank or unknown. The playbook says capacity is not cash.
- $200 as new-software ceiling: stated. Current spend is unknown, so remaining budget is unknown. A published price inside $200 is not treated as proof that remaining budget can pay it.

The pairing of 40/60/80 eligible shares with 25/40/55 recovery shares is a planning construction. It is labeled. It is not a calculation error.

Break-even against base recoverable capacity is $280.80 a month of software. The playbook labels that as a capacity test, not a cash-payback test. The $200 ceiling still applies even if capacity break-even is higher.

Finance figures were unchanged by `5e18c7a`.

## Trial evidence

**Dext 14-day and AutoEntry 25-credit trial claims remain present and sourced.**

| Claim | Playbook / JSON / ledger | Official page checked in this review |
| --- | --- | --- |
| Dext practice trial is 14 days, no payment details required | Implementation step C, configuration checklist, JSON `trial_days: 14`, ledger `dext-practice-trial` | `https://help.dext.com/en/articles/416727-getting-started-with-dext-for-accountants-and-bookkeepers` says start a free 14-day trial. No payment details required. |
| AutoEntry trial includes 25 free credits, no card, expires after three months | Implementation step D, JSON `trial_credits: 25`, ledger `autoentry-trial` and `autoentry-pricing` | `https://help.autoentry.com/en/articles/1312900-sign-up-for-autoentry-free-trial` says 25 free credits, no card details, expires after three months. Pricing page also says trial includes 25 free credits. |

## Dext core-plan pricing versus published add-on prices

**The wording remains accurate.**

Checked `https://dext.com/us/partner/pricing` on 20 Dec 2026:

- Essentials and Advanced are shown as “From”, per client per month, with a 10-client minimum.
- The core plan dollar amount is unpublished.
- Add-ons show Dext AI Assist `$7/client`, Data health & insights `$7.5/client/month`, and Commerce Lite `$7.5/client/month`.

The playbook, JSON, HTML, PDF, and evidence ledger say the core practice plan price is unpublished and that add-on prices are published. JSON stores `core_plan_monthly_usd: null` and the three add-on amounts. The $25.21 / $302.50 figure is labeled as a US business example for 250 documents and 5 users, matching `https://dext.com/us/business/pricing`. The playbook still refuses to use that figure as a practice quote.

## Official-page spot checks

Network access was available. Pages were checked on 20 Dec 2026 for this final review.

| Claim | Result |
| --- | --- |
| QuickBooks bill upload | Checked. Enter-bills page documents All apps → Expenses & Bills → Bills, Add bill → Upload from computer, PDF/JPEG/JPG/GIF/PNG, review, For review tab for uploaded bills, and entering an already-paid expense as an expense rather than a bill. The same page also describes emailing a bill. |
| QuickBooks receipt upload | Checked. Receipts page documents All apps → Accounting → Receipts, For review, match or create an expense. |
| QuickBooks email receipts and bills | Checked. Forwarding page is Receipts-oriented. Review happens in Receipts. This does not prove an emailed unpaid bill becomes an unpaid bill. |
| Dext Publish to Bill | Checked. Publish to = Bill creates a bill waiting to be paid. Simple Start hides Bill. Auto-publish can be enabled. Settings path matches the playbook. Default tax is required. |
| Dext 14-day practice trial | Checked. Getting-started page states 14-day trial, no payment details required. |
| Dext practice pricing | Checked. Core plans “From”, 10-client minimum, no core dollar amount. Add-on prices visible. |
| Dext business pricing | Checked. $25.21 per month or $302.50 billed annually, 250 documents, 5 users. |
| AutoEntry Simple Start | Checked. Simple Start invoices cannot be published unless marked paid and published as an expense. Essentials and Plus have full integration. Advanced is not named. |
| AutoEntry USD pricing | Checked. Bronze $13 / 50, Silver $24 / 100, Gold $46 / 200, Platinum $103 / 500, excl. VAT. Trial includes 25 free credits. |
| AutoEntry trial help | Checked. 25 credits, no card, three-month expiry, 1 credit per invoice/bill/receipt, 2 with line items. |
| AutoEntry publish | Checked. Vendor, category, and tax code required. Auto-publish can be enabled. Page does not say the QuickBooks result is an unpaid bill. |
| AutoEntry accountants | Checked. Page publishes unlimited clients, users, and cloud storage. |
| AutoEntry duplicates | Checked. Duplicate check uses supplier, invoice number, date, and gross total. |
| Hubdoc $12 | Checked. Standalone $12 USD per month after a 30-day trial, no credit card required. |
| Hubdoc partner | Checked. Advisors get a free practice account. Client accounts USD $12 per client per month. |
| Hubdoc QuickBooks | Checked. Page says publish receipts and bills to QuickBooks Online automatically. |

No fabricated Harbor customer fact was found. No official-page claim used in the decision was found to be false on the pages checked.

## Answers to the commercial questions

### Business relevance

High, within the confirmed opportunity. The playbook uses the Harbor stack, workload, rate, volume, budget, no-engineer constraint, and posting rule. It does not treat email, filing, or month-end work as confirmed Harbor problems. Current-process inbox names, folder names, approval chain, and minutes per bill stay unconfirmed.

### Decision usefulness

High for a no-engineer bookkeeper. The first action this week is specific. Native capture is the first baseline, not the preferred vendor. Dext is first among specialists only if native capture fails. AutoEntry remains the published-price alternative. Hubdoc stays later because its QuickBooks page says documents publish automatically. Stop rules cover unapproved writes, wrong type, wrong client, auto-publish, engineer setup, and budget.

The under-10 branch and the diagram now follow that sequence. Confidence is high in the control decision. Confidence is low in any product purchase. JSON `recommendation_status` is `promising_conditional`. That matches the evidence.

### Evidence quality

Good official-page research, with no account test. Documentation is labeled as documentation. Published prices, applicable plans, and the missing Dext practice quote stay distinct. Remaining evidence gaps are AutoEntry unpaid-bill confirmation, Hubdoc human-hold control, native unpaid-bill behavior on Harbor files, and the unpublished Dext core practice price.

### Implementation actionability

A bookkeeper with no engineer can start the manual control, classify documents, and follow the native click-path on a non-production company or approved test file. Unverified menu names have a screenshot-and-stop procedure. The toolkit is specific enough to run the pilot without designing it from scratch.

The packet still does not configure a live account. That is outside the product Influzer sells. Paid subscriptions stay closed until a path passes. An authorized trial connection is allowed after the practice lead names the test company.

### Customer effort eliminated

Substantial for research and pilot design. Remaining work is account-specific. The customer is no longer asked to discover which products to compare, which Simple Start blocks apply, how AutoEntry credits scale, or how to draft a practice quote request.

### Safety of the workflow

The proposed workflow keeps a person on every ledger write, holds sales invoices and paid receipts off the bill path, leaves auto-publish off, and forbids live documents with account numbers or tax IDs in the test. No automatic post, send, or refund is recommended. Hubdoc is held back until a human-hold setting is shown.

### Automatic-failure screen

| Reject condition | Found? |
| --- | --- |
| Fabricated claims | No |
| Unsupported unconditional recommendations | No. Recommendation remains conditional. |
| Incorrect financial calculations | No |
| Unsafe workflow designs | No |
| Contradictory advice | No packet-wide contradiction. The old under-10 skip-Dext conflict is repaired. Checklist and trial steps still omit the under-10 quote-check sentence. |
| Generic implementation guidance | No. Guidance is Harbor-specific. |
| Avoidable research work transferred to the customer | No open-ended product search remains. Remaining work is account-specific. |

Not treated as automatic failures: no live account configured; supervised pilot required; Dext quote required; recommendation conditional; internal QA markings present off the opening.

## Remaining defects

### Critical

None found under the current playbook evaluation rules.

### High

- AutoEntry’s publish page documents QuickBooks publish steps and still does not state that the result is an unpaid bill. The playbook correctly leaves this as an account test.
- Hubdoc’s QuickBooks page still says documents publish automatically. A human-hold setting has not been demonstrated. Harbor forbids automatic ledger posts. The playbook correctly keeps Hubdoc later.
- Native QuickBooks bill upload remains documented and untested on Harbor files. Uploaded bills land in For review. Harbor still has to prove a person can review and save an unpaid bill. This is a remaining evidence gap, not an automatic commercial failure.
- The HTML and PDF list toolkit files and do not attach the synthetic documents, worksheets, or checklists. The PDF now says the files sit beside the playbook. A customer who received only the playbook PDF would still not have the pilot assets.

### Medium

- JSON still stores no conditional branches, including the repaired under-10 path.
- Checklist step 6, implementation step C, and roadmap days 6–8 do not repeat the under-10 instruction to ask whether Dext will quote below the 10-client minimum.
- The decision diagram now includes classify-first and native-success. It still omits Simple Start, the under-10 quote check, and Hubdoc.
- `SYN-BAD-001` now has garbled fields and a print-or-save instruction. It is still an HTML page. The native upload path accepts PDF, JPEG, JPG, GIF, or PNG, so the bookkeeper still has to convert it.
- JSON workflow trigger states Gmail or Google Drive intake as the node label. The narrative labels that path as a reconstruction.
- Combined 25/40/55 shares and eligible 40/60/80 shares sit in the same finance section. The playbook labels them. A hurried reader can still mix $468 with $280.80.
- PDF comparison, toolkit, and test tables still wrap. Test IDs such as `SYN-BILL-001` split across lines.
- AutoEntry USD prices exclude VAT. Harbor is a US firm. Tax treatment of the subscription is still unstated.
- Dext practice pricing still requires a quote. The quotation request is drafted. The quote itself remains a customer or vendor action.

### Low

- Internal release markings remain in the HTML and PDF footer. They are off the opening. They are release controls.
- Effort figures are planning estimates. The playbook labels them as such.
- Eligible-workload and recovery shares are planning assumptions. The playbook labels them as such.
- Hubdoc $12 is a published page reference, not a contract. The playbook labels it that way.
- Measurement worksheet rows are blank templates. That is usable. It is thin.
- Workflow JSON still stores labels and edges without actor, system, inputs, outputs, or evidence fields. This playbook is not a complete assessment. The missing fields still limit machine reuse.
- The measurement method asks for a baseline week and a pilot week. The two-week roadmap is tight against that request. The playbook already says not to annualize a one-day sample.

## Comparison with the `8e33318` commercial review

The `8e33318` review scored the playbook 83 / 100. It found no automatic commercial failures. It deducted decision usefulness because the under-10 branch skipped Dext and the diagram omitted classify-first and native-success.

Those two defects are repaired at `5e18c7a`. Decision usefulness moves from 16 to 17. The other four dimensions stay at 18, 17, 16, and 16. Total moves from 83 to 84.

The commercial contract is unchanged. Missing live configuration, a supervised pilot, an unknown Dext quote, a conditional recommendation, and internal QA markings are still not automatic failures. Fabricated claims, unsupported unconditional recommendations, incorrect finance, unsafe workflows, contradictory advice, generic guidance, and avoidable research transferred to the customer remain rejectable. None of those reject conditions is present in this packet.

## What this review does not claim

This review does not claim owner acceptance, publishability, or that any buyer has agreed to pay $49. It does not claim human bookkeeper review. It does not claim real customer willingness to pay. It does not claim that native QuickBooks capture, Dext, AutoEntry, or Hubdoc will work in a Harbor Ledger account. It does not claim that Dext’s practice price is known. It does not assign or imply a complete-assessment 85/100 score. It does not treat the 84/100 playbook quality score as comparable to the complete-assessment gate. It does not claim that previous Phase 6R or Checkpoint C commercial verdicts transfer unchanged to this packet. It does not claim that this playbook independently justifies the entire $49 blueprint price. It does not claim that remaining account tests, a supervised pilot, or a vendor quote are product defects. Commercial release is not approved. Human owner review is still required. No playbook is released.

## Commands and artifacts read

- Confirmed branch `cursor/phase-6s-playbook-2ae6` and commit `5e18c7a`.
- Read `git show 5e18c7a --stat` and the text diff against `8e33318`.
- Read the quality standard, markdown, JSON, HTML, evidence ledger, INTERNAL-RELEASE, and all six toolkit files in full.
- Extracted PDF text with `pdftotext -layout`. PDF is 13 pages.
- Read `services/assessmentEngine/fixtures.js` export `harbor`.
- Read `/tmp/phase6s-revision-commercial-review.md`.
- Recomputed finance figures independently.
- Fetched the official pages named in the spot-check table.
- Wrote this review only to `/tmp/phase6s-revision-commercial-review-final.md`. No repository file was modified.
