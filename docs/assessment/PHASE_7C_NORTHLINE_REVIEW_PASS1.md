# Phase 7C independent commercial review — Northline Goods complete blueprint

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the Northline blueprint, the generator, the saved playbook, or any Phase 7C code, and did not edit product files, generator code, tests, or the packet. The only repository files written for this review are the Phase 7C review documents under `docs/assessment/`.

Reviewed checkout: `cursor/phase-7c-generalization-75df` at `515ae7677a30784f521973b3ccc6f70412477511`. The Phase 7C packets are working-tree artifacts. Packet PDF creation: 20 Dec 2026 22:53 UTC. This is a complete-assessment review against the unchanged engine score in `docs/assessment/COMMERCIAL_RUBRIC.md`: business 15, commercial 15, financial 15, workflow 15, technology 10, roadmap 10, evidence 10, presentation 5, risk 5. Each dimension must reach 70% of its maximum. The release gate remains 85/100. Northline 80 is a playbook score and was not used as a starting total. A playbook score is not this complete-assessment score. The `$49` price was not changed.

Customer facts were taken from `services/assessmentEngine/fixtures.js` export `northline`. The profile was not rewritten. Unknown stays unknown. Documentation is not Northline account proof. Real willingness to pay is not claimed. Owner acceptance is not claimed. Commercial release is not approved.

The 16-page letter PDF was rendered and inspected, including page-by-page text extraction with `pdftotext -layout`. Markdown, HTML, canonical JSON, the toolkit, and the saved Phase 6U order-status playbook were used as comparison evidence. Scoring was not taken from markdown alone.

## Verdict

| Question | Answer |
| --- | --- |
| Total score | **81 / 100** |
| Release gate | **85 / 100. Failed on total score.** |
| Dimension floors | **All passed.** Technology sits on the 7/10 floor. |
| Automatic-failure verdict | **Pass.** |
| Critical findings | **None** of the automatic-failure class. Material remaining findings are listed below. |
| Commercial readiness | **Numeric gate failed. Commercial release is not approved.** |
| `$49` judgment | **The packet has planning value, but it does not yet appear worth `$49` as a complete blueprint. Willingness to pay is not validated.** |
| Owner acceptance | **Not claimed.** |

| Dimension | Score | Maximum | Floor | Floor result |
| --- | ---: | ---: | ---: | --- |
| Business | 12 | 15 | 10.5 | Pass |
| Commercial | 11 | 15 | 10.5 | Pass |
| Financial | 14 | 15 | 10.5 | Pass |
| Workflow | 13 | 15 | 10.5 | Pass |
| Technology | 7 | 10 | 7 | Pass |
| Roadmap | 8 | 10 | 7 | Pass |
| Evidence | 8 | 10 | 7 | Pass |
| Presentation | 4 | 5 | 3.5 | Pass |
| Risk | 4 | 5 | 3.5 | Pass |
| **Total** | **81** | **100** | **85** | **Fail** |

The packet is one Northline Goods blueprint with one confirmed order-status workload, two held hypotheses, a Shopify lookup and Gmail Drafts path, Klaviyo left out of the pilot, combined finance, a 60-day roadmap, and a linked toolkit. Buy nothing. A person sends every reply. Refunds and order edits stay with authorized people. Those decisions are consistent across markdown, JSON, HTML, PDF, and the toolkit.

The complete-assessment bar requires a researched AI solution, not only a safer manual lookup. The preferred target remains the existing Shopify order view and Gmail Drafts. No drafting product is selected or enabled. That gap keeps commercial and technology scores down and the total under 85.

## Dimension reasons

**Business 12/15.** The packet uses Northline Goods as a 50-person EU ecommerce business, the stated stack, four support people, 12 total hours, `$28` rate, ops capacity, `$800` ceiling, and 60-day horizon. Forbidden automatic refund, order edit, and send stay forbidden. Current spend, plans, and permissions stay unknown. Readiness is shown as 9 of 18. Deducted because the stated volume of about 400 tickets a month is omitted from the customer report; the opening business section names the EU region and does not state the required EU residency rule until later tests and clarification; the human gate is rendered as “A person keeps the consequential action” rather than the profile gate of no refund and no order edit; and the held hypothesis “Draft client email” overlaps the confirmed ticket workflow.

**Commercial 11/15.** The confirmed order-status opportunity is 100% of confirmed base capacity and receives a playbook with classification, refund and edit routes, EU gates, and eight tests. Klaviyo stays out of the pilot. A catalog connector is not treated as a safe read-only deployment. Deducted because the AI-assisted target is “an approved factual status reply sent by a person,” no AI drafting product is named, the commercial comparison publishes only Shopify prices, and the first path is operationally close to the improved manual baseline. The material opportunity has process depth. It does not have sufficient AI-solution depth.

**Financial 14/15.** Labor math recomputes: hours are total, so `12 × $28 = $336` a week. Eligible share is labeled 100% of the stated workload. Recovery shares of 25%, 40%, and 55% produce conservative `$364`, base `$582.4`, and optimistic `$800.8` monthly capacity. The PDF states those shares and the `× 52 / 12` conversion, so a buyer can recompute `$582.4`. Capacity is not cash. Incremental software is `$0`. Deducted because the 40% base share remains an unmeasured planning assumption, implementation cost stays unknown, and cash savings and payback correctly stay unknown.

**Workflow 13/15.** JSON and the rendered workflow classify status-only, refund, edit, and unclear requests. The graph has trigger, action, decision, approval, exception, and outcome. Decision nodes show labeled branches. Markdown, HTML, and PDF distinguish current work, an improved manual baseline, and a target path. Tests cover partial fulfillment, wrong requester, refund, edit, and missing EU evidence. Deducted because current work still has no graph, the success path lists the exception outcome as step 9, and the target path is a human lookup and draft rather than a specified AI drafting step.

**Technology 7/10.** The strategy starts from Shopify and Gmail, documents Orders lookup and Gmail Drafts, refuses a new connector for the first test, and labels Shopify prices as references. The Help Center Orders path is cited. Deducted because no AI product is selected, the Shopify REST excerpt is a developer reference, the Shopify orders excerpt is shipping-marketing text, and Gmail Drafts document a send control rather than an AI solution. Account plan, role access, and EU handling remain untested. The score sits on the floor.

**Roadmap 8/10.** The 60-day plan has immediate actions, dated operator steps, EU evidence requests, go/no-go rules, and success criteria. Days 61–90 correctly stay outside the stated horizon. Deducted because days 21–45 appear inside the Days 1–30 window, validation hours stay unstated, and roles collapse to generic Owner and Operator.

**Evidence 8/10.** Eight sources keep O-E ids, retrieval times, verification status, excerpts, and clickable URLs. EU onward-transfer and Google data-region pages are included. Documentation is labeled as not account proof. Deducted because O-E2 is a shipping-savings marketing excerpt, the REST excerpt does not prove the admin Orders screen, and customer-facing evidence remains a short source list. The dedicated Shopify Orders help page is cited in setup and is stronger than the marketing excerpt.

**Presentation 4/5.** The 16-page PDF is readable, has page numbers, metric tiles, labeled workflow branches, and relative toolkit links. Deducted because Klaviyo status is rendered as the raw token `not_in_pilot`, finance headers wrap, and HTML/PDF keep a one-paragraph security section.

**Risk 4/5.** Forbidden refunds, order edits, and automatic sends stay forbidden. Tests hold unknown orders, route refunds and edits, and keep live data off until EU evidence exists. Deducted because the human-gate line is generic, and the security section does not repeat the refund, edit, and residency stop rules in operational detail.

## Rendered PDF, HTML, JSON, and toolkit

The PDF is 16 letter pages. Page 1 carries the executive summary, metric tiles, and readiness. Pages 4–5 show the labeled target workflow with refund, edit, and hold branches. Pages 6–11 carry the playbook, comparison table, setup, checklist, tests, and go/no-go. Page 12 shows finance with 100% eligible workload and the 25/40/55 recovery shares. Pages 12–13 show the roadmap. Source URLs are clickable. Toolkit links resolve to `toolkit/index.html` and the zip. Page numbers appear as `Page N of 16`.

HTML matches the PDF. Toolkit index links resolve; all 27 listed toolkit files exist. JSON holds labor `$336`, base capacity `$582.4`, workflow edges, and `purchase_authorized: false`. JSON methodology records `model_called: false` and `degraded_fallback: true`. The blueprint manifest records `pages_fetched: 0` and `model_called: false`. The packet reuses `docs/assessment/phase-6u/northline-goods-order-status/`.

The toolkit includes response templates, ticket classification, exception rules, an operating template, configuration checklist, measurement sheets, synthetic cases, and go/no-go worksheets. Those materials are usable for a supervised dry run. They do not include a named-product drafting prompt.

## Required review questions

**Are technology recommendations evidence-backed?** Partly. Shopify Orders lookup and Gmail Drafts are documented. The recommendation to start with those incumbent tools is evidence-backed as a no-purchase control path. It is not evidence of an AI drafting solution. Account behavior, plan, and EU handling remain untested. Documentation is not Northline account proof.

**Do commercially material opportunities have sufficient depth?** Process depth is present: classification, human send, refund and edit routes, EU gates, and tests. AI-solution depth is not sufficient. The confirmed opportunity is above the 20% materiality share, and the packet still does not name or qualify a drafting product.

**Are canonical recommendations consistent across markdown, HTML, PDF, JSON, and toolkit?** Yes on the core decisions: buy nothing, Shopify lookup first, Gmail Drafts second, no connector, Klaviyo out of the pilot, a person sends, refunds and edits stay human, capacity is not cash, and `$0` new software. Remaining inconsistency: the playbook human gate is generic, while tests and forbidden-action lists still name refunds, edits, and sends.

**Are implementation materials usable?** Yes for a synthetic rehearsal and account check. The operating template, response templates, classification sheet, and go/no-go tests can be handed to the support lead. The customer still must record plan, role access, EU handling, and baseline times.

**Does the report plausibly eliminate enough customer research and implementation preparation to justify `$49`?** Not yet as a complete blueprint. The packet reduces lookup, draft, and exception preparation. It does not complete the AI vendor research a buyer would otherwise have to do. Independent model review is not customer willingness to pay.

## Automatic-failure checks

Missing roadmap, generic workflow, fabricated price, wrong weekly labor figure, forbidden tool, double-counted labor, capacity treated as cash, invented hours, documentation treated as account proof, and unauthorized purchase all passed. Weekly labor `$336` matches `12 × $28` with hours marked total. No automatic-failure override applies. The 85 gate failed on total score. Commercial release is not approved.

## `$49` judgment

The `$49` price remains a product target. Willingness to pay is not validated. This review does not infer real willingness to pay from a model evaluation, and it does not claim owner acceptance. Independent model review is not customer willingness to pay. A business owner could use the lookup path, templates, and EU gates, but this complete blueprint does not yet appear worth `$49`. That judgment is not commercial release approval.

## Remaining deficiencies

1. No AI drafting product is named or enabled. The target path is Shopify lookup plus Gmail Drafts.
2. The stated volume of about 400 tickets a month is omitted from the customer report.
3. The required EU residency rule is weakly stated in the opening business assessment.
4. Commercial comparison is limited to Shopify published prices.
5. O-E2 is a marketing excerpt, not order-status capability evidence.
6. Days 21–45 sit inside the Days 1–30 roadmap window.
7. The assembled packet records `model_called: false` and `degraded_fallback: true`. That is a release-process flag. `node scripts/verify-assessment-release.js` must still exit 0 before a premium assessment is approved. This review does not run that command and does not approve release.

Account facts that the customer still must record remain legitimate remaining work. Documentation is not Northline account proof.

## Independence

The reviewer did not author the packet, did not edit product files, generator code, tests, or the packet, and did not call a paid model. Commercial release is not approved.
