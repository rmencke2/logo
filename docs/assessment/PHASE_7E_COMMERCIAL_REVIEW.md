# Phase 7E independent commercial review — Northline Goods and Redcedar Freight

Date: 21 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the Phase 7E generator, the prompts, or the packets, and did not edit product files, generator code, tests, profiles, or any packet under `docs/assessment/phase-7e/`. The only repository files written for this review are this document and the two packet reviews named below. No report was regenerated. Nothing was committed or pushed. `commercial_ready` was not set to true in code.

Reviewed checkout: `cursor/phase-7e-solution-architecture-75df` at `36e87bde2f8a7f8655c48d31cc3b3829ede2b47e`. The packets reviewed here are the current working-tree artifacts. This is a complete-assessment review against the unchanged engine score in `docs/assessment/COMMERCIAL_RUBRIC.md` and `docs/assessment/EVALUATION_RUBRIC.md`: business 15, commercial 15, financial 15, workflow 15, technology 10, roadmap 10, evidence 10, presentation 5, risk 5. Each dimension must reach 70% of its maximum. The release gate remains 85/100. Weights, floors, and automatic-failure conditions were not changed. A playbook score is not this complete-assessment score. Scoring did not start from Fieldnote 89, Harbor playbook 84, Northline playbook 80, or the Phase 7C complete-assessment scores. Phase 7D complete-assessment scores are cited only as the required comparison: Northline 83, Redcedar 79. The `$49` price was not changed.

Packet reviews:

- `docs/assessment/PHASE_7E_NORTHLINE_REVIEW.md`
- `docs/assessment/PHASE_7E_REDCEDAR_REVIEW.md`

Customer facts: Northline from `services/assessmentEngine/fixtures.js`. Redcedar from `docs/assessment/phase-7c/unseen-benchmark/PROFILE.json`. Every Redcedar company fact is synthetic. No golden report exists. Unknown stays unknown. Documentation is not account proof. Commercial release is not approved.

Also read: `docs/assessment/PHASE_7E_ROOT_CAUSE.md`, `docs/assessment/PHASE_7E_DECISION.md`, `docs/assessment/phase-7e/COMPARISON.md`, and `docs/assessment/PHASE_7D_COMMERCIAL_REVIEW.md` for the prior scores.

Each blueprint was reviewed from markdown, HTML, PDF text extracted with `pdftotext -layout`, canonical JSON, the toolkit, the evidence ledger, and `sales-evidence.json`.

A numeric pass requires at least 85/100, every dimension floor passed, no automatic-failure override, and no unresolved critical finding of the factual, financial, security, or mandatory-constraint class. Commercial acceptance is a separate requirement. A numeric pass does not make a report commercially ready. Commercial acceptance requires an independent finding that the output plausibly provides `$49` of personalized research, decision-making, and implementation preparation. That judgment is not willingness to pay. `commercial_ready` stays false until an owner accepts a later release decision. This review does not set it to true.

A hypothesis is not scored as a verified product capability. A manual workflow is not an AI solution. A staff-operated drafting prompt counts as an AI-assisted design when the packet says what the model does and what remains unverified. Both packets do that. The scores below give that design one commercial point on each packet, and, for Redcedar only, the one technology point that reaches the floor. They do not treat either assistant as a verified product.

## Combined verdict

| Packet | Total | Phase 7D | 85 gate | Floors | Automatic failure | `$49` judgment | Commercial acceptance |
| --- | ---: | ---: | --- | --- | --- | --- | --- |
| Northline Goods complete blueprint | **84 / 100** | 83 | Failed on total score | All passed; technology 7/10 and evidence 7/10 sit on their floors | Pass | Plausibly provides `$49` of preparation value. This is not willingness to pay | **Not met.** The `$49` finding is affirmative and the numeric gate failed. Release is not approved |
| Redcedar Freight complete blueprint | **81 / 100** | 79 | Failed | All passed; technology 7/10 and evidence 7/10 sit on their floors | Pass | Does not plausibly provide `$49` of preparation value. This is not willingness to pay | **Not met** |

Neither packet meets the numeric 85/100 gate. No packet is approved for commercial release. Phase 7E commercial acceptance is not met. Northline’s separate `$49` finding is affirmative and does not close the one-point numeric gap, does not verify the assistant, and does not set `commercial_ready` to true. Redcedar’s `$49` finding is negative. Independent model review is not customer willingness to pay. Owner acceptance is not claimed.

## Northline Goods — 84 / 100

Packet: `docs/assessment/phase-7e/northline-goods-blueprint/`. PDF: 10 letter pages, created 21 Dec 2026 07:17 UTC.

| Dimension | Score | Maximum | Floor | Floor result | Phase 7D |
| --- | ---: | ---: | ---: | --- | ---: |
| Business | 13 | 15 | 10.5 | Pass | 13 |
| Commercial | 12 | 15 | 10.5 | Pass | 11 |
| Financial | 14 | 15 | 10.5 | Pass | 14 |
| Workflow | 14 | 15 | 10.5 | Pass | 14 |
| Technology | 7 | 10 | 7 | Pass | 7 |
| Roadmap | 9 | 10 | 7 | Pass | 9 |
| Evidence | 7 | 10 | 7 | Pass | 7 |
| Presentation | 4 | 5 | 3.5 | Pass | 4 |
| Risk | 4 | 5 | 3.5 | Pass | 4 |
| **Total** | **84** | **100** | **85** | **Fail** | **83** |

Automatic-failure verdict: **Pass.** Weekly labor `$336` matches `12 × $28` with hours marked total. Base capacity `$582.4` recomputes from the customer report. Capacity is not cash. Buy nothing. A person sends. Refunds and order edits stay human. The assistant row is `missing_evidence`.

Critical findings: none of the automatic-failure class. Material deficiency: the assistant supplier, price, seats, and EU data terms are unresolved, and the Gmail drafting help result remains HTTP 404.

The one-point rise from 83 is commercial, 11 to 12. The packet now says what the model does: it drafts only from approved status fields, treats a label as unconfirmed progress, and returns `NEEDS_CHECK` when the fields conflict. Technology stays at 7. The Shopify Orders path and the Gmail human send were already evidence-backed in Phase 7D. The new component is still an unresolved eligibility test, so it does not add a technology point and it is not scored as a verified capability.

Canonical decisions are consistent across markdown, HTML, PDF, JSON, and toolkit: hypothesis only, buy nothing, no connector, Klaviyo out of the pilot, human send, `$0` new software. The PDF clips the first prompt line after “delivery estimate, carr.” The full prompt is in the HTML and the toolkit. JSON sets `usable: true` on hypothesis architectures. `sales-evidence.json` is byte-identical to the Redcedar archive.

The report plausibly provides `$49` of personalized research, decision-making, and implementation preparation. This judgment is not willingness to pay. The buyer can rehearse a bounded draft from the documented order view without connecting an assistant to Shopify or Gmail, and the packet names the EU, price, and supplier gates it leaves open. That preparation finding does not pass the 85 gate and does not approve release.

## Redcedar Freight — 81 / 100

Packet: `docs/assessment/phase-7e/redcedar-freight-blueprint/`. Blueprint PDF: 10 letter pages, created 21 Dec 2026 07:18 UTC.

| Dimension | Score | Maximum | Floor | Floor result | Phase 7D |
| --- | ---: | ---: | ---: | --- | ---: |
| Business | 13 | 15 | 10.5 | Pass | 13 |
| Commercial | 11 | 15 | 10.5 | Pass | 10 |
| Financial | 14 | 15 | 10.5 | Pass | 14 |
| Workflow | 13 | 15 | 10.5 | Pass | 13 |
| Technology | 7 | 10 | 7 | Pass | 6 |
| Roadmap | 8 | 10 | 7 | Pass | 8 |
| Evidence | 7 | 10 | 7 | Pass | 7 |
| Presentation | 4 | 5 | 3.5 | Pass | 4 |
| Risk | 4 | 5 | 3.5 | Pass | 4 |
| **Total** | **81** | **100** | **85** | **Fail** | **79** |

Automatic-failure verdict: **Pass.** Weekly labor `$243` matches `9 × $27` with hours marked total. Base capacity `$421.2` recomputes from the customer report. The packet does not invent a ShipStation click path. Capacity is not cash. Buy nothing. A person sends. Booking changes stay forbidden.

Critical findings: **unresolved as a material deficiency.** Official ShipStation help pages for tracking, order status, and shipment records returned `http_403`. The coordinator screen is still missing. The customer blueprint does not show the archived v2 `shipment_status` enum. The assistant is a conditional hypothesis with no supplier and no price.

The two-point rise from 79 is commercial 10 to 11 and technology 6 to 7. Both Phase 7D floors that failed now pass. The rise is the staff-operated draft: the model writes from coordinator-approved fields and must say when progress is not confirmed. Workflow stays 13 because that draft does not supply the missing ShipStation screen. Technology stops on the floor of 7 because ShipStation is still labeled promising and conditional without a retrieved help page. The hypothesis is not scored as a verified capability.

Canonical safety decisions are consistent across markdown, HTML, PDF, JSON, and toolkit. Remaining inconsistencies: `promising_conditional` and JSON `documentation_retrieved` sit on a ShipStation row the same section says has no click path; the PDF clips the prompt after “ETA. Label”; the demo questionnaire asks about refunds; the Restrictions section is empty; the sales archive is shared with Northline.

The report does not plausibly provide `$49` of personalized research, decision-making, and implementation preparation. This judgment is not willingness to pay. The buyer can rehearse a prompt. The buyer still has to discover the shipment screen and qualify an assistant. Commercial acceptance is not met.

## Comparison with Phase 7D

| Packet | Phase 7D | Phase 7E | Movement | 85 gate | `$49` in 7D | `$49` in 7E |
| --- | ---: | ---: | --- | --- | --- | --- |
| Northline Goods | 83 | **84** | Commercial 11 to 12. Technology stayed 7. | Failed then and now | Not found | **Plausible.** Not willingness to pay |
| Redcedar Freight | 79 | **81** | Commercial 10 to 11. Technology 6 to 7. Both floors now pass. | Failed then and now | Not found | **Not found.** Not willingness to pay |

Phase 7D stopped on an unqualified named assistant and, for Redcedar, on a missing shipment screen. Phase 7E keeps those evidence limits and adds a staff-operated design. Northline’s design sits on a documented Shopify Orders path, so the commercial score moves by one point and the `$49` preparation finding turns affirmative. Redcedar’s design sits on an undocumented lookup, so the floors that failed in Phase 7D now pass and the total moves by two points, from 79 to 81, still short of 85. The `$49` finding stays negative there.

Both packets tell the buyer the pilot is a hypothesis, to purchase nothing, and to keep a person on send. Both leave the assistant supplier, price, and data-handling terms unresolved. Both PDFs clip the first line of the ready-to-use prompt. Both toolkits contain the full prompt, one synthetic example, and safeguards. Both share one `sales-evidence.json`. Neither JSON record sets `commercial_ready` to true. This review does not set it to true.

## Packet questions

| Question | Northline Goods | Redcedar Freight |
| --- | --- | --- |
| Genuine AI solution | Yes. Staff-operated draft from approved status fields. Hypothesis. Assistant row `missing_evidence`. The manual baseline is a separate control. | Yes. Staff-operated draft from coordinator-approved fields, including an explicit “progress not confirmed” result. Hypothesis. Assistant row `conditional`. The manual baseline is a separate control. |
| Fits the constraints | Yes. No purchase, no connector, human send, refund and edit stops, EU gate before live data, no identifiers in the prompt. | The draft fits no purchase, no API build, human send, and no booking change. ShipStation labeled promising without a help page does not fit the retrieved evidence. |
| Verified facts separated from the hypothesis | Yes in the summary and the capability table. Portfolio `promising_conditional` and JSON `usable: true` are stronger than that table. | Yes in the summary and the capability table. ShipStation’s promising status and `documentation_retrieved` label are stronger than the missing pages. The v2 enum is in the sales archive and absent from the customer narrative. |
| Buyer can see what to implement | Yes for a synthetic rehearsal: Orders search, approved fields, review, human send. Live use waits on access, price, and EU terms. | The buyer can see the paste, review, and Gmail send. The buyer cannot see the ShipStation screen. |
| Prompt and synthetic example usable | Yes in markdown, HTML, JSON, and the toolkit. One label-not-shipped example. PDF clips the first prompt line. This review did not run the prompt. | Yes in markdown, HTML, JSON, and the toolkit. One label-not-transit example. PDF clips the first prompt line. This review did not run the prompt. |
| Meaningful preparation | Yes for the no-purchase decision and a supervised synthetic pilot. Assistant procurement and EU terms remain open and are named. | Partly. The drafting rehearsal and the blocked help pages are prepared. The shipment lookup is not. |
| `$49` plausible | **Yes. This judgment is not willingness to pay.** | **No. This judgment is not willingness to pay.** |

## `$49` judgment and commercial acceptance

The `$49` price remains a product target. These judgments are not willingness to pay. This review does not infer willingness to pay from a model evaluation, and it does not claim owner acceptance.

| Packet | `$49` of research, decision-making, and implementation preparation | Numeric gate | Commercial acceptance |
| --- | --- | --- | --- |
| Northline Goods | **Plausible.** Incumbent order path, labor model, disconnected draft procedure, tests, and a no-purchase decision. Supplier, price, and EU terms stay named open gates. | **84. Failed.** | **Not met** as a release decision. The `$49` finding is affirmative and the 85 gate failed. |
| Redcedar Freight | **Not found.** A prompt and a refused help-page result leave the coordinator screen and the assistant terms with the buyer. | **81. Failed.** | **Not met** |

Commercial acceptance is not met for Phase 7E. Northline moved from 83 to 84 and its `$49` preparation finding is now affirmative. That pair of results still fails the numeric gate, so this review does not accept the packet for release. Redcedar moved from 79 to 81, cleared the two floors that failed in Phase 7D, and still does not provide `$49` of preparation value. `commercial_ready` stays false. This review does not set it to true.

Production, purchase, billing, and customer release stay unauthorized. Both assembled blueprints record `model_called: false` and `degraded_fallback: true`. Those flags remain release-process facts. `node scripts/verify-assessment-release.js` must still exit 0 before a premium assessment is approved. This review does not run that command and does not approve release.

## Independence

The reviewer did not author the packets, did not edit product files, generator code, tests, profiles, or any Phase 7E packet, did not regenerate reports, and did not call a paid model. Commercial release is not approved. `commercial_ready` remains false.
