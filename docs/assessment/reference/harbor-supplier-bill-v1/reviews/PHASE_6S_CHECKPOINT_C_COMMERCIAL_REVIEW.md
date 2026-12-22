# Phase 6S independent commercial review — Harbor Ledger supplier-bill playbook

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the Harbor Ledger supplier-bill playbook and did not edit product files. The only file written for this review is this document.

Scope: buyer-value review of one single-opportunity playbook. This is not a complete assessment review. Product files were not modified. No assessment was regenerated. Nothing was deployed, billed, or merged. The Harbor Ledger profile was treated as synthetic and was not rewritten. **Owner acceptance is not claimed.**

This evaluation is not comparable to a complete Harbor assessment scored against the 85/100 release gate. A narrow playbook score, if one were assigned, would not be a complete-assessment score. No 85/100 score is assigned here.

Reviewed checkout: `cursor/phase-6s-playbook-2ae6` at `90fffe9`.

Customer facts used, without rewriting the profile: Harbor Ledger is a 15-person US accounting firm using QuickBooks Online, Gmail, and Google Drive. One bookkeeper retypes supplier bills and client receipts, about 6 hours a week at $45, about 80 bills a month. No engineer. $200 monthly budget. Human approval required. No automatic ledger post, send, or refund. Profile is synthetic.

Artifacts read in full:

- `docs/assessment/phase-6s/Harbor-Ledger-Supplier-Bill-Playbook.md`
- `docs/assessment/phase-6s/harbor-supplier-bill-playbook.json`
- `docs/assessment/phase-6s/evidence-ledger.json`
- `docs/assessment/phase-6s/Harbor-Ledger-Supplier-Bill-Playbook.html`
- PDF text from `pdftotext -layout docs/assessment/phase-6s/Harbor-Ledger-Supplier-Bill-Playbook.pdf -` (11 pages)
- Customer profile: `services/assessmentEngine/fixtures.js` export `harbor`
- Comparison only: `docs/assessment/PHASE_6R_COMMERCIAL_REVIEW.md`, `docs/assessment/PHASE_6R_CHECKPOINT_D_COMMERCIAL_REVIEW.md`
- Golden reference notes: `docs/assessment/golden/START-HERE-Golden-Benchmark.md`, plus the golden sample opening for the native-first decision contract

## Verdict

| Question | Answer |
| --- | --- |
| Worth $49 as a standalone supplier-bill implementation playbook? | **No** |
| One decision across JSON, markdown, HTML, and PDF? | **Yes** |
| Implementation-ready for a paid customer packet? | **No** |
| Review type | Independent model review |

**No.** The playbook is a coherent owner-review candidate. It keeps QuickBooks Online, keeps a person on every ledger write, separates unpaid bills from sales invoices and paid receipts, tests native QuickBooks capture first, and refuses purchase until account and commercial checks pass. That is useful internal work.

A buyer who pays $49 for a standalone implementation playbook still receives an internal QA packet that says it is not a customer deliverable, not implementation-ready, and not approved for purchase. No Harbor account has been tested. The preferred specialist cannot be priced for this firm. Client count, QuickBooks plans, remaining software spend, and the bill-versus-receipt mix remain unknown. The bookkeeper still has to classify a sample, record plans, run a non-production test, and, if native capture fails, obtain a written Dext practice quote. A careful verification plan is valuable. It is not yet a paid implementation playbook.

This “No” is a commercial judgment of the current packet. It is not a claim that a real Harbor Ledger customer has refused to pay $49.

## Comparison with previous Harbor commercial reviews

Previous Phase 6R reviews judged complete Harbor assessments. Those packets were 4 to 34 pages, covered more than supplier bills, and were scored against 85/100. This playbook covers one confirmed opportunity and is not scored against that gate. The comparison below is usefulness of the buying decision, not score movement.

| Packet | Artifact | Worth $49? | First product | Implementation path |
| --- | --- | --- | --- | --- |
| Phase 6R A, complete assessment | 16-page PDF | No | Dext pilot | Dext draft sequence, incomplete |
| Phase 6R B, complete assessment | 34-page PDF | No | None | Manual queue; configure current software |
| Phase 6R C, complete assessment | 26-page PDF | No | None in the body | Manual typing plus a research assignment |
| Phase 6R D, complete assessment | 4-page PDF | No | AutoEntry demo | Demo and stop rules, no click-path |
| Phase 6R Checkpoint D, complete assessment | 9-page PDF | No | Split: native baseline, then AutoEntry recommended | Generic verification sequence |
| This Phase 6S playbook | 11-page PDF plus JSON, markdown, HTML | No | Native QuickBooks bill upload as first baseline; Dext first specialist if native fails | Click-paths, owners, synthetic test suite, stop rules |

Buyer ranking on supplier-bill usefulness, not model score: this playbook, then previous D as a short brief, then Checkpoint D, then A, then C, then B.

This playbook repairs the Checkpoint D first-product split. JSON, markdown, HTML, and PDF now keep native capture as the first baseline and Dext as the first specialist to evaluate only if native capture fails. The golden sample opening uses the same native-first sequence: keep QuickBooks Online, trial existing capture first, and trial a specialist only if the native route cannot handle unpaid bills. The generator must not copy the golden report. This review uses the golden notes as a quality contract, not as a price sheet.

The playbook still does not beat a complete assessment on breadth. It does not assess email, filing, or month-end work, and it does not claim to.

## Answers to the review questions

### 1. Worth $49 as a standalone supplier-bill implementation playbook?

**No.**

Reasons:

- The packet is marked internal QA, not a customer deliverable, and not approved for purchase. JSON stores `customer_deliverable: false`, `verified_ready: false`, and `purchase_authorized: false`.
- The playbook itself says the status is promising conditional, not implementation-ready. That label is accurate. A $49 implementation playbook should leave the firm able to run a chosen path or make a purchase decision. This packet correctly refuses both until tests pass.
- The preferred specialist, Dext, has no usable practice dollar amount. Harbor is an accounting firm. The `$25.21` figure is a US business example and is labeled as such. A firm still cannot tell whether Dext fits the `$200` ceiling.
- Native QuickBooks capture, Dext, AutoEntry, and Hubdoc remain documentation claims. No Harbor company, plan, or unpaid-bill result has been observed.
- The remaining customer work is real: classify and time a sample, record client count and QuickBooks plans, run the non-production test, confirm remaining budget, and obtain a Dext quote if native capture fails.
- Cash savings, setup cost, and payback stay unknown. The `$270` weekly and `$468` monthly figures are labor capacity.

The playbook is closer to a usable this-week brief than the previous complete Harbor packets. Closeness is not a purchase recommendation.

### 2. Relevance to the actual business

**High, within the confirmed opportunity.**

The playbook uses the Harbor stack, the one-bookkeeper retyping workload, the `$45` rate, the 80-bill volume, the no-engineer constraint, the `$200` ceiling, and the human posting rule. It keeps the confirmed goal: reduce retyping of supplier bills. It treats Gmail and Drive as intake stores and labels that as an assumption unless the sample shows otherwise.

It correctly refuses to treat email, filing, or month-end work as confirmed Harbor problems. The profile workflow is “One bookkeeper retypes supplier bills and client receipts into QuickBooks Online.” The volume field says “about 80 bills a month.” The playbook labels the bill-versus-receipt mix as unknown and does not invent a split.

The current-process path is labeled as a reconstruction from the profile plus the stated stack. Inbox names, folder names, approval chain, and minutes per bill are left unconfirmed.

### 3. Quality of research performed

**Good official-page research, with no account test.**

The evidence ledger lists official QuickBooks, Dext, AutoEntry, and Hubdoc pages retrieved on 20 Dec 2026. The playbook states that a retrieved page is documentation, not Harbor account proof. Stored QuickBooks intelligence is described as mainly an MCP listing and marketing pages, and the playbook uses the official bill and receipt help pages instead.

This reviewer spot-checked the required official claims. Network access was available. Results are in the spot-check section below.

Research limits that remain:

- No Harbor QuickBooks company was opened.
- Dext practice core-plan price was not obtained, because the public page does not publish it.
- Hubdoc’s automatic-publish language was read; a human-hold setting was not demonstrated.
- AutoEntry’s publish page documents QuickBooks publish steps and does not use the words “unpaid bill.”
- Dext’s 14-day trial and AutoEntry’s 25-credit trial appear in the implementation steps. Those trial claims are true on official pages checked in this review. They are not listed as dated rows in `evidence-ledger.json`.

### 4. Specificity of recommendations

**High for a no-engineer bookkeeper.**

The first action this week is specific: classify a redacted sample into unpaid supplier bills, sales invoices, and paid receipts; time one normal bill batch; record each client company’s QuickBooks Online plan. The next action is a non-production native bill-upload test. Native capture is the first baseline because Harbor already uses QuickBooks Online. It is not named as the preferred vendor.

If native capture cannot create a reviewable unpaid bill, Dext is the first specialist to evaluate, because its official QuickBooks help page says Publish to = Bill creates a bill waiting to be paid. AutoEntry stays as the priced multi-client alternative. Hubdoc stays later because its QuickBooks page says documents publish automatically.

The implementation section gives click-paths, owners, a nine-row checklist, six synthetic test cases, a measurement sheet, and a 14-day roadmap. Effort figures are labeled as planning estimates.

Specificity still stops at the account boundary. The playbook cannot name the QuickBooks plan, the client count, or the Dext firm price.

### 5. Decision confidence

**High confidence in the control decision. Low confidence in any product purchase.**

Confidence is high that Harbor should keep QuickBooks Online, keep a person on every ledger write, separate document types before capture, and buy nothing this week. Those conclusions follow from the profile constraints and from official pages that document review-before-save or review-before-publish.

Confidence is low that native capture, Dext, AutoEntry, or Hubdoc will create the right unpaid bill in Harbor’s client companies. Plan, client count, mix, line-item need, and remaining budget can still change the recommendation. The playbook names those five facts.

JSON `recommendation_status` is `promising_conditional`. That matches the evidence.

### 6. Implementation readiness

**Not ready for production use. Ready for a supervised non-production test.**

A bookkeeper with no engineer can start the manual control, classify documents, and follow the native QuickBooks click-path on a non-production company or an approved test file. The playbook tells staff to stop and screenshot the menu if names differ. It tells staff not to upload live client documents with account numbers or tax IDs.

The packet is not ready for a live rollout:

- Native unpaid-bill behavior is untested on Harbor files.
- Dext, AutoEntry, and Hubdoc trials are conditional and unrun.
- Auto-publish must be proven off.
- Simple Start unpaid-bill publish is blocked for Dext and AutoEntry on official pages, and Harbor’s client plans are unknown.
- Hubdoc human-hold control is unproven.
- No product is approved for purchase.

The title says “implementation playbook.” The status line says “Not implementation-ready.” The status line is the accurate commercial description.

### 7. Useful customer-facing materials

**Useful as an owner-review packet. Not ready to send as a paid customer deliverable.**

Useful materials:

- Executive decision brief with a this-week first action
- Confirmed facts, unknowns, labeled assumptions, and five decision-changing facts
- Current-process reconstruction and a proposed workflow with exception paths
- Product comparison table covering manual control, native QuickBooks, Dext, AutoEntry, Hubdoc, and rejected write paths
- Click-paths for QuickBooks bill upload, receipt capture, Dext publish, and AutoEntry publish
- Checklist with owners, dependencies, and done-when tests
- Synthetic pilot suite, including duplicate, unreadable, and wrong-client cases
- Finance table that labels capacity separately from cash
- Measurement sheet and 14-day roadmap
- Evidence ledger with URLs
- HTML and PDF workflow diagram

Customer-facing limits:

- HTML and PDF banners say internal QA, not a customer deliverable.
- Markdown and HTML print internal file paths, including `services/assessmentEngine/fixtures.js`.
- PDF page 1 opens with the banner and diagram before the title.
- The PDF comparison table wraps heavily. Test IDs such as `SYN-BILL-001` split across lines and pages.
- The HTML diagram is a stack of boxes. Exception edges are printed as notes under a second SVG.

### 8. Accuracy of evidence

**Mostly accurate on the official pages checked in this review.**

Spot-checked claims that held:

- QuickBooks bill upload page documents All apps → Expenses & Bills → Bills, Add bill → Upload from computer, supported file types, review, and the instruction to enter an already-paid expense as an expense rather than a bill.
- Dext Publish to Bill help page says an unpaid cost published with Publish to = Bill appears as a bill waiting to be paid. Simple Start hides Bill. Auto-publish can be enabled. Default tax is required before publish. The settings path matches the playbook.
- AutoEntry Simple Start limitation: AutoEntry can connect, and invoices cannot be published unless marked paid and published as an expense.
- AutoEntry USD pricing: Bronze `$13` / 50 credits, Silver `$24` / 100, Gold `$46` / 200, Platinum `$103` / 500. Invoices use 1 credit, or 2 with line items. Trial includes 25 free credits.
- Dext practice pricing: per client per month, 10-client minimum, core Essentials and Advanced plans shown as “From” with no core dollar amount.
- Hubdoc `$12` pricing: standalone `$12` USD per month after a 30-day trial; advisor client accounts `$12` per client per month; practice account free.

Accuracy notes that do not reverse the decision:

- The Dext partner pricing page does show add-on dollar amounts: Dext AI Assist `$7/client`, Data health & insights `$7.5/client/month`, and Commerce Lite `$7.5/client/month`. The core practice plan dollar amount is absent. The playbook’s “dollar amount absent” statement is true for the core plan and incomplete if read as “no dollar figure of any kind.”
- Intuit’s bill page says uploaded bills appear in the For review tab. The playbook’s “save” language is a bookkeeper instruction and is slightly simpler than that For review step.
- Intuit’s “Enter bills” page also describes emailing a bill to a company address. The playbook’s email note covers the Receipts forwarding page and correctly refuses to assume an emailed unpaid bill becomes an unpaid bill.
- AutoEntry’s version page names Essentials and Plus. The playbook correctly says Advanced still needs a separate confirmation.
- AutoEntry accountant pages publish unlimited clients, users, and cloud storage. That claim held.
- Dext’s 14-day practice trial is documented on Dext help and partner pages. AutoEntry’s 25-credit trial is documented on AutoEntry pricing and help pages.

No fabricated Harbor customer fact was found. The synthetic Northwind Paper test document is labeled as a pilot fixture.

### 9. Financial accuracy

**Labor math is correct. Purchase math is incomplete because firm prices and remaining spend are unknown.**

Checked figures:

- Weekly labor pool: `1 × 6 × 45 = $270`
- Annual labor capacity: `$270 × 52 = $14,040`
- 25% planning share: `$3,510` annual / `$292.50` monthly
- 40% planning share: `$5,616` annual / `$468` monthly
- 55% planning share: `$7,722` annual / `$643.50` monthly
- Hubdoc: `16 × $12 = $192`; `17 × $12 = $204`, which exceeds `$200` if every client is billed
- AutoEntry: 80 one-credit bills fit Silver at `$24`; 80 two-credit line-item bills need Gold at `$46`; Bronze at `$13` / 50 credits is undersized for 80 bills

The playbook labels `$270` and `$468` as capacity, not cash savings. It states that the 6-hour pool includes receipts and that the profile does not split bill time from receipt time. Payback stays blank because cash savings and setup cost are unknown. `$200` is treated as a ceiling. Current spend is unknown.

The 25/40/55 shares are planning scenarios, not measured Harbor results. The playbook says that.

Dext `$25.21` / `$302.50` billed annually for 250 documents and 5 users matches the US business pricing page checked in this review. The playbook correctly refuses to use that figure as a practice quote.

### 10. Customer effort eliminated

**Partial. Product search is reduced. Account work remains.**

Influzer has already separated the confirmed bill problem from unconfirmed email and filing work; compared native QuickBooks, Dext, AutoEntry, Hubdoc, and a manual control; eliminated agent, Zapier, n8n, ledger replacement, auto-publish, and Simple Start unpaid-bill publish; sized AutoEntry credits against 80 bills; labeled Dext `$25.21` as a business example; calculated capacity; and written account tests, exception cases, and stop rules.

The customer still must classify a real sample, record plans and client count, run the non-production test, confirm remaining budget, and obtain a Dext practice quote if native capture fails. Those are account actions. They are still required before any purchase.

A `$49` buyer would still spend bookkeeper time. The playbook reduces open-ended product search. It does not remove the pilot.

### 11. Value beyond a generic AI conversation

**Yes.**

A generic conversation can say “try OCR” or “look at Dext.” This playbook uses Harbor’s stack, volume, rate, budget, no-engineer constraint, and posting rule. It distinguishes unpaid bills from sales invoices and paid receipts. It tests native QuickBooks capture before a specialist. It sizes AutoEntry credits. It refuses to treat Dext’s business price as a firm quote. It gives click-paths, stop rules, and synthetic exception cases. It labels capacity separately from cash.

That is more specific than a generic AI answer. Specificity does not by itself make the packet worth `$49`.

### 12. Willingness to purchase at $49

**No, as this reviewer’s commercial judgment of the current packet.**

A practice lead could use the packet to start a this-week classification and native test. The same lead would still lack a priced specialist option, a tested unpaid-bill result, and a customer-deliverable packet. Previous Harbor reviews treated a useful brief as insufficient for a `$49` purchase. This playbook is a stronger brief and a stronger test plan. It is still an internal candidate.

This answer is not evidence of real customer willingness to pay.

### 13. Whether JSON, markdown, HTML, and PDF keep one decision

**Yes.**

| Decision | JSON | Markdown | HTML | PDF |
| --- | --- | --- | --- | --- |
| First action | Classify, time, record plans | Same | Same | Same |
| First baseline | Native QuickBooks bill upload | Same | Same | Same |
| Preferred product | `null` | Native is not the preferred vendor | Banner: preferred product none | Same banner |
| Specialist if native fails | Dext first to evaluate | Same | Same | Same |
| Priced alternative | AutoEntry | Same | Same | Same |
| Hubdoc | Conditional | Same | Same | Same |
| Status | `promising_conditional` | Promising conditional | Same | Same |
| Purchase | `purchase_authorized: false` | Do not buy or connect | Same | Same |
| Capacity | `$270` / `$468` | Same | Same | Same |
| Dext practice price | `null` | Unknown | Same | Same |
| Implementation-ready | `verified_ready: false` | Not implementation-ready | Same | Same |

HTML and PDF add an internal-QA banner and a workflow diagram. Those additions do not change the decision. PDF line wrap is presentation.

JSON `preferred_product` is `null`. The narrative names Dext as the preferred specialist to evaluate if native capture fails. Those statements agree: no product is preferred for purchase, and Dext is first in the specialist evaluation order.

### 14. Specific deficiencies that prevent commercial use

See the ranked defect list below. The commercial blockers are the internal-QA status, the untested account behavior, the unknown Dext practice price, and the remaining unknown facts that change product fit and budget.

### 15. Review type

**This is an independent model review.**

This reviewer did not author the playbook. This review is not a human bookkeeper review. This review is not real customer willingness to pay. No Harbor Ledger customer was interviewed. No bookkeeper ran the playbook. No live QuickBooks, Dext, AutoEntry, or Hubdoc account was tested by this reviewer.

## Official-page spot checks

Network access was available. Each required claim was checked on 20 Dec 2026.

| Claim | Result |
| --- | --- |
| QuickBooks bill upload page | Checked. `https://quickbooks.intuit.com/learn-support/en-us/help-article/pay-bills/enter-bills-record-bill-payments-quickbooks-online/L1e9Ce5J7_US_en_US` documents All apps → Expenses & Bills → Bills, Add bill → Upload from computer, PDF/JPEG/JPG/GIF/PNG, review, and entering an already-paid expense as an expense rather than a bill. |
| Dext Publish to Bill help page | Checked. `https://help.dext.com/en/articles/377056-how-to-publish-documents-from-dext-to-quickbooks-online` says Publish to = Bill creates a bill waiting to be paid. Simple Start cannot publish bills. Auto-publish can be enabled. |
| AutoEntry Simple Start limitation | Checked. `https://help.autoentry.com/en/articles/1635807-what-version-of-quickbooks-online-does-autoentry-work-with` says Simple Start invoices must be marked paid and published as an expense. |
| AutoEntry USD pricing | Checked. `https://www.autoentry.com/pricing` shows USD `$13`/50, `$24`/100, `$46`/200, `$103`/500, and a 25-credit trial. |
| Dext practice pricing dollar amount | Checked. `https://dext.com/us/partner/pricing` shows per client per month, 10-client minimum, and “From” with no core plan dollar amount. Add-on prices `$7/client` and `$7.5/client/month` are visible. |
| Hubdoc `$12` pricing | Checked. `https://www.hubdoc.com/pricing` shows `$12` USD per month. `https://www.hubdoc.com/partnerpromotion` shows advisor client accounts at USD `$12` per client per month. |

Additional pages checked because the playbook relies on them: QuickBooks receipt upload, QuickBooks email receipts and bills, Dext US business pricing (`$25.21` / `$302.50` / 250 documents / 5 users), AutoEntry publish help, AutoEntry accountants page, AutoEntry duplicate-check help, Hubdoc QuickBooks page, and Dext practice getting-started help for the 14-day trial.

## Remaining defects

### Critical

- The packet is an internal QA candidate. HTML and PDF banners say it is not a customer deliverable. JSON stores `customer_deliverable: false`. It cannot be sold at `$49` in this state.
- The playbook is not implementation-ready. No Harbor QuickBooks company, plan, or unpaid-bill result has been tested. JSON stores `verified_ready: false`.
- No product is approved for purchase, and the preferred specialist cannot be priced for this accounting firm. Dext practice core-plan dollars remain unknown. JSON stores `purchase_authorized: false` and `dext_practice.monthly_usd: null`.

### High

- Client count, QuickBooks plan on each client company, remaining software spend, and bill-versus-receipt mix remain unknown. Those facts change Simple Start eligibility, Hubdoc cost, AutoEntry credit size, and whether native receipt capture is even the right path.
- Native QuickBooks bill upload is documented and untested on Harbor files. Uploaded bills land in For review; Harbor still has to prove a person can review and save an unpaid bill.
- AutoEntry’s publish page documents QuickBooks publish steps and does not state that the result is an unpaid bill. The remaining gap is an account test.
- Hubdoc’s QuickBooks page says documents publish automatically. A human-hold setting has not been demonstrated. Harbor forbids automatic ledger posts.
- The customer still owns the decisive pilot work. A paid implementation playbook that returns classification, timing, plan recording, account testing, and a vendor quote is a verification assignment.

### Medium

- Dext partner pricing does publish add-on dollar amounts. The playbook’s “dollar amount absent” wording should be read as the core practice plan, not as every figure on the page.
- Intuit’s Enter bills page also describes emailing a bill. The playbook’s email note covers the Receipts forwarding path and correctly treats emailed unpaid-bill creation as unproven.
- Dext 14-day trial and AutoEntry 25-credit trial are used in the implementation steps and are absent from `evidence-ledger.json`.
- AutoEntry’s version page names Essentials and Plus. QuickBooks Online Advanced remains a separate confirmation, which the playbook already flags.
- Markdown, HTML, and PDF print internal repository paths in a customer-facing document.
- PDF comparison and test tables wrap heavily. Several test IDs split across lines.
- Workflow JSON stores labels and edges. It does not store actor, system, inputs, outputs, or evidence fields described in the golden workflow contract. This playbook is not a complete assessment; the missing fields still limit machine reuse.
- Gmail and Drive as the current intake path is a labeled reconstruction. The profile does not state how documents arrive.

### Low

- PDF page 1 is a banner and diagram before the title.
- HTML exception handling is a second SVG plus edge notes, rather than one connected diagram.
- Effort figures are planning estimates. The playbook labels them as such.
- The 25/40/55 capacity shares are planning assumptions. The playbook labels them as such.
- AutoEntry USD prices exclude VAT. Harbor is a US firm; tax treatment of the subscription is still unstated.
- Hubdoc `$12` is a published page reference, not a contract. The playbook labels it that way.

## What this review does not claim

This review does not claim owner acceptance, publishability, or that any buyer has agreed to pay `$49`. It does not claim human bookkeeper review. It does not claim real customer willingness to pay. It does not claim that native QuickBooks capture, Dext, AutoEntry, or Hubdoc will work in a Harbor Ledger account. It does not claim that Dext’s practice price is known. It does not assign or imply a complete-assessment 85/100 score. It does not compare this narrow playbook with a complete assessment 85/100 result as if the evaluations were the same. It does not claim that previous Phase 6R scores transfer to this packet. The HTML and PDF files remain marked internal QA. Human owner review is still required. No playbook is released.

## Commands and artifacts read

- Confirmed branch `cursor/phase-6s-playbook-2ae6` and commit `90fffe9`.
- Read the Phase 6S markdown, JSON, evidence ledger, and HTML in full.
- Extracted PDF text with `pdftotext -layout`. PDF is 11 pages.
- Read `services/assessmentEngine/fixtures.js` export `harbor`.
- Read the two previous commercial reviews and the golden START-HERE notes. Read the golden sample opening for the native-first contract only.
- Fetched the official pages named in the spot-check table, plus the supporting pages listed above.
