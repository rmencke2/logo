# Phase 6T.2 independent commercial review — recomposed Harbor Ledger supplier-bills playbook

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the playbook, the generator, or the Phase 6T.2 composition fixes, and did not edit product files. The only repository file written for this review is this document.

Scope: buyer-value review of the current recomposed automated single-opportunity playbook at `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/`. This is not a complete assessment review. Product files, generator code, tests, the frozen reference, and the generated packet were not modified. No assessment was regenerated. No paid model was called. Nothing was deployed, billed, or merged. The Harbor Ledger profile was treated as synthetic and was not rewritten. **Owner acceptance is not claimed.**

This evaluation uses `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md` and `docs/assessment/PLAYBOOK_CONTRACT.md`. It is not comparable to a complete Harbor assessment scored against the 85/100 release gate. No 85/100 complete-assessment score is assigned or implied.

Reviewed checkout: `cursor/phase-6t2-deliverable-completeness-2ae6` at `be0a7c7` (`Record the independent Phase 6T.2 Harbor playbook commercial review.`). The packet files themselves are uncommitted working-tree artifacts of the current Phase 6T.2 recompose. Current packet timestamp in JSON: `2026-12-20T12:25:35.435Z`. PDF creation timestamp: 20 Dec 2026 12:25:35 UTC, which is 13:25 Europe/Rome. This review scores the current packet on its own. The preserved first-pass review at `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW_PASS1.md` was read for remaining-defect context and was not copied as a score.

Customer facts used, without rewriting the profile: Harbor Ledger is a 15-person US accounting firm that prepares monthly books and tax-ready packages for small shops. Stack: QuickBooks Online, Gmail, and Google Drive. No engineer. One bookkeeper retypes supplier bills and client receipts into QuickBooks Online, about 6 hours a week at $45, about 80 bills a month. Human gate: a person posts the ledger. Forbidden: automatic ledger post, send, or refund. Budget: $200 a month. Horizon: 30 days. Goal: reduce retyping of supplier bills. Profile is synthetic.

Artifacts read in full:

- `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md`
- `docs/assessment/PLAYBOOK_CONTRACT.md`
- `docs/assessment/reference/harbor-supplier-bill-v1/REFERENCE_STANDARD.md`
- `docs/assessment/reference/harbor-supplier-bill-v1/Harbor-Ledger-Supplier-Bill-Playbook.md`
- `docs/assessment/reference/harbor-supplier-bill-v1/reviews/PHASE_6S_REVISION_COMMERCIAL_REVIEW.md`
- `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.md`
- `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.json`
- `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.html`
- PDF text from `pdftotext -layout docs/assessment/phase-6t2/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.pdf -` (15 pages)
- `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/commercial-decision-record.json`
- `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/evidence-ledger.json`
- `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/research-archive.json`
- `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/manifest.json`
- Toolkit folder, including `index.html` and all generated markdown, HTML, and CSV assets, including the bill register
- Customer profile: `services/assessmentEngine/fixtures.js` export `harbor`
- Previous automated packet review: `docs/assessment/PHASE_6T1_COMMERCIAL_REVIEW.md`
- First Phase 6T.2 pass review: `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW_PASS1.md`

Official pages checked on 20 Dec 2026 for this review are listed in the evidence section. A retrieved page is documentation, not Harbor account proof.

## Verdict

| Question | Answer |
| --- | --- |
| Playbook quality score | **83 / 100** |
| Previous automated packet score | **78 / 100** |
| Rejected earlier packet score | **67 / 100** |
| First Phase 6T.2 pass score | **81 / 100** |
| Frozen reference playbook score | **84 / 100** |
| One decision across JSON, markdown, HTML, and PDF? | **Yes on the core decision, calculated AutoEntry tiers, Simple Start restrictions, Hubdoc hold, published prices, trial terms, and labor finance.** |
| Automatic commercial failures found? | **No** |
| Automatic-failure verdict | **Pass. No reject condition is present.** |
| Useful as a blueprint component? | **Yes, as one opportunity chapter, with remaining presentation and later-comparison gaps.** |
| Independently justifies the entire $49 blueprint price? | **Not required, and not claimed** |
| Commercial readiness | **Not claimed. Commercial release is not approved.** |
| Actual customer willingness to pay known? | **No** |
| Remaining gap recoverable from saved JSON without a new advisor call? | **Yes for the remaining customer-facing extracts and layout repairs. AutoEntry no-card and three-month expiry are now in the saved archive after the targeted official-page fetch. A new advisor call is not required to keep the current decision.** |
| Model calls avoided / actual spend for this recompose | **1 advisor call avoided. Actual model spend $0. 1 targeted official-page fetch. Retrieval cost $0.** |
| Northline and Fieldnote generalization recommended? | **No. Quality is close to the 84 reference and is not yet materially comparable.** |
| Review type | Independent model review |

The current playbook keeps one core decision: keep QuickBooks Online, keep a person on every ledger write, start with the improved manual process, test native QuickBooks capture first in an isolated company, test AutoEntry first if native capture fails and the plan permits unpaid-bill publish, evaluate Dext next with a written practice quote, hold Hubdoc for documented automatic publish, and buy nothing yet. JSON, markdown, HTML, and PDF keep that decision. Status is `promising_conditional`. `purchase_authorized` is false. `preferred_product` is null.

The 78/100 packet already sized Silver and Gold, stated Simple Start restrictions, held Hubdoc, ordered specialists, and wrote the native click path. The first 6T.2 pass carried Hubdoc $12, Dext $25.21, QuickBooks named-plan prices, For review, specialist click paths, and a usable checklist onto the customer-facing packet. This current recompose adds the remaining published AutoEntry trial terms, eligible weekly dollars, annual recoverable figures, Dext add-on prices, the under-10 Dext quote check, and a dedicated bill register. Customer-facing confirmed facts now say `no in-house engineer`. Leftover archive pages remain stored and are now marked unsuitable for recommendation.

Those repairs close the high defects named in the first 6T.2 pass. Remaining defects are an unlabeled opening capacity figure, a linear decision diagram, missing Hubdoc client-count ceiling math, missing net-capacity figures after software cost, leftover machine language in JSON conditional branches, HTML synthetic files, and PDF wrapping. The packet is more useful than 81. It is not yet at the 84 reference standard.

This is an independent model review of a synthetic benchmark. It is not a human bookkeeper review. It is not real customer willingness to pay.

## Playbook quality scores

Scores follow the five dimensions in `PLAYBOOK_QUALITY_STANDARD.md`. Each dimension is out of 20. Scores are not inflated. A playbook score is not a complete-assessment score.

| Dimension | Score | Pass condition | Judgment |
| --- | ---: | --- | --- |
| Business relevance | 17 / 20 | Uses the confirmed problem, stack, constraints, budget, and posting rule. Does not invent customer facts. | The packet uses Harbor’s stack, 6-hour pool, $45 rate, 80-bill volume, no-engineer constraint, $200 ceiling, 30-day horizon, business model, and human posting rule. Unknowns stay unknown. Confirmed facts now say `no in-house engineer`. Deducted because the opening planning-value sentence uses the labeled 60% case without restating that label, alternatives still say “the decision record’s order,” and JSON still stores `ledger_post`, `auto_post_ledger`, “the record’s,” and “null remaining budget.” |
| Decision usefulness | 17 / 20 | Names a preferred strategy, alternatives, stop rules, and conditional branches. | A first action, native-first test, AutoEntry-then-Dext specialist order with documented rationale, Hubdoc hold, stop rules, Simple Start branches, under-10 Dext quote check, and a decision diagram with native-success, Simple Start, AutoEntry, Dext, and Hubdoc steps are present. Deducted because the diagram is a linear numbered sequence rather than a branching tree, and Hubdoc $12 is stated without the 16-client / 17-client ceiling math. |
| Evidence quality | 17 / 20 | Material claims trace to official sources or labeled assumptions. Published prices, applicable plans, and customer quotes stay distinct. | Documentation is labeled as documentation. AutoEntry USD tiers, Silver and Gold sizing, Simple Start sources, Dext quote requirement, Hubdoc $12, Dext $25.21, QuickBooks named-plan prices, Dext add-on prices, and AutoEntry 25-credit, no-card, and three-month trial terms now appear on the customer-facing pages. Negative evidence for Simple Start, Hubdoc automatic publish, and the unpublished Dext practice price is retained. Deducted because AutoEntry’s publish page still does not say “unpaid bill,” Hubdoc human-hold control remains unproven, the Dext 14-day claim is cited to partner pricing rather than the getting-started page, and JSON commercial-decision claims E9 and E10 remain slugs. |
| Implementation actionability | 16 / 20 | A bookkeeper can start the next action with checklists, tests, and worksheets. Unverified click paths have a validation procedure. | The bookkeeper can start the bill register, follow All apps → Expenses & Bills → Bills → Add bill → Upload from computer, open For review, and run T1–T8 with labeled synthetic files. The configuration checklist names native, AutoEntry, Dext, and Hubdoc steps, including trial start. Deducted because synthetic files remain HTML, the Dext trial-start step cites the practice pricing page, and PDF tables and URLs still wrap. |
| Customer effort eliminated | 16 / 20 | Research, comparison, pricing conditions, and pilot design are already done. Remaining work is account-specific, not open-ended search. | Gold and Silver sizing, Simple Start research, Hubdoc hold, specialist order, native menus, published prices, trial terms, add-on prices, eligible-capacity dollars, annual recoverable figures, and a usable bill register are now done. Deducted because Hubdoc 16-client / 17-client ceiling math and net capacity after AutoEntry Silver or Gold remain unwritten, and the bookkeeper still has to convert HTML fixtures before upload. |

Arithmetic:

- 17 + 17 = 34
- 34 + 17 = 51
- 51 + 16 = 67
- 67 + 16 = **83**

**Playbook quality total: 83 / 100.**

This 83 is a playbook quality score only. It does not authorize complete-assessment release. It is not an 85/100 result. The complete-assessment gate remains `node scripts/verify-assessment-release.js` at 85/100. The frozen reference score of 84/100, the previous automated score of 78/100, the rejected earlier score of 67/100, and the first Phase 6T.2 pass score of 81/100 are also playbook scores and are not comparable to that gate.

## Dimension-by-dimension comparison against 78, 81, and 84

| Dimension | Previous 78 | First 6T.2 pass 81 | This packet | Reference 84 | Change from 81 | Gap to 84 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Business relevance | 17 | 17 | 17 | 18 | 0 | 1 |
| Decision usefulness | 16 | 17 | 17 | 17 | 0 | 0 |
| Evidence quality | 16 | 16 | 17 | 17 | +1 | 0 |
| Implementation actionability | 15 | 16 | 16 | 16 | 0 | 0 |
| Customer effort eliminated | 14 | 15 | 16 | 16 | +1 | 0 |
| Total | 78 | 81 | 83 | 84 | +2 | 1 |

### Business relevance

The 78 packet used Harbor’s stack, hours, rate, volume, budget, business model, and posting rule. The first 6T.2 pass kept those facts and still used `Technical capacity: none`. This packet keeps the fact set and now says `no in-house engineer`. Customer-facing conditional branches no longer say “the record’s” or “null remaining budget.”

The 84 reference opens with the confirmed retyping problem and labels the 60% assumption on the opening value figure. This packet still opens with `$280.80` without restating that label. Alternatives still say “the decision record’s order.” Those remaining presentation defects keep relevance one point below the reference. The score stays at 17 because the fact set is intact and the remaining defects are presentation, not invented customer facts.

### Decision usefulness

The 78 packet ordered AutoEntry first among specialists if native capture fails, then Dext, and held Hubdoc. The first 6T.2 pass added a decision diagram and alternative use text. This packet keeps that order with a documented rationale: published credit rules size the stated volume without a sales quote. It also writes the under-10 Dext quote check. Identical Dext-first wording is not required. A usable specialist order is required, and this packet has one.

The 84 reference also has a branching decision diagram and Hubdoc 16-client / 17-client ceiling math. This packet’s diagram lists the same decision steps in a linear sequence. Hubdoc $12 is stated. The 16 × $12 and 17 × $12 ceiling checks are not. Those remaining gaps keep decision usefulness level with the reference score of 17.

### Evidence quality

The 78 packet applied Gold and Silver, cited Simple Start pages, and cited Hubdoc automatic publish. The first 6T.2 pass added Hubdoc $12, Dext $25.21, QuickBooks named-plan prices, AutoEntry 25 trial credits, and Dext 14-day trial terms. This packet now also states AutoEntry no-card and three-month expiry, cites E17 to the AutoEntry trial-help page, and states Dext add-on prices. The customer evidence ledger is filtered to E1–E17. Leftover community, Desktop, experts, and inventory pages remain in the internal archive and are now marked unsuitable for recommendation.

The 84 reference also leaves AutoEntry unpaid-bill confirmation and Hubdoc human-hold control as labeled account tests. This packet does the same. Those remaining labeled gaps keep evidence at the reference score of 17 after a one-point rise from 81.

### Implementation actionability

The 78 packet wrote the official upload path and left For review unnamed. The first 6T.2 pass named For review, wrote AutoEntry and Dext click paths, and made the configuration checklist usable. This packet adds trial-start steps and a dedicated bill register. The go/no-go HTML no longer shows markdown `**Go**` markers.

The 84 reference writes numbered click steps and still uses HTML synthetic files. This packet’s synthetic files remain HTML. PDF tables still wrap. Those remaining gaps keep actionability at the reference score of 16.

### Customer effort eliminated

The 78 packet calculated Gold and Silver and left Hubdoc $12 and trial terms off the customer-facing pages. The first 6T.2 pass extracted those published prices and left AutoEntry no-card, three-month expiry, Dext add-on prices, eligible weekly dollars, and the bill-register file unfinished. This packet now extracts those remaining published figures and delivers the bill register. The effort claim that available trial terms are already extracted is now accurate.

The 84 reference also writes Hubdoc 16-client / 17-client ceiling math and net capacity after AutoEntry Silver or Gold. Those remaining later-comparison calculations keep effort at the reference score of 16 after a one-point rise from 81. They do not transfer open-ended product search back to the customer.

## Required checks

### 1. Gold and Silver sizing

**Yes. Gold is the lowest published tier covering 160 two-credit bills. Silver covers 80 header-only credits. The narrative matches the calculated tiers.**

Independent recomputation:

| Case | Credits | Lowest covering published tier | Packet |
| --- | ---: | --- | --- |
| 80 header-only bills | 80 × 1 = 80 | Silver 100 / $24. Bronze 50 is insufficient | Silver |
| 80 line-item bills | 80 × 2 = 160 | Gold 200 / $46. Silver 100 is insufficient | Gold |

JSON, the commercial decision record, markdown, HTML, and PDF all state that Silver covers 80 credits and Gold covers 160 credits. Line-item need stays unknown. Neither case is treated as the customer fact.

### 2. Simple Start restrictions

**Yes. AutoEntry and Dext Simple Start restrictions are present, sourced, and conditional because the customer plan is unknown.**

The packet states that Simple Start cannot publish an unpaid bill and that a paid-expense publish is not an unpaid supplier bill. AutoEntry is sourced to `https://help.autoentry.com/en/articles/1635807-what-version-of-quickbooks-online-does-autoentry-work-with`. Dext is sourced to `https://help.dext.com/en/articles/377056-how-to-publish-documents-from-dext-to-quickbooks-online`. The packet also states that the customer plan is unknown and that unpaid-bill publish should not be planned on a blocked product if the plan is Simple Start. T7 tests that Simple Start does not advance to unpaid-bill publish.

### 3. Hubdoc comparison and hold

**Yes. Hubdoc is compared and held for documented automatic publish.**

The strategy holds Hubdoc pending proof of a no-write hold and a human-only publish path. Commercial information marks Hubdoc held later because documented automatic publish conflicts with the human ledger gate until a hold setting is shown. The source is `https://www.hubdoc.com/quickbooks`. Customer-facing pages state Hubdoc $12 standalone and $12 per advisor client. The 16-client / 17-client ceiling math is not written.

### 4. Specialist order and documented rationale

**Yes. Specialists are ordered, and the order has a documented rationale.**

If native capture fails or leaves material retyping, and the ledger plan permits unpaid-bill publishing, the packet tests AutoEntry first and evaluates Dext next with a written practice quote. The rationale is that AutoEntry published credit rules size the stated volume without a sales quote, while Dext’s applicable practice price is unpublished. The reference order is Dext then AutoEntry. This review does not require Dext-first merely to reproduce the reference. It requires an order and a documented rationale. This packet has both.

### 5. Native QuickBooks click path

**Yes. The native click path is present, including For review.**

The immediate action and configuration section write All apps → Expenses & Bills → Bills → Add bill → Upload from computer. The configuration steps then open the For review tab for uploaded bills and confirm no bill is saved before approval. The source is the official enter-bills page. The commercial section repeats All apps → Expenses & Bills → Bills, then upload and review before a person saves the bill.

### 6. Labor finance

**Yes. $270 weekly, $280.80 base recoverable monthly, and $14,040 annual combined capacity are present. Capacity is labeled as capacity, not cash. Eligible weekly dollars and annual recoverable figures are now customer-facing.**

See the finance section below.

### 7. JSON / markdown / HTML / PDF consistency

**Yes on the core decision, calculated tiers, restrictions, published prices, trial terms, and labor finance.** JSON still stores machine language in two conditional branches that the customer-facing formats cleaned. See the consistency section below.

### 8. Toolkit usability, including the bill register

The toolkit index lists the HTML and CSV assets a bookkeeper would open, including the bill register. Synthetic documents, the bill register, the measurement worksheets, the configuration checklist, and the go/no-go worksheet are usable enough to start a supervised test. The demo questionnaire lists published prices and trial terms. The quotation request remains a usable but still generic draft. See the toolkit review below.

### 9. Evidence filtering

Customer-facing E1–E17 map claims to URLs. Material negative evidence is retained: Simple Start unpaid-bill blocks, Hubdoc automatic publish, unpublished Dext practice price, and the native unpaid-bill account test. The internal research archive still contains leftover community, Desktop, experts, and inventory pages. Those leftover pages are filtered out of the customer ledger and are now marked unsuitable for recommendation. They were not discarded from the archive. See the evidence review below.

### 10. Remaining rendering defects

Machine language in JSON, a linear diagram, PDF wrapping, and HTML synthetic files remain. See remaining defects below.

### 11. Automatic failures

No automatic failure is present. See the automatic-failure analysis below.

### 12. Official-page checks

Official pages were checked. A retrieved page is documentation, not Harbor account proof. The current packet fetched `https://help.autoentry.com/en/articles/1312900-sign-up-for-autoentry-free-trial` because those trial terms were missing from the saved archive. See the official-page section below.

## Five value distinctions required by this review

### 1. Value of this playbook as a component of the complete $49 blueprint

Useful as one opportunity chapter.

As one opportunity chapter, the packet can tell a practice lead to keep QuickBooks Online, keep a person on every ledger write, start a bill register and timing log, test native capture before any specialist, apply Simple Start blocks if that plan is confirmed, size AutoEntry to Silver or Gold, and hold Hubdoc. Finance uses the eligible workload and labels capacity as capacity. Confirmed hours, rate, volume, and business model appear on the customer-facing pages. Published specialist and ledger prices, trial terms, eligible weekly dollars, and annual recoverable figures are now on those pages.

A complete $49 blueprint still has to cover the rest of Harbor’s confirmed work. This packet covers only supplier-bill retyping. Inside that narrow scope, the chapter is closer to the reference than the 81 packet. Remaining opening-label, diagram, Hubdoc ceiling-math, and layout defects still keep it one point below the reference chapter. Whether the complete blueprint is worth $49 remains unvalidated. This playbook is not required to carry the entire $49 price by itself, and this review does not claim that it does.

### 2. Potential standalone commercial value

Standalone value is partial.

A bookkeeper can start the bill register, follow the native upload path including For review, and run a synthetic isolated test this week. That is more than a one-line “try OCR” answer, and more than the 81 packet. Standalone value still stops before a purchase decision. No product is approved for purchase. Dext’s practice price is unpublished, which is expected. Native, AutoEntry, and Dext behavior in a Harbor company is untested. Cash savings are unknown. A buyer who received the PDF would still have to convert HTML fixtures.

This reviewer would not treat the packet as a finished standalone consulting deliverable. Influzer does not sell completed consulting, live account configuration, a negotiated vendor contract, or guaranteed production implementation. Standalone willingness to pay is unknown.

### 3. Product research completed on the customer’s behalf

Influzer completed more of the research that can be done without Harbor account access than the 81 packet:

- Kept the opportunity on unpaid supplier bills and held sales invoices and paid receipts off the bill path.
- Named native QuickBooks capture as the first account test and wrote the official click path, including For review.
- Ordered AutoEntry first among specialists if native capture fails, then Dext with a written practice quote, and documented that rationale.
- Held Hubdoc for documented automatic publish.
- Extracted AutoEntry Bronze $13 / 50, Silver $24 / 100, Gold $46 / 200, Platinum $103 / 500, Diamond $298 / 1,500, and Sapphire $469 / 2,500.
- Sized 80 header-only bills to Silver and 80 two-credit bills to Gold.
- Recovered AutoEntry and Dext Simple Start unpaid-bill publish blocks, with sources.
- Recorded Dext’s 10-client practice minimum and required a written practice quote.
- Wrote the under-10 Dext quote check.
- Stated Hubdoc $12 standalone and $12 per advisor client.
- Stated Dext $25.21 as a business figure, labeled as not a practice price.
- Stated Dext practice add-on prices $7 and $7.50 per client.
- Stated QuickBooks Simple Start $38, Essentials $85, Plus $140, and Advanced $340 as published page references.
- Stated AutoEntry 25 trial credits, no card, and three-month expiry after a targeted official-page fetch.
- Distinguished published figures from customer quotes in the commercial rules.
- Wrote clarification questions, labeled unknowns, synthetic documents, a bill register, a test suite, and a stop rule.
- Split mixed labor from eligible bill capacity, printed eligible weekly dollars and annual recoverable figures, and labeled cash as unknown.

A retrieved page is documentation. It is not Harbor account proof. The playbook says that.

### 4. Remaining unavoidable customer-specific actions

These actions need Harbor access or Harbor answers. They are not open-ended product search:

- Classify a real sample into unpaid supplier bills, sales invoices, and paid receipts.
- Time unpaid-bill work separately from receipts on the bill register.
- Record each client company’s QuickBooks Online plan, client count, bill-versus-receipt split, line-item need, and current software spend, or mark those answers unknown.
- Name a non-production company or an approved test file.
- Run the supervised native test, and a specialist trial only if native capture fails.
- Obtain a written Dext practice quote if native capture fails and Dext remains in play.
- Decide go, no-go, or hold. Buy nothing while remaining budget or a required quote is unknown.

A supervised pilot is expected. A vendor sales quote is expected where the public page has no core practice price. Missing live account configuration, a supervised pilot, a Dext quote, a conditional recommendation, and internal QA markings are not automatic failures.

The packet still leaves some later-comparison arithmetic unfinished: Hubdoc 16-client / 17-client ceiling math and net capacity after AutoEntry Silver or Gold. Those remaining gaps are quality defects. They are narrower than the 81 packet’s omitted trial terms and eligible-capacity dollars.

### 5. Actual customer willingness to pay

**Unknown.**

No Harbor Ledger customer was asked to pay $49. No bookkeeper ran this playbook. No live QuickBooks, AutoEntry, Dext, or Hubdoc account was tested by this reviewer. This reviewer’s commercial judgment is not a substitute for a real purchase decision.

## Comparison with the frozen reference

The reference is an evaluation standard, not a wording template. This review does not require identical sentences or the Harbor Dext-first specialist order. It does require the automated plan to be at least as useful.

| Check | Frozen reference | This automated packet |
| --- | --- | --- |
| One opportunity | Harbor supplier bills | Harbor supplier bills |
| Ledger | Keep QuickBooks Online | Keep QuickBooks Online |
| Human post | Required | Required |
| Document types | Bills, sales invoices, and paid expenses stay distinct | Same distinction |
| First software test | Native QuickBooks bill upload | Native QuickBooks capture in an isolated company |
| Specialist order if native fails | Dext first, then AutoEntry | AutoEntry first, then Dext |
| Specialist write path | Reviewed publish, auto-publish off | Human save or manual publish after a hold check |
| Purchase | Not authorized | Not authorized |
| Status | promising conditional | `promising_conditional` |
| Combined weekly labor | $270 | $270 |
| Base recoverable bill capacity | $280.80 | $280.80 |
| Annual combined capacity | $14,040 | $14,040 |
| Capacity vs cash | Capacity, not cash | Capacity, not cash |
| Clarification answers | Unknown | Unknown |
| Synthetic profile answers invented | No | No |
| Simple Start unpaid-bill branches | Present, using official pages | Present, using official pages, plan unknown |
| AutoEntry credit table sized to 80 bills | Full published USD table, Gold used for 160 credits | USD tiers listed, Silver for 80, Gold for 160 |
| Hubdoc later comparison | Present, held for automatic-publish language | Present, held for automatic-publish language |
| Native click path | Present, with For review and a stop rule if menus differ | Present, with For review and a stop at menu inspection if no test company exists |
| Customer-facing workload facts | 6 hours, $45, 80 bills | Present in the executive summary and section 3 |
| Decision diagram | Present, branching, including client-count paths | Present, linear sequence including native-success, Simple Start, AutoEntry, Dext, and Hubdoc; client-count paths thinner |
| Hubdoc $12 on customer-facing pages | Present | Present |
| Hubdoc 16 / 17 client ceiling math | Present | Absent |
| Specialist trial click paths | Present, including trial start | Present, including trial start |
| AutoEntry trial no-card and three-month expiry | Present | Present |
| Eligible weekly dollars and annual recoverable figures | Present | Present |
| Bill register | Intake log described | Dedicated bill-register CSV and HTML delivered |
| Net capacity after AutoEntry Silver / Gold | Present | Absent |

The native-first baseline, human gate, Gold sizing, Simple Start branches, Hubdoc hold, published prices, For review step, specialist click paths, trial terms, eligible-capacity tables, and bill register now match the reference quality that those items are researched before the customer is asked to act. The automated plan remains less useful than the reference on the unlabeled opening value, linear diagram, Hubdoc client-count ceiling math, net-capacity table, and layout. An 83 score records that remaining gap. It does not treat 83 as comparable to 84.

## Harbor unknowns

**Harbor unknowns were not invented.**

Confirmed facts in JSON match `fixtures.js` export `harbor`: 15 people, US, accounting, QuickBooks Online / Gmail / Google Drive, no engineer, one bookkeeper, 6 hours a week at $45, about 80 bills a month, human ledger post, forbidden automatic post/send/refund, $200 monthly budget, 30-day horizon, goal to reduce retyping of supplier bills, business model monthly books and tax-ready packages for small shops.

The customer-facing confirmed-facts list includes hours, rate, volume, human gate, company, people, region, stack, no in-house engineer, budget, horizon, business model, the retyping statement, and forbidden actions. Finance shows $270, which is consistent with 1 × 6 × $45. The executive summary restates those workload inputs.

Unknowns retained:

- QuickBooks Online edition and capture behavior in the intended company
- Client and seat count
- Bill-versus-receipt split of the 6 hours
- Line-item need
- Current software spend and remaining budget
- Intake location by client
- Client-data handling or residency requirements

JSON clarification answers are all `null`. Synthetic Northwind Paper, Client A, Client B, and Office Supply documents are labeled synthetic.

JSON still stores `human_gate: ledger_post` and forbidden keys `auto_post_ledger`, `auto_send`, and `auto_refund`. The customer-facing facts now render those controls in plain language. JSON `hours_are_total` is false. The narrative correctly treats the 6 hours as mixed bill-and-receipt work.

## Finance

**Labor math is correct. Cash savings remain unknown. $200 is treated as the new-software ceiling. AutoEntry 160-credit sizing uses Gold. Eligible weekly dollars and annual recoverable figures are now customer-facing.**

Independent recomputation:

| Figure | Packet | Recalculation | Result |
| --- | --- | --- | --- |
| Weekly combined pool | $270 | 1 × 6 × $45 = $270 | Match. Inputs are in JSON, the profile, and customer-facing section 3. |
| Annual combined capacity | $14,040 | $270 × 52 = $14,040 | Match. Customer-facing pages print `$14,040`. |
| Combined 25% / 40% / 55% monthly | $292.50 / $468 / $643.50 | $14,040 × share / 12 | Match. On the customer-facing finance section. |
| Combined 25% / 40% / 55% annual | $3,510 / $5,616 / $7,722 | $14,040 × share | Match. On the customer-facing finance section. |
| Eligible 40% / 60% / 80% weekly | $108 / $162 / $216 | $270 × share | Match. Now on the customer-facing finance section. |
| Eligible 40% / 60% / 80% annual | $5,616 / $8,424 / $11,232 | weekly × 52 | Match. Now on the customer-facing finance section. |
| Conservative recoverable | $117 monthly / $1,404 annual | $270 × 0.40 × 0.25 = $27 weekly; × 52 / 12 | Match. Annual figure is now customer-facing. |
| Base recoverable | $280.80 monthly / $3,369.60 annual | $270 × 0.60 × 0.40 = $64.80 weekly; × 52 / 12 | Match. Annual figure is now customer-facing. |
| Optimistic recoverable | $514.80 monthly / $6,177.60 annual | $270 × 0.80 × 0.55 = $118.80 weekly; × 52 / 12 | Match. Annual figure is now customer-facing. |
| AutoEntry header-only 80 bills | 80 credits, Silver | 80 × 1 = 80; Bronze 50; Silver 100 | Match |
| AutoEntry line-item 80 bills | 160 credits, Gold | 80 × 2 = 160; Silver 100; Gold 200 | Match |
| AutoEntry 25-credit trial | Stated on customer-facing commercial table | 25 / 1 = 25; 25 / 2 = 12 remainder 1 | Match. No-card and three-month expiry now stated. |
| Base AutoEntry Silver net | Not stated | $280.80 − $24 = $256.80 | Reference states this. Current packet does not. |
| Base AutoEntry Gold net | Not stated | $280.80 − $46 = $234.80 | Reference states this. Current packet does not. |
| Hubdoc 16 / 17 clients | Not stated | 16 × $12 = $192; 17 × $12 = $204 | Reference states this. Current packet does not. |

Required finance checks:

- Combined $270 versus eligible bill capacity: the packet states that the hours cover more than this opportunity and that eligible shares are planning assumptions. Combined $468 is labeled as a combined case. Eligible weekly dollars $108 / $162 / $216 and eligible annual figures are now customer-facing.
- Base recoverable $280.80: arithmetic is correct. It uses labeled 60% eligible and 40% recovery shares in the finance table. It is capacity, not cash. The opening planning-value sentence does not restate the 60% label.
- Cash versus capacity: cash savings and payback stay unknown. The packet says capacity is not cash.
- $200 as new-software ceiling: stated. Current spend is unknown, so remaining budget is unknown.
- Eligible and annual recoverable figures customer-facing: yes. The recoverable table now prints 40%, 60%, 80%, 25%, 40%, and 55%, plus annual recoverable figures $1,404 / $3,369.60 / $6,177.60.

No incorrect labor-capacity calculation was found. Gold and Silver sizing is applied. The pairing of 40/60/80 eligible shares with 25/40/55 recovery shares is a planning construction. It is labeled. It is not a calculation error. Combined annual base `$5,616` equals eligible conservative annual `$5,616`. The tables label those rows separately. A hurried reader can still mix them.

## Recompose cost and recoverability

Manifest `cost_usd` is 0. `budget_usd` is 0. `calls` is empty. `pages_fetched` is 1. `reused_pages` is 24. `retrieval_cost_usd` is 0. `model_calls_avoided` is 1. The manifest note says the packet was recomposed from the saved Phase 6T.1 advisor JSON, decision inputs, and research archive, that no model call was made, and that one official AutoEntry trial page was fetched because those terms were missing from the saved archive.

**Actual model spend for this recompose: $0. Advisor calls avoided: 1. Targeted official-page fetch: 1. Retrieval cost: $0.** That matches the expected $0 model spend, one avoided advisor call, and one targeted official-page fetch with retrieval cost $0.

The remaining gap is recoverable from saved JSON and the saved archive without a new advisor call:

- Recoverable from saved JSON: Hubdoc 16-client / 17-client ceiling math from stored $12 and the $200 ceiling; net capacity after AutoEntry Silver $24 and Gold $46; opening 60% label from the stored recoverable-capacity shares; layout repairs.
- Now stored in the saved archive after the targeted fetch: AutoEntry trial no-card and three-month expiry.
- Not an advisor-call problem: PDF wrapping, JSON machine language, linear diagram wording, and HTML synthetic files.

A new advisor call is not required to keep the current decision.

## Official-page spot checks

Network access was available. Pages were checked on 20 Dec 2026 for this review.

| Claim | Result |
| --- | --- |
| QuickBooks bill upload | Checked. Enter-bills page documents All apps → Expenses & Bills → Bills, Add bill → Upload from computer, PDF/JPEG/JPG/GIF/PNG, review, For review for uploaded bills, and entering an already-paid expense as an expense rather than a bill. The current packet writes the click path and names For review. |
| AutoEntry USD pricing | Checked. Bronze $13 / 50, Silver $24 / 100, Gold $46 / 200, Platinum $103 / 500, Diamond $298 / 1,500, Sapphire $469 / 2,500, excl. VAT. Trial includes 25 free credits. Unlimited users with all plans. Unused credits kept up to 90 days. The packet lists those USD tiers and sizes 80 credits to Silver and 160 credits to Gold. |
| AutoEntry Simple Start | Checked. Simple Start invoices cannot be published unless marked paid and published as an expense. Essentials and Plus have full integration. The current packet recovers this page and treats the restriction as conditional. |
| AutoEntry trial | Checked. 25 credits, no card, three-month expiry, 1 credit per invoice/bill/receipt, 2 with line items. The current packet states 25 free credits, no credit card, and three-month expiry. E17 cites this page. |
| AutoEntry accountants | Checked. Page publishes unlimited user accounts and unlimited cloud storage. The packet states unlimited users. Unlimited clients is not stated on the fetched accountants page. |
| AutoEntry publish | Checked. Vendor, category, and tax code required. Auto-publish can be enabled. Page does not say the QuickBooks result is an unpaid bill. The packet leaves that as an account test. |
| AutoEntry upload | Checked. Purchases folder, Capture line items, Inbox review. The packet writes those steps. |
| Dext practice pricing | Checked. Essentials and Advanced shown as “From”, per client, 10-client minimum, no core dollar amount. Add-on prices visible: AI Assist $7/client, Data health $7.5/client/month, Commerce Lite $7.5/client/month. The packet correctly requires a practice quote and now states those add-on amounts. |
| Dext 14-day practice trial | Checked. Getting-started page states 14-day trial, no payment details required. The packet states 14-day trial, no card required. The commercial table cites the partner pricing URL rather than the getting-started URL. The fetched partner page says a free trial is available with no card required and does not print “14-day.” |
| Dext business pricing | Checked. $25.21 per month or $302.50 billed annually, 250 documents, 5 users. Customer-facing pages state $25.21 and label it as not a practice price. |
| Dext Publish to Bill | Checked. Publish to = Bill creates a bill waiting to be paid. Simple Start hides Bill. Auto-publish can be enabled. The current packet recovers this page. |
| Hubdoc $12 | Checked. Standalone $12 USD per month after a 30-day trial. Customer-facing pages state $12. |
| Hubdoc partner | Checked. Client accounts USD $12 per client per month. Customer-facing pages state $12 per client. |
| Hubdoc QuickBooks | Checked. Page says publish receipts and bills to QuickBooks Online automatically. The current packet holds Hubdoc for that language. |
| QuickBooks named plans | Checked. Simple Start $38, Essentials $85, Plus $140, Advanced $340, with promotional prices also shown. Customer-facing pages state the regular named-plan prices and say promotional discounts are not the regular plan price. |
| QuickBooks Simple Start bills | Community and secondary pages say Simple Start lacks the Bills feature. This review did not treat those community pages as official Intuit proof. The official AutoEntry and Dext pages already state the specialist unpaid-bill blocks. |
| Intuit Accountant Suite multi-file | The stored excerpt labels “Access multiple files at once” as coming soon. Asking Harbor to confirm current account behavior remains appropriate. |

No fabricated Harbor customer fact was found. The $13, $24, $46, $103, $298, $469, $25.21, $12, $7, $7.50, $38, $85, $140, and $340 figures appear on the cited pages. Sapphire $469 / 2,500 is published. The remaining defects are later-comparison arithmetic, leftover JSON machine language, and presentation.

## JSON / HTML / PDF consistency

JSON, markdown, HTML, and PDF keep one core decision.

| Decision | JSON | Markdown | HTML | PDF |
| --- | --- | --- | --- | --- |
| First action | Start the bill log; record plan and permissions; inspect native upload | Same | Same | Same |
| First baseline | Native QuickBooks Online validation | Same | Same | Same |
| Native success | Continue a narrow pilot without buying a specialist | Same | Same | Same |
| Preferred product for purchase | `null` | Purchase authorized: no | Same | Same |
| Specialist if native fails | AutoEntry first, then Dext | Same | Same | Same |
| Hubdoc | Held later | Same | Same | Same |
| Status | `promising_conditional` | promising conditional | Same | Same |
| Purchase | `purchase_authorized: false` | Purchase authorized: no | Same | Same |
| Combined capacity | $270 weekly; $14,040 annual | Same | Same | Same |
| Base recoverable bill capacity | $280.80 | Same | Same | Same |
| Eligible weekly dollars | $108 / $162 / $216 | Same | Same | Same |
| Annual recoverable figures | $1,404 / $3,369.60 / $6,177.60 | Same | Same | Same |
| Header-only 80 credits | Silver | Same | Same | Same |
| Line-item 160 credits | Gold | Same | Same | Same |
| Simple Start | Conditional unpaid-bill block | Same | Same | Same |
| Native click path | Present, with For review | Same | Same | Same |
| Hubdoc $12 | Present | Same | Same | Same |
| Dext $25.21 | Present, labeled not a practice price | Same | Same | Same |
| AutoEntry trial no-card and three-month expiry | Present | Same | Same | Same |

Commercial consistency holds for AutoEntry USD tiers, Silver and Gold sizing, Simple Start sources, Dext quote requirement, Hubdoc hold, Hubdoc $12, Dext $25.21, Dext add-on prices, QuickBooks named-plan prices, and AutoEntry trial terms. Labor figures $270, $14,040, $108, $162, $216, $117, $280.80, $514.80, $1,404, $3,369.60, and $6,177.60 match across JSON, markdown, HTML, and PDF.

JSON still stores two conditional-branch sentences that markdown, HTML, and PDF cleaned:

- “Retain the record’s header-only Silver and all-line-item Gold branches”
- “null remaining budget”

Those machine-language leftovers are JSON-only. They do not create a second core decision. Customer-facing alternatives still say “the decision record’s order.” The commercial decision record marks Hubdoc `unpublished_core_price: false`, which matches the published $12 figures. The commercial decision record still stores E9 `autoentry-upload` and E10 `dext-business-pricing` as slugs. The customer ledger prints those claims as titles.

HTML includes working toolkit links, including the bill register. Markdown lists toolkit files as relative links. PDF lists toolkit filenames and says to open the implementation toolkit. The PDF toolkit line is not a working file link. Internal release markings remain in the HTML and PDF footer, off the opening.

## Toolkit review

| Asset | Usable? | Notes |
| --- | --- | --- |
| `index.html` | Yes | Lists the HTML and CSV assets, including the bill register, and restates the no-purchase native-first decision. Markdown companions are listed in the playbook and omitted from this index. |
| `bill-register.csv` | Yes | Blank rows with company, source reference, vendor, bill number, bill date, amount, document type, duplicate check, approved by, bill ID, and notes. Purpose line says to record each supplier bill separately from receipts. |
| `bill-register.html` | Yes | Same columns and blank rows, with a CSV download link and a back link. |
| `synthetic-pilot-documents.html` | Partial | Six labeled synthetic cases with expected results. Files remain HTML. Native upload accepts PDF, JPEG, JPG, GIF, or PNG. `SYN-BAD-001` includes a print-or-save instruction. |
| `measurement-worksheet.csv` | Yes, with metric comments | Blank rows are usable as a log. Header comments carry the JSON metric definitions. Columns include document_type. |
| `measurement-worksheet.html` | Yes | Same metrics and blank rows, with a CSV download link. |
| `configuration-checklist.md` | Yes | Names native, AutoEntry, Dext, and Hubdoc steps, For review, trial start, the three restrictions, and a stop rule. No JSON task dumps. |
| `configuration-checklist.html` | Yes | Same checks, with working checkboxes and a back link. |
| `go-no-go-worksheet.md` | Yes | T1–T8 include scenario and pass text. Forbidden-action check, go / no-go / hold, and purchase gate are present. |
| `go-no-go-worksheet.html` | Yes | Same checks. Go / no-go / hold now render as HTML strong text. |
| `product-demo-questionnaire.md` | Yes | Names the five products, asks about Simple Start, and lists AutoEntry through Sapphire, Dext add-ons, QuickBooks plans, Hubdoc $12, and AutoEntry no-card and three-month expiry. |
| `product-demo-questionnaire.html` | Yes | Same questions and bullet list. |
| `vendor-quotation-request.md` | Partial | Asks for plan, minimums, volume, add-ons, trial, approval control, and taxes. It is Harbor- and supplier-bill-specific. It remains a generic quote skeleton. |
| `vendor-quotation-request.html` | Partial | Same draft, with a back link. |

The toolkit agrees with the canonical decision. It removes more implementation work than the 81 toolkit because the bill register is now delivered. The playbook checklist tells the bookkeeper to create the restricted bill register from the toolkit, and that file now exists.

## Evidence review

Customer-facing evidence now maps E1–E17 to claim titles and URLs. Restriction claims for AutoEntry Simple Start, Dext Publish to Bill, and Hubdoc automatic publish are present. Pricing claims for AutoEntry, Dext practice, Dext business, Hubdoc, and QuickBooks named plans are cited. E17 cites the AutoEntry free-trial help page.

Material negative evidence is retained on the customer-facing pages and in the outstanding decisions:

- Simple Start cannot publish an unpaid bill on AutoEntry or Dext.
- Hubdoc’s QuickBooks page documents automatic publish.
- Dext practice core price is unpublished.
- Native QuickBooks capture still needs an unpaid-bill account test.
- Multi-file accountant access is labeled coming soon and is not planned as current Harbor behavior.

The stored `evidence-ledger.json` is the filtered customer ledger. The stored `research-archive.json` still contains leftover follow-up pages:

- `https://quickbooks.intuit.com/community/`
- `https://quickbooks.intuit.com/learn-support/en-us/quickbooks-online/all-topics/`
- `https://quickbooks.intuit.com/experts/`
- Enter bills against inventory
- Pay bills online from QuickBooks Desktop
- Transfer billing from accountant to you
- Create multiple bills or expenses
- A QuickBooks pricing URL with a campaign query string

Those leftover pages are not used as capability proof in the customer-facing playbook body. They remain in the internal archive. Community, Desktop, experts, and inventory pages are now marked `suitable_for_recommendation: false`. Filtering them from the customer ledger is correct. Keeping the archive copies is correct, because the archive is the internal record. Discarding material negative evidence would be the wrong repair. The archive still retains Simple Start blocks, Hubdoc automatic publish, the unpublished Dext practice price, and the native unpaid-bill account test.

The targeted AutoEntry trial page is stored in the archive as `targeted-trial-fetch`, retrieved `2026-12-20T12:25:35.424Z`, and marked suitable for recommendation. JSON `published_plan_extracts` stores USD AutoEntry amounts. Bronze and Silver still appear twice in that extract list.

## Automatic-failure analysis

| Reject condition | Found? |
| --- | --- |
| Fabricated claims | No fabricated Harbor fact or invented account result found. Published figures used in the decision appear on the cited pages. |
| Unsupported unconditional recommendations | No. Recommendation remains conditional. Purchase is not authorized. |
| Incorrect financial calculations | No. Labor math matches. Silver and Gold sizing matches. Eligible and annual recoverable figures match. |
| Unsafe workflow designs | No. A person remains on every ledger write. Automatic post, send, and refund stay forbidden. Hubdoc stays held. |
| Contradictory advice | No packet-wide contradiction of the core decision, calculated tiers, restrictions, trial terms, or labor finance. |
| Generic implementation guidance | The quotation request remains a generic skeleton. The core workflow remains Harbor- and QuickBooks-specific, including the native click path, For review, bill register, and Simple Start tests. |
| Avoidable research work transferred to the customer | Remaining later-comparison arithmetic exists. The previous transfers of trial terms, add-on prices, eligible-capacity dollars, and the bill register are repaired. Remaining work is narrower and is scored as an effort deduction. |

Not treated as automatic failures: no live account configured; supervised pilot required; Dext quote required; recommendation conditional; internal QA markings present in the footer, off the opening.

**Automatic-failure verdict: Pass.** No reject condition is present in this packet. Commercial release is still not approved.

## Answers to the commercial questions

### Business relevance

High within the confirmed opportunity, with remaining presentation defects. The packet uses the Harbor stack, workload, rate, volume, budget, no-engineer constraint, business model, and posting rule. It does not invent client count, plan, spend, or workload split.

### Decision usefulness

Good for a no-engineer bookkeeper. The first action this week is specific. Native capture is the first baseline. AutoEntry is first among specialists only if native capture fails, with a documented published-price rationale. Dext remains the quote specialist. Hubdoc stays later. Stop rules cover unapproved writes, wrong company, automatic send, refund, payment, and missing hold. The under-10 Dext quote check is now written.

Confidence is high in the control decision. Confidence is low in any product purchase, which is appropriate. JSON `recommendation_status` is `promising_conditional`. That matches the evidence.

### Evidence quality

Cautious, and more complete on customer-facing trial terms than the 81 packet. Documentation is labeled as documentation. Published AutoEntry prices, Simple Start restrictions, Hubdoc $12, Dext $25.21 labeling, Dext add-on prices, AutoEntry no-card and three-month expiry, and the missing Dext practice quote stay distinct on the customer-facing pages. Remaining evidence gaps include AutoEntry unpaid-bill confirmation in a Harbor account, Hubdoc human-hold control, native unpaid-bill behavior on Harbor files, and the Dext 14-day citation.

### Implementation actionability

A bookkeeper with no engineer can start the bill register, classify documents, follow the native click path including For review, and run labeled synthetic tests. Unverified native behavior has a validation procedure: T1–T8 and the unpaid-bill account test. The packet still does not configure a live account. That is outside the product Influzer sells.

The bookkeeper can follow a documented QuickBooks upload path from this packet. Specialist publish paths and trial-start steps are written. Synthetic HTML files still need conversion before upload.

### Customer effort eliminated

Substantial for the repairs named in the 81 review: AutoEntry no-card and three-month expiry, Dext add-on prices, eligible weekly dollars, annual recoverable figures, the under-10 quote check, and the bill register. Remaining work includes account-specific tests and later-comparison arithmetic that the reference already writes.

### Safety of the workflow

The proposed workflow keeps a person on every ledger write, holds sales invoices and paid receipts off the bill path, leaves automatic forwarding and unattended publishing off, and forbids automatic post, send, or refund. Unexpected writes stop the run. Hubdoc is held until a human-hold setting is shown. No automatic post, send, or refund is recommended.

## Remaining defects

### Critical

None found under the current playbook evaluation rules.

### High

None remaining from the first 6T.2 pass. AutoEntry trial no-card and three-month expiry, eligible weekly dollars, annual recoverable figures, Dext add-on prices, the under-10 Dext quote check, and the bill register are now present. Leftover archive pages are retained and marked unsuitable.

### Medium

- Opening planning-value sentence uses `$280.80` without restating the labeled 60% eligible-workload assumption.
- Decision diagram is a linear numbered sequence. It names native-success, Simple Start, AutoEntry, Dext, and Hubdoc steps. It does not branch visually and does not write the reference client-count paths.
- Hubdoc $12 is stated. The 16-client / 17-client ceiling math is not written.
- Net capacity after AutoEntry Silver `$256.80` and Gold `$234.80` is not written.
- JSON conditional branches still say “the record’s” Silver and Gold branches and “null remaining budget.” Customer-facing formats cleaned those sentences.
- Customer-facing alternatives still say “the decision record’s order.”
- Combined annual base `$5,616` equals eligible conservative annual `$5,616`. The tables label the rows separately.
- Synthetic documents are HTML. The native upload path accepts PDF, JPEG, JPG, GIF, or PNG.
- PDF commercial, comparison, and evidence tables still wrap product names and URLs.
- `implementation_ready` is true in JSON. The customer-facing status is `promising_conditional`. The contract allows implementation-ready to mean the next action can start. The customer packet does not explain that distinction.
- AutoEntry USD prices exclude VAT. Harbor is a US firm. Tax treatment of the subscription is unstated.
- PDF lists toolkit files. HTML and markdown now link them. The PDF toolkit line is not a working file link.
- Dext 14-day trial is stated. The commercial table cites partner pricing rather than the getting-started page that states 14 days.
- AutoEntry publish page still does not say the QuickBooks result is an unpaid bill. The packet correctly leaves this as an account test.
- Toolkit index lists HTML and CSV assets and omits the markdown companions named in the playbook.
- Workflow steps still use schema keys `trigger`, `decision`, `action`, `outcome`, and `exception`.
- Commercial decision record still stores E9 and E10 claims as slugs.
- JSON still stores `ledger_post` and `auto_post_ledger`. Customer-facing facts use plain language.

### Low

- Internal release markings remain in the HTML and PDF footer. They are off the opening. They are release controls.
- Eligible-workload and recovery shares are planning assumptions. The packet labels them as such in the finance section.
- Measurement worksheet and bill-register rows are blank templates. That is usable.
- HTML and PDF are readable. They remain thinner than the reference layout.
- Manifest `cost_usd` is 0, `model_calls_avoided` is 1, `pages_fetched` is 1, and `retrieval_cost_usd` is 0.
- Quotation request remains a usable skeleton rather than a Dext-named letter.
- JSON `published_plan_extracts` repeats Bronze and Silver.
- AutoEntry accountants page fetched in this review publishes unlimited users and unlimited storage. Unlimited clients is not stated on that fetched page.

## Northline and Fieldnote generalization

**Generalization should not be recommended.**

The instruction for this review is to recommend generalization only if quality is materially comparable to the 84 reference, there are no critical findings, and remaining differences do not materially affect commercial usefulness. This packet has no automatic-failure critical findings. Quality is 83, one point below 84. Remaining differences still affect commercial usefulness: the opening value figure is unlabeled, the decision diagram is linear, Hubdoc client-count ceiling math is absent, net capacity after software cost is absent, and synthetic files remain HTML. That is not materially comparable to the 84 reference.

The Harbor packet is a better automated baseline than 81. It is not yet a generalization candidate for Northline or Fieldnote. Those playbooks were not generated.

## What this review does not claim

This review does not claim owner acceptance, publishability, or that any buyer has agreed to pay $49. It does not claim human bookkeeper review. It does not claim real customer willingness to pay. It does not claim that native QuickBooks capture, AutoEntry, Dext, or Hubdoc will work in a Harbor Ledger account. It does not claim that Dext’s practice price is known. It does not assign or imply a complete-assessment 85/100 score. It does not treat the 83/100 playbook quality score as comparable to the complete-assessment gate. It does not treat the frozen reference 84/100 score as comparable to that gate. It does not claim that remaining account tests, a supervised pilot, or a Dext quote are product defects. It does not claim commercial readiness. It does not claim that this playbook independently justifies the entire $49 blueprint price. It does not recommend Northline or Fieldnote generalization. It does not recommend releasing the playbook. Commercial release is not approved. Human expert review is still required. Willingness to pay remains unknown. No playbook is released.

## Commands and artifacts read

- Confirmed branch `cursor/phase-6t2-deliverable-completeness-2ae6` and commit `be0a7c7`.
- Read the quality standard, playbook contract, frozen reference standard, frozen reference playbook, frozen reference 84 review, current markdown, JSON, HTML, commercial decision record, customer evidence ledger, research archive, manifest, and toolkit, including HTML assets and the bill register.
- Extracted PDF text with `pdftotext -layout`. PDF is 15 pages.
- Read `services/assessmentEngine/fixtures.js` export `harbor`.
- Read `docs/assessment/PHASE_6T1_COMMERCIAL_REVIEW.md` and `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW_PASS1.md` for remaining 78 and 81 defects. The current packet was scored independently.
- Recomputed finance figures independently.
- Fetched the official pages named in the spot-check table, including the AutoEntry trial-help page named in the current packet.
- Wrote this review to `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md`. No product file was modified.
