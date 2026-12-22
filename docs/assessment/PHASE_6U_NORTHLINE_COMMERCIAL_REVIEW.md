# Phase 6U independent commercial review — automated Northline Goods order-status playbook

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the playbook, the generator, or any Phase 6U code, and did not edit product files, generator code, tests, profiles, or the generated packet. The only repository file written for this review is this document.

Scope: buyer-value review of the automated single-opportunity playbook at `docs/assessment/phase-6u/northline-goods-order-status/`. This is not a complete assessment review. No assessment was regenerated. No paid model was called. Nothing was deployed, billed, or merged. The Northline Goods profile was treated as synthetic and was not rewritten. **Owner acceptance is not claimed.**

This evaluation uses `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md` and `docs/assessment/PLAYBOOK_CONTRACT.md`. `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md` was used only as an example of review structure. Harbor scores were not copied. This review is not comparable to a complete assessment scored against the 85/100 release gate. No 85/100 complete-assessment score is assigned or implied.

Reviewed checkout: `cursor/phase-6u-generalization-2ae6` at `6186c02` (`Repair playbook composition for Northline and Fieldnote generalization.`). Packet timestamp in JSON: `2026-12-20T13:18:37.651Z`. PDF creation timestamp: 20 Dec 2026 13:18:37 UTC, which is 14:18 Europe/Rome. Commit time: 20 Dec 2026 13:20:25 UTC, which is 14:20 Europe/Rome.

Customer facts used, without rewriting the profile: Northline Goods is a 50-person EU ecommerce store with a small support team. Stack: Shopify, Klaviyo, Gmail, and Google Sheet. Technical capacity: ops. Four support people spend 12 hours a week in total on order-status tickets, at $28, about 400 tickets a month. Human gate: no refund and no order edit. Forbidden: automatic refund, automatic order edit, automatic send. Residency required: EU. Budget: $800 a month. Horizon: 60 days. Goal: answer order status without an agent that edits orders. Profile is synthetic. Source: `services/assessmentEngine/fixtures.js` export `northline`.

The confirmed opportunity is supported by that profile. The packet stays on order-status tickets. It does not invent a helpdesk product, a measured baseline, or a current per-ticket workflow. Current per-ticket steps are labeled unobserved.

Artifacts read in full:

- `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md`
- `docs/assessment/PLAYBOOK_CONTRACT.md`
- `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md` (structure only)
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

Official claims were checked against the saved research archive. Live official pages were also opened on 20 Dec 2026 for this review. A retrieved page is documentation, not Northline account proof.

## Verdict

| Question | Answer |
| --- | --- |
| Playbook quality score | **67 / 100** |
| Harbor automated benchmark score | **84 / 100** |
| One decision across JSON, markdown, HTML, and PDF? | **Yes on the core no-purchase path: test Shopify lookup, then Gmail Drafts, keep a person on send, refund, and order edit, buy nothing.** |
| Automatic commercial failures found? | **Yes** |
| Automatic-failure verdict | **Fail. Fabricated opportunity attribution, contradictory trial-term statements, and avoidable Shopify Help Center research transferred to the customer.** |
| Critical findings | **Yes** |
| Useful as a blueprint component? | **Partial. The safety path and labor math are usable. Research depth is below the Harbor chapter.** |
| Independently justifies the entire $49 blueprint price? | **Not required, and not claimed** |
| Materially comparable to the Harbor 84/100 benchmark? | **No. The gap is material, not a minor score variation.** |
| Commercial readiness | **Not claimed. Commercial release is not approved.** |
| Actual customer willingness to pay known? | **No** |
| $49 price | **Unchanged** |
| Review type | Independent model review |

The packet keeps one core decision: keep Shopify and Gmail, keep a person on every send, refund, and order edit, test the existing order view and Gmail Drafts, keep the improved manual process as fallback, add no connector, change no plan, and buy nothing. JSON, markdown, HTML, and PDF keep that decision. Status is `promising_conditional`. `purchase_authorized` is false. `preferred_product` is null.

That control decision is commercially useful. The research behind it is thinner than the Harbor 84 packet. The customer-facing pages do not carry a documented Shopify admin path, published Shopify trial terms, staff-account limits, or published EU handling evidence. The alternatives text attributes CorpusIQ to the opportunity. The profile does not name CorpusIQ.

This is an independent model review of a synthetic packet. It is not a human support-lead review. It is not real customer willingness to pay.

## Playbook quality scores

Scores follow the five dimensions in `PLAYBOOK_QUALITY_STANDARD.md`. Each dimension is out of 20. Scores are not inflated. A playbook score is not a complete-assessment score.

| Dimension | Score | Pass condition | Judgment |
| --- | ---: | --- | --- |
| Business relevance | 16 / 20 | Uses the confirmed problem, stack, constraints, budget, and posting rule. Does not invent customer facts. | The packet uses Northline’s stack, 12 total hours, $28 rate, 400-ticket volume, ops capacity, $800 ceiling, 60-day horizon, EU residency rule, and no-refund / no-order-edit / no-auto-send gates. Unknowns stay unknown. Deducted because customer-facing alternatives say CorpusIQ is named as an alternative in the opportunity, and the profile does not name CorpusIQ. JSON still stores `no_refund_no_order_edit` and forbidden machine keys. |
| Decision usefulness | 14 / 20 | Names a preferred strategy, alternatives, stop rules, and conditional branches. | A first action, native Shopify-then-Gmail test, manual fallback, human-send rule, stop conditions, and plan / spend / EU branches are present. Deducted because the fail branch stops at “until a documented specialist path exists,” the decision diagram omits the Gmail Drafts step named in the strategy, and the customer comparison table omits Klaviyo, the connector, and CorpusIQ even though JSON compared them. |
| Evidence quality | 12 / 20 | Material claims trace to official sources or labeled assumptions. Published prices, applicable plans, and customer quotes stay distinct. | Shopify Basic / Grow / Advanced USD prices match the archived pricing page. Gmail Drafts and separate Send match the archived Gmail pages. Documentation is labeled as documentation. Deducted because Shopify Help Center pages were not retrieved, trial terms visible on the archived pricing page are omitted or denied, staff-account limits are unused, EU handling has no official source, and the REST Order page is used as the Shopify lookup source even though it is a developer API page. |
| Implementation actionability | 13 / 20 | A bookkeeper can start the next action with checklists, tests, and worksheets. Unverified click paths have a validation procedure. | A support lead can start the synthetic cases, Gmail Drafts check, T1–T8, classification table, exception rules, and measurement sheet. Deducted because there is no documented Shopify click path, the operating template is generic, T2 requires a partial-fulfillment case that the synthetic documents do not include, the configuration checklist has an empty Restrictions section, and the measurement sheet repeats the `phase` column. |
| Customer effort eliminated | 12 / 20 | Research, comparison, pricing conditions, and pilot design are already done. Remaining work is account-specific, not open-ended search. | Labor math, no-purchase path, safety routing, synthetic cases, and Shopify plan prices are already written. Deducted because the support lead is asked to discover the Shopify admin path, published trial terms, and later connector evidence. EU published vendor terms were not researched. The effort-eliminated sentence says visible trial terms were extracted. |

Arithmetic:

- 16 + 14 = 30
- 30 + 12 = 42
- 42 + 13 = 55
- 55 + 12 = **67**

**Playbook quality total: 67 / 100.**

This 67 is a playbook quality score only. It does not authorize complete-assessment release. It is not an 85/100 result. The complete-assessment gate remains `node scripts/verify-assessment-release.js` at 85/100. The Harbor 84/100 figure is also a playbook score and is not comparable to that gate.

## Dimension-by-dimension comparison against the Harbor 84 benchmark

Minor score variation is not conclusive architectural success or failure. The differences below are material.

| Dimension | Harbor 84 | This packet | Gap |
| --- | ---: | ---: | ---: |
| Business relevance | 18 | 16 | -2 |
| Decision usefulness | 17 | 14 | -3 |
| Evidence quality | 17 | 12 | -5 |
| Implementation actionability | 16 | 13 | -3 |
| Customer effort eliminated | 16 | 12 | -4 |
| Total | 84 | 67 | -17 |

### Business relevance

The packet uses the confirmed Northline problem, stack, hours, rate, volume, budget, horizon, ops constraint, EU rule, and forbidden actions. Hours are treated as a 12-hour total, matching `hours_are_total: true`. Finance uses `$336`, which is `12 × $28`, not `4 × 12 × $28`.

The Harbor 84 packet also stayed inside confirmed facts. This packet adds an unsupported opportunity attribution: “CorpusIQ is named as an alternative in the opportunity.” The Northline profile names no specialist. JSON product comparisons also name AIWerk Shopify connector. Those names do not appear in the customer profile.

### Decision usefulness

The first action this week is specific: open a non-production Shopify order under the intended role, then confirm a Gmail draft stays unsent. Stop rules cover wrong-recipient disclosure, automatic send, unauthorized store change, and residency breach. Plan, spend, and EU branches are labeled.

The Harbor 84 packet named a researched next path if the incumbent failed, including specialist order, Simple Start blocks, and a later Hubdoc hold. This packet’s fail branch is “Stay with the improved manual process until a documented specialist path exists.” That is a hold, not a completed comparison. The decision diagram tests Shopify first and does not show the Gmail Drafts step that the preferred strategy names.

### Evidence quality

Customer-facing E1–E5 map to URLs. Shopify monthly and yearly-view prices on those pages match the archive. Gmail Drafts language matches the archive. Negative evidence is partly retained: documentation is not account proof, and the REST page is labeled legacy.

The Harbor 84 packet carried published specialist prices, trial terms, plan restrictions, and a native click path onto customer pages. This packet’s archive contains Shopify trial wording, staff-account limits, Basic limited custom-app data access, and Plus from `$2,300`. Customer-facing commercial rows omit trial terms and staff limits. The demo questionnaire says Shopify trial terms are not stated on the retrieved page. The archived pricing page says “Try 3 days free, then $1/month for 3 months” and the FAQ says the trial needs no credit card.

### Implementation actionability

The toolkit is opportunity-specific. Synthetic orders `SYN-ORD-001` through `SYN-ORD-005` are labeled synthetic. Classification, exception rules, and response templates keep refunds and edits with a person. Gmail steps are usable: Compose, leave in Drafts, person sends.

The Harbor 84 packet wrote a native click path, including For review, and a stop rule if menus differed. This packet writes “No documented menu path” and asks the account admin to record the path. Official Help Center pages opened for this review document Orders → search or click the order → read fulfillment status. Account confirmation would still be required. The documented path itself was available without account access.

### Customer effort eliminated

The customer does not have to design the safety routing, labor scenarios, or synthetic test set. Remaining account work is expected: confirm plan, spend, role access, and EU account settings.

Avoidable research remains with the customer: Shopify Help Center navigation, published trial terms, staff-account limits, and later connector evidence. The Harbor 84 packet had already extracted the equivalent native menus, trial terms, and later-comparison arithmetic.

## Opportunity support

**The opportunity is supported by the actual profile. Customer workflows were not invented.**

Confirmed facts in JSON match `fixtures.js` export `northline`: 50 people, EU, ecommerce, Shopify / Klaviyo / Gmail / Google Sheet, ops, four support people, 12 hours a week total, $28, about 400 tickets a month, human gate `no_refund_no_order_edit`, forbidden automatic refund / order edit / send, $800 monthly budget, 60-day horizon, EU residency, goal to answer order status without an agent that edits orders.

The packet states that current per-ticket steps, timing, and controls have not been observed. That is correct. The profile does not describe ticket intake, Google Sheet use, or Klaviyo use for order status. The packet leaves Klaviyo out of the pilot in JSON. Customer-facing pages list Klaviyo on the stack and do not assign it a lookup role.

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

No incorrect labor-capacity calculation was found. Commercial decision record geography is labeled `EU` on USD page prices. The archived pricing page shows USD amounts and a USA region selector. That labeling is unsupported. It does not change the labor totals.

JSON `deliverable_completeness.later_comparison.hubdoc_ceiling` is `null`. That is a leftover Harbor comparison field. It is not printed on the customer-facing Northline pages.

## Manifest and research cost

Manifest `cost_usd` is 0. `budget_usd` is 3. `calls` is empty. `pages_fetched` is 6. `reused_pages` is 0. `retrieval_cost_usd` is 0. JSON `evidence_reused_pages` is 0. Archive pages 0–4 are marked `reused: true`. The sixth archive page is a Gmail Docs follow-up marked `suitable_for_recommendation: false`.

The archive note says stored official pages are reused first. The unresolved list says Shopify Help Center pages were not retrieved. Required pages are the five customer-ledger URLs. No Help Center order-status page is in the archive.

## Official-page and archive checks

Archive pages checked:

| Claim | Archive result |
| --- | --- |
| Shopify Basic `$39` / `$29`, Grow `$105` / `$79`, Advanced `$399` / `$299` | Present on `https://www.shopify.com/pricing`. Customer-facing table matches. |
| Shopify Plus from `$2,300`, Plus “Try for `$399`” | Present in archive and JSON `additional_published_page_figures`. Absent from the customer-facing commercial table. |
| Shopify trial “Try 3 days free, then `$1/month` for 3 months” | Present in archive text. Customer-facing commercial trial cell says “Monthly.” Demo questionnaire says trial terms are not stated. |
| Staff accounts | Archive comparison lists additional staff accounts. Live page opened for this review: Grow up to 5, Advanced up to 15, Plus unlimited. Packet does not use staff limits. Four support people make this commercially relevant if the plan is Grow. |
| Basic custom apps “Limited data access” | Present in archive. JSON compatibility notes mention it. Customer-facing plan branch mentions a later custom-app proposal on Basic. |
| Shopify order management | `https://www.shopify.com/orders` is a marketing overview. It documents an Orders page, fulfillment, and automatic order notifications. It does not give a support click path. |
| REST Order `fulfillment_status` and `financial_status` | Present on the archived developer page. The same page says the REST Admin API is legacy and that new public apps must use GraphQL. JSON notes the legacy status. Customer-facing configuration still cites this page as the lookup source. |
| Gmail automatically saves Drafts | Present on `https://support.google.com/mail/answer/9259768?hl=en`. |
| Gmail Compose then Send; Undo Send | Present on `https://support.google.com/mail/answer/2819488?hl=en`. JSON says Undo Send is not a substitute for approval. Customer-facing pages cite E5 and do not explain that limit. |
| Google Docs email drafts | Follow-up archive page. JSON configuration says it is not needed for the pilot. Correctly kept off the customer ledger. |
| Shopify Help Center order path | Not in the archive. Unresolved `shopify-help-path` records that Help Center pages were not retrieved. |
| EU residency or data location for Shopify or Google | Not in the archive. |
| CorpusIQ or AIWerk official pages | Not in the archive. |

Live pages opened on 20 Dec 2026 for this review:

| Claim | Result |
| --- | --- |
| Shopify pricing | Checked. Same Basic / Grow / Advanced USD figures. Trial: 3 days free, then `$1/month` for 3 months. FAQ: free 3-day trial, no credit card required. Staff accounts as above. |
| Shopify Help Center managing orders | Checked. Orders are managed from the Orders page in Shopify admin. Search by order number, customer name, or product details. Filter by fulfillment status. |
| Shopify Help Center order details | Checked. From the Orders page, click an order to view details. Search Orders, click the order, then More actions → View order status page. |
| Shopify Help Center order statuses | Checked. Fulfillment statuses include Unfulfilled, Partially fulfilled, and Fulfilled. |
| Gmail drafts and send | Checked. Drafts save automatically. Send is a separate click. Undo Send is a short cancellation window after send. |
| Shopify REST Order resource | Checked. Documents order records, `fulfillment_status`, and `financial_status`. Legacy API notice remains. |

No fabricated Northline hour, rate, volume, or budget fact was found. The CorpusIQ opportunity attribution is fabricated relative to the profile. Published Shopify prices used in the decision appear on the cited pricing page.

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
| Shopify click path | `null` | No documented menu path | Same | Same |
| CorpusIQ opportunity attribution | Present | Present | Present | Present |

Consistency gaps that do not create a second core decision:

- JSON product comparisons include Klaviyo, AIWerk, and CorpusIQ. Customer-facing comparison tables list Shopify, Gmail, and the improved manual process only.
- JSON stores Plus `$2,300` and unused marketplace / POS figures. Customer-facing commercial table omits them.
- JSON configuration says Undo Send is not a substitute for approval. Customer-facing configuration does not.
- Customer-effort text says visible trial terms were extracted. Commercial rows and the demo questionnaire do not carry those terms.
- Toolkit index lists operating-template, response-templates, exception-rules, and ticket-classification HTML, and omits the markdown companions that the playbook file list includes.

HTML includes working toolkit links. Markdown lists toolkit files as relative links. PDF lists toolkit filenames. Internal release markings remain in the HTML and PDF footer, off the opening.

## Toolkit review

| Asset | Usable? | Notes |
| --- | --- | --- |
| `index.html` | Yes | Restates the Shopify-then-Gmail, no-connector decision. Lists HTML and CSV assets. Omits some markdown companions. |
| `synthetic-pilot-documents.html` | Partial | Five labeled synthetic cases: shipped, unfulfilled, refund, address change, unknown order. No partial-fulfillment card for T2. No wrong-requester or access-denied card for T3 / T7. |
| `measurement-worksheet.csv` | Partial | Blank log is usable. Header repeats `phase`. |
| `measurement-worksheet.html` | Partial | Same metrics and duplicate `phase` column. CSV download link works. |
| `configuration-checklist.md` | Partial | Names Gmail Drafts steps and Shopify lookup limits. Asks the admin to record the missing click path. Restrictions heading is empty. |
| `configuration-checklist.html` | Partial | Same checks, with working checkboxes. |
| `go-no-go-worksheet.md` | Yes, with a purchase-oriented hold rule | T1–T8, forbidden-action check, go / no-go / hold. Hold text is “if a required quote or remaining budget is still unknown. Do not buy.” Remaining budget is unknown, so a no-purchase process decision can be misread as a permanent hold. |
| `go-no-go-worksheet.html` | Yes, with the same hold wording | Same checks. |
| `product-demo-questionnaire.md` | Partial | Asks useful account questions. Lists Shopify prices. States that Shopify trial terms are not on the retrieved page. |
| `product-demo-questionnaire.html` | Partial | Same questions and the same trial-term statement. |
| `operating-template.md` | Partial | First action is Northline-specific. Steps 1–4 are generic: classify, draft, approve, record. |
| `operating-template.html` | Partial | Same generic loop. |
| `response-templates.md` | Yes, thin | Shipped and unfulfilled drafts. Person sends. No partial-fulfillment template. |
| `response-templates.html` | Yes, thin | Same text. |
| `exception-rules.md` | Yes | Unknown order, refund, address change, and status-found routes. |
| `exception-rules.html` | Yes | Same rules. |
| `ticket-classification.md` | Yes | Maps SYN-ORD-001 to SYN-ORD-005. |
| `ticket-classification.html` | Yes | Same table. |

The toolkit agrees with the no-purchase, human-send decision. No Harbor bill register, quotation request, or supplier-bill fixture is present. That filtering is correct for this opportunity.

## Evidence review

Customer-facing evidence maps E1–E5 to claim titles and URLs. The stored `evidence-ledger.json` is that filtered list. The stored `research-archive.json` keeps six pages, including the unsuitable Google Docs follow-up.

Material evidence that should have been retained or retrieved, and was not carried onto customer pages:

- Shopify Help Center Orders path and fulfillment-status meanings
- Shopify published trial terms
- Shopify staff-account limits
- Shopify Basic limited custom-app data access, beyond a short conditional branch
- Official EU handling or data-location pages for Shopify and Google
- Official pages for any named connector or CorpusIQ

The packet correctly refuses to invent a Shopify menu path. Refusal to invent is required. Leaving a publicly documented Help Center path unretrieved is a research gap.

Harbor / accounting leak check: customer-facing Northline markdown, HTML, PDF, toolkit, commercial decision record, and evidence ledger contain no Harbor, QuickBooks, bookkeeper, supplier-bill, AutoEntry, Dext, Hubdoc, or Simple Start language. JSON retains `hubdoc_ceiling: null`. CorpusIQ appears in earlier Harbor packets as a catalog lead. Its presence here is a leftover catalog name, not a Harbor accounting workflow leak.

## Automatic-failure analysis

| Reject condition | Found? |
| --- | --- |
| Fabricated claims | Yes. Customer-facing alternatives say CorpusIQ is named as an alternative in the opportunity. The Northline profile does not name CorpusIQ. The effort-eliminated sentence says visible trial terms were extracted. Customer-facing commercial pages do not extract them. |
| Unsupported unconditional recommendations | No. Recommendation remains conditional. Purchase is not authorized. `preferred_product` is null. |
| Incorrect financial calculations | No. Labor math matches `12 × $28`. Recovery scenarios match. Capacity is not treated as cash. |
| Unsafe workflow designs | No. A person sends every reply. Refunds and order edits stay with authorized people. Automatic send, refund, and order edit stay forbidden. Connectors stay off. |
| Contradictory advice | Yes. Effort-eliminated text says trial terms were extracted. The demo questionnaire says Shopify trial terms are not stated on the retrieved page. JSON says the excerpt does not establish duration. The archived pricing page states a 3-day trial and `$1/month` for 3 months. |
| Generic implementation guidance | Partial. The operating template steps are generic. The core playbook remains Shopify- and Gmail-specific. Treated as a score deduction, not the sole reject ground. |
| Avoidable research work transferred to the customer | Yes. Shopify Help Center pages document Orders → open the order → read status. The packet asks the account admin to discover and record that path. Published trial terms and staff-account limits were on the retrieved pricing page and were not completed for the customer. Connector official evidence is deferred to the customer if a bottleneck remains. |

Not treated as automatic failures: no live account configured; supervised pilot required; recommendation conditional; internal QA markings present in the footer, off the opening; EU account confirmation still required after published terms are researched.

**Automatic-failure verdict: Fail.** Critical findings are present. Commercial release is not approved.

## Critical findings

1. **Fabricated opportunity attribution.** Markdown, HTML, PDF, and JSON say CorpusIQ is named as an alternative in the opportunity. The synthetic Northline profile does not name CorpusIQ.
2. **Avoidable Shopify research transferred to the customer.** The archive records that Help Center pages were not retrieved. Official Help Center pages document the Orders path and fulfillment statuses. The customer is asked to record the admin path.
3. **Contradictory and incomplete commercial extraction.** Trial terms visible on the archived and live pricing page are omitted from customer commercial rows, denied by the demo questionnaire, and described as extracted in the effort-eliminated list.

These findings are material. They are not minor presentation defects.

## Answers to the commercial questions

### Business relevance

High on the confirmed workload, stack, budget, EU rule, and safety gates. Reduced by the CorpusIQ opportunity attribution.

### Decision usefulness

Adequate for a no-purchase first week. A support lead can start the synthetic Shopify and Gmail checks. The fail path does not name a researched next product. Confidence is high in the control decision. Confidence is low in any product purchase, which is appropriate.

### Evidence quality

Thin for a paid research deliverable. Five sources support a conditional native test. They do not complete the Shopify admin path, trial terms, staff limits, or EU published terms. Documentation is labeled as documentation.

### Implementation actionability

A support lead with ops capacity can start the synthetic cases, Gmail Drafts check, and T1–T8. The Shopify lookup step has a validation procedure and no documented click path. T2 has no matching synthetic card.

### Customer effort eliminated

Partial. Safety routing, finance, and a first test design are done. Shopify Help Center navigation, trial terms, staff limits, and later connector evidence remain with the customer or a later research pass.

### Safety of the workflow

The proposed workflow keeps a person on send, refund, and order edit. Unknown orders are held. Automatic send, refund, and order edit stay forbidden. Unexpected writes stop the run. Connectors stay disconnected. No automatic customer reply is recommended. Shopify’s marketing page documents automatic order notifications; the packet does not tell the team to enable those notifications.

## Commercial usefulness as a $49 blueprint component

A playbook is a component of the complete `$49` AI Business Blueprint. This playbook is not required to justify `$49` by itself. This review does not claim that it does.

### Research completed on the customer’s behalf

- Kept the opportunity on order-status tickets.
- Named Shopify lookup and Gmail Drafts as the first no-purchase test.
- Extracted Shopify Basic / Grow / Advanced monthly and yearly-view USD prices.
- Recorded that the customer plan is unknown and that published prices are not a plan-change recommendation.
- Documented Gmail Drafts and a separate Send action.
- Documented REST order fields, while labeling the API page as a developer reference in JSON.
- Wrote clarification questions, labeled unknowns, synthetic cases, classification, exception rules, response drafts, a test suite, and a stop rule.
- Computed weekly `$336`, annual `$17,472`, and base recoverable `$582.40`, labeled as capacity.

### Decisions resolved

- Do not buy software for this test.
- Do not add a connector for this test.
- Do not change Shopify plans for this test.
- Keep a person on send, refund, and order edit.
- Keep Klaviyo out of the pilot in JSON.
- Hold live customer data until EU handling is confirmed.

### Unsuitable products eliminated

- Connector-assisted lookup is deferred because a read/write catalog description does not establish a safe read-only deployment.
- CorpusIQ is not recommended. The packet also incorrectly says the opportunity named it.
- Automatic send, refund, and order edit are excluded.

Klaviyo is left out of the pilot in JSON without a customer-facing comparison row. Google Sheet is on the stack and is not given a role. The profile does not say the Sheet is used for order status, so leaving it unused is acceptable.

### Implementation work simplified

The team receives synthetic cases, classification, exception rules, response drafts, a Gmail Drafts check, T1–T8, a measurement sheet, and a 60-day roadmap. The Shopify lookup still lacks a documented click path.

### Practical assets delivered

The toolkit index, synthetic orders, measurement worksheets, configuration checklist, go/no-go worksheet, demo questionnaire, operating template, response templates, exception rules, and ticket classification are delivered. Several assets are usable. Several are thin or internally inconsistent, as listed above.

### Unavoidable remaining customer actions

These actions need Northline access or Northline answers:

- Confirm Shopify and Gmail editions, support-role permissions, and visible order fields.
- Name a non-production order or approve synthetic rehearsal only.
- Confirm current software spend.
- Have the data owner accept account-specific EU evidence before live data.
- Time the current process and run the supervised pilot.
- Decide go, no-go, or hold. Buy nothing.

A supervised pilot is expected. Account confirmation of a documented path is expected. Discovering the official Help Center path is avoidable research.

### Value as a blueprint component

Partial. As one opportunity chapter, the packet can tell a support lead to keep Shopify and Gmail, keep a person on every send, start a synthetic lookup-and-draft test, and buy nothing. Finance uses the confirmed 12-hour pool and labels capacity as capacity.

The chapter is weaker than the Harbor 84 chapter. A complete `$49` blueprint still has to cover the rest of Northline’s confirmed work. Whether the complete blueprint is worth `$49` remains unvalidated. Willingness to pay is unknown.

## Remaining defects

### Critical

- CorpusIQ is attributed to the Northline opportunity. The profile does not name it.
- Shopify Help Center research was not completed and was transferred to the customer.
- Trial-term statements contradict the archived pricing page and each other.

### High

- Customer-facing comparison omits JSON exclusions and unverified names, so the completed comparison is not fully delivered.
- Staff-account limits on the pricing page are unused. Four support people can exhaust Grow’s published five staff accounts.
- EU residency is a confirmed constraint. No official Shopify or Google residency page is in the archive.
- Decision diagram omits the Gmail Drafts step named in the preferred strategy.
- Fail branch does not name a researched specialist path.

### Medium

- REST Order page is the customer-facing Shopify lookup source. JSON notes that the API is legacy and is not an installation guide.
- Shopify Plus `$2,300` is in JSON and omitted from customer commercial rows.
- Demo questionnaire says trial terms are not stated. Archive and live page state them.
- T2 partial fulfillment has no synthetic fixture or response template.
- Measurement worksheet repeats `phase`.
- Operating template steps are generic.
- Configuration checklist Restrictions section is empty.
- Go/no-go hold rule is purchase-oriented while remaining budget is unknown and the recommended path buys nothing.
- JSON `hubdoc_ceiling: null` is a Harbor leftover field.
- Commercial decision record labels USD Shopify prices as geography `EU`.
- Manifest `reused_pages` is 0 while archive pages are marked reused.
- E5 Undo Send is cited and not explained on customer-facing pages.
- Toolkit index omits markdown companions listed in the playbook.
- `implementation_ready` is true. The next synthetic action can start. The Shopify path is still undocumented.
- PDF clarification table wraps. PDF toolkit names are not working file links.

### Low

- Internal release markings remain in the HTML and PDF footer, off the opening.
- Recovery shares are planning assumptions and are labeled.
- Measurement rows are blank templates.
- JSON still stores machine keys for the human gate and forbidden actions. Customer-facing facts use plain language.
- Capability IDs `retrieve_orders`, `human_approval`, and `draft_email` appear on customer-facing pages.
- Gmail Docs follow-up page is correctly kept off the customer ledger.
- Google Sheet is listed and unused. The profile does not assign it an order-status role.

## Comparison with the Harbor 84 benchmark

The Harbor packet scored 84/100 because it completed native click-path research, specialist comparison, published prices, trial terms, plan restrictions, later-comparison arithmetic, and a usable register. Remaining Harbor defects were presentation, citation, and machine-field hygiene.

This Northline packet keeps a safe native-first decision and correct labor math. It does not complete the equivalent Shopify Help Center path, trial-term extraction, staff-limit reading, or EU published-term research. It also carries a fabricated CorpusIQ opportunity attribution. Those are material deficiencies. A 17-point gap against 84 is not a minor variation.

Generalization quality is not yet materially comparable to the Harbor 84 benchmark.

## What this review does not claim

This review does not claim owner acceptance, publishability, or that any buyer has agreed to pay `$49`. It does not claim human support-lead review. It does not claim real customer willingness to pay. It does not claim that Shopify lookup or Gmail Drafts will work in a Northline account. It does not assign or imply a complete-assessment 85/100 score. It does not treat the 67/100 playbook quality score as comparable to the complete-assessment gate. It does not treat the Harbor 84/100 score as comparable to that gate. It does not claim commercial readiness. It does not claim that this playbook independently justifies the entire `$49` blueprint price. It does not recommend releasing the playbook. Commercial release is not approved. The `$49` price is unchanged. Human expert review is still required. Willingness to pay remains unknown. No playbook is released.

## Commands and artifacts read

- Confirmed branch `cursor/phase-6u-generalization-2ae6` and commit `6186c02`.
- Read the quality standard, playbook contract, Harbor 84 review structure, current markdown, JSON, HTML, commercial decision record, customer evidence ledger, research archive, manifest, and every toolkit file.
- Extracted PDF text with `pdftotext -layout`. PDF is 10 pages.
- Read `services/assessmentEngine/fixtures.js` export `northline`.
- Read the Harbor 84 packet at `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/` for benchmark comparison.
- Recomputed finance figures independently.
- Checked official claims against the saved research archive.
- Opened the live official pages named in the spot-check table, including Shopify Help Center order pages that are absent from the archive.
- Wrote this review to `docs/assessment/PHASE_6U_NORTHLINE_COMMERCIAL_REVIEW.md`. No other file was modified.
