# Phase 6T independent commercial review — automated Harbor Ledger supplier-bills playbook

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the automated Harbor playbook and did not edit product files. The only file written for this review is this document.

Scope: buyer-value review of one automated single-opportunity playbook. This is not a complete assessment review. Product files were not modified. No assessment was regenerated. Nothing was deployed, billed, or merged. The Harbor Ledger profile was treated as synthetic and was not rewritten. **Owner acceptance is not claimed.**

This evaluation uses `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md` and `docs/assessment/PLAYBOOK_CONTRACT.md`. It is not comparable to a complete Harbor assessment scored against the 85/100 release gate. No 85/100 complete-assessment score is assigned or implied.

Reviewed checkout: `cursor/phase-6t-playbooks-2ae6` at `4137516` (`Freeze the Harbor playbook reference and add automated playbook generation.`).

Customer facts used, without rewriting the profile: Harbor Ledger is a 15-person US accounting firm that prepares monthly books and tax-ready packages for small shops. Stack: QuickBooks Online, Gmail, and Google Drive. No engineer. One bookkeeper retypes supplier bills and client receipts into QuickBooks Online, about 6 hours a week at $45, about 80 bills a month. Human gate: a person posts the ledger. Forbidden: automatic ledger post, send, or refund. Budget: $200 a month. Horizon: 30 days. Goal: reduce retyping of supplier bills. Profile is synthetic.

Artifacts read in full:

- `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md`
- `docs/assessment/PLAYBOOK_CONTRACT.md`
- `docs/assessment/reference/harbor-supplier-bill-v1/REFERENCE_STANDARD.md`
- `docs/assessment/reference/harbor-supplier-bill-v1/Harbor-Ledger-Supplier-Bill-Playbook.md`
- `docs/assessment/phase-6t/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.md`
- `docs/assessment/phase-6t/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.json`
- `docs/assessment/phase-6t/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.html`
- PDF text from `pdftotext -layout docs/assessment/phase-6t/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.pdf -` (10 pages)
- Toolkit folder, including `index.html` and all six generated assets
- `docs/assessment/phase-6t/harbor-ledger-supplier-bills/evidence-ledger.json`
- `docs/assessment/phase-6t/harbor-ledger-supplier-bills/manifest.json`
- `docs/assessment/PHASE_6T_COMPARISON.md`
- Customer profile: `services/assessmentEngine/fixtures.js` export `harbor`
- Frozen reference independent review: `docs/assessment/reference/harbor-supplier-bill-v1/reviews/PHASE_6S_REVISION_COMMERCIAL_REVIEW.md`

Official pages checked on 20 Dec 2026 for this review are listed in the evidence section. A retrieved page is documentation, not Harbor account proof.

## Verdict

| Question | Answer |
| --- | --- |
| Playbook quality score | **58 / 100** |
| Frozen reference playbook score | **84 / 100** |
| One decision across JSON, markdown, HTML, and PDF? | **Mostly yes, with omitted JSON go/no-go rules in the customer-facing packet** |
| Automatic commercial failures found? | **Yes** |
| Automatic-failure verdict | **Reject** |
| Useful as a blueprint component? | **Partially. Safe sequence and matching finance. Commercial research and implementation detail are incomplete.** |
| Independently justifies the entire $49 blueprint price? | **Not required, and not claimed** |
| Commercial readiness | **Not claimed. Commercial release is not approved.** |
| Actual customer willingness to pay known? | **No** |
| Review type | Independent model review |

The automated playbook keeps one core decision: keep QuickBooks Online, keep a person on every ledger write, start with an improved manual register, test native QuickBooks capture first in a non-production file, keep AutoEntry and Dext as conditional specialists, and buy nothing yet. JSON, markdown, HTML, and PDF keep that decision. Status is `promising_conditional`. `purchase_authorized` is false. `preferred_product` is null.

That core decision is safer than an unconditional product recommendation. It is also thinner than the frozen reference. The customer-facing packet omits confirmed workload facts that JSON stores, leaves AutoEntry and Dext unordered, does not write Simple Start or client-count branches, does not size published AutoEntry credits, and asks the customer to finish published credit and overage research. Those gaps reduce usefulness. The transferred AutoEntry research is an automatic failure under the playbook quality standard.

This is an independent model review of a synthetic benchmark. It is not a human bookkeeper review. It is not real customer willingness to pay.

## Playbook quality scores

Scores follow the five dimensions in `PLAYBOOK_QUALITY_STANDARD.md`. Each dimension is out of 20. Scores are not inflated. A playbook score is not a complete-assessment score.

| Dimension | Score | Pass condition | Judgment |
| --- | ---: | --- | --- |
| Business relevance | 14 / 20 | Uses the confirmed problem, stack, constraints, budget, and posting rule. Does not invent customer facts. | JSON uses Harbor’s stack, 6-hour pool, $45 rate, 80-bill volume, no-engineer constraint, $200 ceiling, and human posting rule. Unknowns stay unknown. Deducted because markdown, HTML, and PDF dump schema keys and omit 6 hours, $45, 80 bills, and the human-gate field. The opening restates a productized draft-and-post title rather than the confirmed retyping problem. |
| Decision usefulness | 12 / 20 | Names a preferred strategy, alternatives, stop rules, and conditional branches. | A first action, native-first test, specialist alternatives, and stop rules are present. Deducted because AutoEntry and Dext stay unordered, the five branches only restate that unknowns remain unknown, Simple Start and client-count paths are missing, Hubdoc is absent, and markdown/HTML/PDF omit the JSON go/no-go rules. The automated specialist path is less useful than the reference sequence. |
| Evidence quality | 11 / 20 | Material claims trace to official sources or labeled assumptions. Published prices, applicable plans, and customer quotes stay distinct. | The packet labels documentation as documentation, keeps $25.21 from becoming a practice quote, and does not invent Harbor facts. Deducted because the customer evidence list is URLs without claim mapping, recovered excerpts are mostly page chrome, AutoEntry’s published credit table was not extracted, and Dext Publish to Bill, AutoEntry Simple Start, AutoEntry trial, AutoEntry accountants, and Hubdoc pages were not recovered. |
| Implementation actionability | 12 / 20 | A bookkeeper can start the next action with checklists, tests, and worksheets. Unverified click paths have a validation procedure. | The bookkeeper can start a register, classify documents, and run T1–T7 with labeled synthetic files. Deducted because no native click path is written, the configuration checklist repeats the five high-level steps, the measurement CSV does not match the playbook log fields, the demo questionnaire and quote request are generic, and the customer-facing workflow is a schema dump. |
| Customer effort eliminated | 9 / 20 | Research, comparison, pricing conditions, and pilot design are already done. Remaining work is account-specific, not open-ended search. | Pilot tests, synthetic documents, and a stop rule are present. Deducted because published AutoEntry credit, overage, and client-coverage research is assigned to the customer, AutoEntry is not sized against 80 bills, Hubdoc is not compared, and section 13 lists files without stating what research was already completed. |

Arithmetic:

- 14 + 12 = 26
- 26 + 11 = 37
- 37 + 12 = 49
- 49 + 9 = **58**

**Playbook quality total: 58 / 100.**

This 58 is a playbook quality score only. It does not authorize complete-assessment release. It is not an 85/100 result. The complete-assessment gate remains `node scripts/verify-assessment-release.js` at 85/100. The frozen reference score of 84/100 is also a playbook score and is not comparable to that gate.

## Five value distinctions required by this review

### 1. Value of this playbook as a component of the complete $49 blueprint

Partial.

As one opportunity chapter, the packet can tell a practice lead to keep QuickBooks Online, keep a person on every ledger write, classify unpaid bills away from sales invoices and paid receipts, start a register, and test native capture before any specialist. Finance uses the eligible workload and labels capacity as capacity. Those are usable blueprint ingredients.

The chapter is not yet at the reference standard for a blueprint component. A complete $49 blueprint still has to cover the rest of Harbor’s confirmed work. This packet covers only supplier-bill retyping. Inside that narrow scope, the customer-facing chapter still leaves published specialist pricing, plan blocks, click paths, and specialist order unfinished. Whether the complete blueprint is worth $49 remains unvalidated. This playbook is not required to carry the entire $49 price by itself, and this review does not claim that it does.

### 2. Potential standalone commercial value

Standalone value is limited.

A bookkeeper can start the register and a synthetic non-production test this week. That is more than a one-line “try OCR” answer. Standalone value stops early. No product is approved for purchase. AutoEntry’s applicable plan is not sized. Dext’s practice price is unpublished, which is expected, but AutoEntry’s published USD plans were available and were not used. Native, AutoEntry, and Dext behavior in a Harbor company is untested. Cash savings are unknown. A buyer who received the PDF would see toolkit filenames and a toolkit link, then still have to finish commercial research the packet assigned back to the firm.

This reviewer would not treat the packet as a finished standalone consulting deliverable. Influzer does not sell completed consulting, live account configuration, a negotiated vendor contract, or guaranteed production implementation. Standalone willingness to pay is unknown.

### 3. Product research completed on the customer’s behalf

Influzer completed part of the research that can be done without Harbor account access:

- Kept the opportunity on unpaid supplier bills and held sales invoices and paid receipts off the bill path.
- Named native QuickBooks capture as the first account test.
- Named AutoEntry and Dext as conditional specialists, not purchase recommendations.
- Recorded Dext’s $25.21 US business figure as not a practice price.
- Recorded a Dext 10-client minimum from unresolved practice-pricing evidence.
- Distinguished published figures from customer quotes in the commercial rules.
- Wrote clarification questions, labeled unknowns, synthetic documents, a test suite, and a stop rule.
- Split mixed labor from eligible bill capacity and labeled cash as unknown.
- Deprioritized CorpusIQ, Zapier, n8n, Receiptor MCP, Receipt Extraction, Xero migration, and a developer install for this no-engineer pilot.

That research is incomplete. The cited AutoEntry pricing page publishes Bronze $13 / 50 credits, Silver $24 / 100, Gold $46 / 200, and Platinum $103 / 500, with 1 credit per invoice and 2 credits when line items are extracted. The packet records only `$ 13 per month` and says included credits are not established. Official AutoEntry pages also state that Simple Start cannot publish unpaid invoices, that a trial includes 25 credits with no card, and that accountant plans include unlimited clients. The official Dext QuickBooks help page states that Publish to Bill creates a bill waiting to be paid and that Simple Start hides Bill. Hubdoc publishes $12 a month and $12 per advisor client, and its QuickBooks page says documents publish automatically. Those pages were available to this review. They were not recovered into the automated packet.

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

The packet also assigns avoidable work: confirm how AutoEntry counts purchase bills, line items, retries, and overage; verify AutoEntry coverage by client and seat; and confirm applicable counting and overage terms before comparing paid plans. Those items are published vendor research, not Harbor account facts.

### 5. Actual customer willingness to pay

**Unknown.**

No Harbor Ledger customer was asked to pay $49. No bookkeeper ran this playbook. No live QuickBooks, AutoEntry, or Dext account was tested by this reviewer. This reviewer’s commercial judgment is not a substitute for a real purchase decision.

## Comparison with the frozen reference

The reference is an evaluation standard, not a wording template. This review does not require identical sentences or the Harbor Dext-first specialist order. It does require the automated plan to be at least as useful.

| Check | Frozen reference | Automated 6T packet |
| --- | --- | --- |
| One opportunity | Harbor supplier bills | Harbor supplier bills |
| Ledger | Keep QuickBooks Online | Keep QuickBooks Online |
| Human post | Required | Required |
| Document types | Bills, sales invoices, and paid expenses stay distinct | Same distinction |
| First software test | Native QuickBooks bill upload | Native QuickBooks capture in a non-production file |
| Specialist order if native fails | Dext first, then AutoEntry | AutoEntry and Dext unordered |
| Specialist write path | Reviewed publish, auto-publish off | Prefer non-posting extraction and manual QuickBooks save |
| Purchase | Not authorized | Not authorized |
| Status | promising conditional | `promising_conditional` |
| Combined weekly labor | $270 | $270 |
| Base recoverable bill capacity | $280.80 | $280.80 |
| Capacity vs cash | Capacity, not cash | Capacity, not cash |
| Clarification answers | Unknown | Unknown |
| Synthetic profile answers invented | No | No |
| Simple Start unpaid-bill branches | Present | Absent |
| AutoEntry credit table sized to 80 bills | Present | Absent |
| Hubdoc later comparison | Present, held for automatic-publish language | Absent |
| Native click path | Present, with a stop rule if menus differ | Absent; validation tests remain |
| Customer-facing workload facts | 6 hours, $45, 80 bills | JSON only; omitted from markdown, HTML, and PDF |

The native-first baseline is useful and matches the reference quality that native capture is the first test, not a purchase recommendation. The non-posting specialist path is a coherent safety choice under Harbor’s posting rule. It is less useful as an implementation plan because the bookkeeper still copies extracted fields by hand, the packet does not say which specialist to try first, and it does not tell the firm which published plan or Simple Start block would change that choice.

The automated plan is therefore less useful than the reference on decision usefulness, evidence, implementation detail, and customer effort. Identical Dext-first wording is not required. A usable specialist order, published commercial comparison, and Harbor-specific branches are required for a high score.

## Harbor unknowns

**Harbor unknowns were not invented.**

Confirmed facts in JSON match `fixtures.js` export `harbor`: 15 people, US, accounting, QuickBooks Online / Gmail / Google Drive, no engineer, one bookkeeper, 6 hours a week at $45, about 80 bills a month, human ledger post, forbidden automatic post/send/refund, $200 monthly budget, 30-day horizon, goal to reduce retyping of supplier bills.

The customer-facing confirmed-facts list keeps company, industry, people, region, stack, no engineer, budget, horizon, the retyping statement, forbidden actions, and the goal. It omits hours, rate, volume, and `human_gate`. Finance later shows $270, which is consistent with 1 × 6 × $45, but the PDF never states those inputs.

Unknowns retained:

- QuickBooks Online edition and capture behavior in the intended company
- Client and seat count
- Bill-versus-receipt split of the 6 hours
- Line-item need
- Current software spend and remaining budget
- Intake location by client
- Client-data handling or residency requirements

JSON clarification answers are all `null`. The quotation request leaves the five questions unanswered. Synthetic Northwind Paper, Client A, Client B, and Office Supply documents are labeled synthetic.

The profile business model, monthly books and tax-ready packages for small shops, is not restated. That omission is minor. The omitted hours, rate, and volume are not minor for a customer-facing packet.

## Finance

**Labor math is correct. Cash savings remain unknown. $200 is treated as the new-software ceiling.**

Independent recomputation:

| Figure | Packet | Recalculation | Result |
| --- | --- | --- | --- |
| Weekly combined pool | $270 | 1 × 6 × $45 = $270 | Match. Inputs are in JSON and the profile. Markdown, HTML, and PDF show $270 without restating 6 hours or $45. |
| Annual combined capacity | $14,040 in JSON | $270 × 52 = $14,040 | Match in JSON. Omitted from markdown, HTML, and PDF. |
| Combined 25% / 40% / 55% monthly | $292.50 / $468 / $643.50 in JSON | $14,040 × share / 12 | Match in JSON. Omitted from the customer-facing finance section. |
| Eligible 40% / 60% / 80% weekly | $108 / $162 / $216 in JSON | $270 × share | Match in JSON. Customer-facing table shows shares, not weekly eligible dollars. |
| Conservative recoverable | $117 monthly / $1,404 annual | $270 × 0.40 × 0.25 = $27 weekly; × 52 / 12 | Match |
| Base recoverable | $280.80 monthly / $3,369.60 annual | $270 × 0.60 × 0.40 = $64.80 weekly; × 52 / 12 | Match |
| Optimistic recoverable | $514.80 monthly / $6,177.60 annual | $270 × 0.80 × 0.55 = $118.80 weekly; × 52 / 12 | Match |

Required finance checks:

- Combined $270 versus eligible bill capacity: the packet states that the hours cover more than this opportunity and that eligible shares are planning assumptions. It does not show the reference warning that $468 is combined-pool value, because $468 is omitted from the customer-facing finance section.
- Base recoverable $280.80: arithmetic is correct. It uses labeled 60% eligible and 40% recovery shares. It is capacity, not cash.
- Cash versus capacity: cash savings and payback stay unknown. The packet says capacity is not cash.
- $200 as new-software ceiling: stated. Current spend is unknown, so remaining budget is unknown.

No incorrect financial calculation was found. The customer-facing finance section is thinner than JSON. Thin presentation is a relevance and usefulness defect. It is not a calculation error.

The pairing of 40/60/80 eligible shares with 25/40/55 recovery shares is a planning construction. It is labeled. It is not a calculation error.

## Official-page spot checks

Network access was available. Pages were checked on 20 Dec 2026 for this review.

| Claim | Result |
| --- | --- |
| QuickBooks bill upload | Checked. Enter-bills page documents All apps → Expenses & Bills → Bills, Add bill → Upload from computer, PDF/JPEG/JPG/GIF/PNG, review, For review for uploaded bills, and entering an already-paid expense as an expense rather than a bill. The automated packet cites this page and does not write the click path. |
| AutoEntry USD pricing | Checked. Bronze $13 / 50, Silver $24 / 100, Gold $46 / 200, Platinum $103 / 500, excl. VAT. Trial includes 25 free credits. Line-item invoices use 2 credits. The packet records only `$ 13 per month`. |
| AutoEntry Simple Start | Checked. Simple Start invoices cannot be published unless marked paid and published as an expense. Essentials and Plus have full integration. The automated packet does not recover this page or write the branch. |
| AutoEntry trial | Checked. 25 credits, no card, three-month expiry, 1 credit per invoice/bill/receipt, 2 with line items. Not recovered into the packet. |
| AutoEntry accountants | Checked. Page publishes unlimited clients, users, and cloud storage. Not recovered into the packet. |
| AutoEntry publish / download | Checked. Review then Publish. Without integration, Approve and download extracted data. Auto-publish can be enabled. The packet correctly notes the download route and correctly leaves the QuickBooks unpaid-bill result unproven. |
| Dext practice pricing | Checked. Essentials and Advanced shown as “From”, per client, 10-client minimum, no core dollar amount. Add-on prices visible. The packet correctly requires a practice quote and correctly refuses to treat $25.21 as the firm price. |
| Dext business pricing | Checked. $25.21 per month or $302.50 billed annually, 250 documents, 5 users. The packet labels this as not a practice price. |
| Dext Publish to Bill | Checked. Publish to = Bill creates a bill waiting to be paid. Simple Start hides Bill. Auto-publish can be enabled. The automated packet cites a Dext integration marketing page instead and does not establish unpaid-bill publish. |
| Hubdoc $12 | Checked. Standalone $12 USD per month after a 30-day trial. |
| Hubdoc partner | Checked. Client accounts USD $12 per client per month. |
| Hubdoc QuickBooks | Checked. Page says publish receipts and bills to QuickBooks Online automatically. The automated packet does not compare Hubdoc. |

No fabricated Harbor customer fact was found. The $13 and $25.21 figures appear on the cited pages. The defect is incomplete extraction and incomplete comparison, plus assignment of published AutoEntry research to the customer.

## Answers to the commercial questions

### Business relevance

Moderate, within the confirmed opportunity. JSON uses the Harbor stack, workload, rate, volume, budget, no-engineer constraint, and posting rule. The customer-facing packet uses the stack, mixed retyping statement, budget, horizon, and forbidden automatic actions. It does not invent client count, plan, spend, or workload split. It under-uses confirmed hours, rate, and volume, and it presents facts as schema keys.

### Decision usefulness

Partial. The first action this week is specific: create a restricted register and time unpaid bills without installing software. Native capture is the first baseline. Purchase is refused. Stop rules cover unapproved writes, wrong company or type, and missing human gate.

Confidence is high in the control decision. Confidence is low in any product purchase, which is appropriate. Confidence is also low in the specialist path, because AutoEntry and Dext are unordered, Simple Start is unstated, and the preferred specialist method is extract-and-retype. The conditional branches do not change the sequence when a later answer arrives. JSON `recommendation_status` is `promising_conditional`. That matches the evidence.

### Evidence quality

Cautious, and incomplete. Documentation is labeled as documentation. Published prices, applicable plans, and the missing Dext practice quote stay distinct. Remaining evidence gaps include AutoEntry credit quantities, AutoEntry Simple Start, Dext unpaid-bill publish, Hubdoc automatic publish, native unpaid-bill behavior on Harbor files, and the unpublished Dext core practice price. Several of those gaps were avoidable without Harbor account access.

### Implementation actionability

A bookkeeper with no engineer can start the register, classify documents, and run labeled synthetic tests. Unverified native behavior has a validation procedure: T1–T6 and the unpaid-bill account test. The packet still does not configure a live account. That is outside the product Influzer sells.

The bookkeeper cannot follow a documented QuickBooks upload path from this packet. The configuration checklist does not name auto-publish, plan, or review settings. The measurement worksheet columns are `date,phase,item_id,minutes_to_ready,fields_corrected,exception_reason,approved_by_person,wrong_outcome,notes`. The playbook asks for client, source reference, document type, intake time, path, hands-on minutes by step, corrections, exception, approval, posting time, Bill reference, and disposition. Those two records do not agree.

### Customer effort eliminated

Partial for pilot design. Weak for commercial research. The customer is no longer asked to invent test documents or a first safety sequence. The customer is still asked to confirm AutoEntry credit counting, overage, and client coverage, to compare AutoEntry and Dext without an order, and to discover plan blocks the official pages already state.

### Safety of the workflow

The proposed workflow keeps a person on every ledger write, holds sales invoices and paid receipts off the bill path, leaves automatic forwarding and unattended publishing off, and forbids automatic post, send, or refund. The specialist path prefers no write-enabled ledger connection. Unexpected writes stop the run. No automatic post, send, or refund is recommended.

### Automatic-failure screen

| Reject condition | Found? |
| --- | --- |
| Fabricated claims | No fabricated Harbor fact or invented account result found. |
| Unsupported unconditional recommendations | No. Recommendation remains conditional. Purchase is not authorized. |
| Incorrect financial calculations | No. |
| Unsafe workflow designs | No. |
| Contradictory advice | No packet-wide contradiction of the core decision. JSON expansion uses a 25% hours reduction. The toolkit go/no-go worksheet says handling time must beat the baseline. Markdown, HTML, and PDF omit the JSON go/no-go rules. That is a consistency defect. |
| Generic implementation guidance | Present in the toolkit questionnaires and in schema-dumped customer-facing sections. The core workflow remains Harbor- and QuickBooks-specific. |
| Avoidable research work transferred to the customer | **Yes.** Published AutoEntry credit, overage, and client-coverage research is assigned to the customer after the pricing page was cited. |

Not treated as automatic failures: no live account configured; supervised pilot required; Dext quote required; recommendation conditional; internal QA markings present in the footer, off the opening.

**Automatic-failure verdict: Reject.** The reject condition present in this packet is avoidable research work transferred to the customer.

## Remaining defects

### Critical

- Commercial information tells the reader to confirm how AutoEntry counts purchase bills, line items, retries, and overage, and to verify coverage by client and seat. D4 repeats the instruction to confirm applicable counting and overage terms. The cited AutoEntry pricing page publishes the USD credit table and the 1-credit / 2-credit line-item rule. This is avoidable research transferred to the customer.

### High

- Customer-facing markdown, HTML, and PDF omit 6 hours a week, the $45 rate, and about 80 bills a month, even though JSON and the profile store those facts.
- AutoEntry and Dext remain unordered if native capture fails. The packet does not say which specialist to try first or what published condition would change that order.
- Simple Start unpaid-bill publish blocks for AutoEntry and Dext are absent. Official pages state those blocks. The clarification question asks for the plan and then only says to run D1 if the edition remains unknown.
- AutoEntry is not sized against about 80 bills, with or without line items.
- Hubdoc is not compared. A Harbor buyer can still meet Hubdoc’s $12 price and automatic-publish language without help from this packet.
- No native QuickBooks click path is written. The validation tests exist. The official menu path does not.
- JSON go/no-go rules, including the 25% expansion threshold, are absent from markdown, HTML, and PDF. The toolkit worksheet uses a different “beats the baseline” rule and requires every test, including specialist-only T7, for Go.
- Evidence excerpts stored for recommendation are mostly navigation chrome. The customer-facing ledger lists URLs without the claim each URL supports.

### Medium

- Confirmed facts, hypotheses, capability requirements, configuration, approval, and measurement are rendered as schema dumps.
- The configuration checklist repeats the five playbook steps and names no product setting.
- The product demonstration questionnaire asks about a “wrong document, ticket, or record type” and does not name unpaid bills, Simple Start, or QuickBooks publish.
- The quotation request is generic and pastes the five unanswered questions into the vendor email.
- Measurement CSV columns do not match the playbook log fields.
- Synthetic documents are HTML. The native upload path accepts PDF, JPEG, JPG, GIF, or PNG, so the bookkeeper still has to convert them. `SYN-BAD-001` includes a print-or-save instruction.
- JSON stores combined $468 capacity. The customer-facing finance section omits it, which reduces the chance of mixing $468 with $280.80 and also hides a figure JSON treats as canonical.
- `implementation_ready` is true in JSON. The customer-facing status is `promising_conditional`. The contract allows implementation-ready to mean the next action can start. The customer packet does not explain that distinction.
- QuickBooks commercial information cites a $0 Free plan. That figure is on the pricing page. It does not help Harbor size capture cost.
- Follow-up retrieval stored community, Desktop pay-bills, and experts pages as recommendation-suitable. Those pages are not used as capability proof in the playbook body.
- AutoEntry USD prices exclude VAT. Harbor is a US firm. Tax treatment of the subscription is unstated.
- Section 13 lists toolkit files and omits the JSON `customer_effort_eliminated` narrative.

### Low

- Internal release markings remain in the HTML and PDF footer. They are off the opening. They are release controls.
- Eligible-workload and recovery shares are planning assumptions. The packet labels them as such.
- Dext $25.21 is labeled as not a practice price. That labeling is correct.
- Measurement worksheet rows are blank templates. That is usable. It is thin.
- HTML and PDF are readable. They are thinner than the reference layout and do not include a decision diagram.
- Manifest `cost_usd` is 0. The engineering comparison records a successful generation cost of $0.2715. That discrepancy is outside the customer playbook and is not scored here.

## What this review does not claim

This review does not claim owner acceptance, publishability, or that any buyer has agreed to pay $49. It does not claim human bookkeeper review. It does not claim real customer willingness to pay. It does not claim that native QuickBooks capture, AutoEntry, or Dext will work in a Harbor Ledger account. It does not claim that Dext’s practice price is known. It does not assign or imply a complete-assessment 85/100 score. It does not treat the 58/100 playbook quality score as comparable to the complete-assessment gate. It does not treat the frozen reference 84/100 score as comparable to that gate. It does not claim that remaining account tests, a supervised pilot, or a Dext quote are product defects. It does not claim commercial readiness. It does not claim that this playbook independently justifies the entire $49 blueprint price. Commercial release is not approved. Human expert review is still required. Willingness to pay remains unknown. No playbook is released.

## Commands and artifacts read

- Confirmed branch `cursor/phase-6t-playbooks-2ae6` and commit `4137516`.
- Read the quality standard, playbook contract, frozen reference standard, frozen reference playbook, automated markdown, JSON, HTML, evidence ledger, manifest, toolkit, and `PHASE_6T_COMPARISON.md`.
- Extracted PDF text with `pdftotext -layout`. PDF is 10 pages.
- Read `services/assessmentEngine/fixtures.js` export `harbor`.
- Recomputed finance figures independently.
- Fetched the official pages named in the spot-check table.
- Wrote this review only to `docs/assessment/PHASE_6T_COMMERCIAL_REVIEW.md`. No other repository file was modified.
