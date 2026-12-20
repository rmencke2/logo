# Phase 7C independent commercial review — Redcedar Freight unseen complete blueprint

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the Redcedar playbook, the blueprint, the generator, or any Phase 7C code, and did not edit product files, generator code, tests, the freeze, or the packets. The only repository files written for this review are the Phase 7C review documents under `docs/assessment/`.

Reviewed checkout: `cursor/phase-7c-generalization-75df` at `515ae7677a30784f521973b3ccc6f70412477511`. The Phase 7C packets are working-tree artifacts. Playbook PDF creation: 20 Dec 2026 22:55 UTC. Blueprint PDF creation: 20 Dec 2026 22:56 UTC. This is a complete-assessment review against the unchanged engine score in `docs/assessment/COMMERCIAL_RUBRIC.md`: business 15, commercial 15, financial 15, workflow 15, technology 10, roadmap 10, evidence 10, presentation 5, risk 5. Each dimension must reach 70% of its maximum. The release gate remains 85/100. No earlier Redcedar score exists. A playbook score is not this complete-assessment score. The `$49` price was not changed.

Customer facts were taken from `docs/assessment/phase-7c/unseen-benchmark/PROFILE.json`. Every company fact is synthetic. No golden report exists. The profile was not rewritten. Unknown stays unknown. Documentation is not Redcedar account proof. Real willingness to pay is not claimed. Owner acceptance is not claimed. Commercial release is not approved.

The 14-page blueprint PDF and the 10-page playbook PDF were rendered and inspected, including text extraction with `pdftotext -layout`. Markdown, HTML, canonical JSON, both toolkits, the evidence ledger, the research archive, and the commercial decision record were used. Scoring was not taken from markdown alone. The playbook was inspected as source material for the complete blueprint. It was not scored on the playbook rubric.

## Verdict

| Question | Answer |
| --- | --- |
| Total score | **76 / 100** |
| Release gate | **85 / 100. Failed on total score.** |
| Dimension floors | **Failed.** Commercial 10/15 is below 10.5. Technology 6/10 is below 7. Evidence 6/10 is below 7. |
| Automatic-failure verdict | **Pass.** The packet does not invent a ShipStation click path. |
| Critical findings | **Yes.** The preferred ShipStation path has no retrieved capability evidence. The commercially material opportunity lacks sufficient research depth. |
| Commercial readiness | **Numeric gate failed. Floors failed. Commercial release is not approved.** |
| `$49` judgment | **The packet does not appear worth `$49` as a complete blueprint. Willingness to pay is not validated.** |
| Owner acceptance | **Not claimed.** |

| Dimension | Score | Maximum | Floor | Floor result |
| --- | ---: | ---: | ---: | --- |
| Business | 12 | 15 | 10.5 | Pass |
| Commercial | 10 | 15 | 10.5 | Fail |
| Financial | 14 | 15 | 10.5 | Pass |
| Workflow | 12 | 15 | 10.5 | Pass |
| Technology | 6 | 10 | 7 | Fail |
| Roadmap | 8 | 10 | 7 | Pass |
| Evidence | 6 | 10 | 7 | Fail |
| Presentation | 4 | 5 | 3.5 | Pass |
| Risk | 4 | 5 | 3.5 | Pass |
| **Total** | **76** | **100** | **85** | **Fail** |

The packet is one Redcedar Freight blueprint with one confirmed shipment-status workload, one held client-email hypothesis, a ShipStation-first and Gmail-second path, combined finance, a 45-day roadmap, and a linked toolkit. Buy nothing. A person sends every customer email. Booking changes stay forbidden. Those safety decisions are consistent across markdown, JSON, HTML, PDF, the playbook, and the toolkit.

The unseen benchmark required researched shipment-status advice on a logistics stack that is not accounting, ecommerce, or SaaS. Official ShipStation help pages for tracking, order status, and shipment records returned `http_403`. The packet correctly refuses to invent a click path. It still names ShipStation as the preferred target technology. A pricing page and an API marketing page are not shipment-status capability evidence. That unresolved research gap is a critical finding.

## Dimension reasons

**Business 12/15.** The packet uses Redcedar Freight as a 36-person US logistics brokerage, the stated stack, three coordinators, 9 total hours, `$27` rate, ops capacity, `$450` ceiling, and 45-day horizon. Forbidden automatic send and automatic booking change stay forbidden. Current spend, plans, and permissions stay unknown. Readiness is shown as 9 of 18. Deducted because the stated volume of about 180 status emails a month is in the profile and playbook and is omitted from the blueprint current-work statement; Google Sheets is on the stack and unused; current work is one sentence; and the held hypothesis “Draft client email” overlaps the confirmed status-email workload.

**Commercial 10/15.** The confirmed opportunity receives a playbook with tests for identity, stale events, invented ETAs, booking-change requests, and human send. Published ShipStation prices are present. Deducted because the commercially material opportunity does not have sufficient research depth: ShipStation capability pages were not retrieved, no specialist tracking option is evidenced, no AI drafting product is qualified, and the comparison is ShipStation-on-the-stack, Gmail drafts, and a manual fallback. The commercial floor is 10.5. This dimension fails the floor.

**Financial 14/15.** Labor math recomputes: hours are total, so `9 × $27 = $243` a week. Eligible share is labeled 100% of the stated workload. Recovery shares of 25%, 40%, and 55% produce conservative `$263.25`, base `$421.2`, and optimistic `$579.15` monthly capacity. The PDF states those shares and the `× 52 / 12` conversion, so a buyer can recompute `$421.2`. Capacity is not cash. Incremental software is `$0`. Deducted because the 40% base share remains an unmeasured planning assumption, implementation cost stays unknown, and cash savings and payback correctly stay unknown.

**Workflow 12/15.** The graph has trigger, action, decision, approval, exception, and outcome. Decision nodes show labeled branches for identity, usable event, approval, and booking-change holds. Tests forbid substituting order status for shipment status. Deducted because the documented path in the blueprint is only the Gmail draft path, ShipStation lookup has no documented click path, current work has no graph, and several arrows are the generic word “then.”

**Technology 6/10.** The strategy starts from ShipStation and Gmail, refuses a new carrier connection or API build, and labels published ShipStation prices as references. Gmail draft and human-send behavior is documented. Deducted because ShipStation is named as the preferred target while the packet states that official help pages for shipment tracking, order status, and shipment records were not retrieved and that no click path is documented. The architecture line “An unverified account does not erase a preferred evidence-backed target” is not accurate here: the ShipStation target is not evidence-backed. Gemini is mentioned as a feature to qualify separately; Smart Compose is documented as not designed to provide answers. The technology floor is 7. This dimension fails the floor.

**Roadmap 8/10.** The 45-day plan has immediate actions, days 1–30, days 31–45, go/no-go rules, and success criteria. Days 61–90 correctly stay outside the stated horizon. Deducted because validation hours stay unstated, roles collapse to generic Owner and Operator, and the later window still depends on shipment coverage that has not been shown.

**Evidence 6/10.** Four customer-facing sources cover Gmail drafts, Gmail send, ShipStation pricing, and a ShipStation API marketing page labeled as not a click path. The three failed help-page retrievals are disclosed. Deducted because the evidence required for the preferred shipment-status recommendation is missing, the API excerpt is marketing navigation, and Gmail evidence does not establish brokerage shipment records. The evidence floor is 7. This dimension fails the floor.

**Presentation 4/5.** The 14-page PDF is readable, has page numbers, metric tiles, labeled workflow branches, and relative toolkit links. Deducted because the security section is one paragraph, the documented-path line undersells the intended ShipStation lookup, and the customer report omits the stated email volume.

**Risk 4/5.** Forbidden automatic send and automatic booking change stay forbidden. Tests hold unauthorized requesters, mixed booking requests, and unverified events. A person sends every reply. Deducted because the human-gate line is generic, and the security section does not repeat the booking-change and disclosure stop rules in operational detail.

## Rendered PDF, HTML, JSON, toolkit, and source playbook

The blueprint PDF is 14 letter pages. Page 1 carries the executive summary, metric tiles, and readiness. Pages 3–4 show current work, the improved manual baseline, and the labeled target workflow. Pages 5–9 carry the playbook, comparison table, Gmail setup, checklist, tests, and go/no-go. Pages 10–11 show finance with 100% eligible workload and the 25/40/55 recovery shares. Page 14 discloses the three `http_403` ShipStation help-page failures. Toolkit links resolve to `toolkit/index.html` and the zip. Page numbers appear as `Page N of 14`.

The playbook PDF is 10 letter pages and carries the same preferred strategy, labor math, and human-send gate. Playbook section 13 says no published price figure or trial term was available to carry forward. The playbook commercial table and the blueprint both publish ShipStation Starter `$14.99`, Standard `$29.99`, and Premium `$349.99`. That is an internal inconsistency. The prices themselves match the retrieved pricing excerpt.

HTML matches the blueprint PDF. Toolkit index links resolve; all 19 listed blueprint toolkit files exist. JSON holds labor `$243`, base capacity `$421.2`, workflow edges, and `purchase_authorized: false`. JSON methodology records `model_called: false` and `degraded_fallback: true`. The blueprint manifest records `pages_fetched: 0` and `model_called: false`. The playbook manifest records two `gpt-6.2-sol` calls totaling `$0.3099`, `reused_pages: 14`, `implementation_ready: true`, and `recommendation_status: promising_conditional`. `implementation_ready: true` is not consistent with missing ShipStation capability evidence.

The blueprint toolkit includes a configuration checklist, measurement sheet, synthetic shipment cases, product-demo questionnaire, and go/no-go worksheet. The checklist documents Gmail draft steps and has an empty Restrictions section. It does not document a ShipStation click path. Synthetic cases are labeled synthetic. The materials are usable for a no-send rehearsal. They do not tell the coordinator where shipment status lives in ShipStation.

The research archive records 14 reused pages and three required ShipStation help-page failures. Retrieval cost is `$0`.

## Required review questions

**Are technology recommendations evidence-backed?** No for the preferred ShipStation shipment-status path. The packet has a published price page and an API marketing page. It does not have retrieved official help for tracking, order status, or shipment records. Gmail draft evidence is present and is not a substitute for shipment-record evidence. Documentation is not Redcedar account proof.

**Do commercially material opportunities have sufficient depth?** No. The confirmed shipment-status opportunity is 100% of confirmed base capacity. The packet supplies a safe process, tests, and a dry-run plan. It does not supply researched ShipStation capability, a documented lookup path, or a qualified drafting product.

**Are canonical recommendations consistent across markdown, HTML, PDF, JSON, and toolkit?** Yes on the core safety decisions: buy nothing, ShipStation first, Gmail drafts second, no carrier connection, no API build, a person sends, booking changes stay forbidden, capacity is not cash, and `$0` new software. Remaining inconsistencies: the playbook toolkit note says no published price was available, while the commercial tables publish ShipStation prices; the playbook manifest records `implementation_ready: true` while capability pages failed; the blueprint documented path names only Gmail.

**Are implementation materials usable?** Partly. Synthetic cases, measurement columns, and go/no-go tests can be used. The coordinator still has to discover the ShipStation lookup path. That is remaining research, not only remaining account proof.

**Does the report plausibly eliminate enough customer research and implementation preparation to justify `$49`?** No. The packet reduces some drafting and exception preparation. It leaves the central shipment-status research unfinished. Independent model review is not customer willingness to pay.

## Automatic-failure checks

Missing roadmap, generic workflow, fabricated price, wrong weekly labor figure, forbidden tool, double-counted labor, capacity treated as cash, invented hours, documentation treated as account proof, and unauthorized purchase all passed. Weekly labor `$243` matches `9 × $27` with hours marked total. The packet does not invent a ShipStation click path or a capability from the failed pages. No automatic-failure override applies. The 85 gate failed on total score. Three dimension floors failed. Commercial release is not approved.

Critical findings remain unresolved:

1. Official ShipStation help pages required for shipment-status capability returned `http_403`, and the preferred target still names ShipStation.
2. The commercially material opportunity lacks sufficient research depth for a complete `$49` blueprint.
3. `implementation_ready: true` on the playbook manifest is not supported by the retrieved capability evidence.

## `$49` judgment

The `$49` price remains a product target. Willingness to pay is not validated. This review does not infer real willingness to pay from a model evaluation, and it does not claim owner acceptance. Independent model review is not customer willingness to pay. This complete blueprint does not appear worth `$49`. That judgment is not commercial release approval.

## Remaining deficiencies

1. ShipStation shipment-status capability is unverified because the required help pages failed.
2. No documented ShipStation click path is present.
3. No AI drafting product is qualified. Gemini remains a feature to qualify separately.
4. The stated volume of about 180 status emails a month is omitted from the blueprint current-work statement.
5. Playbook section 13 contradicts the published ShipStation prices.
6. The held client-email hypothesis overlaps the confirmed status-email workload.
7. The assembled blueprint records `model_called: false` and `degraded_fallback: true`. That is a release-process flag. `node scripts/verify-assessment-release.js` must still exit 0 before a premium assessment is approved. This review does not run that command and does not approve release.

Account facts that the customer still must record remain legitimate remaining work. Documentation is not Redcedar account proof. Unknown stays unknown.

## Independence

The reviewer did not author the packets, did not edit product files, generator code, tests, the freeze, or the packets, and did not call a paid model. Commercial release is not approved.
