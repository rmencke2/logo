# Phase 6T.1 independent commercial review — automated Harbor Ledger supplier-bills playbook

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the playbook, the generator, or the Phase 6T.1 fixes, and did not edit product files. The only repository file written for this review is this document.

Scope: buyer-value review of the newly generated automated single-opportunity playbook at `docs/assessment/phase-6t1/harbor-ledger-supplier-bills/`. This is not a complete assessment review. Product files, generator code, tests, the frozen reference, and the generated packet were not modified. No assessment was regenerated. No paid model was called. Nothing was deployed, billed, or merged. The Harbor Ledger profile was treated as synthetic and was not rewritten. **Owner acceptance is not claimed.**

This evaluation uses `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md` and `docs/assessment/PLAYBOOK_CONTRACT.md`. It is not comparable to a complete Harbor assessment scored against the 85/100 release gate. No 85/100 complete-assessment score is assigned or implied.

Reviewed checkout: `cursor/phase-6t1-commercial-reliability-2ae6` at `2301207` (`Make playbook commercial decisions deterministic before generation.`). Current packet timestamp in JSON: `2026-12-20T11:29:35.897Z`. PDF creation timestamp: 20 Dec 2026 11:29:36 UTC.

Customer facts used, without rewriting the profile: Harbor Ledger is a 15-person US accounting firm that prepares monthly books and tax-ready packages for small shops. Stack: QuickBooks Online, Gmail, and Google Drive. No engineer. One bookkeeper retypes supplier bills and client receipts into QuickBooks Online, about 6 hours a week at $45, about 80 bills a month. Human gate: a person posts the ledger. Forbidden: automatic ledger post, send, or refund. Budget: $200 a month. Horizon: 30 days. Goal: reduce retyping of supplier bills. Profile is synthetic.

Artifacts read in full:

- `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md`
- `docs/assessment/PLAYBOOK_CONTRACT.md`
- `docs/assessment/reference/harbor-supplier-bill-v1/REFERENCE_STANDARD.md`
- `docs/assessment/reference/harbor-supplier-bill-v1/Harbor-Ledger-Supplier-Bill-Playbook.md`
- `docs/assessment/phase-6t1/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.md`
- `docs/assessment/phase-6t1/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.json`
- `docs/assessment/phase-6t1/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.html`
- PDF text from `pdftotext -layout docs/assessment/phase-6t1/harbor-ledger-supplier-bills/Harbor-Ledger-supplier-bills-playbook.pdf -` (11 pages)
- `docs/assessment/phase-6t1/harbor-ledger-supplier-bills/commercial-decision-record.json`
- `docs/assessment/phase-6t1/harbor-ledger-supplier-bills/evidence-ledger.json`
- `docs/assessment/phase-6t1/harbor-ledger-supplier-bills/manifest.json`
- Toolkit folder, including `index.html` and all six generated assets
- Customer profile: `services/assessmentEngine/fixtures.js` export `harbor`
- Frozen reference independent review: `docs/assessment/reference/harbor-supplier-bill-v1/reviews/PHASE_6S_REVISION_COMMERCIAL_REVIEW.md`
- Previous automated packet review: `docs/assessment/PHASE_6T_COMMERCIAL_REVIEW.md`
- Quality-gap analysis: `docs/assessment/PHASE_6T1_QUALITY_GAP.md`

Official pages checked on 20 Dec 2026 for this review are listed in the evidence section. A retrieved page is documentation, not Harbor account proof.

## Verdict

| Question | Answer |
| --- | --- |
| Playbook quality score | **78 / 100** |
| Previous automated packet score | **67 / 100** |
| Frozen reference playbook score | **84 / 100** |
| One decision across JSON, markdown, HTML, and PDF? | **Yes on the core decision, calculated AutoEntry tiers, Simple Start restrictions, Hubdoc hold, and labor finance.** |
| Automatic commercial failures found? | **No** |
| Automatic-failure verdict | **Pass. No reject condition is present.** |
| Useful as a blueprint component? | **Yes, as one opportunity chapter, with remaining presentation and toolkit gaps.** |
| Independently justifies the entire $49 blueprint price? | **Not required, and not claimed** |
| Commercial readiness | **Not claimed. Commercial release is not approved.** |
| Actual customer willingness to pay known? | **No** |
| Northline and Fieldnote generalization recommended? | **No. Quality is improved and is not materially comparable to the 84 reference.** |
| Review type | Independent model review |

The current playbook keeps one core decision: keep QuickBooks Online, keep a person on every ledger write, start with the improved manual process, test native QuickBooks capture first in an isolated company, test AutoEntry first if native capture fails and the plan permits unpaid-bill publish, evaluate Dext next with a written practice quote, hold Hubdoc for documented automatic publish, and buy nothing yet. JSON, markdown, HTML, and PDF keep that decision. Status is `promising_conditional`. `purchase_authorized` is false. `preferred_product` is null.

The previous 67/100 packet listed AutoEntry Gold and then sized 160 two-credit bills above both shown US tiers. This packet sizes 80 header-only credits to Silver and 160 two-credit bills to Gold, and the narrative matches that calculation. Simple Start restrictions for AutoEntry and Dext are present, sourced, and treated as conditional because the customer plan is unknown. Hubdoc is compared and held. Specialists are ordered. The native QuickBooks click path is written. Labor finance remains $270 weekly, $280.80 base recoverable monthly, and $14,040 annual combined capacity. Capacity is labeled as capacity, not cash.

Those repairs remove the two automatic failures named in the 67 review. Remaining defects are presentation dumps, incomplete customer-facing commercial extracts, leftover evidence pages, and toolkit files that are still only partly usable. The packet is more useful than 67. It is not yet at the 84 reference standard.

This is an independent model review of a synthetic benchmark. It is not a human bookkeeper review. It is not real customer willingness to pay.

## Playbook quality scores

Scores follow the five dimensions in `PLAYBOOK_QUALITY_STANDARD.md`. Each dimension is out of 20. Scores are not inflated. A playbook score is not a complete-assessment score.

| Dimension | Score | Pass condition | Judgment |
| --- | ---: | --- | --- |
| Business relevance | 17 / 20 | Uses the confirmed problem, stack, constraints, budget, and posting rule. Does not invent customer facts. | The packet uses Harbor’s stack, 6-hour pool, $45 rate, 80-bill volume, no-engineer constraint, $200 ceiling, 30-day horizon, business model, and human posting rule. Unknowns stay unknown. The executive summary now leads with the confirmed workload. Deducted because the opening still uses a productized draft-and-post title, hypotheses remain a schema dump, and JSON still stores `ledger_post` and `auto_post_ledger` even though the customer-facing facts now use plain language. |
| Decision usefulness | 16 / 20 | Names a preferred strategy, alternatives, stop rules, and conditional branches. | A first action, native-first test, AutoEntry-then-Dext specialist order, Hubdoc hold, stop rules, and conditional branches are present. Simple Start branches now state the published unpaid-bill blocks. Deducted because there is no decision diagram, customer-facing alternatives are titles without the JSON use text, specialist trial steps are thinner than the reference, and one branch still says to retain “the record’s” Silver and Gold branches. |
| Evidence quality | 16 / 20 | Material claims trace to official sources or labeled assumptions. Published prices, applicable plans, and customer quotes stay distinct. | Documentation is labeled as documentation. AutoEntry USD tiers, Silver and Gold sizing, Simple Start sources, Dext quote requirement, and Hubdoc automatic-publish language now appear on the customer-facing pages. Deducted because Hubdoc $12, Dext $25.21, QuickBooks named-plan prices, and trial terms sit in JSON and are omitted from the customer-facing commercial section; leftover community, Desktop, experts, and inventory pages remain stored as recommendation-suitable; JSON `published_plan_extracts` stores non-USD amounts in `monthly_usd`; and E9 and E10 claims are slugs. |
| Implementation actionability | 15 / 20 | A bookkeeper can start the next action with checklists, tests, and worksheets. Unverified click paths have a validation procedure. | The bookkeeper can start the log, follow All apps → Expenses & Bills → Bills → Add bill → Upload from computer, and run T1–T8 with labeled synthetic files. The configuration checklist now names the documented path and the three restrictions. Deducted because the checklist still dumps JSON task objects, the demo questionnaire and quote request stay generic, T1–T8 omit JSON scenario text, synthetic files remain HTML, specialist click paths are unwritten, and the official For review step is not named. |
| Customer effort eliminated | 14 / 20 | Research, comparison, pricing conditions, and pilot design are already done. Remaining work is account-specific, not open-ended search. | Gold and Silver sizing, Simple Start research, Hubdoc hold, specialist order, and the native menu path are now done. Deducted because the customer-facing packet claims trial terms are extracted and then omits those terms, Hubdoc $12 is not stated on the customer-facing commercial pages, the demo questionnaire stops at AutoEntry Silver, and the bookkeeper still has to design the AutoEntry and Dext trial click paths. |

Arithmetic:

- 17 + 16 = 33
- 33 + 16 = 49
- 49 + 15 = 64
- 64 + 14 = **78**

**Playbook quality total: 78 / 100.**

This 78 is a playbook quality score only. It does not authorize complete-assessment release. It is not an 85/100 result. The complete-assessment gate remains `node scripts/verify-assessment-release.js` at 85/100. The frozen reference score of 84/100 and the previous automated score of 67/100 are also playbook scores and are not comparable to that gate.

## Dimension-by-dimension comparison against 67 and 84

| Dimension | Previous 67 | This packet | Reference 84 | Change from 67 | Gap to 84 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Business relevance | 15 | 17 | 18 | +2 | 1 |
| Decision usefulness | 14 | 16 | 17 | +2 | 1 |
| Evidence quality | 14 | 16 | 17 | +2 | 1 |
| Implementation actionability | 13 | 15 | 16 | +2 | 1 |
| Customer effort eliminated | 11 | 14 | 16 | +3 | 2 |
| Total | 67 | 78 | 84 | +11 | 6 |

### Business relevance

The 67 packet used Harbor’s stack, hours, rate, volume, budget, and posting rule, then rendered the human gate and forbidden actions as `ledger_post` and `auto_post_ledger`, omitted the workload from the executive summary, and omitted the business model. This packet restates 6 hours, $45, about 80 bills, the business model, and plain-language human gate and forbidden actions. That is the main relevance repair.

The 84 reference opens with the confirmed retyping problem and the mixed bill-and-receipt pool. This packet still opens with “Draft supplier bills and let a person post them.” Hypotheses remain concatenated schema text. Those remaining presentation defects keep relevance one point below the reference.

### Decision usefulness

The 67 packet left AutoEntry and Dext unordered, treated Simple Start as an unstated exclusion, omitted Hubdoc, and had no specialist order. This packet orders AutoEntry first among specialists if native capture fails, then Dext with a written practice quote, and holds Hubdoc. The Simple Start branches now change the specialist path. Identical Dext-first wording is not required. A usable specialist order is required, and this packet now has one.

The 84 reference also has a decision diagram, fuller conditional paths for client count and Hubdoc price, and specialist trial steps. This packet has no diagram. Customer-facing alternatives list titles only. The under-10 Dext quote check is thinner than the reference. Those gaps keep decision usefulness one point below 84.

### Evidence quality

The 67 packet listed Gold and then treated higher tiers as unpublished. Simple Start, Dext Publish to Bill, and Hubdoc pages were not recovered. The customer evidence list was URLs without claims. This packet applies Gold and Silver, cites the AutoEntry and Dext Simple Start pages, cites Hubdoc automatic publish, and maps E1–E16 to claim titles.

The 84 reference also states Hubdoc $12, Dext $25.21 as a business figure, AutoEntry trial no-card and three-month expiry, and AutoEntry unlimited clients. JSON now stores several of those figures. The customer-facing commercial section does not. Leftover community, Desktop, experts, and inventory pages remain in the evidence ledger as recommendation-suitable. Those gaps keep evidence one point below 84.

### Implementation actionability

The 67 packet had tests and a log, and no native click path. This packet writes the official upload path, names accepted file types, and adds a stop at menu inspection if no safe test company exists. The configuration checklist now includes the path and the three restrictions.

The 84 reference writes numbered click steps, names For review, and gives Dext and AutoEntry trial steps. This packet still dumps JSON into the checklist, keeps generic questionnaires, omits T1–T8 scenario text, and leaves synthetic files as HTML. Those gaps keep actionability one point below 84.

### Customer effort eliminated

The 67 packet asked the reader to treat listed Gold as a quote problem and to discover Simple Start blocks the official pages already state. This packet calculates and applies those published conditions. Native menus are written. Hubdoc is compared.

The 84 reference also extracts Hubdoc $12, trial terms, Dext business-versus-practice distinction, and specialist trial steps onto the customer-facing pages. This packet’s effort claim says trial terms are already extracted. The customer-facing packet does not show those terms. The demo questionnaire lists AutoEntry Bronze and Silver and stops before Gold. Those remaining transfers of published research keep effort two points below 84.

## Required checks

### 1. Gold and Silver sizing

**Yes. Gold is the lowest published tier covering 160 two-credit bills. Silver covers 80 header-only credits. The narrative matches the calculated tiers.**

Independent recomputation:

| Case | Credits | Lowest covering published tier | Packet |
| --- | ---: | --- | --- |
| 80 header-only bills | 80 × 1 = 80 | Silver 100 / $24. Bronze 50 is insufficient | Silver |
| 80 line-item bills | 80 × 2 = 160 | Gold 200 / $46. Silver 100 is insufficient | Gold |

JSON, the commercial decision record, markdown, HTML, and PDF all state that Silver covers 80 credits and Gold covers 160 credits. Line-item need stays unknown. Neither case is treated as the customer fact. The previous “above both shown US tiers” sentence is gone.

### 2. Simple Start restrictions

**Yes. AutoEntry and Dext Simple Start restrictions are present, sourced, and conditional because the customer plan is unknown.**

The packet states that Simple Start cannot publish an unpaid bill and that a paid-expense publish is not an unpaid supplier bill. AutoEntry is sourced to `https://help.autoentry.com/en/articles/1635807-what-version-of-quickbooks-online-does-autoentry-work-with`. Dext is sourced to `https://help.dext.com/en/articles/377056-how-to-publish-documents-from-dext-to-quickbooks-online`. The packet also states that the customer plan is unknown and that unpaid-bill publish should not be planned on a blocked product if the plan is Simple Start. T7 tests that Simple Start does not advance to unpaid-bill publish.

### 3. Hubdoc comparison and hold

**Yes. Hubdoc is compared and held for documented automatic publish.**

The strategy holds Hubdoc pending proof of a no-write hold and a human-only publish path. Commercial information marks Hubdoc `held_later` because documented automatic publish conflicts with the human ledger gate until a hold setting is shown. The source is `https://www.hubdoc.com/quickbooks`. Customer-facing pages cite Hubdoc pricing URLs and do not state the published $12 figures.

### 4. Specialist order

**Yes. Specialists are ordered.**

If native capture fails or leaves material retyping, and the ledger plan permits unpaid-bill publishing, the packet tests AutoEntry first and evaluates Dext next with a written practice quote. The reference order is Dext then AutoEntry. This review does not require identical specialist order. It requires an order. This packet has one.

### 5. Native QuickBooks click path

**Yes. The native click path is present.**

The immediate action and configuration section write All apps → Expenses & Bills → Bills → Add bill → Upload from computer. The commercial section repeats All apps → Expenses & Bills → Bills, then upload and review before a person saves the bill. The source is the official enter-bills page. The official For review tab is not named.

### 6. Labor finance

**Yes. $270 weekly, $280.80 base recoverable monthly, and $14,040 annual combined capacity are present. Capacity is labeled as capacity, not cash.**

See the finance section below.

### 7. JSON / markdown / HTML / PDF consistency

**Yes on the core decision, calculated tiers, restrictions, and labor finance.** JSON stores additional commercial extracts that the customer-facing formats omit. See the consistency section below.

### 8. Toolkit completeness and usability

The toolkit index lists every generated asset. Synthetic documents, the go/no-go worksheet, and the measurement CSV are usable enough to start a supervised test. The configuration checklist, demo questionnaire, and quotation request remain only partly usable. See the toolkit review below.

### 9. Evidence traceability

Customer-facing E1–E16 map claims to URLs. The stored evidence ledger still contains leftover community, Desktop, experts, and inventory pages marked recommendation-suitable. See the evidence review below.

### 10. Remaining rendering defects

Schema keys, JSON dumps, and generic toolkit text remain. See remaining defects below.

### 11. Automatic failures

No automatic failure is present. See the automatic-failure analysis below.

### 12. Official-page checks

Official pages were checked. A retrieved page is documentation, not Harbor account proof. See the official-page section below.

## Five value distinctions required by this review

### 1. Value of this playbook as a component of the complete $49 blueprint

Useful as one opportunity chapter.

As one opportunity chapter, the packet can tell a practice lead to keep QuickBooks Online, keep a person on every ledger write, start a timing log, test native capture before any specialist, apply Simple Start blocks if that plan is confirmed, size AutoEntry to Silver or Gold, and hold Hubdoc. Finance uses the eligible workload and labels capacity as capacity. Confirmed hours, rate, volume, and business model appear on the customer-facing pages.

A complete $49 blueprint still has to cover the rest of Harbor’s confirmed work. This packet covers only supplier-bill retyping. Inside that narrow scope, the chapter is closer to the reference than the 67 packet. Remaining schema dumps, omitted customer-facing prices, and thin toolkit files still keep it below the reference chapter. Whether the complete blueprint is worth $49 remains unvalidated. This playbook is not required to carry the entire $49 price by itself, and this review does not claim that it does.

### 2. Potential standalone commercial value

Standalone value is partial.

A bookkeeper can start the log, follow the native upload path, and run a synthetic isolated test this week. That is more than a one-line “try OCR” answer, and more than the 67 packet. Standalone value still stops before a purchase decision. No product is approved for purchase. Dext’s practice price is unpublished, which is expected. Native, AutoEntry, and Dext behavior in a Harbor company is untested. Cash savings are unknown. A buyer who received the PDF would still have to convert HTML fixtures, read schema dumps, and look up Hubdoc $12 and trial terms that JSON already stores.

This reviewer would not treat the packet as a finished standalone consulting deliverable. Influzer does not sell completed consulting, live account configuration, a negotiated vendor contract, or guaranteed production implementation. Standalone willingness to pay is unknown.

### 3. Product research completed on the customer’s behalf

Influzer completed more of the research that can be done without Harbor account access than the 67 packet:

- Kept the opportunity on unpaid supplier bills and held sales invoices and paid receipts off the bill path.
- Named native QuickBooks capture as the first account test and wrote the official click path.
- Ordered AutoEntry first among specialists if native capture fails, then Dext with a written practice quote.
- Held Hubdoc for documented automatic publish.
- Extracted AutoEntry Bronze $13 / 50, Silver $24 / 100, Gold $46 / 200, Platinum $103 / 500, Diamond $298 / 1,500, and Sapphire $469 / 2,500.
- Sized 80 header-only bills to Silver and 80 two-credit bills to Gold.
- Recovered AutoEntry and Dext Simple Start unpaid-bill publish blocks, with sources.
- Recorded Dext’s 10-client practice minimum and required a written practice quote.
- Distinguished published figures from customer quotes in the commercial rules.
- Wrote clarification questions, labeled unknowns, synthetic documents, a test suite, and a stop rule.
- Split mixed labor from eligible bill capacity and labeled cash as unknown.

JSON also stores Hubdoc $12, Dext $25.21 as a business figure, QuickBooks named-plan prices, AutoEntry 25 trial credits, and Dext 14-day trial terms. Those extracts are incomplete on the customer-facing pages. AutoEntry unlimited clients, trial no-card terms, and three-month expiry were available to this review and are not recovered into the customer-facing packet.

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

The packet still leaves some published research unfinished on the customer-facing pages: Hubdoc $12, trial terms, Dext $25.21 labeling, and specialist trial click paths. Those remaining gaps are quality defects. They are narrower than the 67 packet’s Gold and Simple Start transfers.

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
| Native click path | Present, with a stop rule if menus differ | Present, with a stop at menu inspection if no test company exists |
| Customer-facing workload facts | 6 hours, $45, 80 bills | Present in the executive summary and section 3 |
| Decision diagram | Present | Absent |
| Hubdoc $12 on customer-facing pages | Present | Cited as URLs; dollar amounts omitted |
| Specialist trial click paths | Present | Absent |

The native-first baseline, human gate, Gold sizing, Simple Start branches, and Hubdoc hold now match the reference quality that those items are researched before the customer is asked to act. The automated plan remains less useful than the reference on customer-facing commercial completeness, specialist trial steps, toolkit usability, and layout. A 78 score records that remaining gap. It does not treat 78 as comparable to 84.

## Harbor unknowns

**Harbor unknowns were not invented.**

Confirmed facts in JSON match `fixtures.js` export `harbor`: 15 people, US, accounting, QuickBooks Online / Gmail / Google Drive, no engineer, one bookkeeper, 6 hours a week at $45, about 80 bills a month, human ledger post, forbidden automatic post/send/refund, $200 monthly budget, 30-day horizon, goal to reduce retyping of supplier bills, business model monthly books and tax-ready packages for small shops.

The customer-facing confirmed-facts list includes hours, rate, volume, human gate, company, people, region, stack, no engineer, budget, horizon, business model, the retyping statement, and forbidden actions. Finance shows $270, which is consistent with 1 × 6 × $45. The executive summary now restates those workload inputs.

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

**Labor math is correct. Cash savings remain unknown. $200 is treated as the new-software ceiling. AutoEntry 160-credit sizing now uses Gold.**

Independent recomputation:

| Figure | Packet | Recalculation | Result |
| --- | --- | --- | --- |
| Weekly combined pool | $270 | 1 × 6 × $45 = $270 | Match. Inputs are in JSON, the profile, and customer-facing section 3. |
| Annual combined capacity | $14,040 | $270 × 52 = $14,040 | Match. Customer-facing pages print `$14040`. |
| Combined 25% / 40% / 55% monthly | $292.50 / $468 / $643.50 in JSON | $14,040 × share / 12 | Match in JSON. Omitted from the customer-facing finance section. |
| Eligible 40% / 60% / 80% weekly | $108 / $162 / $216 in JSON | $270 × share | Match in JSON. Customer-facing table shows shares, not weekly eligible dollars. |
| Conservative recoverable | $117 monthly / $1,404 annual | $270 × 0.40 × 0.25 = $27 weekly; × 52 / 12 | Match. Annual figure is in JSON. |
| Base recoverable | $280.80 monthly / $3,369.60 annual | $270 × 0.60 × 0.40 = $64.80 weekly; × 52 / 12 | Match. Annual figure is in JSON. |
| Optimistic recoverable | $514.80 monthly / $6,177.60 annual | $270 × 0.80 × 0.55 = $118.80 weekly; × 52 / 12 | Match. Annual figure is in JSON. |
| AutoEntry header-only 80 bills | 80 credits, Silver | 80 × 1 = 80; Bronze 50; Silver 100 | Match |
| AutoEntry line-item 80 bills | 160 credits, Gold | 80 × 2 = 160; Silver 100; Gold 200 | Match |
| AutoEntry 25-credit trial | Stored in JSON terms | 25 / 1 = 25; 25 / 2 = 12 remainder 1 | JSON records 25 trial credits. Customer-facing pages omit the trial. |

Required finance checks:

- Combined $270 versus eligible bill capacity: the packet states that the hours cover more than this opportunity and that eligible shares are planning assumptions. Annual combined capacity is now on the customer-facing finance section. Combined $468 remains JSON-only.
- Base recoverable $280.80: arithmetic is correct. It uses labeled 60% eligible and 40% recovery shares. It is capacity, not cash.
- Cash versus capacity: cash savings and payback stay unknown. The packet says capacity is not cash.
- $200 as new-software ceiling: stated. Current spend is unknown, so remaining budget is unknown.

No incorrect labor-capacity calculation was found. Gold and Silver sizing is now applied. The pairing of 40/60/80 eligible shares with 25/40/55 recovery shares is a planning construction. It is labeled. It is not a calculation error.

## Official-page spot checks

Network access was available. Pages were checked on 20 Dec 2026 for this review.

| Claim | Result |
| --- | --- |
| QuickBooks bill upload | Checked. Enter-bills page documents All apps → Expenses & Bills → Bills, Add bill → Upload from computer, PDF/JPEG/JPG/GIF/PNG, review, For review for uploaded bills, and entering an already-paid expense as an expense rather than a bill. The current packet writes the click path and does not name For review. |
| AutoEntry USD pricing | Checked. Bronze $13 / 50, Silver $24 / 100, Gold $46 / 200, Platinum $103 / 500, Diamond $298 / 1,500, Sapphire $469 / 2,500, excl. VAT. Trial includes 25 free credits. The packet lists those USD tiers and sizes 80 credits to Silver and 160 credits to Gold. |
| AutoEntry Simple Start | Checked. Simple Start invoices cannot be published unless marked paid and published as an expense. Essentials and Plus have full integration. The current packet recovers this page and treats the restriction as conditional. |
| AutoEntry trial | Checked. 25 credits, no card, three-month expiry, 1 credit per invoice/bill/receipt, 2 with line items. JSON records 25 trial credits. The customer-facing packet omits trial terms. No-card and three-month expiry are not recovered. |
| AutoEntry accountants | Checked. Page publishes unlimited user accounts and unlimited cloud storage. Unlimited clients is not recovered into the packet. |
| Dext practice pricing | Checked. Essentials and Advanced shown as “From”, per client, 10-client minimum, no core dollar amount. Add-on prices visible. The stored excerpt includes a 14-day trial. The packet correctly requires a practice quote. Customer-facing pages mention the 10-client minimum and omit the unpublished-price detail that JSON stores. |
| Dext business pricing | Checked. $25.21 per month or $302.50 billed annually, 250 documents, 5 users. JSON labels this as not a practice price. Customer-facing pages omit $25.21. |
| Dext Publish to Bill | Checked. Publish to = Bill creates a bill waiting to be paid. Simple Start hides Bill. Auto-publish can be enabled. The current packet recovers this page. |
| Hubdoc $12 | Checked. Standalone $12 USD per month after a 30-day trial. JSON stores $12. Customer-facing pages cite the pricing URL and omit $12. |
| Hubdoc partner | Checked. Client accounts USD $12 per client per month. JSON stores that advisor reference. Customer-facing pages cite the URL and omit $12. |
| Hubdoc QuickBooks | Checked. Page says publish receipts and bills to QuickBooks Online automatically. The current packet holds Hubdoc for that language. |
| QuickBooks named plans | Checked. Simple Start $38, Essentials $85, Plus $140, Advanced $340, with promotional prices also shown. JSON stores the regular named-plan prices. Customer-facing pages cite the pricing URL and omit the named-plan table. |
| QuickBooks Simple Start bills | Community and secondary pages say Simple Start lacks the Bills feature. This review did not treat those community pages as official Intuit proof. The official AutoEntry and Dext pages already state the specialist unpaid-bill blocks. |
| Intuit Accountant Suite multi-file | The stored excerpt labels “Access multiple files at once” as coming soon. Asking Harbor to confirm current account behavior remains appropriate. |

No fabricated Harbor customer fact was found. The $13, $24, $46, $103, $298, $469, $25.21, $12, $38, $85, $140, and $340 figures appear on the cited pages. Sapphire $469 / 2,500 is published. The remaining defects are incomplete customer-facing application of recovered JSON extracts, leftover evidence pages, and presentation.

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
| Status | `promising_conditional` | promising_conditional | Same | Same |
| Purchase | `purchase_authorized: false` | Purchase authorized: no | Same | Same |
| Combined capacity | $270 weekly; $14,040 annual | Same | Same | Same |
| Base recoverable bill capacity | $280.80 | Same | Same | Same |
| Header-only 80 credits | Silver | Same | Same | Same |
| Line-item 160 credits | Gold | Same | Same | Same |
| Simple Start | Conditional unpaid-bill block | Same | Same | Same |
| Native click path | Present | Same | Same | Same |

Commercial consistency holds for AutoEntry USD tiers, Silver and Gold sizing, Simple Start sources, Dext quote requirement, and Hubdoc hold. Labor figures $270, $14,040, $117, $280.80, and $514.80 match across JSON, markdown, HTML, and PDF.

JSON stores additional commercial extracts that markdown, HTML, and PDF omit:

- Hubdoc $12 standalone and $12 per advisor client
- Dext $25.21 business figure, labeled as not a practice price
- QuickBooks Simple Start $38, Essentials $85, Plus $140, Advanced $340
- AutoEntry 25 trial credits and Dext 14-day trial terms
- Combined $468 monthly capacity and annual recoverable figures

Those omissions are completeness defects. They do not create a second core decision. The commercial decision record marks Hubdoc `unpublished_core_price: true` even though Hubdoc $12 is published and stored in JSON commercial information. That machine-field error is not repeated as a customer-facing price claim.

HTML includes a working toolkit index link. Markdown and PDF tell the reader to open the toolkit. The PDF toolkit line is not a working file link. Internal release markings remain in the HTML and PDF footer, off the opening.

## Toolkit review

| Asset | Usable? | Notes |
| --- | --- | --- |
| `index.html` | Yes | Lists every generated file and restates the no-purchase native-first decision. |
| `synthetic-pilot-documents.html` | Partial | Six labeled synthetic cases with expected results. Files remain HTML. Native upload accepts PDF, JPEG, JPG, GIF, or PNG. `SYN-BAD-001` includes a print-or-save instruction. |
| `measurement-worksheet.csv` | Partial | Blank rows are usable as a log. Columns are date, phase, item_id, minutes_to_ready, fields_corrected, exception_reason, approved_by_person, wrong_outcome, notes. JSON metrics also ask for hours per bill, exception rate, days to post, review time, extraction correction rate, and control breaches. The CSV does not name those metric definitions. |
| `configuration-checklist.md` | Partial | Now names the documented path and the three restrictions, plus a stop rule. The six checklist tasks are still JSON object dumps. Auto-publish, plan, and review settings are not written as named product checks beyond the restriction lines. |
| `go-no-go-worksheet.md` | Yes, with a thin go rule | T1–T8, forbidden-action check, hold if quote or remaining budget is unknown, and go / no-go / hold. The handling-time row says the playbook go rule must be met. The playbook go rule is lower measured hours, not a numeric 25% threshold. |
| `product-demo-questionnaire.md` | Partial | Names the five products and asks about Simple Start. Question 2 still asks about a “wrong document, ticket, or record type.” Question 5 lists AutoEntry Bronze and Silver and omits Gold. |
| `vendor-quotation-request.md` | Partial | Asks for plan, minimums, volume, add-ons, trial, approval control, and taxes. It remains generic and pastes the five unanswered customer questions into the vendor email. |

The toolkit agrees with the canonical decision. It does not yet remove as much implementation work as the reference toolkit.

## Evidence review

Customer-facing evidence now maps E1–E16 to claim titles and URLs. Restriction claims for AutoEntry Simple Start, Dext Publish to Bill, and Hubdoc automatic publish are present. Pricing claims for AutoEntry, Dext practice, Hubdoc, and QuickBooks named plans are cited.

JSON evidence stores `supports`-style claim titles. Markdown, HTML, and PDF now print those titles. That repairs the 67 defect of URLs without claims. E9 `autoentry-upload` and E10 `dext-business-pricing` remain slugs.

The stored `evidence-ledger.json` still contains leftover follow-up pages marked `suitable_for_recommendation: true`:

- `https://quickbooks.intuit.com/community/`
- `https://quickbooks.intuit.com/learn-support/en-us/quickbooks-online/all-topics/`
- `https://quickbooks.intuit.com/experts/`
- Enter bills against inventory, a Desktop inventory page
- Pay bills online from QuickBooks Desktop
- Transfer billing from accountant to you
- Create multiple bills or expenses

Those leftover pages are not used as capability proof in the customer-facing playbook body. They remain in the stored ledger and in some capability traces. Community, Desktop, experts, and inventory pages are not Harbor Online bill-upload proof.

AutoEntry pricing and Dext practice pricing are marked `suitable_for_recommendation: false` in the ledger even though the packet uses those pages for published prices. Several stored excerpts remain page chrome. Capability traces still attach leftover URLs to native QuickBooks capabilities.

The customer-facing comparison table’s Hubdoc evidence line describes key data extraction and omits the automatic-publish language that the commercial section states.

## Automatic-failure analysis

| Reject condition | Found? |
| --- | --- |
| Fabricated claims | No fabricated Harbor fact or invented account result found. Published figures used in the decision appear on the cited pages. |
| Unsupported unconditional recommendations | No. Recommendation remains conditional. Purchase is not authorized. |
| Incorrect financial calculations | No. Labor math matches. Silver and Gold sizing matches. |
| Unsafe workflow designs | No. A person remains on every ledger write. Automatic post, send, and refund stay forbidden. Hubdoc stays held. |
| Contradictory advice | No packet-wide contradiction of the core decision, calculated tiers, restrictions, or labor finance. The previous Gold-listed / Gold-unused contradiction is repaired. |
| Generic implementation guidance | Present in the toolkit questionnaires. The core workflow remains Harbor- and QuickBooks-specific, including the native click path and Simple Start tests. |
| Avoidable research work transferred to the customer | Remaining customer-facing omissions exist. The previous transfers of Gold sizing and Simple Start research are repaired. Remaining work is narrower and is scored as an effort deduction. |

Not treated as automatic failures: no live account configured; supervised pilot required; Dext quote required; recommendation conditional; internal QA markings present in the footer, off the opening.

**Automatic-failure verdict: Pass.** No reject condition is present in this packet. Commercial release is still not approved.

## Answers to the commercial questions

### Business relevance

High within the confirmed opportunity, with remaining presentation defects. The packet uses the Harbor stack, workload, rate, volume, budget, no-engineer constraint, business model, and posting rule. It does not invent client count, plan, spend, or workload split.

### Decision usefulness

Good for a no-engineer bookkeeper. The first action this week is specific. Native capture is the first baseline. AutoEntry is first among specialists only if native capture fails. Dext remains the quote specialist. Hubdoc stays later. Stop rules cover unapproved writes, wrong company, automatic send, refund, payment, and missing hold.

Confidence is high in the control decision. Confidence is low in any product purchase, which is appropriate. JSON `recommendation_status` is `promising_conditional`. That matches the evidence.

### Evidence quality

Cautious, and more complete than the 67 packet. Documentation is labeled as documentation. Published AutoEntry prices, Simple Start restrictions, and the missing Dext practice quote stay distinct on the customer-facing pages. Remaining evidence gaps include AutoEntry unpaid-bill confirmation in a Harbor account, Hubdoc human-hold control, native unpaid-bill behavior on Harbor files, omitted customer-facing Hubdoc and trial figures, and leftover ledger pages.

### Implementation actionability

A bookkeeper with no engineer can start the log, classify documents, follow the native click path, and run labeled synthetic tests. Unverified native behavior has a validation procedure: T1–T8 and the unpaid-bill account test. The packet still does not configure a live account. That is outside the product Influzer sells.

The bookkeeper can follow a documented QuickBooks upload path from this packet. Specialist trial click paths remain unwritten. Toolkit dumps and generic questionnaires still slow the start.

### Customer effort eliminated

Substantial for the repairs named in the 67 review: Gold sizing, Simple Start research, Hubdoc comparison, specialist order, and native menus. Remaining work includes account-specific tests and some published figures that JSON recovered and the customer-facing packet omitted.

### Safety of the workflow

The proposed workflow keeps a person on every ledger write, holds sales invoices and paid receipts off the bill path, leaves automatic forwarding and unattended publishing off, and forbids automatic post, send, or refund. Unexpected writes stop the run. Hubdoc is held until a human-hold setting is shown. No automatic post, send, or refund is recommended.

## Remaining defects

### Critical

None found under the current playbook evaluation rules. The two critical defects named in the 67 review are repaired: Gold now sizes 160 credits, and Simple Start restrictions are stated from official pages.

### High

- Customer-facing commercial pages omit Hubdoc $12, Dext $25.21 labeling, QuickBooks named-plan prices, and trial terms that JSON already stores. The effort claim says trial terms are already extracted.
- No decision diagram.
- Specialist AutoEntry and Dext trial click paths are unwritten.
- Toolkit configuration checklist still dumps JSON task objects. Demo questionnaire and quotation request remain generic. The demo price question stops at AutoEntry Silver.
- Evidence ledger still stores community, Desktop, experts, and inventory pages as recommendation-suitable.
- JSON `published_plan_extracts` stores Canadian, Australian, and New Zealand amounts in `monthly_usd`.

### Medium

- Hypotheses, capability requirements, workflow, configuration, checklist, measurement, and go/no-go are still rendered as schema dumps.
- Customer-facing T1–T8 show pass criteria and omit the JSON scenario text.
- Customer-facing alternatives list titles and omit the JSON use text.
- Synthetic documents are HTML. The native upload path accepts PDF, JPEG, JPG, GIF, or PNG.
- JSON stores combined $468 capacity and annual recoverable figures. The customer-facing finance section omits them.
- Official For review step is not named.
- `implementation_ready` is true in JSON. The customer-facing status is `promising_conditional`. The contract allows implementation-ready to mean the next action can start. The customer packet does not explain that distinction.
- Commercial decision record marks Hubdoc `unpublished_core_price: true` while Hubdoc $12 is published.
- AutoEntry USD prices exclude VAT. Harbor is a US firm. Tax treatment of the subscription is unstated.
- Markdown and PDF tell the reader to open the toolkit. HTML includes the toolkit index link. The PDF toolkit line is not a working file link.
- Measurement CSV columns do not carry the JSON metric definitions.
- Customer-facing Hubdoc comparison evidence omits automatic-publish language that the commercial section states.
- Annual combined capacity is printed as `$14040` without a thousands separator.

### Low

- Internal release markings remain in the HTML and PDF footer. They are off the opening. They are release controls.
- Eligible-workload and recovery shares are planning assumptions. The packet labels them as such.
- Measurement worksheet rows are blank templates. That is usable.
- HTML and PDF are readable. They are thinner than the reference layout.
- Manifest `cost_usd` is 0.4748 and is inside the recorded $3 budget.
- Opening title remains productized.
- One conditional branch still refers to “the record’s” Silver and Gold branches.

## Northline and Fieldnote generalization

**Generalization should not be recommended.**

The instruction for this review is to recommend generalization only if quality is materially comparable to the 84 reference and there are no critical findings. This packet has no automatic-failure critical findings. Quality is 78, six points below 84, with remaining high defects in customer-facing commercial completeness, toolkit usability, evidence hygiene, and implementation layout. That is not materially comparable to the 84 reference.

The Harbor packet is a better automated baseline than 67. It is not yet a generalization candidate for Northline or Fieldnote.

## What this review does not claim

This review does not claim owner acceptance, publishability, or that any buyer has agreed to pay $49. It does not claim human bookkeeper review. It does not claim real customer willingness to pay. It does not claim that native QuickBooks capture, AutoEntry, Dext, or Hubdoc will work in a Harbor Ledger account. It does not claim that Dext’s practice price is known. It does not assign or imply a complete-assessment 85/100 score. It does not treat the 78/100 playbook quality score as comparable to the complete-assessment gate. It does not treat the frozen reference 84/100 score as comparable to that gate. It does not claim that remaining account tests, a supervised pilot, or a Dext quote are product defects. It does not claim commercial readiness. It does not claim that this playbook independently justifies the entire $49 blueprint price. It does not recommend Northline or Fieldnote generalization. Commercial release is not approved. Human expert review is still required. Willingness to pay remains unknown. No playbook is released.

## Commands and artifacts read

- Confirmed branch `cursor/phase-6t1-commercial-reliability-2ae6` and commit `2301207`.
- Read the quality standard, playbook contract, frozen reference standard, frozen reference playbook, current markdown, JSON, HTML, commercial decision record, evidence ledger, manifest, and toolkit.
- Extracted PDF text with `pdftotext -layout`. PDF is 11 pages.
- Read `services/assessmentEngine/fixtures.js` export `harbor`.
- Recomputed finance figures independently.
- Fetched the official pages named in the spot-check table.
- Wrote this review to `docs/assessment/PHASE_6T1_COMMERCIAL_REVIEW.md`. No product file was modified.
