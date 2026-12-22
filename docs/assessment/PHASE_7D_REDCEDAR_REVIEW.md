# Phase 7D independent commercial review — Redcedar Freight complete blueprint

Date: 21 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the Redcedar playbook, the blueprint, the generator, or any Phase 7D code, and did not edit product files, generator code, tests, the freeze, profiles, playbooks, or any packet under `docs/assessment/phase-7d/`. The only repository file written for this company review is this document. No report was regenerated. Nothing was committed or pushed. `commercial_ready` was not set to true.

Reviewed checkout: `cursor/phase-7d-solution-completeness-75df` at `1f5c5fc2dccccdcc21ea0f9b6b7178f2ff9104fc`. The packet reviewed here is the current working-tree artifact at `docs/assessment/phase-7d/redcedar-freight-blueprint/`. Source playbook: `docs/assessment/phase-7c/redcedar-freight-shipment-status/`. Blueprint PDF creation: 21 Dec 2026 06:48 UTC. This is a complete-assessment review against the unchanged engine score in `docs/assessment/COMMERCIAL_RUBRIC.md` and `docs/assessment/EVALUATION_RUBRIC.md`: business 15, commercial 15, financial 15, workflow 15, technology 10, roadmap 10, evidence 10, presentation 5, risk 5. Each dimension must reach 70% of its maximum. The release gate remains 85/100. Weights, floors, and automatic-failure conditions were not changed. No earlier Redcedar complete-assessment score was used as a starting total. Fieldnote 89 and the Phase 7C scores were not used as starting totals. A playbook score is not this complete-assessment score. The `$49` price was not changed.

Customer facts were taken from `docs/assessment/phase-7c/unseen-benchmark/PROFILE.json`. Every company fact is synthetic. No golden report exists. The profile was not rewritten. Unknown stays unknown. Documentation is not Redcedar account proof. This `$49` judgment is not willingness to pay. Owner acceptance is not claimed. Commercial release is not approved.

The 16-page blueprint PDF was extracted with `pdftotext -layout` and read page by page. Markdown, HTML, canonical JSON, the toolkit, the evidence ledger, and `sales-evidence.json` were used. Scoring was not taken from markdown alone. The playbook was inspected as source material for the complete blueprint. It was not scored on the playbook rubric.

## Verdict

| Question | Answer |
| --- | --- |
| Total score | **79 / 100** |
| Release gate | **85 / 100. Failed on total score.** |
| Dimension floors | **Failed.** Commercial 10/15 is below 10.5. Technology 6/10 is below 7. |
| Automatic-failure verdict | **Pass.** The packet does not invent a ShipStation click path, and it does not treat the v2 status enum as a customer tracking status. |
| Critical findings | **Yes, unresolved.** The preferred ShipStation path has no coordinator screen. The retrieved API enum does not pass the eligibility test. No AI drafting product is qualified. The commercially material opportunity lacks sufficient research depth. |
| Commercial readiness | **Numeric gate failed. Floors failed. Commercial acceptance is not met. Commercial release is not approved.** |
| `$49` judgment | **The packet does not plausibly provide `$49` of personalized research, decision-making, and implementation preparation. This judgment is not willingness to pay.** |
| Owner acceptance | **Not claimed.** |

| Dimension | Score | Maximum | Floor | Floor result |
| --- | ---: | ---: | ---: | --- |
| Business | 13 | 15 | 10.5 | Pass |
| Commercial | 10 | 15 | 10.5 | Fail |
| Financial | 14 | 15 | 10.5 | Pass |
| Workflow | 13 | 15 | 10.5 | Pass |
| Technology | 6 | 10 | 7 | Fail |
| Roadmap | 8 | 10 | 7 | Pass |
| Evidence | 7 | 10 | 7 | Pass |
| Presentation | 4 | 5 | 3.5 | Pass |
| Risk | 4 | 5 | 3.5 | Pass |
| **Total** | **79** | **100** | **85** | **Fail** |

The packet is one Redcedar Freight blueprint with one confirmed shipment-status workload, one held client-email hypothesis, a ShipStation-first and Gmail-second path, combined finance, a 45-day roadmap, and a linked toolkit. Buy nothing. A person sends every customer email. Booking changes stay forbidden. Those safety decisions are consistent across markdown, JSON, HTML, PDF, and the toolkit.

This reviewer agrees with the packet and with `docs/assessment/PHASE_7D_ROOT_CAUSE.md`: no AI drafting product is qualified. Official ShipStation help pages for tracking, order status, and shipment records remain `http_403`, which the packet treats as unavailable pages rather than as confirmed incompatibility. The archived page `https://docs.shipstation.com/openapi/shipments/list_shipments` documents `GET /v2/shipments`, API key security, and a `shipment_status` enum of `pending`, `processing`, `label_purchased`, and `cancelled`. That matches the customer report. It is developer documentation. It is not a coordinator screen, and the enum is not a customer tracking status such as in transit or delivered. It does not pass the eligibility test. The tried Gmail drafting URLs returned `http_404`. Gemini remains a feature to qualify separately. No specialist tracking product was retrieved.

## Dimension reasons

**Business 13/15.** The packet uses Redcedar Freight as a 36-person US logistics brokerage, the stated stack, three coordinators, 9 total hours, `$27` rate, ops capacity, `$450` ceiling, and 45-day horizon. Stated volume of about 180 status emails a month is in the opening assessment and the current-work statement. Those facts match the frozen synthetic profile. Forbidden automatic send and automatic booking change stay forbidden. Current spend, plans, and permissions stay unknown. Readiness is shown as 9 of 18, with dimension scores. Deducted because Google Sheets is on the stack and unused, current work is one short statement, and the held hypothesis “Draft client email” overlaps the confirmed status-email workload.

**Commercial 10/15.** The confirmed opportunity receives tests for identity, stale events, invented ETAs, booking-change requests, and human send. Published ShipStation prices are present and match the pricing excerpt: Starter `$14.99`, Standard `$29.99`, and Premium `$349.99`. Deducted because the commercially material opportunity does not have sufficient research depth. The coordinator lookup screen was not retrieved. The API enum is correctly rejected and is not a commercial alternative. No AI drafting product is qualified. No specialist option is evidenced. The comparison remains ShipStation-on-the-stack, Gmail drafts, and a manual fallback, while the preferred status is `promising_conditional` for a target the same section says is not an evidence-backed coordinator workflow. The commercial floor is 10.5. This dimension fails the floor.

**Financial 14/15.** Labor math recomputes: hours are total, so `9 × $27 = $243` a week. Eligible share is labeled 100% of the stated workload. Recovery shares of 25%, 40%, and 55% produce conservative `$263.25`, base `$421.2`, and optimistic `$579.15` monthly capacity. Markdown, HTML, and PDF state those shares and the `× 52 / 12` conversion, so a buyer can recompute `$421.2`. Capacity is not cash. Cash savings and payback stay unknown. Incremental software is `$0`. JSON stores the same figures and null cash savings. The architecture says no dollar value is added for the unqualified manual step, and the solution-cost line says no new financial value is claimed. Deducted because the 40% base share remains an unmeasured planning assumption and implementation cost stays unknown.

**Workflow 13/15.** The graph has trigger, action, decision, approval, exception, and outcome. Decision nodes show labeled branches for identity, usable event, approval, and booking-change holds. Tests forbid substituting order status for shipment status. Markdown, HTML, and PDF distinguish current work, an improved manual baseline, and a target path. Deducted because the documented ShipStation lookup has no click path, current work has no graph, several arrows are the generic word “then,” and the success path lists the exception outcome as step 9.

**Technology 6/10.** The strategy starts from ShipStation and Gmail, refuses a new carrier connection or API build, and labels published ShipStation prices as references. Gmail draft and human-send behavior is documented. The packet states that ShipStation is not an evidence-backed coordinator workflow and that the v2 status enum does not qualify the customer workflow. Deducted because the preferred incumbent still has no coordinator click path, the API page is not that path, and no AI drafting product is qualified. Gemini is still named as a feature to qualify separately. The technology floor is 7. This dimension fails the floor. A correctly rejected developer page does not raise the score to the floor.

**Roadmap 8/10.** The 45-day plan has immediate actions, days 1–30, days 31–45, go/no-go rules, and success criteria. Days 61–90 correctly stay outside the stated horizon. Deducted because validation hours stay unstated, roles collapse to generic Owner and Operator, and the later window still depends on shipment coverage that has not been shown. The unresolved eligibility retrieval is listed with the unresolved questions rather than as a completed research result.

**Evidence 7/10.** Four customer-facing sources cover Gmail drafts, Gmail send, ShipStation pricing, and a ShipStation API marketing page labeled as not a click path. The three failed help-page retrievals are disclosed with URLs. The pricing excerpt supports the published prices. Documentation is labeled as not account proof. The `list_shipments` URL is not in the customer source list, although the quoted enum matches the archived retrieval. `sales-evidence.json` is byte-identical to the Northline packet and includes Shopify Sidekick pages that this customer report does not recommend. The archive labels Gmail `http_404` rows `unavailable_page`, while the customer report correctly says `missing_documentation`. Deducted because the evidence required for a coordinator shipment-status recommendation is missing. The score sits on the 7/10 floor because the packet does not fabricate a click path or a customer tracking status from the failed pages or from the API enum.

**Presentation 4/5.** The 16-page PDF is readable, has page numbers, metric tiles, the 180-email volume, labeled workflow branches, and relative toolkit links. No `file://` toolkit path appears. Deducted because the security section is one paragraph, the configuration checklist has an empty Restrictions section, the product-demo questionnaire asks about refunds rather than booking changes, and the markdown toolkit sentence says the toolkit includes “prompts or templates” while the HTML and PDF omit that sentence.

**Risk 4/5.** Forbidden automatic send and automatic booking change stay forbidden. Tests hold unauthorized requesters, mixed booking requests, and unverified events. A person sends every reply. Deducted because the human-gate line is generic, the demo questionnaire uses refund language from another workflow, and the security section adds refund, ledger post, order edit, and a residency stop that the frozen profile does not state.

## Rendered PDF, HTML, JSON, toolkit, and source playbook

The blueprint PDF is 16 letter pages, created 21 Dec 2026 06:48:48 UTC. Page 1 carries the executive summary, metric tiles, readiness, and the 180-email volume. Pages 6–8 carry the target architecture, including the statement that ShipStation is not an evidence-backed coordinator workflow, the v2 enum, the failed eligibility test, and the unqualified Gmail drafting result. Pages 11–12 show finance with 100% eligible workload and the 25/40/55 recovery shares. Pages 14–15 disclose the three `http_403` ShipStation help-page failures and the unresolved eligibility test. Toolkit links resolve to `toolkit/index.html` and `Redcedar-Freight-blueprint-toolkit.zip`. Page numbers appear as `Page N of 16`.

HTML matches the blueprint PDF on the core decisions. The markdown toolkit sentence that claims “prompts or templates” is not in the HTML or the PDF. Toolkit index links resolve. The toolkit directory contains 19 files, including the index. JSON holds labor `$243`, base capacity `$421.2`, `purchase_authorized: false`, `commercial_release_approved: false`, `commercial_ready: false`, `price_usd: 49`, and `ai_solution_qualified: false`. JSON methodology records `model_called: false` and `degraded_fallback: true`. The blueprint manifest records `pages_fetched: 12`, `model_called: false`, `commercial_ready: false`, and historical reused cost `$0.3099`. The manifest does not authorize a purchase.

The blueprint toolkit includes a configuration checklist, measurement sheet, synthetic shipment cases, product-demo questionnaire, and go/no-go worksheet. The checklist documents Gmail draft steps and has an empty Restrictions section. It does not document a ShipStation click path. Synthetic cases are labeled synthetic. The materials can support a no-send Gmail rehearsal. They do not tell the coordinator where shipment status lives in ShipStation. No prompt or status-reply template is present.

## Required review questions

**Are technology recommendations evidence-backed?** No for the preferred ShipStation shipment-status path. The packet has a published price page, an API marketing page, and a developer list-shipments page whose status enum does not describe customer tracking. It does not have a retrieved coordinator screen. Gmail draft evidence is present and is not a substitute for shipment-record evidence. No AI drafting product is qualified. Documentation is not Redcedar account proof.

**Do commercially material opportunities have sufficient depth?** No. The confirmed shipment-status opportunity is 100% of confirmed base capacity. The packet supplies a safe process, tests, and a dry-run plan. It does not supply a documented lookup path or a qualified drafting product. The unresolved eligibility test is not that depth.

**Are canonical recommendations consistent across markdown, HTML, PDF, JSON, and toolkit?** Yes on the core safety decisions: buy nothing, no carrier connection, no API build, a person sends, booking changes stay forbidden, the v2 enum does not pass, capacity is not cash, and `$0` new software. Remaining inconsistencies: the portfolio line says “Saved playbook and official pages” and the preferred status is `promising_conditional` while the architecture says the coordinator workflow is not evidence-backed; the demo questionnaire asks about refunds; the toolkit omits a prompt or status-reply template; the security section imports residency and refund language.

**Are implementation materials usable?** Partly. Synthetic cases, measurement columns, and go/no-go tests can be used for a no-send rehearsal. The coordinator still has to discover the ShipStation lookup path and any drafting control. That is remaining research, not only remaining account proof.

**Does the report plausibly provide `$49` of personalized research, decision-making, and implementation preparation?** No. The judgment is separate from the numeric score, and it is not willingness to pay. The packet reduces some exception-design work and correctly rejects a developer status enum. It leaves the central shipment-status screen and the drafting product unresolved.

## Automatic-failure checks

Missing roadmap, generic workflow, fabricated price, wrong weekly labor figure, forbidden tool, double-counted labor, capacity treated as cash, invented hours, documentation treated as account proof, and unauthorized purchase all passed. Weekly labor `$243` matches `9 × $27` with hours marked total. The packet does not invent a ShipStation click path, does not treat `http_403` as confirmed incompatibility, and does not treat `pending`, `processing`, `label_purchased`, and `cancelled` as a customer tracking status. No automatic-failure override applies. The 85 gate failed on total score. Two dimension floors failed. Commercial release is not approved. Commercial acceptance is not met.

Critical findings remain unresolved:

1. The preferred ShipStation path still has no retrieved coordinator screen. The v2 `shipment_status` enum does not pass the eligibility test.
2. No AI drafting product is qualified. The Gmail drafting help URL was not found.
3. The commercially material opportunity lacks sufficient research depth for a complete `$49` blueprint.

## `$49` judgment

The `$49` price remains a product target. This judgment is not willingness to pay. This review does not infer willingness to pay from a model evaluation, and it does not claim owner acceptance.

The packet does not plausibly provide `$49` of personalized research, decision-making, and implementation preparation. A buyer receives a recomputable labor model, a no-send Gmail rehearsal, booking-change holds, and a negative result: the ShipStation list-shipments enum is not the coordinator status screen, and no drafting product was qualified. The buyer must still retrieve an official page that shows where a coordinator reads one shipment and which customer-facing status fields are visible, record the current plan and permissions, and run the supervised dry run. The root-cause statement is confirmed by the packet. The v2 status enum does not replace that page. A manual workflow is not an AI solution. An unresolved eligibility test is not a qualified product. This reviewer agrees, from the packet, that no AI drafting product was qualified.

Numeric failure at 79/100 is a separate result. A higher numeric score would not by itself establish the `$49` finding. Commercial acceptance is not met.

## Remaining deficiencies

1. ShipStation coordinator shipment-status capability is unverified. The required help pages returned `http_403`.
2. No documented ShipStation click path is present. The retrieved API enum does not pass the eligibility test and is not cited in the customer source list.
3. No AI drafting product is qualified. Gemini remains a feature to qualify separately, and the tried Gmail drafting URL returned `http_404`.
4. The toolkit has no prompt or status-reply template, the configuration checklist has an empty Restrictions section, and the demo questionnaire uses refund language.
5. The held client-email hypothesis overlaps the confirmed status-email workload.
6. The sales archive is shared with the Northline packet.
7. The assembled blueprint records `model_called: false` and `degraded_fallback: true`. `node scripts/verify-assessment-release.js` must still exit 0 before a premium assessment is approved. This review does not run that command and does not approve release.

Account facts that the customer still must record remain legitimate remaining work. Documentation is not Redcedar account proof. Unknown stays unknown.

## Independence

The reviewer did not author the packets, did not edit product files, generator code, tests, the freeze, or the packets, did not regenerate the report, and did not call a paid model. Commercial release is not approved. `commercial_ready` remains false.
