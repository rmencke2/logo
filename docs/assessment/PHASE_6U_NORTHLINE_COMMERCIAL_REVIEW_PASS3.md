# Phase 6U independent commercial review, pass 3 — automated Northline Goods order-status playbook

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the playbook, the generator, or any Phase 6U code, and did not edit product files, generator code, tests, profiles, or the generated packet. The only repository file written for this review is this document.

Scope: buyer-value review of the current automated single-opportunity playbook at `docs/assessment/phase-6u/northline-goods-order-status/`. This is not a complete assessment review. No assessment was regenerated. No paid model was called. Nothing was deployed, billed, or merged. The Northline Goods profile was treated as synthetic and was not rewritten. **Owner acceptance is not claimed.**

This evaluation uses the unchanged rubric in `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md` and the contract in `docs/assessment/PLAYBOOK_CONTRACT.md`. `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md` was used as the Harbor 84/100 benchmark review. The preserved reviews at `docs/assessment/PHASE_6U_NORTHLINE_COMMERCIAL_REVIEW.md` and `docs/assessment/PHASE_6U_NORTHLINE_COMMERCIAL_REVIEW_PASS2.md` were read for remaining-defect context. Their 67/100 and 76/100 scores were not copied. This review is not comparable to a complete assessment scored against the 85/100 release gate. No 85/100 complete-assessment score is assigned or implied.

Reviewed checkout: `cursor/phase-6u-generalization-2ae6` at `75b889d` (`Record pass-2 playbook reviews and repair remaining evidence gaps.`). Packet timestamp in JSON: `2026-12-20T13:36:37.709Z`. PDF creation timestamp: 20 Dec 2026 13:36:38 UTC, which is 14:36 Europe/Rome. Commit time: 20 Dec 2026 13:39:03 UTC, which is 14:39 Europe/Rome. The working-tree packet matches that commit.

Customer facts used, without rewriting the profile: Northline Goods is a 50-person EU ecommerce store with a small support team. Stack: Shopify, Klaviyo, Gmail, and Google Sheet. Technical capacity: ops. Four support people spend 12 hours a week in total on order-status tickets, at $28, about 400 tickets a month. Human gate: no refund and no order edit. Forbidden: automatic refund, automatic order edit, automatic send. Residency required: EU. Budget: $800 a month. Horizon: 60 days. Goal: answer order status without an agent that edits orders. Profile is synthetic. Source: `services/assessmentEngine/fixtures.js` export `northline`.

The confirmed opportunity is supported by that profile. The packet stays on order-status tickets. It does not invent a helpdesk product, a measured baseline, or a current per-ticket workflow. Current per-ticket steps are labeled unobserved.

Artifacts read in full:

- `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md`
- `docs/assessment/PLAYBOOK_CONTRACT.md`
- `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md`
- `docs/assessment/PHASE_6U_NORTHLINE_COMMERCIAL_REVIEW.md`
- `docs/assessment/PHASE_6U_NORTHLINE_COMMERCIAL_REVIEW_PASS2.md`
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
| Playbook quality score | **80 / 100** |
| Harbor automated benchmark score | **84 / 100** |
| First Northline review score | **67 / 100. Not copied.** |
| Pass-2 Northline review score | **76 / 100. Not copied.** |
| One decision across JSON, markdown, HTML, and PDF? | **Yes on the core no-purchase path: test Shopify lookup, then Gmail Drafts, keep a person on send, refund, and order edit, buy nothing.** |
| Automatic commercial failures found? | **No** |
| Automatic-failure verdict | **Pass. No reject condition is present in the current customer-facing packet.** |
| Pass-2 high defects resolved? | **Staff-account limits: yes. Official EU handling pages: yes. Fail-branch specialist path: no. JSON leftovers: partly. Trial-duration denial and the stale “exact admin path” denial are gone. `hubdoc_ceiling: null` and JSON geography `EU` remain.** |
| Critical findings remaining? | **No automatic-failure critical finding. The remaining High defect is the unreasearched fail-branch specialist path.** |
| Useful as a blueprint component? | **Yes, as one opportunity chapter, with a remaining fail-path research gap.** |
| Independently justifies the entire $49 blueprint price? | **Not required, and not claimed** |
| Materially comparable to the Harbor 84/100 benchmark? | **No. Remaining differences are not minor presentation defects.** |
| Commercial readiness | **Not claimed. Commercial release is not approved.** |
| Actual customer willingness to pay known? | **No** |
| $49 price | **Unchanged** |
| Review type | Independent model review |

The packet keeps one core decision: keep Shopify and Gmail, keep a person on every send, refund, and order edit, test the existing order view and Gmail Drafts, keep the improved manual process as fallback, add no connector, change no plan, and buy nothing. JSON, markdown, HTML, and PDF keep that decision. Status is `promising_conditional`. `purchase_authorized` is false. `preferred_product` is null.

That control decision is commercially useful. The current packet now carries published staff-account limits by plan and official Shopify and Google handling pages onto the customer pages. Those repairs close the pass-2 High evidence gaps on staff limits and EU published terms. The fail branch still stops at “until a documented specialist path exists.” Harbor named a researched next path after native failure. Northline still does not.

This is an independent model review of a synthetic packet. It is not a human support-lead review. It is not real customer willingness to pay.

## Playbook quality scores

Scores follow the five dimensions in `PLAYBOOK_QUALITY_STANDARD.md`. Each dimension is out of 20. Scores are not inflated. A playbook score is not a complete-assessment score.

| Dimension | Score | Pass condition | Judgment |
| --- | ---: | --- | --- |
| Business relevance | 17 / 20 | Uses the confirmed problem, stack, constraints, budget, and posting rule. Does not invent customer facts. | The packet uses Northline’s stack, 12 total hours, $28 rate, 400-ticket volume, ops capacity, $800 ceiling, 60-day horizon, EU residency rule, and no-refund / no-order-edit / no-auto-send gates. Unknowns stay unknown. Staff limits are now isolated by plan and tied to confirming whether the published limit covers the people who need access. Deducted because JSON still stores `no_refund_no_order_edit` and forbidden machine keys, the customer-facing comparison omits Klaviyo even though JSON excluded it from the pilot, and the staff-limit note does not apply the four-person support count to Grow’s published five-staff limit. |
| Decision usefulness | 16 / 20 | Names a preferred strategy, alternatives, stop rules, and conditional branches. | A first action, native Shopify-then-Gmail test, manual fallback, human-send rule, stop conditions, and plan / spend / EU branches are present. The decision diagram includes the Gmail step. Deducted because the fail branch still stops at “until a documented specialist path exists,” and the customer comparison table omits Klaviyo and the deferred connector. |
| Evidence quality | 16 / 20 | Material claims trace to official sources or labeled assumptions. Published prices, applicable plans, and customer quotes stay distinct. | Shopify Basic / Grow / Advanced monthly USD prices match the archived and live pricing page. Trial terms, staff limits by plan, the Help Center Orders path, and official Shopify and Google handling pages now appear on customer pages. Documentation is labeled as documentation. Deducted because fulfillment-status meanings are not extracted, the REST Order page remains on the customer ledger, Plus `$2,300` is omitted from customer commercial rows, the FAQ no-credit-card trial term is absent from the archive, Google supported editions are not listed, HTML EU source links include a trailing period, and the live pricing page opened for this review shows Grow and Advanced yearly-view figures that differ from the archive retrieved at generation. |
| Implementation actionability | 15 / 20 | A bookkeeper can start the next action with checklists, tests, and worksheets. Unverified click paths have a validation procedure. | A support lead can start the documented Shopify Orders path, Gmail Drafts check, synthetic cases, T1–T8, classification table, exception rules, and measurement sheet. Account confirmation of role access is correctly required. Published EU terms now give the data owner a documented comparison point. Deducted because T2 still has no partial-fulfillment card, T3 and T7 have no wrong-requester or access-denied card, Help Center status meanings are not written for the support lead, the measurement sheet repeats the `phase` column, the configuration checklist Restrictions section is empty, and the go/no-go hold rule remains purchase-oriented. |
| Customer effort eliminated | 16 / 20 | Research, comparison, pricing conditions, and pilot design are already done. Remaining work is account-specific, not open-ended search. | Labor math, no-purchase path, safety routing, synthetic cases, Shopify plan prices, trial terms, staff-account limits by plan, the documented Orders path, and published Shopify and Google handling terms are already written. Deducted because the fail path still leaves later connector evidence to the customer, fulfillment-status meanings were not extracted, and T2 still lacks a matching synthetic card. |

Arithmetic:

- 17 + 16 = 33
- 33 + 16 = 49
- 49 + 15 = 64
- 64 + 16 = **80**

**Playbook quality total: 80 / 100.**

This 80 is a playbook quality score only. It does not authorize complete-assessment release. It is not an 85/100 result. The complete-assessment gate remains `node scripts/verify-assessment-release.js` at 85/100. The Harbor 84/100 figure and the earlier Northline playbook scores are also playbook scores and are not comparable to that gate.

## Dimension-by-dimension comparison against the Harbor 84 benchmark

Minor score variation is not conclusive architectural success or failure. The differences below remain material.

| Dimension | Harbor 84 | This packet | Gap to Harbor |
| --- | ---: | ---: | ---: |
| Business relevance | 18 | 17 | -1 |
| Decision usefulness | 17 | 16 | -1 |
| Evidence quality | 17 | 16 | -1 |
| Implementation actionability | 16 | 15 | -1 |
| Customer effort eliminated | 16 | 16 | 0 |
| Total | 84 | 80 | -4 |

A 4-point total gap is not treated as proof of Harbor comparability. Harbor completed specialist comparison, later-path arithmetic, and a usable register. This packet still lacks a researched fail path, a partial-fulfillment fixture, and a fulfillment-status glossary.

### Business relevance

The packet uses the confirmed Northline problem, stack, hours, rate, volume, budget, horizon, ops constraint, EU rule, and forbidden actions. Hours are treated as a 12-hour total, matching `hours_are_total: true`. Finance uses `$336`, which is `12 × $28`, not `4 × 12 × $28`.

The Harbor 84 packet also stayed inside confirmed facts. This packet no longer attributes CorpusIQ to the opportunity. Remaining relevance deductions are machine-field hygiene, an incomplete customer-facing comparison, and unused application of published staff limits to the confirmed four-person support team.

### Decision usefulness

The first action this week is specific: open a non-production Shopify order under the intended role, then confirm a Gmail draft stays unsent. Stop rules cover wrong-recipient disclosure, automatic send, unauthorized store change, and residency breach. Plan, spend, and EU branches are labeled. The decision diagram tests Shopify first and then Gmail.

The Harbor 84 packet named a researched next path if the incumbent failed, including specialist order, Simple Start blocks, and a later Hubdoc hold. This packet’s fail branch remains “Stay with the improved manual process until a documented specialist path exists.” That is a hold, not a completed comparison. The Northline profile names no specialist. Deferring a connector is acceptable for the first test. Leaving the fail path without a researched next product is still weaker than Harbor.

### Evidence quality

Customer-facing E1–E8 map to URLs. Shopify monthly prices on those pages match the archive and the live pricing page checked for this review. Gmail Drafts language matches the archive. Trial terms match the archived and live pricing page. Staff limits now match the archived Grow, Advanced, and Plus cards and the comparison table. The Help Center managing-orders page is in the archive and on the customer ledger. Official Shopify onward-transfer terms and Google data-region terms are now retrieved and summarized.

The Harbor 84 packet carried published specialist prices, trial terms, plan restrictions, and a native click path onto customer pages. This packet now carries the native Orders path, trial terms, staff limits, and published handling terms. It still omits fulfillment-status meanings, keeps a legacy REST page on the customer ledger, and leaves Plus pricing off the customer commercial table.

### Implementation actionability

The toolkit is opportunity-specific. Synthetic orders `SYN-ORD-001` through `SYN-ORD-005` are labeled synthetic. Classification, exception rules, and response templates keep refunds and edits with a person. Gmail steps are usable: Compose, leave in Drafts, person sends. The Shopify path is written: Orders, search, view details and fulfillment status, do not edit.

The Harbor 84 packet wrote a native click path, including For review, and a stop rule if menus differed. This packet has a documented Shopify path and a validation procedure for role access. It still lacks a partial-fulfillment fixture for T2 and a written fulfillment-status glossary.

### Customer effort eliminated

The customer does not have to design the safety routing, labor scenarios, synthetic test set, Shopify Help Center navigation, trial-term extraction, staff-limit isolation, or published EU vendor-term retrieval. Remaining account work is expected: confirm plan, spend, role access, and EU account settings.

Avoidable research remains on the fail path and on fulfillment-status meanings. The Harbor 84 packet had already extracted the equivalent native menus, trial terms, plan restrictions, specialist order, and later-comparison arithmetic.

## Pass-2 high defects

The pass-2 review scored 76/100 and passed automatic checks. This pass scores the current packet independently.

| Pass-2 high defect | Current packet | Resolved? |
| --- | --- | --- |
| Staff-account limits misread on a retrieved page | Customer commercial text now states Grow up to 5 staff accounts, Advanced up to 15, Plus unlimited, and that the Basic staff-account limit was not isolated. Archive Grow card: up to 5. Advanced card: up to 15. Plus card: unlimited. Comparison table: additional staff accounts blank / 5 / 15 / Unlimited. Live pricing page checked for this review shows the same staff limits. | **Yes.** The pass-2 sentence that the retrieved text does not isolate the plan is gone. |
| Official EU handling pages not researched | Archive includes `https://help.shopify.com/en/manual/privacy-and-security/privacy/international-data-transfers/onward-transfers` and `https://support.google.com/a/answer/7630496?hl=en`. Customer pages state that new European merchants have store, order, and customer personal data stored at rest in Europe by default, that international transfers are still used for processing, that a Google administrator can choose a Europe data region for covered data, and that users without a supported edition are not covered. Both statements are labeled documentation, not account proof. | **Yes, as published-term research.** Account-specific confirmation remains required and is still listed as an outstanding decision. |
| Fail branch still has no researched specialist path | Decision diagram and markdown still say: “If the incumbent path fails: Stay with the improved manual process until a documented specialist path exists.” Alternatives still defer a catalog connector because a read/write description does not establish a safe read-only deployment. No official connector page is in the archive. | **No.** |
| JSON leftovers | JSON `commercial_information.additional_published_page_figures.basic_grow_advanced_trial_wording` and `trial_duration` now state `Try 3 days free, then $1/month for 3 months.` JSON product comparison `not_verified` now says the Help Center documents the Orders path and that documentation is not account proof. JSON still stores `deliverable_completeness.later_comparison.hubdoc_ceiling: null`. JSON `commercial_information.calculated_commercial_scenarios` still labels USD Shopify prices as geography `EU`. | **Partly.** The pass-2 trial-duration denial and stale admin-path denial are resolved. Harbor leftover fields and unsupported geography labeling remain. |

These four pass-2 High items were investigated on the current packet, not inferred from the earlier score.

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

No incorrect labor-capacity calculation was found. Customer-facing commercial geography says the USD page does not establish the EU account region. The commercial decision record uses that same labeling. JSON `commercial_information.calculated_commercial_scenarios` still labels those USD prices as geography `EU`. That leftover labeling is unsupported. It does not change the labor totals.

JSON `deliverable_completeness.later_comparison.hubdoc_ceiling` is `null`. That is a leftover Harbor comparison field. It is not printed on the customer-facing Northline pages.

## Manifest and research cost

Manifest `cost_usd` is 0. `budget_usd` is 3. `calls` is empty. `pages_fetched` is 9. `reused_pages` is 0. `retrieval_cost_usd` is 0. JSON `evidence_reused_pages` is 0. Archive pages 0–7 are marked `reused: true`. The ninth archive page is a Gmail Docs follow-up marked `suitable_for_recommendation: false`. Archive `unresolved` is empty. Required pages now include the Shopify Help Center managing-orders URL and the two handling URLs.

The archive note says stored official pages are reused first. Manifest reuse accounting still reports 0 reused pages.

## Official-page and archive checks

Archive pages checked:

| Claim | Archive result |
| --- | --- |
| Shopify Basic `$39` / `$29`, Grow `$105` / `$79`, Advanced `$399` / `$299` | Present on the archived `https://www.shopify.com/pricing` text retrieved at `2026-12-20T13:36:35.674Z`. Customer-facing table matches that archive. |
| Shopify Plus from `$2,300`, Plus “Try for `$399`” | Present in archive and JSON `additional_published_page_figures`. Absent from the customer-facing commercial table. |
| Shopify trial “Try 3 days free, then `$1/month` for 3 months” | Present in archive text. Customer-facing commercial trial cell and demo questionnaire state those terms. JSON now states the same duration. |
| Staff accounts | Archive Grow card: up to 5 staff accounts. Advanced card: up to 15. Plus card: unlimited. Comparison table: additional staff accounts 5, 15, Unlimited. Customer-facing note now isolates Grow, Advanced, and Plus, and states that Basic was not isolated. |
| Basic custom apps “Limited data access” | Present in archive. JSON compatibility notes mention it. Customer-facing plan branch mentions a later custom-app proposal on Basic. |
| Shopify order management | `https://www.shopify.com/orders` is a marketing overview. It documents an Orders page, fulfillment, and automatic order notifications. It does not give a support click path. |
| Shopify Help Center managing orders | Present. Documents Orders in Shopify admin, search by order number, customer name, or product details, and filter by fulfillment status. |
| REST Order `fulfillment_status` and `financial_status` | Present on the archived developer page. The same page says the REST Admin API is legacy and that new public apps must use GraphQL. JSON notes the legacy status. Customer-facing configuration cites the Help Center page for lookup. E4 remains on the customer ledger. |
| Gmail automatically saves Drafts | Present on `https://support.google.com/mail/answer/9259768?hl=en`. |
| Gmail Compose then Send; Undo Send | Present on `https://support.google.com/mail/answer/2819488?hl=en`. JSON says Undo Send is not a substitute for approval. Customer-facing pages cite E6 and do not explain that limit. |
| Shopify published data hosting and onward transfers | Present. New merchants in Europe have store, order, and customer personal data stored at rest in Europe by default. International transfers are still used for processing. Customer-facing summary matches. |
| Google Workspace data regions | Present. An administrator can choose Europe for covered data. Users without a supported edition are not covered. Customer-facing summary matches. The supported-edition list is not written on customer pages. |
| Google Docs email drafts | Follow-up archive page. JSON configuration says it is not needed for the pilot. Correctly kept off the customer ledger. |
| Shopify Help Center order-status meanings | Not in the archive. |
| FAQ “free 3-day trial—no credit card required” | Not in the archived pricing text. |
| Connector official pages | Not in the archive. |

Live pages opened on 20 Dec 2026 for this review:

| Claim | Result |
| --- | --- |
| Shopify pricing | Checked. Monthly figures remain Basic `$39`, Grow `$105`, Advanced `$399`. Trial: 3 days free, then `$1/month` for 3 months. FAQ: free 3-day trial, no credit card required. Grow up to 5 staff accounts. Advanced up to 15. Plus unlimited. Comparison table isolates those limits by plan. Plus starts at `$2,300`. Yearly-view figures on the live page opened for this review are Basic `$29`, Grow `$89`, Advanced `$359`. Those Grow and Advanced yearly figures differ from the archive retrieved at generation. |
| Shopify Help Center managing orders | Checked. Orders are managed from the Orders page in Shopify admin. Search by order number, customer name, or product details. Filter by fulfillment status. |
| Shopify Help Center viewing orders | Checked. Same Orders-page search and fulfillment-status filter. |
| Shopify Help Center order statuses | Checked. Fulfillment statuses include Unfulfilled, Partially fulfilled, and Fulfilled. This page is not in the archive. |
| Gmail drafts and send | Checked. Drafts save automatically. Send is a separate click. Undo Send is a short cancellation window after send. |
| Shopify REST Order resource | Checked. Documents order records, `fulfillment_status`, and `financial_status`. Legacy API notice remains. |
| Shopify onward-transfer page | Checked as public documentation only. New European merchants have store, order, and customer personal data stored at rest in Europe by default. International transfers are still used for processing. This is not Northline account proof and is not an EU-only processing guarantee. |
| Google Workspace data-region page | Checked as public documentation only. An administrator can choose Europe for covered data. Users without a supported edition are not covered. This is not Northline account proof. |

No fabricated Northline hour, rate, volume, or budget fact was found. Published Shopify monthly prices used in the decision appear on the cited pricing page and in the archive. The packet’s yearly-view Grow `$79` and Advanced `$299` figures match the archive retrieved at generation. They do not match the live pricing page opened later for this review.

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
| Shopify published monthly prices | Basic / Grow / Advanced | Same | Same | Same |
| Shopify trial terms | Extracted | Extracted | Same | Same |
| Staff-account limits | Customer-facing completeness rows isolate Grow / Advanced / Plus | Same | Same | Same |
| Shopify click path | Documented Help Center path | Same | Same | Same |
| EU published terms | E7 and E8 | Same | Same | Same |
| Fail branch | Manual process until a documented specialist path exists | Same | Same | Same |

Consistency gaps that do not create a second core decision:

- JSON product comparisons include Klaviyo as `not_in_pilot`. Customer-facing comparison tables list Shopify, Gmail, and the improved manual process only.
- JSON stores Plus `$2,300` and unused marketplace / POS figures. Customer-facing commercial table omits them.
- JSON configuration comparison says Undo Send is not a substitute for approval. Customer-facing configuration does not.
- JSON `commercial_information.calculated_commercial_scenarios` still labels USD prices as geography `EU`. Customer-facing pages and the commercial decision record do not.
- HTML EU source links include a trailing period in the `href`. Markdown and PDF print the URLs without that trailing period. The evidence ledger URLs are clean.
- Toolkit index lists operating-template, response-templates, exception-rules, and ticket-classification HTML, and omits some markdown companions that the playbook file list includes.

HTML includes working toolkit links. Markdown lists toolkit files as relative links. PDF lists toolkit filenames. Internal release markings remain in the HTML and PDF footer, off the opening.

## Toolkit review

| Asset | Usable? | Notes |
| --- | --- | --- |
| `index.html` | Yes | Restates the Shopify-then-Gmail, no-connector decision. Lists HTML and CSV assets and some markdown companions. Omits some markdown companions. |
| `synthetic-pilot-documents.html` | Partial | Five labeled synthetic cases: shipped, unfulfilled, refund, address change, unknown order. No partial-fulfillment card for T2. No wrong-requester or access-denied card for T3 / T7. |
| `measurement-worksheet.csv` | Partial | Blank log is usable. Header repeats `phase`. |
| `measurement-worksheet.html` | Partial | Same metrics and duplicate `phase` column. CSV download link works. |
| `configuration-checklist.md` | Yes, with an empty Restrictions heading | Names Gmail Drafts steps and the documented Shopify Orders path. Asks the admin to confirm role access. |
| `configuration-checklist.html` | Yes, with the same empty Restrictions heading | Same checks, with working checkboxes. |
| `go-no-go-worksheet.md` | Yes, with a purchase-oriented hold rule | T1–T8, forbidden-action check, go / no-go / hold. Hold text is “if a required quote or remaining budget is still unknown. Do not buy.” Remaining budget is unknown, so a no-purchase process decision can be misread as a permanent hold. |
| `go-no-go-worksheet.html` | Yes, with the same hold wording | Same checks. |
| `product-demo-questionnaire.md` | Yes, with archive-matched prices | Asks useful account questions. Lists Shopify monthly and yearly-view prices that match the archive. States the published Shopify trial terms. Does not list staff limits or published EU terms. |
| `product-demo-questionnaire.html` | Yes, with the same price and trial statements | Same questions. |
| `operating-template.md` | Yes | First action is Northline-specific. Steps name Gmail Drafts and the Shopify Orders path. |
| `operating-template.html` | Yes | Same steps. |
| `response-templates.md` | Yes, thin | Shipped and unfulfilled drafts. Person sends. No partial-fulfillment template. |
| `response-templates.html` | Yes, thin | Same text. |
| `exception-rules.md` | Yes | Unknown order, refund, address change, and status-found routes. |
| `exception-rules.html` | Yes | Same rules. |
| `ticket-classification.md` | Yes | Maps SYN-ORD-001 to SYN-ORD-005. |
| `ticket-classification.html` | Yes | Same table. |

The toolkit agrees with the no-purchase, human-send decision. No Harbor bill register, quotation request, or supplier-bill fixture is present. That filtering is correct for this opportunity.

## Evidence review

Customer-facing evidence maps E1–E8 to claim titles and URLs. The stored `evidence-ledger.json` is that filtered list. The stored `research-archive.json` keeps nine pages, including the unsuitable Google Docs follow-up.

Material evidence that is now retained:

- Shopify Help Center Orders path
- Shopify published trial terms
- Shopify Basic / Grow / Advanced published monthly prices
- Shopify staff-account limits by plan
- Gmail Drafts and separate Send
- Shopify published data-hosting and onward-transfer terms
- Google Workspace published data-region options

Material evidence that should have been retained or retrieved, and was not completed for the customer:

- Shopify Help Center fulfillment-status meanings, including Partially fulfilled
- Official pages for any later connector, if the fail path is to be completed rather than deferred
- Shopify Plus published starting price on the customer commercial table
- Google supported editions for the data-region feature

The packet correctly refuses to treat documentation as account proof. Account confirmation of role access and EU settings remains required. The documented Help Center path and published handling terms are now delivered.

Harbor / accounting leak check: customer-facing Northline markdown, HTML, PDF, toolkit, commercial decision record, and evidence ledger contain no Harbor, QuickBooks, bookkeeper, supplier-bill, AutoEntry, Dext, Hubdoc, or Simple Start language. JSON retains `hubdoc_ceiling: null`.

## Remaining material deficiencies, investigated individually

### 1. Staff-account limits

**Finding.** Pass 2 recorded that the packet said the retrieved pricing text did not isolate which plan the five-staff limit belonged to. The current customer-facing commercial text states Grow up to 5, Advanced up to 15, Plus unlimited, and that Basic was not isolated.

**Evidence.** The archived pricing text and the live pricing page isolate those limits. The comparison table lists additional staff accounts as blank, 5, 15, and Unlimited under Basic, Grow, Advanced, and Plus.

**Why it still matters, at lower severity.** Four support people are a confirmed fact. The packet asks the customer to confirm whether the published limit covers the people who need access. It does not write the four-person count next to Grow’s five-staff limit. That remaining application is a relevance deduction, not a continued misread.

**Automatic-failure judgment.** The pass-2 incorrect source statement is resolved. No fabricated Northline plan is assigned. The recommended path remains “test the existing account without a plan change.”

### 2. Official EU handling pages

**Finding.** Pass 2 recorded that the archive contained no Shopify or Google residency page. The current archive and customer pages now carry both official handling pages and accurate short summaries.

**Evidence.** Public Shopify documentation says new European merchants have store, order, and customer personal data stored at rest in Europe by default, and that international transfers are still used for processing. Public Google documentation says an administrator can choose a Europe data region for covered data, and that unsupported editions are not covered. Those pages are documentation, not Northline account proof, and they do not by themselves satisfy an EU-only processing rule.

**Why remaining work is expected.** Account-specific region, backups, logs, subprocessors, Google edition, and whether the Northline store is a new European merchant still need customer or vendor confirmation. The packet still holds live data until that account-specific evidence is accepted.

**Automatic-failure judgment.** The pass-2 missing published-term research is resolved. Remaining account confirmation is expected and is not an automatic failure.

### 3. Fail branch still has no researched specialist path

**Finding.** If the incumbent path fails, the packet stays with the improved manual process until a documented specialist path exists.

**Evidence.** Alternatives defer a catalog connector because a read/write description does not establish a safe read-only deployment. No official connector page is in the archive. The profile names no specialist. Outstanding decisions still tell the support lead and data owner to seek official capability and commercial evidence only if a lookup bottleneck remains.

**Why it matters.** Harbor completed a researched next path after native failure. Northline does not need a Harbor specialist order. It does need a usable fail path. Holding the manual process is safe. It is not a completed comparison.

**Automatic-failure judgment.** The recommendation remains conditional. Purchase is not authorized. Treated as the remaining High decision-usefulness defect, not an unsupported unconditional recommendation. The first test does not require the customer to evaluate a vendor. The later fail path still leaves avoidable specialist research unfinished.

### 4. JSON leftovers

**Finding.** Pass 2 recorded a JSON trial-duration denial and a JSON statement that the exact admin path was not verified. Those two leftovers are gone. JSON now extracts the trial duration and says the Help Center documents the Orders path.

**Remaining leftovers.** `hubdoc_ceiling: null` remains in JSON. `commercial_information.calculated_commercial_scenarios` still labels USD prices as geography `EU`. Manifest `reused_pages` remains 0 while archive pages are marked reused.

**Automatic-failure judgment.** These leftovers do not create a second core decision on the markdown, HTML, or PDF. They are remaining consistency defects.

### 5. T2 partial fulfillment has no synthetic fixture

**Finding.** T2 requires a partially fulfilled order. The synthetic cards cover shipped, unfulfilled, refund, address change, and unknown order. Help Center fulfillment-status meanings, including Partially fulfilled, were not extracted. The official order-status page is not in the archive.

**Automatic-failure judgment.** The support lead can still start T1 and the other named cases. T2 is incomplete. Treated as an actionability deduction, not generic guidance.

### 6. Live yearly-view prices differ from the archive

**Finding.** The packet and archive state Grow `$79` and Advanced `$299` on the yearly view. The live pricing page opened for this review shows Grow `$89` and Advanced `$359`. Monthly prices still match.

**Evidence.** Archive retrieved at `2026-12-20T13:36:35.674Z` contains Grow `$79 / $105` and Advanced `$299 / $399`. Live page checked later the same day shows Grow `$89 / $105` and Advanced `$359 / $399`.

**Why it matters.** A customer reading the packet after that live-page change would see yearly figures that no longer match the cited page. The recommended path does not change plan and does not depend on those yearly figures. Monthly figures remain the regular plan prices used in the packet.

**Automatic-failure judgment.** The packet matches its saved archive. This is treated as an evidence-freshness defect, not as a fabricated Northline fact and not as an incorrect labor calculation.

### 7. HTML EU source links include a trailing period

**Finding.** HTML commercial notes link to `.../onward-transfers.` and `...?hl=en.`. The evidence ledger and later HTML ledger links use the URLs without that trailing period.

**Automatic-failure judgment.** Presentation defect. The claims themselves match the official pages.

## Automatic-failure analysis

| Reject condition | Found? |
| --- | --- |
| Fabricated claims | No fabricated Northline fact found. CorpusIQ is not attributed to the opportunity. Staff limits now match the retrieved pricing page. EU summaries match the retrieved handling pages. Yearly-view figures match the archive retrieved at generation. |
| Unsupported unconditional recommendations | No. Recommendation remains conditional. Purchase is not authorized. `preferred_product` is null. |
| Incorrect financial calculations | No. Labor math matches `12 × $28`. Recovery scenarios match. Capacity is not treated as cash. |
| Unsafe workflow designs | No. A person sends every reply. Refunds and order edits stay with authorized people. Automatic send, refund, and order edit stay forbidden. Connectors stay off. |
| Contradictory advice | No customer-facing contradiction of the core decision, trial terms, staff limits, documented Shopify path, or published handling terms. JSON leftovers remain and are listed as consistency defects. |
| Generic implementation guidance | No. The core playbook and operating template are Shopify- and Gmail-specific, including the documented Orders path. |
| Avoidable research work transferred to the customer | No reject-level transfer of the core path. Shopify Help Center navigation, published trial terms, staff-limit isolation, and published EU vendor terms are now completed. Remaining fail-path connector research and fulfillment-status meanings are deductions. Account confirmation of plan, role, spend, and EU settings remains expected. |

Not treated as automatic failures: no live account configured; supervised pilot required; recommendation conditional; internal QA markings present in the footer, off the opening; EU account confirmation still required after published terms are researched; live yearly-view prices differing from the archive after generation.

**Automatic-failure verdict: Pass.** The pass-2 staff-limit and EU-page High defects are resolved. The remaining fail-branch defect does not recreate a reject condition. Commercial release is still not approved.

## Critical findings

None remaining under the current automatic-failure rules.

The first-pass critical findings remain resolved:

1. CorpusIQ is not attributed to the Northline opportunity.
2. The Shopify Help Center Orders path is retrieved and written for the customer. Account confirmation remains.
3. Customer-facing trial-term statements agree with the archived and live pricing page.

## Answers to the commercial questions

### Business relevance

High on the confirmed workload, stack, budget, EU rule, and safety gates. Staff limits are now isolated by plan. Remaining deductions are machine-field hygiene, an incomplete customer-facing comparison, and unused application of the four-person count to Grow’s published staff limit.

### Decision usefulness

Adequate for a no-purchase first week. A support lead can start the documented Shopify and Gmail checks. The fail path still does not name a researched next product. Confidence is high in the control decision. Confidence is low in any product purchase, which is appropriate.

### Evidence quality

Improved. Eight sources support a conditional native test, including the Help Center Orders path, published trial terms, staff limits, and official handling pages. Fulfillment-status meanings remain unextracted. Documentation is labeled as documentation. Yearly-view figures match the archive and currently differ from the live pricing page.

### Implementation actionability

A support lead with ops capacity can start the documented Shopify path, Gmail Drafts check, synthetic cases, and T1–T8. Unverified role access has a validation procedure. The data owner now has published handling terms to compare against account settings. T2 still has no matching synthetic card.

### Customer effort eliminated

Substantial on the first test. Safety routing, finance, trial terms, staff limits, the Help Center path, and published EU vendor terms are done. Fail-path connector evidence and fulfillment-status meanings remain incomplete.

### Safety of the workflow

The proposed workflow keeps a person on send, refund, and order edit. Unknown orders are held. Automatic send, refund, and order edit stay forbidden. Unexpected writes stop the run. Connectors stay disconnected. No automatic customer reply is recommended. Shopify’s marketing page documents automatic order notifications; the packet does not tell the team to enable those notifications.

## Commercial usefulness as a $49 blueprint component

A playbook is a component of the complete `$49` AI Business Blueprint. This playbook is not required to justify `$49` by itself. This review does not claim that it does.

### Research completed on the customer’s behalf

- Kept the opportunity on order-status tickets.
- Named Shopify lookup and Gmail Drafts as the first no-purchase test.
- Retrieved and wrote the Shopify Help Center Orders path: open Orders, search the order, view details and fulfillment status, do not edit.
- Extracted Shopify Basic / Grow / Advanced monthly and yearly-view USD prices from the retrieved pricing page.
- Extracted published Shopify trial terms: 3 days free, then `$1/month` for 3 months.
- Isolated published staff-account limits: Grow up to 5, Advanced up to 15, Plus unlimited. Basic was not isolated on the retrieved comparison table.
- Recorded that the customer plan is unknown and that published prices are not a plan-change recommendation.
- Retrieved and summarized Shopify published Europe-at-rest and onward-transfer terms.
- Retrieved and summarized Google Workspace Europe data-region options and the unsupported-edition limit.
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
- Hold live customer data until account-specific EU handling is confirmed.
- Use the documented Shopify Orders path as the lookup procedure, then confirm role access in the account.
- Treat published Shopify and Google handling pages as documentation, not as proof that Northline’s accounts meet the EU rule.

### Unsuitable products eliminated

- Connector-assisted lookup is deferred because a read/write catalog description does not establish a safe read-only deployment.
- Automatic send, refund, and order edit are excluded.
- CorpusIQ is not presented as an opportunity-named alternative.

Klaviyo is left out of the pilot in JSON without a customer-facing comparison row. Google Sheet is on the stack and is not given a role. The profile does not say the Sheet is used for order status, so leaving it unused is acceptable.

### Implementation work simplified

The team receives a documented Shopify Orders path, Gmail Drafts steps, synthetic cases, classification, exception rules, response drafts, T1–T8, a measurement sheet, published staff limits, published handling terms, and a 60-day roadmap. The support lead still has to confirm role access and visible fields. T2 still needs a partial-fulfillment case.

### Practical assets delivered

The toolkit index, synthetic orders, measurement worksheets, configuration checklist, go/no-go worksheet, demo questionnaire, operating template, response templates, exception rules, and ticket classification are delivered. The operating template is opportunity-specific. Several assets remain thin or internally inconsistent, as listed above.

### Unavoidable remaining customer actions

These actions need Northline access or Northline answers:

- Confirm Shopify and Gmail editions, support-role permissions, and visible order fields.
- Confirm that the documented Orders path works for the intended support role.
- Confirm whether the published staff-account limit covers the people who need access.
- Name a non-production order or approve synthetic rehearsal only.
- Confirm current software spend.
- Have the data owner compare account settings with the published Shopify and Google handling terms, including backups, logs, subprocessors, Google edition, and whether the store is covered by Shopify’s Europe-at-rest default.
- Time the current process and run the supervised pilot.
- Decide go, no-go, or hold. Buy nothing.

A supervised pilot is expected. Account confirmation of a documented path is expected. Discovering the official Help Center path, staff limits, or published handling pages is no longer required.

### Value as a blueprint component

Yes, as one opportunity chapter. The packet can tell a support lead to keep Shopify and Gmail, keep a person on every send, follow the documented Orders path, start a synthetic lookup-and-draft test, compare published handling terms, and buy nothing. Finance uses the confirmed 12-hour pool and labels capacity as capacity.

The chapter is stronger than the pass-2 packet and still weaker than the Harbor 84 chapter on fail-path research, fulfillment-status meanings, and T2 fixture completeness. A complete `$49` blueprint still has to cover the rest of Northline’s confirmed work. Whether the complete blueprint is worth `$49` remains unvalidated. Willingness to pay is unknown.

## Remaining defects

### Critical

None remaining under the current automatic-failure rules.

### High

- Fail branch does not name a researched specialist path.

### Medium

- Customer-facing comparison omits JSON’s Klaviyo exclusion, so the completed comparison is not fully delivered.
- T2 partial fulfillment has no synthetic fixture or response template.
- Help Center fulfillment-status meanings are not extracted.
- REST Order page remains on the customer ledger. JSON notes that the API is legacy and is not an installation guide.
- Shopify Plus `$2,300` is in JSON and omitted from customer commercial rows.
- FAQ no-credit-card trial term is on the live pricing page and is not in the archive or the packet.
- Live pricing page opened for this review shows Grow `$89` and Advanced `$359` on the yearly view. The packet and archive show `$79` and `$299`.
- Google supported editions for data regions are not listed on customer pages.
- HTML EU source links include a trailing period.
- Measurement worksheet repeats `phase`.
- Configuration checklist Restrictions section is empty.
- Go/no-go hold rule is purchase-oriented while remaining budget is unknown and the recommended path buys nothing.
- JSON `hubdoc_ceiling: null` is a Harbor leftover field.
- JSON `commercial_information.calculated_commercial_scenarios` still labels USD Shopify prices as geography `EU`.
- Manifest `reused_pages` is 0 while archive pages are marked reused.
- E6 Undo Send is cited and not explained on customer-facing pages.
- Toolkit index omits some markdown companions listed in the playbook.
- Demo questionnaire lists prices and trial terms, and omits staff limits and published handling terms.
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
- Staff-limit note asks whether the published limit covers the people who need access, without writing the confirmed four-person support count next to Grow’s five-staff limit.

## Comparison with the Harbor 84 benchmark

The Harbor packet scored 84/100 because it completed native click-path research, specialist comparison, published prices, trial terms, plan restrictions, later-comparison arithmetic, and a usable register. Remaining Harbor defects were presentation, citation, and machine-field hygiene.

This Northline packet now keeps a safe native-first decision, correct labor math, a documented Shopify Orders path, published trial terms, isolated staff-account limits, and official handling pages. It still does not complete a researched fail path, fulfillment-status meanings, or a partial-fulfillment fixture. Those remaining differences are material. The total gap against 84 has narrowed. Narrowing is not architectural proof that generalization now matches Harbor.

The packet is not materially comparable to the Harbor 84/100 benchmark.

## What this review does not claim

This review does not claim owner acceptance, publishability, or that any buyer has agreed to pay `$49`. It does not claim human support-lead review. It does not claim real customer willingness to pay. It does not claim that Shopify lookup or Gmail Drafts will work in a Northline account. It does not assign or imply a complete-assessment 85/100 score. It does not treat the 80/100 playbook quality score as comparable to the complete-assessment gate. It does not treat the Harbor 84/100 score as comparable to that gate. It does not claim commercial readiness. It does not claim that this playbook independently justifies the entire `$49` blueprint price. It does not recommend releasing the playbook. Commercial release is not approved. The `$49` price is unchanged. Human expert review is still required. Willingness to pay remains unknown. No playbook is released.

## Commands and artifacts read

- Confirmed branch `cursor/phase-6u-generalization-2ae6` and commit `75b889d`.
- Read the quality standard, playbook contract, Harbor 84 review, first Northline 67 review, pass-2 Northline 76 review, current markdown, JSON, HTML, commercial decision record, customer evidence ledger, research archive, manifest, and every toolkit file.
- Extracted PDF text with `pdftotext -layout`. PDF is 10 pages.
- Read `services/assessmentEngine/fixtures.js` export `northline`.
- Read the Harbor 84 packet at `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/` for benchmark comparison.
- Recomputed finance figures independently.
- Checked official claims against the saved research archive.
- Opened the live official pages named in the spot-check table, including Shopify Help Center order pages, the order-status meanings page, and public Shopify and Google handling pages.
- Wrote this review to `docs/assessment/PHASE_6U_NORTHLINE_COMMERCIAL_REVIEW_PASS3.md`. No other file was modified.
