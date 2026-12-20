# Phase 6T independent commercial review — current automated Harbor Ledger supplier-bills playbook

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the automated Harbor playbook and did not edit product files. The files written for this review are this document and the preserved copy of the previous current review.

Scope: buyer-value review of the current automated single-opportunity playbook at `docs/assessment/phase-6t/harbor-ledger-supplier-bills/`. This is not a complete assessment review. Product files were not modified. No assessment was regenerated. Nothing was deployed, billed, or merged. The Harbor Ledger profile was treated as synthetic and was not rewritten. **Owner acceptance is not claimed.**

This evaluation uses `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md` and `docs/assessment/PLAYBOOK_CONTRACT.md`. It is not comparable to a complete Harbor assessment scored against the 85/100 release gate. No 85/100 complete-assessment score is assigned or implied.

The previous current review is preserved at `docs/assessment/phase-6t/PHASE_6T_COMMERCIAL_REVIEW_RUN2.md`. The earlier run-1 review remains at `docs/assessment/phase-6t/PHASE_6T_COMMERCIAL_REVIEW_RUN1.md`. Those packets and reviews are historical. This review scores the current packet only. Earlier scores are not reused.

Reviewed checkout: `cursor/phase-6t-playbooks-2ae6` at `4137516` (`Freeze the Harbor playbook reference and add automated playbook generation.`). Current packet timestamp in JSON: `2026-12-20T10:58:57.866Z`.

Customer facts used, without rewriting the profile: Harbor Ledger is a 15-person US accounting firm that prepares monthly books and tax-ready packages for small shops. Stack: QuickBooks Online, Gmail, and Google Drive. No engineer. One bookkeeper retypes supplier bills and client receipts into QuickBooks Online, about 6 hours a week at $45, about 80 bills a month. Human gate: a person posts the ledger. Forbidden: automatic ledger post, send, or refund. Budget: $200 a month. Horizon: 30 days. Goal: reduce retyping of supplier bills. Profile is synthetic.

Artifacts read in full:

- `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md`
- `docs/assessment/PLAYBOOK_CONTRACT.md`
- `docs/assessment/reference/harbor-supplier-bill-v1/REFERENCE_STANDARD.md`
- `docs/assessment/reference/harbor-supplier-bill-v1/Harbor-Ledger-Supplier-Bill-Playbook.md`
- `docs/assessment/phase-6t/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.md`
- `docs/assessment/phase-6t/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.json`
- `docs/assessment/phase-6t/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.html`
- PDF text from `pdftotext -layout docs/assessment/phase-6t/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.pdf -` (11 pages)
- Toolkit folder, including `index.html` and all six generated assets
- `docs/assessment/phase-6t/harbor-ledger-supplier-bills/evidence-ledger.json`
- `docs/assessment/phase-6t/harbor-ledger-supplier-bills/manifest.json`
- Customer profile: `services/assessmentEngine/fixtures.js` export `harbor`
- Frozen reference independent review: `docs/assessment/reference/harbor-supplier-bill-v1/reviews/PHASE_6S_REVISION_COMMERCIAL_REVIEW.md`

Official pages checked on 20 Dec 2026 for this review are listed in the evidence section. A retrieved page is documentation, not Harbor account proof.

## Verdict

| Question | Answer |
| --- | --- |
| Playbook quality score | **67 / 100** |
| Frozen reference playbook score | **84 / 100** |
| One decision across JSON, markdown, HTML, and PDF? | **Yes on the core decision. AutoEntry higher-tier sizing still disagrees inside the commercial section.** |
| Automatic commercial failures found? | **Yes** |
| Automatic-failure verdict | **Reject** |
| Useful as a blueprint component? | **Partial. Safer sequence, matching finance, published AutoEntry USD tiers now listed, and a go/no-go worksheet that now carries the 25% rule. Commercial application, Simple Start research, and implementation detail remain incomplete.** |
| Independently justifies the entire $49 blueprint price? | **Not required, and not claimed** |
| Commercial readiness | **Not claimed. Commercial release is not approved.** |
| Actual customer willingness to pay known? | **No** |
| Review type | Independent model review |

The current playbook keeps one core decision: keep QuickBooks Online, keep a person on every ledger write, start with an improved manual process, test native QuickBooks capture first in an isolated company, evaluate AutoEntry or Dext only if native capture fails, and buy nothing yet. JSON, markdown, HTML, and PDF keep that decision. Status is `promising_conditional`. `purchase_authorized` is false. `preferred_product` is null.

That core decision is safer than an unconditional product recommendation. The current packet now lists published AutoEntry Gold $46 / 200, Platinum $103 / 500, and Diamond $298 / 1,500 beside Bronze and Silver. The toolkit go/no-go worksheet now includes the playbook’s 25% handling-time rule and tells the reader to apply the playbook go rule. Those repairs raise usefulness.

The packet still sizes 160 two-credit bills as “above both shown US tiers” and still tells the reader to obtain a written quote if the required tier is unpublished in the supplied material. Gold is published in the same section and covers 160 credits. AutoEntry and Dext stay unordered. The Simple Start branch still says the supplied excerpts do not establish an exclusion that official AutoEntry and Dext pages do state. Hubdoc is not compared. The native QuickBooks click path is still unwritten. The Gold listing without Gold sizing, plus the Simple Start instruction, is avoidable research transferred to the customer. The AutoEntry applicability paragraph contradicts the published extracts in the same section. Those are automatic failures under the playbook quality standard.

This is an independent model review of a synthetic benchmark. It is not a human bookkeeper review. It is not real customer willingness to pay.

## Playbook quality scores

Scores follow the five dimensions in `PLAYBOOK_QUALITY_STANDARD.md`. Each dimension is out of 20. Scores are not inflated. A playbook score is not a complete-assessment score.

| Dimension | Score | Pass condition | Judgment |
| --- | ---: | --- | --- |
| Business relevance | 15 / 20 | Uses the confirmed problem, stack, constraints, budget, and posting rule. Does not invent customer facts. | JSON and the customer-facing packet use Harbor’s stack, 6-hour pool, $45 rate, 80-bill volume, no-engineer constraint, $200 ceiling, and human posting rule. Unknowns stay unknown. Deducted because facts are still rendered as schema keys such as `ledger_post` and `auto_post_ledger`, the opening restates a productized draft-and-post title, the executive summary does not lead with the confirmed workload, and the profile business model is omitted. |
| Decision usefulness | 14 / 20 | Names a preferred strategy, alternatives, stop rules, and conditional branches. | A first action, native-first test, specialist alternatives, stop rules, and five conditional branches are present. Deducted because AutoEntry and Dext stay unordered, the Simple Start branch says the supplied excerpts do not establish an exclusion that official pages do state, Hubdoc is absent, the specialist path is extract-and-retype without a first specialist, and there is no decision diagram. |
| Evidence quality | 14 / 20 | Material claims trace to official sources or labeled assumptions. Published prices, applicable plans, and customer quotes stay distinct. | Documentation is labeled as documentation. Bronze $13 / 50, Silver $24 / 100, Gold $46 / 200, Platinum $103 / 500, Diamond $298 / 1,500, the 1-credit / 2-credit rule, Dext $25.21 as a business figure, and the Dext 10-client minimum are now on the customer-facing pages. Deducted because the AutoEntry applicability paragraph still treats higher tiers as unpublished, the customer evidence list is URLs without claim mapping, Simple Start, Dext Publish to Bill, AutoEntry trial no-card terms, AutoEntry unlimited clients, and Hubdoc pages were not recovered, Plus $140 remains unassigned, and several stored excerpts remain page chrome. |
| Implementation actionability | 13 / 20 | A bookkeeper can start the next action with checklists, tests, and worksheets. Unverified click paths have a validation procedure. | The bookkeeper can start the intake log, classify documents, and run T1–T8 with labeled synthetic files. The measurement CSV matches the playbook log columns. The go/no-go worksheet now includes the 25% rule and the playbook go rule. Deducted because no native click path is written, the configuration checklist dumps JSON tasks and names no product setting, the demo questionnaire and quote request stay generic, the customer-facing workflow omits node detail, T1–T8 omit JSON scenario text, and synthetic files are HTML. |
| Customer effort eliminated | 11 / 20 | Research, comparison, pricing conditions, and pilot design are already done. Remaining work is account-specific, not open-ended search. | Pilot tests, synthetic documents, Bronze and Silver sizing, listed Gold and Platinum prices, and a Dext practice-quote requirement are present. Deducted because the applicability paragraph still asks for a written quote if the required tier is unpublished, Simple Start published blocks are not recovered, Hubdoc is not compared, specialists are unordered, AutoEntry unlimited-client coverage is not recovered, and the native menu path is left for the customer to find. |

Arithmetic:

- 15 + 14 = 29
- 29 + 14 = 43
- 43 + 13 = 56
- 56 + 11 = **67**

**Playbook quality total: 67 / 100.**

This 67 is a playbook quality score only. It does not authorize complete-assessment release. It is not an 85/100 result. The complete-assessment gate remains `node scripts/verify-assessment-release.js` at 85/100. The frozen reference score of 84/100 is also a playbook score and is not comparable to that gate.

## Five value distinctions required by this review

### 1. Value of this playbook as a component of the complete $49 blueprint

Partial.

As one opportunity chapter, the packet can tell a practice lead to keep QuickBooks Online, keep a person on every ledger write, classify unpaid bills away from sales invoices and paid receipts, start a timing log, and test native capture before any specialist. Finance uses the eligible workload and labels capacity as capacity. Confirmed hours, rate, and volume appear on the customer-facing pages. AutoEntry Bronze, Silver, Gold, Platinum, and Diamond are listed as published page references. Those are usable blueprint ingredients.

The chapter is not yet at the reference standard for a blueprint component. A complete $49 blueprint still has to cover the rest of Harbor’s confirmed work. This packet covers only supplier-bill retyping. Inside that narrow scope, the customer-facing chapter still leaves AutoEntry Gold unused in the 160-credit sizing, Simple Start blocks, Hubdoc, click paths, and specialist order unfinished. Whether the complete blueprint is worth $49 remains unvalidated. This playbook is not required to carry the entire $49 price by itself, and this review does not claim that it does.

### 2. Potential standalone commercial value

Standalone value is limited.

A bookkeeper can start the log and a synthetic isolated test this week. That is more than a one-line “try OCR” answer. Standalone value stops early. No product is approved for purchase. AutoEntry’s published USD table is now listed, but the same section still tells the reader that 160 two-credit bills sit above both shown US tiers. Dext’s practice price is unpublished, which is expected. Native, AutoEntry, and Dext behavior in a Harbor company is untested. Cash savings are unknown. A buyer who received the PDF would see toolkit filenames and a toolkit instruction, then still have to reconcile contradictory AutoEntry sizing and finish published Simple Start research the packet left incomplete.

This reviewer would not treat the packet as a finished standalone consulting deliverable. Influzer does not sell completed consulting, live account configuration, a negotiated vendor contract, or guaranteed production implementation. Standalone willingness to pay is unknown.

### 3. Product research completed on the customer’s behalf

Influzer completed part of the research that can be done without Harbor account access:

- Kept the opportunity on unpaid supplier bills and held sales invoices and paid receipts off the bill path.
- Named native QuickBooks capture as the first account test.
- Named AutoEntry and Dext as conditional specialists, not purchase recommendations.
- Extracted AutoEntry Bronze $13 / 50 credits, Silver $24 / 100 credits, Gold $46 / 200 credits, Platinum $103 / 500 credits, and Diamond $298 / 1,500 credits.
- Recorded the 25-credit trial and the 1-credit / 2-credit line-item rule.
- Sized 80 header-only bills to Silver and 80 two-credit bills to 160 credits.
- Recorded Dext’s $25.21 US business figure as not a practice price.
- Recorded a Dext 10-client practice minimum and required a written practice quote.
- Distinguished published figures from customer quotes in the commercial rules.
- Wrote clarification questions, labeled unknowns, synthetic documents, a test suite, and a stop rule.
- Split mixed labor from eligible bill capacity and labeled cash as unknown.
- Deprioritized CorpusIQ, Zapier, n8n, Receiptor MCP, Receipt Extraction, Xero migration, and a developer install for this no-engineer pilot.

That research is incomplete. The AutoEntry applicability paragraph still says 160 credits sit above both shown US tiers and asks for a written quote if the required tier is unpublished. Gold covers 160 credits and is listed in the same section. Official AutoEntry pages state that Simple Start cannot publish unpaid invoices, that a trial includes 25 credits with no card and a three-month expiry, and that accountant plans include unlimited clients. The official Dext QuickBooks help page states that Publish to Bill creates a bill waiting to be paid and that Simple Start hides Bill. Hubdoc publishes $12 a month and $12 per advisor client, and its QuickBooks page says documents publish automatically. Those pages were available to this review. Simple Start, Dext Publish to Bill, AutoEntry unlimited clients, AutoEntry trial no-card terms, and Hubdoc were not recovered into the current packet.

A retrieved page is documentation. It is not Harbor account proof. The playbook says that.

### 4. Remaining unavoidable customer-specific actions

These actions need Harbor access or Harbor answers. They are not open-ended product search:

- Classify a real sample into unpaid supplier bills, sales invoices, and paid receipts.
- Time unpaid-bill work separately from receipts.
- Record each client company’s QuickBooks Online plan, client count, bill-versus-receipt split, line-item need, and current software spend, or mark those answers unknown.
- Name a non-production company or an approved test file.
- Run the supervised native test, and a specialist trial only if native capture fails.
- Obtain a written Dext practice quote if native capture fails and Dext remains in play.
- Decide go, no-go, or hold. Buy nothing while remaining budget or a required quote is unknown.

A supervised pilot is expected. A vendor sales quote is expected where the public page has no core practice price. Missing live account configuration, a supervised pilot, a Dext quote, a conditional recommendation, and internal QA markings are not automatic failures.

The packet also assigns avoidable work. After listing Gold $46 / 200, it still says 160 two-credit bills sit above both shown US tiers and to obtain a written quote if the required tier is unpublished in the supplied material. The Simple Start branch asks the firm to verify the Bill action because the supplied excerpts do not establish an exclusion. Official AutoEntry and Dext pages already state the unpaid-bill publish blocks. An account test remains necessary. The published restriction itself is not Harbor account research.

### 5. Actual customer willingness to pay

**Unknown.**

No Harbor Ledger customer was asked to pay $49. No bookkeeper ran this playbook. No live QuickBooks, AutoEntry, or Dext account was tested by this reviewer. This reviewer’s commercial judgment is not a substitute for a real purchase decision.

## Comparison with the frozen reference

The reference is an evaluation standard, not a wording template. This review does not require identical sentences or the Harbor Dext-first specialist order. It does require the automated plan to be at least as useful.

| Check | Frozen reference | Current automated packet |
| --- | --- | --- |
| One opportunity | Harbor supplier bills | Harbor supplier bills |
| Ledger | Keep QuickBooks Online | Keep QuickBooks Online |
| Human post | Required | Required |
| Document types | Bills, sales invoices, and paid expenses stay distinct | Same distinction |
| First software test | Native QuickBooks bill upload | Native QuickBooks capture in an isolated company |
| Specialist order if native fails | Dext first, then AutoEntry | AutoEntry and Dext unordered |
| Specialist write path | Reviewed publish, auto-publish off | Prefer non-posting extraction and manual QuickBooks save |
| Purchase | Not authorized | Not authorized |
| Status | promising conditional | `promising_conditional` |
| Combined weekly labor | $270 | $270 |
| Base recoverable bill capacity | $280.80 | $280.80 |
| Capacity vs cash | Capacity, not cash | Capacity, not cash |
| Clarification answers | Unknown | Unknown |
| Synthetic profile answers invented | No | No |
| Simple Start unpaid-bill branches | Present, using official pages | Present as an account test; packet says excerpts do not establish an exclusion |
| AutoEntry credit table sized to 80 bills | Full published USD table, Gold used for 160 credits | USD tiers now listed; applicability still sizes 160 above Bronze and Silver only |
| Hubdoc later comparison | Present, held for automatic-publish language | Absent |
| Native click path | Present, with a stop rule if menus differ | Absent; validation tests remain |
| Customer-facing workload facts | 6 hours, $45, 80 bills | Present in section 3; omitted from the executive summary |

The native-first baseline is useful and matches the reference quality that native capture is the first test, not a purchase recommendation. The non-posting specialist path is a coherent safety choice under Harbor’s posting rule. It is less useful as an implementation plan because the bookkeeper still copies extracted fields by hand, the packet does not say which specialist to try first, and the AutoEntry applicability paragraph does not use the Gold tier the same section now lists.

The automated plan is therefore less useful than the reference on decision usefulness, evidence application, implementation detail, and customer effort. Identical Dext-first wording is not required. A usable specialist order, a complete published commercial comparison that is actually applied, and Harbor-specific branches that use official pages are required for a high score.

## Harbor unknowns

**Harbor unknowns were not invented.**

Confirmed facts in JSON match `fixtures.js` export `harbor`: 15 people, US, accounting, QuickBooks Online / Gmail / Google Drive, no engineer, one bookkeeper, 6 hours a week at $45, about 80 bills a month, human ledger post, forbidden automatic post/send/refund, $200 monthly budget, 30-day horizon, goal to reduce retyping of supplier bills.

The customer-facing confirmed-facts list includes hours, rate, volume, and `human_gate`, along with company, people, region, stack, no engineer, budget, horizon, the retyping statement, and forbidden actions. Finance shows $270, which is consistent with 1 × 6 × $45. The executive summary still does not restate those workload inputs.

Unknowns retained:

- QuickBooks Online edition and capture behavior in the intended company
- Client and seat count
- Bill-versus-receipt split of the 6 hours
- Line-item need
- Current software spend and remaining budget
- Intake location by client
- Client-data handling or residency requirements

JSON clarification answers are all `null`. The quotation request leaves the five questions unanswered. Synthetic Northwind Paper, Client A, Client B, and Office Supply documents are labeled synthetic.

The profile business model, monthly books and tax-ready packages for small shops, is not restated. That omission is minor. Schema-key rendering of the human gate and forbidden actions is a presentation defect. It does not invent facts.

## Finance

**Labor math is correct. Cash savings remain unknown. $200 is treated as the new-software ceiling. AutoEntry 160-credit sizing is incomplete relative to the Gold tier listed in the same section.**

Independent recomputation:

| Figure | Packet | Recalculation | Result |
| --- | --- | --- | --- |
| Weekly combined pool | $270 | 1 × 6 × $45 = $270 | Match. Inputs are in JSON, the profile, and customer-facing section 3. |
| Annual combined capacity | $14,040 in JSON | $270 × 52 = $14,040 | Match in JSON. Omitted from markdown, HTML, and PDF. |
| Combined 25% / 40% / 55% monthly | $292.50 / $468 / $643.50 in JSON | $14,040 × share / 12 | Match in JSON. Omitted from the customer-facing finance section. |
| Eligible 40% / 60% / 80% weekly | $108 / $162 / $216 in JSON | $270 × share | Match in JSON. Customer-facing table shows shares, not weekly eligible dollars. |
| Conservative recoverable | $117 monthly / $1,404 annual | $270 × 0.40 × 0.25 = $27 weekly; × 52 / 12 | Match. Annual figure is in JSON. |
| Base recoverable | $280.80 monthly / $3,369.60 annual | $270 × 0.60 × 0.40 = $64.80 weekly; × 52 / 12 | Match. Annual figure is in JSON. |
| Optimistic recoverable | $514.80 monthly / $6,177.60 annual | $270 × 0.80 × 0.55 = $118.80 weekly; × 52 / 12 | Match. Annual figure is in JSON. |
| AutoEntry header-only 80 bills | 80 credits, within Silver, not Bronze | 80 × 1 = 80; Bronze 50; Silver 100 | Match |
| AutoEntry line-item 80 bills | 160 credits, “above both shown US tiers” | 80 × 2 = 160; Silver 100; Gold 200 | Credit count matches. Gold covers 160 and is listed in the same section. The “above both shown US tiers” statement ignores that listed Gold tier. |
| AutoEntry 25-credit trial | Up to 25 one-credit or 12 two-credit invoices | 25 / 1 = 25; 25 / 2 = 12 remainder 1 | Match |

Required finance checks:

- Combined $270 versus eligible bill capacity: the packet states that the hours cover more than this opportunity and that eligible shares are planning assumptions. It does not show the reference warning that $468 is combined-pool value, because $468 is omitted from the customer-facing finance section.
- Base recoverable $280.80: arithmetic is correct. It uses labeled 60% eligible and 40% recovery shares. It is capacity, not cash.
- Cash versus capacity: cash savings and payback stay unknown. The packet says capacity is not cash.
- $200 as new-software ceiling: stated. Current spend is unknown, so remaining budget is unknown.

No incorrect labor-capacity calculation was found. The incomplete AutoEntry tier application is an evidence, contradiction, and effort defect. It is not a labor-math error.

The pairing of 40/60/80 eligible shares with 25/40/55 recovery shares is a planning construction. It is labeled. It is not a calculation error.

## Official-page spot checks

Network access was available. Pages were checked on 20 Dec 2026 for this review.

| Claim | Result |
| --- | --- |
| QuickBooks bill upload | Checked. Enter-bills page documents All apps → Expenses & Bills → Bills, Add bill → Upload from computer, PDF/JPEG/JPG/GIF/PNG, review, For review for uploaded bills, and entering an already-paid expense as an expense rather than a bill. The current packet cites this page and does not write the click path. |
| AutoEntry USD pricing | Checked. Bronze $13 / 50, Silver $24 / 100, Gold $46 / 200, Platinum $103 / 500, Diamond $298 / 1,500, excl. VAT. Trial includes 25 free credits. The packet now lists those USD tiers as published page references. The AutoEntry applicability paragraph still sizes 160 credits against Bronze and Silver only. |
| AutoEntry Simple Start | Checked. Simple Start invoices cannot be published unless marked paid and published as an expense. Essentials and Plus have full integration. The current packet does not recover this page. |
| AutoEntry trial | Checked. 25 credits, no card, three-month expiry, 1 credit per invoice/bill/receipt, 2 with line items. The packet records 25 trial credits. It does not record no-card or three-month expiry. |
| AutoEntry accountants | Checked. Page publishes unlimited clients, users, and cloud storage. Not recovered into the packet. |
| AutoEntry publish / download | Checked. Review then Publish. Without integration, Approve and download extracted data. Auto-publish can be enabled. The packet correctly notes the download route and correctly leaves the QuickBooks unpaid-bill result unproven. |
| Dext practice pricing | Checked. Essentials and Advanced shown as “From”, per client, 10-client minimum, no core dollar amount. Add-on prices visible. 14-day trial stated. The packet correctly requires a practice quote and correctly refuses to treat $25.21 as the firm price. |
| Dext business pricing | Checked. $25.21 per month or $302.50 billed annually, 250 documents, 5 users. Free trial offered. The packet labels this as not a practice price. |
| Dext Publish to Bill | Checked. Publish to = Bill creates a bill waiting to be paid. Simple Start hides Bill. Auto-publish can be enabled. The current packet cites a Dext integration marketing page and does not establish unpaid-bill publish. |
| Hubdoc $12 | Checked. Standalone $12 USD per month after a 30-day trial. |
| Hubdoc partner | Checked. Client accounts USD $12 per client per month. |
| Hubdoc QuickBooks | Checked. Page says publish receipts and bills to QuickBooks Online automatically. The current packet does not compare Hubdoc. |
| QuickBooks Plus $140 | Checked. The current pricing page labels Plus at $140 regular / $70 promotional. The stored excerpt also contains Plus $140. The packet still says $140 cannot be assigned. |
| QuickBooks Simple Start bills | Community and secondary pages say Simple Start lacks the Bills feature. This review did not treat those community pages as official Intuit proof. The official AutoEntry and Dext pages already state the specialist unpaid-bill blocks. |
| Intuit Accountant Suite multi-file | This review’s fetch lists “Access multiple files at once” as a feature and does not show a coming-soon label next to that feature. The page also carries a general coming-soon disclaimer. The packet’s unresolved item says the retrieved page labeled multi-file access as coming soon. Asking Harbor to confirm current account behavior remains appropriate. |

No fabricated Harbor customer fact was found. The $13, $24, $46, $103, $298, $25.21, $38, $85, and $140 figures appear on the cited pages. The defect is incomplete application of listed AutoEntry higher tiers, incomplete comparison, and assignment of published Simple Start research to the customer.

## Answers to the commercial questions

### Business relevance

Moderate to good, within the confirmed opportunity. JSON and the customer-facing packet use the Harbor stack, workload, rate, volume, budget, no-engineer constraint, and posting rule. They do not invent client count, plan, spend, or workload split. Schema keys and a productized opening still make the confirmed problem harder to read than the reference.

### Decision usefulness

Partial. The first action today is specific: start the supplier-bill-only intake and timing log, and have the account owner check plan, permissions, and a non-production company. Native capture is the first baseline. Purchase is refused. Stop rules cover unapproved writes, wrong company or type, and missing isolation.

Confidence is high in the control decision. Confidence is low in any product purchase, which is appropriate. Confidence is also low in the specialist path, because AutoEntry and Dext are unordered, published Simple Start blocks are unstated, and the preferred specialist method is extract-and-retype. The conditional branches now change some actions. They still do not give a specialist order or a published Simple Start consequence. JSON `recommendation_status` is `promising_conditional`. That matches the evidence.

### Evidence quality

Cautious, and incomplete. Documentation is labeled as documentation. Published prices, applicable plans, and the missing Dext practice quote stay distinct. Gold, Platinum, and Diamond are now listed. Remaining evidence gaps include AutoEntry Simple Start, Dext unpaid-bill publish, Hubdoc automatic publish, native unpaid-bill behavior on Harbor files, and the unpublished Dext core practice price. Several of those gaps were avoidable without Harbor account access. The AutoEntry applicability paragraph still describes higher tiers as unpublished after those tiers are listed.

### Implementation actionability

A bookkeeper with no engineer can start the log, classify documents, and run labeled synthetic tests. Unverified native behavior has a validation procedure: T1–T8 and the unpaid-bill account test. The packet still does not configure a live account. That is outside the product Influzer sells.

The bookkeeper cannot follow a documented QuickBooks upload path from this packet. The configuration checklist does not name auto-publish, plan, or review settings. The measurement worksheet columns match the playbook log fields. The go/no-go worksheet now includes the 25% handling-time rule.

### Customer effort eliminated

Partial for pilot design and partial for AutoEntry published USD listing. Weak for applying that listing, Simple Start research, Hubdoc, specialist order, and native menus. The customer is no longer asked to invent test documents, a first safety sequence, or the Bronze and Silver credit counts. The customer is still asked to treat listed higher tiers as a quote problem if they follow the applicability paragraph, to discover Simple Start blocks the official pages already state, to compare AutoEntry and Dext without an order, and to find the native upload menus.

### Safety of the workflow

The proposed workflow keeps a person on every ledger write, holds sales invoices and paid receipts off the bill path, leaves automatic forwarding and unattended publishing off, and forbids automatic post, send, or refund. The specialist path prefers no write-enabled ledger connection. Unexpected writes stop the run. No automatic post, send, or refund is recommended.

### Automatic-failure screen

| Reject condition | Found? |
| --- | --- |
| Fabricated claims | No fabricated Harbor fact or invented account result found. |
| Unsupported unconditional recommendations | No. Recommendation remains conditional. Purchase is not authorized. |
| Incorrect financial calculations | No incorrect labor-capacity math. AutoEntry 160-credit count is correct. The “above both shown US tiers” statement is incomplete because Gold is listed in the same section. |
| Unsafe workflow designs | No. |
| Contradictory advice | **Yes.** Section 6 lists AutoEntry Gold $46 / 200 as a published page reference. The same section says 80 two-credit bills use 160 credits, above both shown US tiers, and to obtain a written quote if the required tier is unpublished in the supplied material. |
| Generic implementation guidance | Present in the toolkit questionnaires. The core workflow remains Harbor- and QuickBooks-specific. |
| Avoidable research work transferred to the customer | **Yes.** The Simple Start branch says the supplied excerpts do not establish an exclusion. Official AutoEntry and Dext pages state unpaid-bill publish blocks. The AutoEntry applicability paragraph still asks for a written quote for a required tier that the same section lists as published Gold. |

Not treated as automatic failures: no live account configured; supervised pilot required; Dext quote required; recommendation conditional; internal QA markings present in the footer, off the opening.

**Automatic-failure verdict: Reject.** The reject conditions present in this packet are contradictory AutoEntry commercial advice, and avoidable research work transferred to the customer.

## Remaining defects

### Critical

- Commercial information lists AutoEntry Gold $46 / 200, then sizes 160 two-credit bills as above both shown US tiers and tells the reader to obtain a written quote if the required tier is unpublished in the supplied material. Gold covers 160 credits. This is contradictory advice and avoidable research transferred to the customer.
- The Simple Start branch says the supplied excerpts do not establish an exclusion. Official AutoEntry and Dext pages state unpaid-bill publish blocks. The packet asks the firm to verify the Bill action without first stating those published restrictions.

### High

- AutoEntry and Dext remain unordered if native capture fails. The packet does not say which specialist to try first or what published condition would change that order.
- Hubdoc is not compared. A Harbor buyer can still meet Hubdoc’s $12 price and automatic-publish language without help from this packet.
- No native QuickBooks click path is written. The validation tests exist. The official menu path does not.
- The customer-facing evidence ledger lists URLs without the claim each URL supports. JSON stores `supports` text that markdown, HTML, and PDF omit.
- AutoEntry unlimited clients, trial no-card terms, and three-month trial expiry are published and not recovered.
- Dext Publish to Bill and the Simple Start Bill-hide rule are published on the official Dext QuickBooks help page and not recovered.

### Medium

- Confirmed facts, hypotheses, capability requirements, configuration, approval, go/no-go, and measurement are still rendered as schema dumps.
- The configuration checklist dumps the six JSON checklist objects and names no product setting.
- The product demonstration questionnaire asks about a “wrong document, ticket, or record type” and does not name unpaid bills, Simple Start, or QuickBooks publish.
- The quotation request is generic and pastes the five unanswered questions into the vendor email.
- Customer-facing T1–T8 show pass criteria and omit the JSON scenario text.
- Synthetic documents are HTML. The native upload path accepts PDF, JPEG, JPG, GIF, or PNG, so the bookkeeper still has to convert them. `SYN-BAD-001` includes a print-or-save instruction.
- JSON stores combined $468 capacity and annual recoverable figures. The customer-facing finance section omits them.
- `implementation_ready` is true in JSON. The customer-facing status is `promising_conditional`. The contract allows implementation-ready to mean the next action can start. The customer packet does not explain that distinction.
- QuickBooks commercial information still cannot assign $140. Plus $140 is labeled on the current pricing page and in the stored excerpt. That figure does not decide the capture test.
- Follow-up retrieval stored community, Desktop pay-bills, experts, and inventory-bill pages as recommendation-suitable. Those pages are not used as capability proof in the playbook body.
- AutoEntry USD prices exclude VAT. Harbor is a US firm. Tax treatment of the subscription is unstated.
- The unresolved multi-file item cites a coming-soon label that is not attached to the multi-file feature on the live Accountant Suite page. Account confirmation remains appropriate.
- Markdown and PDF tell the reader to open the toolkit. HTML includes the toolkit index link. The PDF toolkit line is not a working file link.
- The go/no-go worksheet concatenates the four playbook go conditions into one table row.
- The customer-effort claim says published plan prices were extracted so the firm need not look up the same tables. Hubdoc and Simple Start tables were not extracted.

### Low

- Internal release markings remain in the HTML and PDF footer. They are off the opening. They are release controls.
- Eligible-workload and recovery shares are planning assumptions. The packet labels them as such.
- Dext $25.21 is labeled as not a practice price. That labeling is correct.
- Measurement worksheet rows are blank templates. That is usable.
- HTML and PDF are readable. They are thinner than the reference layout and do not include a decision diagram.
- Manifest `cost_usd` is 0.3036 and matches the recorded successful generation cost.
- The go/no-go worksheet now includes the 25% rule. Residual wording still says Go only if every expected result holds, including T8.

## What this review does not claim

This review does not claim owner acceptance, publishability, or that any buyer has agreed to pay $49. It does not claim human bookkeeper review. It does not claim real customer willingness to pay. It does not claim that native QuickBooks capture, AutoEntry, or Dext will work in a Harbor Ledger account. It does not claim that Dext’s practice price is known. It does not assign or imply a complete-assessment 85/100 score. It does not treat the 67/100 playbook quality score as comparable to the complete-assessment gate. It does not treat the frozen reference 84/100 score as comparable to that gate. It does not reuse earlier automated-packet scores. It does not claim that remaining account tests, a supervised pilot, or a Dext quote are product defects. It does not claim commercial readiness. It does not claim that this playbook independently justifies the entire $49 blueprint price. Commercial release is not approved. Human expert review is still required. Willingness to pay remains unknown. No playbook is released.

## Commands and artifacts read

- Confirmed branch `cursor/phase-6t-playbooks-2ae6` and commit `4137516`.
- Copied the previous current review to `docs/assessment/phase-6t/PHASE_6T_COMMERCIAL_REVIEW_RUN2.md`.
- Read the quality standard, playbook contract, frozen reference standard, frozen reference playbook, current markdown, JSON, HTML, evidence ledger, manifest, and toolkit.
- Extracted PDF text with `pdftotext -layout`. PDF is 11 pages.
- Read `services/assessmentEngine/fixtures.js` export `harbor`.
- Recomputed finance figures independently.
- Fetched the official pages named in the spot-check table.
- Wrote this review to `docs/assessment/PHASE_6T_COMMERCIAL_REVIEW.md`. No product file was modified.
