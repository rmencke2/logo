# Phase 7C independent commercial review — Harbor, Northline, Redcedar, and Fieldnote repair check

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the generator, the packets, or any Phase 7C code, and did not edit product files, generator code, tests, or any packet under `docs/assessment/phase-7c/`. The only repository files written for this review are this document and the three packet reviews named below.

Reviewed checkout: `cursor/phase-7c-generalization-75df` at `515ae7677a30784f521973b3ccc6f70412477511`. The Phase 7C packets are working-tree artifacts. This is a complete-assessment review against the unchanged engine score in `docs/assessment/COMMERCIAL_RUBRIC.md`: business 15, commercial 15, financial 15, workflow 15, technology 10, roadmap 10, evidence 10, presentation 5, risk 5. Each dimension must reach 70% of its maximum. The release gate remains 85/100. Weights, floors, and automatic-failure conditions were not changed. A playbook score is not this complete-assessment score. Scoring did not start from Fieldnote 89 or from any earlier Harbor or Northline playbook score. The `$49` price was not changed.

Packet reviews:

- `docs/assessment/PHASE_7C_HARBOR_REVIEW.md`
- `docs/assessment/PHASE_7C_NORTHLINE_REVIEW.md`
- `docs/assessment/PHASE_7C_REDCEDAR_REVIEW.md`

Customer facts: Harbor and Northline from `services/assessmentEngine/fixtures.js`. Redcedar from `docs/assessment/phase-7c/unseen-benchmark/PROFILE.json`. Every Redcedar company fact is synthetic. No golden report exists. Unknown stays unknown. Documentation is not account proof. Commercial release is not approved.

Each new blueprint was reviewed from markdown, HTML, PDF text extracted with `pdftotext -layout`, rendered PDF pages, canonical JSON, and the toolkit. Redcedar also used the source playbook at `docs/assessment/phase-7c/redcedar-freight-shipment-status/`. Fieldnote was inspected only as a repair check against the accepted Phase 7B packet at `docs/assessment/phase-7b/fieldnote-blueprint/`. Fieldnote was not rescored.

A numeric pass requires at least 85/100, every dimension floor passed, no automatic-failure override, and no unresolved critical findings.

## Combined verdict

| Packet | Total | 85 gate | Floors | Automatic failure | Critical findings | `$49` judgment |
| --- | ---: | --- | --- | --- | --- | --- |
| Harbor Ledger complete blueprint | **84 / 100** | Failed | All passed | Pass | None of the automatic-failure class | Does not yet appear worth `$49` as a complete blueprint |
| Northline Goods complete blueprint | **81 / 100** | Failed | All passed; technology 7/10 sits on the floor | Pass | None of the automatic-failure class | Does not yet appear worth `$49` as a complete blueprint |
| Redcedar Freight unseen complete blueprint | **76 / 100** | Failed | Failed: commercial 10/15, technology 6/10, evidence 6/10 | Pass | Unresolved: ShipStation capability evidence missing; material opportunity lacks research depth | Does not appear worth `$49` as a complete blueprint |

No new complete blueprint meets the numeric release gate. Commercial release is not approved. Independent model review is not customer willingness to pay.

## Harbor Ledger — 84 / 100

Packet: `docs/assessment/phase-7c/harbor-ledger-blueprint/`. PDF: 22 letter pages, created 20 Dec 2026 22:53 UTC.

| Dimension | Score | Maximum | Floor | Floor result |
| --- | ---: | ---: | ---: | --- |
| Business | 13 | 15 | 10.5 | Pass |
| Commercial | 13 | 15 | 10.5 | Pass |
| Financial | 12 | 15 | 10.5 | Pass |
| Workflow | 13 | 15 | 10.5 | Pass |
| Technology | 9 | 10 | 7 | Pass |
| Roadmap | 8 | 10 | 7 | Pass |
| Evidence | 8 | 10 | 7 | Pass |
| Presentation | 4 | 5 | 3.5 | Pass |
| Risk | 4 | 5 | 3.5 | Pass |
| **Total** | **84** | **100** | **85** | **Fail** |

Automatic-failure verdict: **Pass.** Weekly labor `$270` matches `1 × 6 × $45`. JSON capacity `$280.8` matches the 60% eligible share and 40% recovery share. Capacity is not cash. Buy nothing. A person posts every ledger row.

Critical findings: none of the automatic-failure class. Material remaining findings: the customer markdown, HTML, and PDF omit the 40/60/80 eligible shares needed to recompute `$280.8`; the stated volume of about 80 bills a month is omitted from the customer report; the Dext `$25.21` table figure is not supported by the displayed `$20.50` excerpt.

Technology recommendations are evidence-backed for a conditional native QuickBooks path and for labeled AutoEntry, Dext, and held Hubdoc comparisons. Account behavior remains untested.

The commercially material supplier-bill opportunity has sufficient depth for a conditional recommendation. It does not have account-tested depth.

Canonical decisions are consistent across markdown, HTML, PDF, JSON, and toolkit: buy nothing, native QuickBooks first, specialists conditional, Hubdoc held, human post, `$0` new software. Eligible-share detail is present in JSON and missing from the customer report.

Implementation materials are usable for a supervised dry run. The toolkit has a bill register, checklists, tests, and go/no-go sheets.

The report does not yet plausibly eliminate enough customer research and implementation preparation to justify `$49`. Independent model review is not customer willingness to pay.

## Northline Goods — 81 / 100

Packet: `docs/assessment/phase-7c/northline-goods-blueprint/`. PDF: 16 letter pages, created 20 Dec 2026 22:53 UTC.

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

Automatic-failure verdict: **Pass.** Weekly labor `$336` matches `12 × $28` with hours marked total. Base capacity `$582.4` recomputes from the customer report. Capacity is not cash. Buy nothing. A person sends. Refunds and order edits stay human.

Critical findings: none of the automatic-failure class. Material remaining findings: no AI drafting product is named; the stated volume of about 400 tickets a month is omitted; technology sits on the floor.

Technology recommendations are evidence-backed for Shopify Orders lookup and Gmail Drafts as a no-purchase control path. They are not evidence of an AI drafting solution. Account plan, role access, and EU handling remain untested.

The commercially material order-status opportunity has process depth. It does not have sufficient AI-solution depth.

Canonical decisions are consistent across markdown, HTML, PDF, JSON, and toolkit: buy nothing, Shopify first, Gmail Drafts second, no connector, Klaviyo out of the pilot, human send, `$0` new software.

Implementation materials are usable for a synthetic rehearsal. Templates, classification, exception rules, and go/no-go tests are present.

The report does not yet plausibly eliminate enough customer research and implementation preparation to justify `$49`. Independent model review is not customer willingness to pay.

## Redcedar Freight — 76 / 100

Packet: `docs/assessment/phase-7c/redcedar-freight-blueprint/`. Source playbook: `docs/assessment/phase-7c/redcedar-freight-shipment-status/`. Blueprint PDF: 14 letter pages, created 20 Dec 2026 22:56 UTC. Playbook PDF: 10 letter pages, created 20 Dec 2026 22:55 UTC.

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

Automatic-failure verdict: **Pass.** Weekly labor `$243` matches `9 × $27` with hours marked total. Base capacity `$421.2` recomputes from the customer report. The packet does not invent a ShipStation click path. Capacity is not cash. Buy nothing. A person sends. Booking changes stay forbidden.

Critical findings: **unresolved.** Official ShipStation help pages for tracking, order status, and shipment records returned `http_403`. The preferred target still names ShipStation. A pricing page and an API marketing page are not shipment-status capability evidence. The commercially material opportunity lacks sufficient research depth. The playbook manifest records `implementation_ready: true` while that capability evidence is missing.

Technology recommendations are not evidence-backed for the preferred ShipStation path. Gmail draft evidence is present and is not a substitute for shipment-record evidence.

The commercially material shipment-status opportunity does not have sufficient depth.

Canonical safety decisions are consistent across markdown, HTML, PDF, JSON, toolkit, and playbook. Remaining inconsistencies: playbook section 13 says no published price was available, while the commercial tables publish ShipStation prices; the blueprint documented path names only Gmail.

Implementation materials are partly usable. Synthetic cases and go/no-go tests exist. The coordinator still has to discover the ShipStation lookup path.

The report does not plausibly eliminate enough customer research and implementation preparation to justify `$49`. Independent model review is not customer willingness to pay.

## Fieldnote repair check

The accepted Phase 7B packet remains `docs/assessment/phase-7b/fieldnote-blueprint/`. The Phase 7C packet at `docs/assessment/phase-7c/fieldnote-blueprint/` was inspected only to confirm whether presentation repairs changed the accepted Fieldnote recommendations, price, or release restrictions. Fieldnote was not rescored as a new benchmark.

Unchanged:

- Price remains `$49`.
- `purchase_authorized` remains false.
- `commercial_release_approved` remains false.
- Combined base capacity remains `$7,904`, support `$4,160`, sales notes `$3,744`, weekly labor `$4,560`.
- Buy nothing. A person sends every support reply. The seller saves every note. Billing lookup stays held. Fireflies, Otter, and Gong stay held.
- Copilot stays off for the first support dry run. Fin stays off. Production and purchase stay unauthorized.
- Preferred strategies, first actions, human gates, and recommendation statuses are unchanged.

Changed, and therefore not presentation-only:

- The executive summary now names Copilot as the preferred later conditional drafting product and Breeze Assistant as the preferred later conditional drafting product. The accepted 7B summary said Copilot stays off until source isolation is shown and did not name Breeze in that summary.
- Support and sales `ai_assisted_target` strings now append those preferred-later product names. Copilot still stays off for the first dry run. Breeze and HubSpot MCP still stay off for the first dry run.
- Held meeting-note price references for Fireflies, Gong, and Otter now appear in the customer technology section.
- The materiality rule status changed from `proposed_pending_owner_approval` to `approved_default`.

Presentation repairs that did not change the accepted operating gates: page numbers, directed workflow branches, claim-linked excerpts, readiness dimension scores, clarification questions, and relative toolkit links. The 7C PDF is 27 pages. The accepted 7B PDF is 18 pages.

Toolkit regression: the accepted 7B toolkit includes `sales-note-validation.html`. The 7C toolkit keeps `sales-note-validation.md` and does not include `sales-note-validation.html`. The 7C toolkit index does not list that HTML file.

Release restrictions remain in place: purchase unauthorized, commercial release not approved, `$49` unchanged. The repair packet does not authorize a customer release. Because recommendation labeling changed, the Phase 7C Fieldnote packet is not a presentation-only copy of the accepted 7B recommendations.

## Cross-packet notes

All three new blueprints record `model_called: false` and `degraded_fallback: true` because composition reused saved playbooks. Those flags remain release-process facts. They do not authorize a customer release. `node scripts/verify-assessment-release.js` must still exit 0 before a premium assessment is approved. This review does not run that command and does not approve release.

Harbor, Northline, and Redcedar customer reports omit the stated volumes that remain in JSON customer facts. Held hypotheses on all three packets include a generic “Draft client email” item.

PDF toolkit links on the new packets resolve to relative `toolkit/index.html` and zip paths. Page numbers are present.

## `$49` judgment

The `$49` price remains a product target. Willingness to pay is not validated. This review does not infer real willingness to pay from a model evaluation, and it does not claim owner acceptance. Independent model review is not customer willingness to pay. None of the three new complete blueprints currently justifies `$49`.

## Independence

The reviewer did not author the packets, did not edit product files, generator code, tests, or any Phase 7C packet, and did not call a paid model. Commercial release is not approved.
