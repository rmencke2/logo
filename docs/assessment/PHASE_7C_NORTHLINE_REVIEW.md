# Phase 7C independent commercial review — Northline Goods complete blueprint

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the Northline blueprint, the generator, the saved playbook, or any Phase 7C code, and did not edit product files, generator code, tests, profiles, freezes, or any packet under `docs/assessment/phase-7c/` or `docs/assessment/phase-7b/`. The only repository files written for this review are the Phase 7C review documents named in the combined review.

Reviewed checkout: `cursor/phase-7c-generalization-75df`. HEAD `74846253` contains only the earlier pass-1 review documents. The packet reviewed here is the current working-tree artifact at `docs/assessment/phase-7c/northline-goods-blueprint/`. Packet PDF creation: 20 Dec 2026 23:06 UTC. This is a complete-assessment review against the unchanged engine score in `docs/assessment/COMMERCIAL_RUBRIC.md`: business 15, commercial 15, financial 15, workflow 15, technology 10, roadmap 10, evidence 10, presentation 5, risk 5. Each dimension must reach 70% of its maximum. The release gate remains 85/100. Weights, floors, and automatic-failure conditions were not changed. Northline 80 is a playbook score and was not used as a starting total. Fieldnote 89 and the pass-1 Phase 7C scores were not used as starting totals. A playbook score is not this complete-assessment score. The `$49` price was not changed.

Customer facts were taken from `services/assessmentEngine/fixtures.js` export `northline`. The profile was not rewritten. Unknown stays unknown. Documentation is not Northline account proof. Real willingness to pay is not claimed. Owner acceptance is not claimed. Commercial release is not approved.

The 16-page letter PDF was rendered and inspected page by page. Text was extracted with `pdftotext -layout`. Markdown, HTML, canonical JSON, the toolkit, and the saved Phase 6U order-status playbook at `docs/assessment/phase-6u/northline-goods-order-status/` were used as comparison evidence. Scoring was not taken from markdown alone.

## Verdict

| Question | Answer |
| --- | --- |
| Total score | **86 / 100** |
| Release gate | **85 / 100. Passed on total score.** |
| Dimension floors | **All passed.** |
| Automatic-failure verdict | **Pass.** |
| Critical findings | **None** of the factual, financial, security, or mandatory-constraint class. |
| Commercial readiness | **Numeric gate passed. Commercial release is not approved.** |
| `$49` judgment | **The packet has planning value, but it does not yet appear worth `$49` as a complete blueprint. Willingness to pay is not validated.** |
| Owner acceptance | **Not claimed.** |

| Dimension | Score | Maximum | Floor | Floor result |
| --- | ---: | ---: | ---: | --- |
| Business | 13 | 15 | 10.5 | Pass |
| Commercial | 12 | 15 | 10.5 | Pass |
| Financial | 14 | 15 | 10.5 | Pass |
| Workflow | 14 | 15 | 10.5 | Pass |
| Technology | 8 | 10 | 7 | Pass |
| Roadmap | 9 | 10 | 7 | Pass |
| Evidence | 8 | 10 | 7 | Pass |
| Presentation | 4 | 5 | 3.5 | Pass |
| Risk | 4 | 5 | 3.5 | Pass |
| **Total** | **86** | **100** | **85** | **Pass** |

The packet is one Northline Goods blueprint with one confirmed order-status workload, two held hypotheses, a Shopify lookup and Gmail Drafts path, Klaviyo left out of the pilot, combined finance, a 60-day roadmap, and a linked toolkit. Buy nothing. A person sends every reply. Refunds and order edits stay with authorized people. EU residency is stated. Those decisions are consistent across markdown, JSON, HTML, PDF, and the toolkit.

The complete-assessment bar requires a researched AI solution, not only a safer manual lookup. The preferred target remains the existing Shopify order view and Gmail Drafts. No drafting product is selected or enabled. That gap keeps commercial and technology scores down. The numeric gate still passes because finance, workflow, evidence, and the incumbent control path are strong enough. Numeric passage is not commercial release approval, and it is not a `$49` finding.

## Dimension reasons

**Business 13/15.** The packet uses Northline Goods as a 50-person EU ecommerce business, the stated stack, four support people, 12 total hours, `$28` rate, ops capacity, `$800` ceiling, 60-day horizon, and required EU residency. Stated volume of about 400 tickets a month is in the opening assessment and the current-work statement. Forbidden automatic refund, order edit, and send stay forbidden. Current spend, plans, and permissions stay unknown. Readiness is shown as 9 of 18, with dimension scores. Deducted because current work remains a short statement, the held hypothesis “Draft client email” overlaps the confirmed ticket workflow, and the PDF opportunity cards omit some markdown fields.

**Commercial 12/15.** The confirmed order-status opportunity is 100% of confirmed base capacity and receives a playbook with classification, refund and edit routes, EU gates, and eight tests. Klaviyo stays out of the pilot. A catalog connector is not treated as a safe read-only deployment. Shopify published prices, staff-account limits, and the promotional trial are labeled. Deducted because the AI-assisted target is “an approved factual status reply sent by a person,” no AI drafting product is named, the commercial comparison publishes only Shopify prices, and the first path is operationally close to the improved manual baseline. The material opportunity has process depth. It does not have sufficient AI-solution depth.

**Financial 14/15.** Labor math recomputes: hours are total, so `12 × $28 = $336` a week. Eligible share is labeled 100% of the stated workload. Recovery shares of 25%, 40%, and 55% produce conservative `$364`, base `$582.4`, and optimistic `$800.8` monthly capacity. Markdown, HTML, and PDF state those shares and the `× 52 / 12` conversion, so a buyer can recompute `$582.4`. Capacity is not cash. Incremental software is `$0`. Deducted because the 40% base share remains an unmeasured planning assumption, implementation cost stays unknown, and cash savings and payback correctly stay unknown.

**Workflow 14/15.** JSON and the rendered workflow classify status-only, refund, edit, and unclear requests. The graph has trigger, action, decision, approval, exception, and outcome. Decision nodes show labeled branches. Markdown, HTML, and PDF distinguish current work, an improved manual baseline, and a target path. Tests cover partial fulfillment, wrong requester, refund, edit, and missing EU evidence. Deducted because current work still has no graph, the success path lists the exception outcome as step 9, and the target path is a human lookup and draft rather than a specified AI drafting step.

**Technology 8/10.** The strategy starts from Shopify and Gmail, documents `Shopify admin → Orders → search the order → view order details and fulfillment status`, documents Gmail Drafts and human send, refuses a new connector for the first test, and labels Shopify prices as references. The Help Center Orders path is cited. EU onward-transfer and Google data-region pages are retrieved. Deducted because no AI product is selected, the Shopify REST excerpt is a developer reference, the Shopify orders excerpt is shipping-marketing text, and Gmail Drafts document a send control rather than an AI solution. Account plan, role access, and EU handling remain untested.

**Roadmap 9/10.** The 60-day plan has immediate actions, dated operator steps, EU evidence requests, go/no-go rules, and success criteria. Days 1–30 cover days 1–20. Days 31–60 cover days 21–60. Days 61–90 correctly stay outside the stated horizon. Deducted because validation hours stay unstated, which is correct, and roles collapse to generic Owner and Operator.

**Evidence 8/10.** Eight sources keep O-E ids, retrieval times, verification status, excerpts, and clickable URLs. The Orders help page and Gmail draft excerpts support the control path. EU pages are included. Documentation is labeled as not account proof. Deducted because O-E1 shows only `$1/month`, O-E2 is a shipping-savings marketing excerpt, and the REST excerpt does not prove the admin Orders screen. The dedicated Shopify Orders help page is cited in setup and is stronger than the marketing excerpt.

**Presentation 4/5.** The 16-page PDF is readable, has page numbers, metric tiles, labeled workflow branches, and relative toolkit links. Klaviyo status is rendered as “Not in the pilot.” Deducted because finance headers wrap, HTML and PDF keep a one-paragraph security section, and internal evaluation markings sit on the opening.

**Risk 4/5.** Forbidden refunds, order edits, and automatic sends stay forbidden. Tests hold unknown orders, route refunds and edits, and keep live data off until EU evidence exists. Deducted because the human-gate line is generic, and the security section does not repeat the refund, edit, and residency stop rules in operational detail.

## Rendered PDF, HTML, JSON, and toolkit

The PDF is 16 letter pages. Page 1 carries the executive summary, metric tiles, readiness, EU residency, and the 400-ticket volume. Pages 4–5 show the labeled target workflow with refund, edit, and hold branches. Pages 6–11 carry the playbook, comparison table, setup, checklist, tests, and go/no-go. Page 12 shows finance with 100% eligible workload and the 25/40/55 recovery shares. Pages 12–14 show the roadmap and toolkit links. Source URLs are clickable. Toolkit links resolve to `toolkit/index.html` and the zip. Page numbers appear as `Page N of 16`. No `file://` toolkit path appears.

HTML matches the PDF. Toolkit index links resolve; all 27 listed toolkit files exist. JSON holds labor `$336`, base capacity `$582.4`, workflow edges, `purchase_authorized: false`, `commercial_release_approved: false`, and `price_usd: 49`. JSON methodology records `model_called: false` and `degraded_fallback: true`. The blueprint manifest records `pages_fetched: 0` and `model_called: false`. The packet reuses `docs/assessment/phase-6u/northline-goods-order-status/`.

The toolkit includes response templates, ticket classification, exception rules, an operating template, configuration checklist, measurement sheets, synthetic cases, and go/no-go worksheets. Those materials are usable for a supervised dry run. They do not include a named-product drafting prompt. The customer report still says the toolkit includes “prompts or templates.”

## Required review questions

**Are technology recommendations evidence-backed?** Partly. Shopify Orders lookup and Gmail Drafts are documented. The recommendation to start with those incumbent tools is evidence-backed as a no-purchase control path. It is not evidence of an AI drafting solution. Account behavior, plan, and EU handling remain untested. Documentation is not Northline account proof.

**Do commercially material opportunities have sufficient depth?** Process depth is present: classification, human send, refund and edit routes, EU gates, and tests. AI-solution depth is not sufficient. The confirmed opportunity is above the 20% materiality share, and the packet still does not name or qualify a drafting product.

**Are canonical recommendations consistent across markdown, HTML, PDF, JSON, and toolkit?** Yes on the core decisions: buy nothing, Shopify lookup first, Gmail Drafts second, no connector, Klaviyo out of the pilot, a person sends, refunds and edits stay human, capacity is not cash, and `$0` new software. Remaining inconsistency: the playbook human gate is generic, while tests and forbidden-action lists still name refunds, edits, and sends.

**Are implementation materials usable?** Yes for a synthetic rehearsal and account check. The operating template, response templates, classification sheet, and go/no-go tests can be handed to the support lead. The customer still must record plan, role access, EU handling, and baseline times.

**Does the report plausibly eliminate enough customer research and implementation preparation to justify `$49`?** Not yet as a complete blueprint. The packet reduces lookup, draft, and exception preparation. It does not complete the AI vendor research a buyer would otherwise have to do. Independent model review is not customer willingness to pay.

## Automatic-failure checks

Missing roadmap, generic workflow, fabricated price, wrong weekly labor figure, forbidden tool, double-counted labor, capacity treated as cash, invented hours, documentation treated as account proof, and unauthorized purchase all passed. Weekly labor `$336` matches `12 × $28` with hours marked total. No automatic-failure override applies. The 85 gate passed on total score. Commercial release is not approved.

## `$49` judgment

The `$49` price remains a product target. Willingness to pay is not validated. This review does not infer real willingness to pay from a model evaluation, and it does not claim owner acceptance. Independent model review is not customer willingness to pay. A business owner could use the lookup path, templates, EU gates, and recomputable finance, but this complete blueprint does not yet appear worth `$49` because the AI-solution research is unfinished. That judgment is not commercial release approval. Numeric passage of 86/100 is not a `$49` finding.

## Remaining deficiencies

1. No AI drafting product is named or enabled. The target path is Shopify lookup plus Gmail Drafts.
2. Commercial comparison is limited to Shopify published prices.
3. O-E1 and O-E2 excerpts do not support the Orders capability or the plan table.
4. The toolkit has response templates and no named-product drafting prompt.
5. The held client-email hypothesis overlaps the confirmed ticket workflow.
6. The assembled packet records `model_called: false` and `degraded_fallback: true`. That is a release-process flag. `node scripts/verify-assessment-release.js` must still exit 0 before a premium assessment is approved. This review does not run that command and does not approve release.

Account facts that the customer still must record remain legitimate remaining work. Documentation is not Northline account proof.

## Change note after scoring

The pass-1 Northline review is historical only. After scoring this packet, the current customer report was compared with that earlier review. The current packet now shows the stated ticket volume, states required EU residency in the opening assessment, and renders labeled workflow branches. Those repairs were scored from the current artifacts. The pass-1 total was not used as a starting score. The unnamed AI drafting product remains.

## Independence

The reviewer did not author the packet, did not edit product files, generator code, tests, or the packet, and did not call a paid model. Commercial release is not approved.
