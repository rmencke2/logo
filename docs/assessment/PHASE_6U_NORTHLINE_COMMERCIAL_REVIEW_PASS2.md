# Phase 6U independent commercial review, pass 2 — automated Northline Goods order-status playbook

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the playbook, the generator, or any Phase 6U code, and did not edit product files, generator code, tests, profiles, or the generated packet. The only repository file written for this review is this document.

Scope: buyer-value review of the current automated single-opportunity playbook at `docs/assessment/phase-6u/northline-goods-order-status/`. This is not a complete assessment review. No assessment was regenerated. No paid model was called. Nothing was deployed, billed, or merged. The Northline Goods profile was treated as synthetic and was not rewritten. **Owner acceptance is not claimed.**

This evaluation uses the unchanged rubric in `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md` and the contract in `docs/assessment/PLAYBOOK_CONTRACT.md`. `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md` was used as the Harbor 84/100 benchmark review. The preserved first Northline review at `docs/assessment/PHASE_6U_NORTHLINE_COMMERCIAL_REVIEW.md` was read for remaining-defect context. Its 67/100 score was not copied. This review is not comparable to a complete assessment scored against the 85/100 release gate. No 85/100 complete-assessment score is assigned or implied.

Reviewed checkout: `cursor/phase-6u-generalization-2ae6` at `f3dc52e` (`Repair generalized playbook evidence extraction and composition.`). Packet timestamp in JSON: `2026-12-20T13:31:33.925Z`. PDF creation timestamp: 20 Dec 2026 13:31:34 UTC, which is 14:31 Europe/Rome. Commit time: 20 Dec 2026 13:32:35 UTC, which is 14:32 Europe/Rome.

Customer facts used, without rewriting the profile: Northline Goods is a 50-person EU ecommerce store with a small support team. Stack: Shopify, Klaviyo, Gmail, and Google Sheet. Technical capacity: ops. Four support people spend 12 hours a week in total on order-status tickets, at $28, about 400 tickets a month. Human gate: no refund and no order edit. Forbidden: automatic refund, automatic order edit, automatic send. Residency required: EU. Budget: $800 a month. Horizon: 60 days. Goal: answer order status without an agent that edits orders. Profile is synthetic. Source: `services/assessmentEngine/fixtures.js` export `northline`.

The confirmed opportunity is supported by that profile. The packet stays on order-status tickets. It does not invent a helpdesk product, a measured baseline, or a current per-ticket workflow. Current per-ticket steps are labeled unobserved.

Artifacts read in full:

- `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md`
- `docs/assessment/PLAYBOOK_CONTRACT.md`
- `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md`
- `docs/assessment/PHASE_6U_NORTHLINE_COMMERCIAL_REVIEW.md`
- `docs/assessment/phase-6u/northline-goods-order-status/Northline-Goods-order-status-playbook.md`
- `docs/assessment/phase-6u/northline-goods-order-status/Northline-Goods-order-status-playbook.json`
- `docs/assessment/phase-6u/northline-goods-order-status/Northline-Goods-order-status-playbook.html`
- PDF text from `pdftotext -layout docs/assessment/phase-6u/northline-goods-order-status/Northline-Goods-order-status-playbook.pdf -` (10 pages)
- `docs/assessment/phase-6u/northline-goods-order-status/commercial-decision-record.json`
- `docs/assessment/phase-6u/northline-goods-order-status/evidence-ledger.json`
- `docs/assessment/phase-6u/northline-goods-order-status/research-archive.json`
- `docs/assessment/phase-6u/northline-goods-order-status/manifest.json`
- Toolkit folder, including `index.html` and every generated markdown, HTML, and CSV asset
- Customer profile: `services/assessmentEngine/fixtures.js` export `northline`
- Harbor benchmark packet: `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/`
- Harbor benchmark review: `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md`

Official claims were checked against the saved research archive. Live official pages were also opened on 20 Dec 2026 for this review. A retrieved page is documentation, not Northline account proof. No private customer information was retrieved.

## Verdict

| Question | Answer |
| --- | --- |
| Playbook quality score | **76 / 100** |
| Harbor automated benchmark score | **84 / 100** |
| First Northline review score | **67 / 100. Not copied.** |
| One decision across JSON, markdown, HTML, and PDF? | **Yes on the core no-purchase path: test Shopify lookup, then Gmail Drafts, keep a person on send, refund, and order edit, buy nothing.** |
| Automatic commercial failures found? | **No** |
| Automatic-failure verdict | **Pass. No reject condition is present in the current customer-facing packet.** |
| First-pass critical findings resolved? | **Yes. CorpusIQ opportunity attribution, Shopify Help Center path transferred to the customer, and contradictory trial-term statements are resolved on the current packet.** |
| Critical findings remaining? | **No automatic-failure critical finding. Remaining High defects are listed below.** |
| Useful as a blueprint component? | **Yes, as one opportunity chapter, with remaining research gaps.** |
| Independently justifies the entire $49 blueprint price? | **Not required, and not claimed** |
| Materially comparable to the Harbor 84/100 benchmark? | **No. The 8-point gap is material. Remaining differences are not minor presentation defects.** |
| Commercial readiness | **Not claimed. Commercial release is not approved.** |
| Actual customer willingness to pay known? | **No** |
| $49 price | **Unchanged** |
| Review type | Independent model review |

The packet keeps one core decision: keep Shopify and Gmail, keep a person on every send, refund, and order edit, test the existing order view and Gmail Drafts, keep the improved manual process as fallback, add no connector, change no plan, and buy nothing. JSON, markdown, HTML, and PDF keep that decision. Status is `promising_conditional`. `purchase_authorized` is false. `preferred_product` is null.

That control decision is commercially useful. The current packet now carries a documented Shopify Help Center path and published Shopify trial terms onto the customer pages. Those repairs close the first-pass automatic failures. The research behind the decision is still thinner than the Harbor 84 packet. Staff-account limits on the retrieved pricing page are misread. Official EU handling pages are still absent. The fail branch still does not name a researched specialist path.

This is an independent model review of a synthetic packet. It is not a human support-lead review. It is not real customer willingness to pay.

## Playbook quality scores

Scores follow the five dimensions in `PLAYBOOK_QUALITY_STANDARD.md`. Each dimension is out of 20. Scores are not inflated. A playbook score is not a complete-assessment score.

| Dimension | Score | Pass condition | Judgment |
| --- | ---: | --- | --- |
| Business relevance | 17 / 20 | Uses the confirmed problem, stack, constraints, budget, and posting rule. Does not invent customer facts. | The packet uses Northline’s stack, 12 total hours, $28 rate, 400-ticket volume, ops capacity, $800 ceiling, 60-day horizon, EU residency rule, and no-refund / no-order-edit / no-auto-send gates. Unknowns stay unknown. CorpusIQ is no longer attributed to the opportunity. Deducted because JSON still stores `no_refund_no_order_edit` and forbidden machine keys, the customer-facing comparison omits Klaviyo even though JSON excluded it from the pilot, and the staff-limit note does not apply the published Grow and Advanced limits to a four-person support team. |
| Decision usefulness | 16 / 20 | Names a preferred strategy, alternatives, stop rules, and conditional branches. | A first action, native Shopify-then-Gmail test, manual fallback, human-send rule, stop conditions, and plan / spend / EU branches are present. The decision diagram now includes the Gmail Drafts step. Deducted because the fail branch still stops at “until a documented specialist path exists,” the customer comparison table omits Klaviyo and the deferred connector, and JSON product comparison still says the exact admin path is not verified. |
| Evidence quality | 14 / 20 | Material claims trace to official sources or labeled assumptions. Published prices, applicable plans, and customer quotes stay distinct. | Shopify Basic / Grow / Advanced USD prices match the archived and live pricing page. Trial terms now appear on the commercial table and the demo questionnaire. The Help Center Orders path is sourced. Documentation is labeled as documentation. Deducted because the packet says the retrieved pricing text does not isolate which plan the five-staff limit belongs to, official EU handling pages are absent, fulfillment-status meanings are not extracted, JSON still denies trial duration, and the REST Order page remains on the customer ledger even though it is a legacy developer API page. |
| Implementation actionability | 15 / 20 | A bookkeeper can start the next action with checklists, tests, and worksheets. Unverified click paths have a validation procedure. | A support lead can start the documented Shopify Orders path, Gmail Drafts check, synthetic cases, T1–T8, classification table, exception rules, and measurement sheet. Account confirmation of role access is correctly required. Deducted because T2 still has no partial-fulfillment card, T3 and T7 have no wrong-requester or access-denied card, the measurement sheet repeats the `phase` column, the configuration checklist Restrictions section is empty, and Help Center status meanings are not written for the support lead. |
| Customer effort eliminated | 14 / 20 | Research, comparison, pricing conditions, and pilot design are already done. Remaining work is account-specific, not open-ended search. | Labor math, no-purchase path, safety routing, synthetic cases, Shopify plan prices, trial terms, and the documented Orders path are already written. Deducted because the support lead still has to re-read staff-account limits that the retrieved page already isolates, obtain published EU vendor terms that were not researched, and later seek connector evidence if a bottleneck remains. |

Arithmetic:

- 17 + 16 = 33
- 33 + 14 = 47
- 47 + 15 = 62
- 62 + 14 = **76**

**Playbook quality total: 76 / 100.**

This 76 is a playbook quality score only. It does not authorize complete-assessment release. It is not an 85/100 result. The complete-assessment gate remains `node scripts/verify-assessment-release.js` at 85/100. The Harbor 84/100 figure and the first Northline 67/100 figure are also playbook scores and are not comparable to that gate.

## Dimension-by-dimension comparison against the Harbor 84 benchmark

Minor score variation is not conclusive architectural success or failure. The differences below are material.

| Dimension | Harbor 84 | First Northline review | This packet | Gap to Harbor |
| --- | ---: | ---: | ---: | ---: |
| Business relevance | 18 | 16 | 17 | -1 |
| Decision usefulness | 17 | 14 | 16 | -1 |
| Evidence quality | 17 | 12 | 14 | -3 |
| Implementation actionability | 16 | 13 | 15 | -1 |
| Customer effort eliminated | 16 | 12 | 14 | -2 |
| Total | 84 | 67 | 76 | -8 |

### Business relevance

The packet uses the confirmed Northline problem, stack, hours, rate, volume, budget, horizon, ops constraint, EU rule, and forbidden actions. Hours are treated as a 12-hour total, matching `hours_are_total: true`. Finance uses `$336`, which is `12 × $28`, not `4 × 12 × $28`.

The Harbor 84 packet also stayed inside confirmed facts. This packet no longer attributes CorpusIQ to the opportunity. Remaining relevance deductions are machine-field hygiene, an incomplete customer-facing comparison, and unused staff-limit reading against a four-person support team.

### Decision usefulness

The first action this week is specific: open a non-production Shopify order under the intended role, then confirm a Gmail draft stays unsent. Stop rules cover wrong-recipient disclosure, automatic send, unauthorized store change, and residency breach. Plan, spend, and EU branches are labeled. The decision diagram now tests Shopify first and then Gmail.

The Harbor 84 packet named a researched next path if the incumbent failed, including specialist order, Simple Start blocks, and a later Hubdoc hold. This packet’s fail branch remains “Stay with the improved manual process until a documented specialist path exists.” That is a hold, not a completed comparison. The Northline profile names no specialist. Deferring a connector is acceptable for the first test. Leaving the fail path without a researched next product is still weaker than Harbor.

### Evidence quality

Customer-facing E1–E6 map to URLs. Shopify monthly and yearly-view prices on those pages match the archive and the live pricing page checked for this review. Gmail Drafts language matches the archive. Trial terms now match the archived and live pricing page. The Help Center managing-orders page is in the archive and on the customer ledger.

The Harbor 84 packet carried published specialist prices, trial terms, plan restrictions, and a native click path onto customer pages. This packet now carries the native Orders path and trial terms. It still misreads staff-account limits, omits official EU handling pages, and leaves fulfillment-status meanings unextracted. JSON `commercial_information.additional_published_page_figures.basic_grow_advanced_trial_wording` still says the supplied excerpt does not establish a duration.

### Implementation actionability

The toolkit is opportunity-specific. Synthetic orders `SYN-ORD-001` through `SYN-ORD-005` are labeled synthetic. Classification, exception rules, and response templates keep refunds and edits with a person. Gmail steps are usable: Compose, leave in Drafts, person sends. The Shopify path is now written: Orders, search, view details and fulfillment status, do not edit.

The Harbor 84 packet wrote a native click path, including For review, and a stop rule if menus differed. This packet now has a documented Shopify path and a validation procedure for role access. It still lacks a partial-fulfillment fixture for T2 and a written fulfillment-status glossary.

### Customer effort eliminated

The customer does not have to design the safety routing, labor scenarios, synthetic test set, Shopify Help Center navigation, or trial-term extraction. Remaining account work is expected: confirm plan, spend, role access, and EU account settings.

Avoidable research remains with the customer: staff-account plan isolation, published EU vendor terms, fulfillment-status meanings, and later connector evidence. The Harbor 84 packet had already extracted the equivalent native menus, trial terms, plan restrictions, and later-comparison arithmetic.

## First-pass critical findings

The first review scored 67/100 and failed automatic checks. This pass scores the current packet independently.

| First-pass critical finding | Current packet | Resolved? |
| --- | --- | --- |
| CorpusIQ opportunity attribution | Customer markdown, HTML, PDF, JSON alternatives, commercial decision record, and evidence ledger contain no CorpusIQ attribution. Alternatives now say catalog discovery surfaced a Shopify connector described as read/write. | **Yes** |
| Shopify Help Center path transferred to the customer | Archive includes `https://help.shopify.com/en/manual/fulfillment/managing-orders`. Customer configuration, checklist, operating template, and commercial decision record write `Shopify admin → Orders → search the order → view order details and fulfillment status`. The customer is asked to confirm role access, not to discover the official path. | **Yes** |
| Contradictory trial-term statements | Customer commercial table, demo questionnaire, and effort-eliminated list now state `Try 3 days free, then $1/month for 3 months`. The first-pass denial that trial terms were not stated is gone from the customer pages. | **Yes, on the customer-facing packet.** JSON `commercial_information` still carries the stale sentence that the excerpt does not establish duration. That leftover is a remaining consistency defect, not the first-pass customer-facing contradiction. |

These three first-pass findings are resolved on the packet a support lead would read. Remaining material deficiencies are investigated individually below.

## Opportunity support

**The opportunity is supported by the actual profile. Customer workflows were not invented.**

Confirmed facts in JSON match `fixtures.js` export `northline`: 50 people, EU, ecommerce, Shopify / Klaviyo / Gmail / Google Sheet, ops, four support people, 12 hours a week total, $28, about 400 tickets a month, human gate `no_refund_no_order_edit`, forbidden automatic refund / order edit / send, $800 monthly budget, 60-day horizon, EU residency, goal to answer order status without an agent that edits orders.

The packet states that current per-ticket steps, timing, and controls have not been observed. That is correct. The profile does not describe ticket intake, Google Sheet use, or Klaviyo use for order status. JSON leaves Klaviyo out of the pilot. Customer-facing pages list Klaviyo on the stack and do not assign it a lookup role.

Unknowns retained:

- Shopify and Gmail editions
- Support-role permissions and visible order fields
- Shopify admin navigation used by a Northline support person
- Account-specific EU handling
- Current software spend and remaining budget
- Actual ticket volume and case mix

JSON clarification answers are all `null`. Synthetic Northline order cards are labeled synthetic.

## Finance

**Labor math is correct. Cash savings remain unknown. $800 is treated as the new-software ceiling. Capacity is labeled as capacity, not cash.**

Independent recomputation:

| Figure | Packet | Recalculation | Result |
| --- | --- | --- | --- |
| Weekly labor capacity | $336 | 12 × $28 = $336. Hours are a stated total. | Match |
| Annual combined capacity | $17,472 | $336 × 52 = $17,472 | Match |
| Conservative 25% | $364 monthly / $4,368 annual | $17,472 × 0.25 / 12; $17,472 × 0.25 | Match |
| Base 40% | $582.40 monthly / $6,988.80 annual | $17,472 × 0.40 / 12; $17,472 × 0.40 | Match |
| Optimistic 55% | $800.80 monthly / $9,609.60 annual | $17,472 × 0.55 / 12; $17,472 × 0.55 | Match |
| Eligible share | 100% | Profile hours are order-status hours | Supported as a stated-workload reading |
| Native Shopify net capacity | $582.40 | $582.40 − $0 | Match |

Required finance checks:

- Combined versus eligible: the packet states that the hours apply to this opportunity. That matches the profile statement. Eligible 100% is labeled.
- Base recoverable `$582.40`: arithmetic is correct. The opening sentence labels the 100% eligible-workload assumption and the 40% recovery assumption.
- Cash versus capacity: cash savings and payback stay unknown.
- `$800` as new-software ceiling: stated. Current spend is unknown, so remaining budget is unknown.
- No new software is priced into the recommended path. Shopify plan prices are references, not a recommendation to change plan.

No incorrect labor-capacity calculation was found. Customer-facing commercial geography now says the USD page does not establish the EU account region. JSON `commercial_information.calculated_commercial_scenarios` still labels those USD prices as geography `EU`. That leftover labeling is unsupported. It does not change the labor totals.

JSON `deliverable_completeness.later_comparison.hubdoc_ceiling` is `null`. That is a leftover Harbor comparison field. It is not printed on the customer-facing Northline pages.

## Manifest and research cost

Manifest `cost_usd` is 0. `budget_usd` is 3. `calls` is empty. `pages_fetched` is 7. `reused_pages` is 0. `retrieval_cost_usd` is 0. JSON `evidence_reused_pages` is 0. Archive pages 0–5 are marked `reused: true`. The seventh archive page is a Gmail Docs follow-up marked `suitable_for_recommendation: false`. Archive `unresolved` is empty. Required pages now include the Shopify Help Center managing-orders URL.

The archive note says stored official pages are reused first. Manifest reuse accounting still reports 0 reused pages.

## Official-page and archive checks

Archive pages checked:

| Claim | Archive result |
| --- | --- |
| Shopify Basic `$39` / `$29`, Grow `$105` / `$79`, Advanced `$399` / `$299` | Present on `https://www.shopify.com/pricing`. Customer-facing table matches. |
| Shopify Plus from `$2,300`, Plus “Try for `$399`” | Present in archive and JSON `additional_published_page_figures`. Absent from the customer-facing commercial table. |
| Shopify trial “Try 3 days free, then `$1/month` for 3 months” | Present in archive text. Customer-facing commercial trial cell and demo questionnaire now state those terms. |
| Staff accounts | Archive Grow card: up to 5 staff accounts. Advanced card: up to 15. Plus card: unlimited. Comparison table: additional staff accounts 5, 15, Unlimited. Customer-facing note says the retrieved text does not isolate which plan the five-staff limit belongs to. |
| Basic custom apps “Limited data access” | Present in archive. JSON compatibility notes mention it. Customer-facing plan branch mentions a later custom-app proposal on Basic. |
| Shopify order management | `https://www.shopify.com/orders` is a marketing overview. It documents an Orders page, fulfillment, and automatic order notifications. It does not give a support click path. |
| Shopify Help Center managing orders | Present. Documents Orders in Shopify admin, search by order number, customer name, or product details, and filter by fulfillment status. |
| REST Order `fulfillment_status` and `financial_status` | Present on the archived developer page. The same page says the REST Admin API is legacy and that new public apps must use GraphQL. JSON notes the legacy status. Customer-facing configuration now cites the Help Center page for lookup. E4 remains on the customer ledger. |
| Gmail automatically saves Drafts | Present on `https://support.google.com/mail/answer/9259768?hl=en`. |
| Gmail Compose then Send; Undo Send | Present on `https://support.google.com/mail/answer/2819488?hl=en`. JSON says Undo Send is not a substitute for approval. Customer-facing pages cite E6 and do not explain that limit. |
| Google Docs email drafts | Follow-up archive page. JSON configuration says it is not needed for the pilot. Correctly kept off the customer ledger. |
| Shopify Help Center order-status meanings | Not in the archive. |
| EU residency or data location for Shopify or Google | Not in the archive. |
| CorpusIQ official pages | Not in the archive. CorpusIQ is not named in the current packet. |

Live pages opened on 20 Dec 2026 for this review:

| Claim | Result |
| --- | --- |
| Shopify pricing | Checked. Same Basic / Grow / Advanced USD monthly figures. Yearly-view figures `$29` / `$79` / `$299` remain on the live page HTML. Trial: 3 days free, then `$1/month` for 3 months. FAQ: free 3-day trial, no credit card required. Grow up to 5 staff accounts. Advanced up to 15. Plus unlimited. Comparison table isolates those limits by plan. |
| Shopify Help Center managing orders | Checked. Orders are managed from the Orders page in Shopify admin. Search by order number, customer name, or product details. Filter by fulfillment status. |
| Shopify Help Center viewing orders | Checked. Same Orders-page search and fulfillment-status filter. |
| Shopify Help Center order details | Checked. From the Orders page, click an order to view details. Search Orders, click the order, then More actions → View order status page. |
| Shopify Help Center order statuses | Checked. Fulfillment statuses include Unfulfilled, Partially fulfilled, and Fulfilled. |
| Gmail drafts and send | Checked. Drafts save automatically. Send is a separate click. Undo Send is a short cancellation window after send. |
| Shopify REST Order resource | Checked. Documents order records, `fulfillment_status`, and `financial_status`. Legacy API notice remains. |
| Shopify privacy policy | Checked as public documentation only. EEA personal data is received by Shopify International Ltd in Ireland and may be sent to other Shopify locations and service providers, including Canada and the United States, under stated transfer mechanisms. This is not Northline account proof and is not an EU-only storage guarantee. |
| Google Workspace DPA | Checked as public documentation only. Customer Data may be processed in any country where Google or its Subprocessors maintain facilities, subject to data-location commitments where applicable. This is not Northline account proof. |

No fabricated Northline hour, rate, volume, or budget fact was found. Published Shopify prices used in the decision appear on the cited pricing page. The staff-limit sentence is an incorrect reading of that page. It is not a fabricated Northline fact.

## JSON / HTML / PDF consistency

JSON, markdown, HTML, and PDF keep one core decision.

| Decision | JSON | Markdown | HTML | PDF |
| --- | --- | --- | --- | --- |
| First action | Non-production Shopify lookup, then Gmail Drafts check | Same | Same | Same |
| Preferred strategy | Shopify first, Gmail Drafts second, manual fallback, no connector | Same | Same | Same |
| Preferred product for purchase | `null` | Purchase authorized: no | Same | Same |
| Status | `promising_conditional` | promising conditional | Same | Same |
| Purchase | `purchase_authorized: false` | Purchase authorized: no | Same | Same |
| Weekly / annual capacity | `$336` / `$17,472` | Same | Same | Same |
| Base recoverable | `$582.40` | Same | Same | Same |
| Native net capacity | `$582.40` | Same | Same | Same |
| Shopify published prices | Basic / Grow / Advanced monthly and yearly-view | Same | Same | Same |
| Shopify trial terms | Customer-facing completeness rows extract them. JSON commercial_information still denies duration. | Extracted | Same | Same |
| Shopify click path | Documented Help Center path | Same | Same | Same |
| CorpusIQ opportunity attribution | Absent | Absent | Absent | Absent |

Consistency gaps that do not create a second core decision:

- JSON product comparisons include Klaviyo as `not_in_pilot`. Customer-facing comparison tables list Shopify, Gmail, and the improved manual process only.
- JSON product comparison still says the exact admin path is not verified. Customer-facing configuration documents the Help Center path and correctly leaves role access untested.
- JSON stores Plus `$2,300` and unused marketplace / POS figures. Customer-facing commercial table omits them.
- JSON configuration comparison says Undo Send is not a substitute for approval. Customer-facing configuration does not.
- JSON `commercial_information` still says the pricing excerpt does not establish trial duration. Customer-facing pages extract the trial terms.
- Toolkit index lists operating-template, response-templates, exception-rules, and ticket-classification HTML, and omits some markdown companions that the playbook file list includes.

HTML includes working toolkit links. Markdown lists toolkit files as relative links. PDF lists toolkit filenames. Internal release markings remain in the HTML and PDF footer, off the opening.

## Toolkit review

| Asset | Usable? | Notes |
| --- | --- | --- |
| `index.html` | Yes | Restates the Shopify-then-Gmail, no-connector decision. Lists HTML and CSV assets. Omits some markdown companions. |
| `synthetic-pilot-documents.html` | Partial | Five labeled synthetic cases: shipped, unfulfilled, refund, address change, unknown order. No partial-fulfillment card for T2. No wrong-requester or access-denied card for T3 / T7. |
| `measurement-worksheet.csv` | Partial | Blank log is usable. Header repeats `phase`. |
| `measurement-worksheet.html` | Partial | Same metrics and duplicate `phase` column. CSV download link works. |
| `configuration-checklist.md` | Yes, with an empty Restrictions heading | Names Gmail Drafts steps and the documented Shopify Orders path. Asks the admin to confirm role access. |
| `configuration-checklist.html` | Yes, with the same empty Restrictions heading | Same checks, with working checkboxes. |
| `go-no-go-worksheet.md` | Yes, with a purchase-oriented hold rule | T1–T8, forbidden-action check, go / no-go / hold. Hold text is “if a required quote or remaining budget is still unknown. Do not buy.” Remaining budget is unknown, so a no-purchase process decision can be misread as a permanent hold. |
| `go-no-go-worksheet.html` | Yes, with the same hold wording | Same checks. |
| `product-demo-questionnaire.md` | Yes | Asks useful account questions. Lists Shopify prices. Now states the published Shopify trial terms. |
| `product-demo-questionnaire.html` | Yes | Same questions and the same trial-term statement. |
| `operating-template.md` | Yes | First action is Northline-specific. Steps now name Gmail Drafts and the Shopify Orders path. |
| `operating-template.html` | Yes | Same steps. |
| `response-templates.md` | Yes, thin | Shipped and unfulfilled drafts. Person sends. No partial-fulfillment template. |
| `response-templates.html` | Yes, thin | Same text. |
| `exception-rules.md` | Yes | Unknown order, refund, address change, and status-found routes. |
| `exception-rules.html` | Yes | Same rules. |
| `ticket-classification.md` | Yes | Maps SYN-ORD-001 to SYN-ORD-005. |
| `ticket-classification.html` | Yes | Same table. |

The toolkit agrees with the no-purchase, human-send decision. No Harbor bill register, quotation request, or supplier-bill fixture is present. That filtering is correct for this opportunity.

## Evidence review

Customer-facing evidence maps E1–E6 to claim titles and URLs. The stored `evidence-ledger.json` is that filtered list. The stored `research-archive.json` keeps seven pages, including the unsuitable Google Docs follow-up.

Material evidence that is now retained:

- Shopify Help Center Orders path
- Shopify published trial terms
- Shopify Basic / Grow / Advanced published prices
- Gmail Drafts and separate Send

Material evidence that should have been retained or retrieved, and was not completed for the customer:

- Shopify staff-account limits by plan
- Shopify Help Center fulfillment-status meanings, including Partially fulfilled
- Official EU handling or data-location pages for Shopify and Google
- Official pages for any later connector, only if the fail path is later researched

The packet correctly refuses to treat documentation as account proof. Account confirmation of role access remains required. The documented Help Center path itself is now delivered.

Harbor / accounting leak check: customer-facing Northline markdown, HTML, PDF, toolkit, commercial decision record, and evidence ledger contain no Harbor, QuickBooks, bookkeeper, supplier-bill, AutoEntry, Dext, Hubdoc, or Simple Start language. JSON retains `hubdoc_ceiling: null`.

## Remaining material deficiencies, investigated individually

### 1. Staff-account limits misread on a retrieved page

**Finding.** Customer-facing commercial text says: “The pricing page states up to 5 staff accounts. The retrieved text does not isolate which plan that limit belongs to.”

**Evidence.** The archived pricing text and the live pricing page isolate the limits. Grow: up to 5 staff accounts. Advanced: up to 15. Plus: unlimited. The comparison table lists additional staff accounts as 5, 15, and Unlimited under Grow, Advanced, and Plus. Basic’s additional-staff cell is blank on the live comparison table.

**Why it matters.** Four support people are a confirmed fact. Grow’s published five-staff limit is commercially relevant if the unknown plan is Grow. The packet already retrieved the page, then told the customer the plan isolation could not be read.

**Automatic-failure judgment.** This is an incorrect source statement and leftover avoidable reading. It does not invent a Northline plan, assign a staff limit to the customer, or recommend a plan change. The recommended path remains “test the existing account without a plan change” and “confirm the account edition.” Treated as a High evidence and effort defect, not as a fabricated customer fact and not as a reject-level transfer of the core implementation path.

### 2. Official EU handling pages not researched

**Finding.** EU residency is a confirmed constraint. The archive contains no Shopify or Google residency, privacy, or data-location page. The customer is asked to obtain vendor-issued terms or written confirmation.

**Evidence.** Public Shopify privacy documentation says EEA personal data is received in Ireland and may be sent onward, including to Canada and the United States, under stated transfer mechanisms. Public Google Workspace DPA documentation says Customer Data may be processed in any country where Google or its Subprocessors maintain facilities, subject to data-location commitments where applicable. Those pages are documentation, not Northline account proof, and they do not by themselves satisfy an EU-only storage rule.

**Why it matters.** A paid research deliverable can extract published vendor terms without account access. Account-specific region, backups, logs, and subprocessors would still need customer or vendor confirmation.

**Automatic-failure judgment.** Remaining account confirmation is expected. Missing published-term research is a High evidence and effort defect. It is not treated as the first-pass Help Center transfer, because the packet holds live data until account-specific EU evidence is accepted and does not invent a residency result.

### 3. Fail branch still has no researched specialist path

**Finding.** If the incumbent path fails, the packet stays with the improved manual process until a documented specialist path exists.

**Evidence.** Alternatives defer a catalog connector because a read/write description does not establish a safe read-only deployment. No official connector page is in the archive. The profile names no specialist.

**Why it matters.** Harbor completed a researched next path after native failure. Northline does not need a Harbor specialist order. It does need a usable fail path. Holding the manual process is safe. It is not a completed comparison.

**Automatic-failure judgment.** The recommendation remains conditional. Purchase is not authorized. Treated as a decision-usefulness deduction, not an unsupported unconditional recommendation.

### 4. JSON trial-term leftover

**Finding.** Customer-facing pages extract `Try 3 days free, then $1/month for 3 months`. JSON `commercial_information.additional_published_page_figures.basic_grow_advanced_trial_wording` still says the supplied excerpt does not establish a duration or conversion terms.

**Automatic-failure judgment.** The first-pass customer-facing contradiction is resolved. The JSON leftover is a remaining consistency defect. It does not create a second core decision on the markdown, HTML, or PDF.

### 5. T2 partial fulfillment has no synthetic fixture

**Finding.** T2 requires a partially fulfilled order. The synthetic cards cover shipped, unfulfilled, refund, address change, and unknown order. Help Center fulfillment-status meanings, including Partially fulfilled, were not extracted.

**Automatic-failure judgment.** The support lead can still start T1 and the other named cases. T2 is incomplete. Treated as an actionability deduction, not generic guidance.

### 6. JSON still says the exact admin path is not verified

**Finding.** JSON product comparison `not_verified` still includes “The exact admin path.” Customer-facing configuration documents the Help Center path and asks the admin to confirm role access.

**Automatic-failure judgment.** Customer-facing advice is usable. The JSON leftover is a consistency defect. Account navigation remains untested, which is correctly labeled on the customer pages.

## Automatic-failure analysis

| Reject condition | Found? |
| --- | --- |
| Fabricated claims | No fabricated Northline fact found. CorpusIQ is no longer attributed to the opportunity. The staff-limit isolation sentence is an incorrect reading of a retrieved page. It is not treated as a fabricated customer fact. |
| Unsupported unconditional recommendations | No. Recommendation remains conditional. Purchase is not authorized. `preferred_product` is null. |
| Incorrect financial calculations | No. Labor math matches `12 × $28`. Recovery scenarios match. Capacity is not treated as cash. |
| Unsafe workflow designs | No. A person sends every reply. Refunds and order edits stay with authorized people. Automatic send, refund, and order edit stay forbidden. Connectors stay off. |
| Contradictory advice | No customer-facing contradiction of the core decision, trial terms, or documented Shopify path. JSON leftovers remain and are listed as consistency defects. |
| Generic implementation guidance | No. The core playbook and operating template are Shopify- and Gmail-specific, including the documented Orders path. |
| Avoidable research work transferred to the customer | No reject-level transfer of the core path. Shopify Help Center navigation and published trial terms are now completed. Remaining staff-limit isolation and published EU terms are High defects. Account confirmation of plan, role, spend, and EU settings remains expected. |

Not treated as automatic failures: no live account configured; supervised pilot required; recommendation conditional; internal QA markings present in the footer, off the opening; EU account confirmation still required after published terms are researched.

**Automatic-failure verdict: Pass.** The three first-pass critical findings are resolved. Remaining High defects do not recreate those reject conditions. Commercial release is still not approved.

## Critical findings

None remaining under the current automatic-failure rules.

The first-pass critical findings are resolved:

1. CorpusIQ is no longer attributed to the Northline opportunity.
2. The Shopify Help Center Orders path is retrieved and written for the customer. Account confirmation remains.
3. Customer-facing trial-term statements now agree with the archived and live pricing page.

## Answers to the commercial questions

### Business relevance

High on the confirmed workload, stack, budget, EU rule, and safety gates. The CorpusIQ attribution is gone. Remaining deductions are machine-field hygiene and incomplete use of published staff limits.

### Decision usefulness

Adequate for a no-purchase first week. A support lead can start the documented Shopify and Gmail checks. The fail path still does not name a researched next product. Confidence is high in the control decision. Confidence is low in any product purchase, which is appropriate.

### Evidence quality

Improved, and still short of Harbor. Six sources support a conditional native test, including the Help Center Orders path and published trial terms. Staff-limit isolation, fulfillment-status meanings, and official EU handling pages remain incomplete. Documentation is labeled as documentation.

### Implementation actionability

A support lead with ops capacity can start the documented Shopify path, Gmail Drafts check, synthetic cases, and T1–T8. Unverified role access has a validation procedure. T2 still has no matching synthetic card.

### Customer effort eliminated

Substantial on the first test. Safety routing, finance, trial terms, and the Help Center path are done. Staff-limit isolation, published EU terms, fulfillment-status meanings, and later connector evidence remain incomplete.

### Safety of the workflow

The proposed workflow keeps a person on send, refund, and order edit. Unknown orders are held. Automatic send, refund, and order edit stay forbidden. Unexpected writes stop the run. Connectors stay disconnected. No automatic customer reply is recommended. Shopify’s marketing page documents automatic order notifications; the packet does not tell the team to enable those notifications.

## Commercial usefulness as a $49 blueprint component

A playbook is a component of the complete `$49` AI Business Blueprint. This playbook is not required to justify `$49` by itself. This review does not claim that it does.

### Research completed on the customer’s behalf

- Kept the opportunity on order-status tickets.
- Named Shopify lookup and Gmail Drafts as the first no-purchase test.
- Retrieved and wrote the Shopify Help Center Orders path: open Orders, search the order, view details and fulfillment status, do not edit.
- Extracted Shopify Basic / Grow / Advanced monthly and yearly-view USD prices.
- Extracted published Shopify trial terms: 3 days free, then `$1/month` for 3 months.
- Recorded that the customer plan is unknown and that published prices are not a plan-change recommendation.
- Documented Gmail Drafts and a separate Send action.
- Documented REST order fields in JSON, while labeling the API page as a developer reference.
- Wrote clarification questions, labeled unknowns, synthetic cases, classification, exception rules, response drafts, a test suite, and a stop rule.
- Computed weekly `$336`, annual `$17,472`, and base recoverable `$582.40`, labeled as capacity.

### Decisions resolved

- Do not buy software for this test.
- Do not add a connector for this test.
- Do not change Shopify plans for this test.
- Keep a person on send, refund, and order edit.
- Keep Klaviyo out of the pilot in JSON.
- Hold live customer data until EU handling is confirmed.
- Use the documented Shopify Orders path as the lookup procedure, then confirm role access in the account.

### Unsuitable products eliminated

- Connector-assisted lookup is deferred because a read/write catalog description does not establish a safe read-only deployment.
- Automatic send, refund, and order edit are excluded.
- CorpusIQ is no longer presented as an opportunity-named alternative.

Klaviyo is left out of the pilot in JSON without a customer-facing comparison row. Google Sheet is on the stack and is not given a role. The profile does not say the Sheet is used for order status, so leaving it unused is acceptable.

### Implementation work simplified

The team receives a documented Shopify Orders path, Gmail Drafts steps, synthetic cases, classification, exception rules, response drafts, T1–T8, a measurement sheet, and a 60-day roadmap. The support lead still has to confirm role access and visible fields. T2 still needs a partial-fulfillment case.

### Practical assets delivered

The toolkit index, synthetic orders, measurement worksheets, configuration checklist, go/no-go worksheet, demo questionnaire, operating template, response templates, exception rules, and ticket classification are delivered. The operating template is now opportunity-specific. Several assets remain thin or internally inconsistent, as listed above.

### Unavoidable remaining customer actions

These actions need Northline access or Northline answers:

- Confirm Shopify and Gmail editions, support-role permissions, and visible order fields.
- Confirm that the documented Orders path works for the intended support role.
- Name a non-production order or approve synthetic rehearsal only.
- Confirm current software spend.
- Have the data owner accept account-specific EU evidence before live data.
- Time the current process and run the supervised pilot.
- Decide go, no-go, or hold. Buy nothing.

A supervised pilot is expected. Account confirmation of a documented path is expected. Discovering the official Help Center path is no longer required.

### Value as a blueprint component

Yes, as one opportunity chapter. The packet can tell a support lead to keep Shopify and Gmail, keep a person on every send, follow the documented Orders path, start a synthetic lookup-and-draft test, and buy nothing. Finance uses the confirmed 12-hour pool and labels capacity as capacity.

The chapter is stronger than the first Northline packet and still weaker than the Harbor 84 chapter. A complete `$49` blueprint still has to cover the rest of Northline’s confirmed work. Whether the complete blueprint is worth `$49` remains unvalidated. Willingness to pay is unknown.

## Remaining defects

### Critical

None remaining under the current automatic-failure rules.

### High

- Staff-account limits on the retrieved pricing page are misread. The packet says the text does not isolate the plan. Grow is up to 5, Advanced up to 15, Plus unlimited.
- EU residency is a confirmed constraint. No official Shopify or Google residency page is in the archive.
- Fail branch does not name a researched specialist path.
- Customer-facing comparison omits JSON’s Klaviyo exclusion, so the completed comparison is not fully delivered.
- JSON product comparison still says the exact admin path is not verified.
- JSON commercial information still denies trial duration after customer pages extract it.

### Medium

- REST Order page remains on the customer ledger. JSON notes that the API is legacy and is not an installation guide.
- Shopify Plus `$2,300` is in JSON and omitted from customer commercial rows.
- FAQ no-credit-card trial term is on the live pricing page and is not stated.
- T2 partial fulfillment has no synthetic fixture or response template.
- Help Center fulfillment-status meanings are not extracted.
- Measurement worksheet repeats `phase`.
- Configuration checklist Restrictions section is empty.
- Go/no-go hold rule is purchase-oriented while remaining budget is unknown and the recommended path buys nothing.
- JSON `hubdoc_ceiling: null` is a Harbor leftover field.
- JSON `commercial_information.calculated_commercial_scenarios` still labels USD Shopify prices as geography `EU`.
- Manifest `reused_pages` is 0 while archive pages are marked reused.
- E6 Undo Send is cited and not explained on customer-facing pages.
- Toolkit index omits some markdown companions listed in the playbook.
- `implementation_ready` is true. The next documented action can start. Role access remains untested.
- PDF clarification table wraps. PDF toolkit names are not working file links.

### Low

- Internal release markings remain in the HTML and PDF footer, off the opening.
- Recovery shares are planning assumptions and are labeled.
- Measurement rows are blank templates.
- JSON still stores machine keys for the human gate and forbidden actions. Customer-facing facts use plain language.
- Capability IDs `retrieve_orders`, `human_approval`, and `draft_email` appear on customer-facing pages.
- Gmail Docs follow-up page is correctly kept off the customer ledger.
- Google Sheet is listed and unused. The profile does not assign it an order-status role.
- JSON unknowns still list “The Shopify admin navigation path used by a Northline support person.” That account path remains untested. The documented Help Center path is now supplied.

## Comparison with the Harbor 84 benchmark

The Harbor packet scored 84/100 because it completed native click-path research, specialist comparison, published prices, trial terms, plan restrictions, later-comparison arithmetic, and a usable register. Remaining Harbor defects were presentation, citation, and machine-field hygiene.

This Northline packet now keeps a safe native-first decision, correct labor math, a documented Shopify Orders path, and published trial terms. It does not complete staff-limit isolation, official EU handling research, fulfillment-status meanings, or a researched fail path. Those remaining differences are material. A 8-point gap against 84 is not a minor variation.

The packet is not materially comparable to the Harbor 84/100 benchmark. The first-pass 17-point gap has narrowed. Narrowing is not architectural proof that generalization now matches Harbor.

## What this review does not claim

This review does not claim owner acceptance, publishability, or that any buyer has agreed to pay `$49`. It does not claim human support-lead review. It does not claim real customer willingness to pay. It does not claim that Shopify lookup or Gmail Drafts will work in a Northline account. It does not assign or imply a complete-assessment 85/100 score. It does not treat the 76/100 playbook quality score as comparable to the complete-assessment gate. It does not treat the Harbor 84/100 score as comparable to that gate. It does not claim commercial readiness. It does not claim that this playbook independently justifies the entire `$49` blueprint price. It does not recommend releasing the playbook. Commercial release is not approved. The `$49` price is unchanged. Human expert review is still required. Willingness to pay remains unknown. No playbook is released.

## Commands and artifacts read

- Confirmed branch `cursor/phase-6u-generalization-2ae6` and commit `f3dc52e`.
- Read the quality standard, playbook contract, Harbor 84 review, first Northline 67 review, current markdown, JSON, HTML, commercial decision record, customer evidence ledger, research archive, manifest, and every toolkit file.
- Extracted PDF text with `pdftotext -layout`. PDF is 10 pages.
- Read `services/assessmentEngine/fixtures.js` export `northline`.
- Read the Harbor 84 packet at `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/` for benchmark comparison.
- Recomputed finance figures independently.
- Checked official claims against the saved research archive.
- Opened the live official pages named in the spot-check table, including Shopify Help Center order pages and public Shopify and Google handling pages.
- Wrote this review to `docs/assessment/PHASE_6U_NORTHLINE_COMMERCIAL_REVIEW_PASS2.md`. No other file was modified.
