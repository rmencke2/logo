# Phase 7E independent commercial review — Redcedar Freight complete blueprint

Date: 21 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the Phase 7E generator, prompts, packets, or solution-architect step, and did not edit product code, tests, profiles, or blueprint packets. No report was regenerated. Nothing was committed or pushed. `commercial_ready` was not set to true.

Reviewed checkout: `cursor/phase-7e-solution-architecture-75df` at `36e87bde2f8a7f8655c48d31cc3b3829ede2b47e`. The packet is the current working-tree artifact at `docs/assessment/phase-7e/redcedar-freight-blueprint/`. Source profile: `docs/assessment/phase-7c/unseen-benchmark/PROFILE.json`. Blueprint PDF creation: 21 Dec 2026 07:18 UTC. This is a complete-assessment review against the unchanged engine score in `docs/assessment/COMMERCIAL_RUBRIC.md` and `docs/assessment/EVALUATION_RUBRIC.md`: business 15, commercial 15, financial 15, workflow 15, technology 10, roadmap 10, evidence 10, presentation 5, risk 5. Each dimension must reach 70% of its maximum. The release gate remains 85/100. Weights, floors, and automatic-failure conditions were not changed. Phase 7D scored this packet 79. That figure is a comparison point. This score was rebuilt from the packet. Fieldnote 89 and the Phase 7C scores were not used as a starting total. A playbook score is not this complete-assessment score. The `$49` price was not changed.

Every Redcedar company fact is synthetic. No golden report exists. The profile was not rewritten. Unknown stays unknown. Documentation is not Redcedar account proof. This `$49` judgment is not willingness to pay. Owner acceptance is not claimed. Commercial release is not approved.

The 10-page letter PDF was extracted with `pdftotext -layout` and read page by page. Markdown, HTML, canonical JSON, the toolkit, the evidence ledger, and `sales-evidence.json` were used. Scoring was not taken from markdown alone.

Also read: `docs/assessment/PHASE_7E_ROOT_CAUSE.md`, `docs/assessment/PHASE_7E_DECISION.md`, and `docs/assessment/phase-7e/COMPARISON.md`.

## Verdict

| Question | Answer |
| --- | --- |
| Total score | **81 / 100** |
| Release gate | **85 / 100. Failed on total score.** |
| Dimension floors | **All passed.** Technology 7/10 and evidence 7/10 sit on their floors. Commercial 11/15 is above 10.5. |
| Automatic-failure verdict | **Pass.** The packet does not invent a ShipStation click path and does not present a developer status list as customer tracking. |
| Critical findings | **Unresolved material deficiency.** The customer report still marks ShipStation promising and conditional while stating that the help pages were not retrieved and that no click path is documented. The buyer of the blueprint does not see the archived v2 `shipment_status` enum. No assistant supplier, price, or data-handling term is verified. |
| Commercial readiness | **Numeric gate failed. The `$49` finding is negative. Commercial acceptance is not met. Commercial release is not approved.** |
| `$49` judgment | **The packet does not plausibly provide `$49` of personalized research, decision-making, and implementation preparation. This judgment is not willingness to pay.** |
| Owner acceptance | **Not claimed.** |

| Dimension | Score | Maximum | Floor | Floor result |
| --- | ---: | ---: | ---: | --- |
| Business | 13 | 15 | 10.5 | Pass |
| Commercial | 11 | 15 | 10.5 | Pass |
| Financial | 14 | 15 | 10.5 | Pass |
| Workflow | 13 | 15 | 10.5 | Pass |
| Technology | 7 | 10 | 7 | Pass |
| Roadmap | 8 | 10 | 7 | Pass |
| Evidence | 7 | 10 | 7 | Pass |
| Presentation | 4 | 5 | 3.5 | Pass |
| Risk | 4 | 5 | 3.5 | Pass |
| **Total** | **81** | **100** | **85** | **Fail** |

Phase 7D scored this packet 79, with commercial 10/15 and technology 6/10 below their floors. The rebuilt score is 81. Commercial is 11 and technology is 7 because the packet now specifies a staff-operated draft and labels it a hypothesis. The shipment lookup screen is still absent, so neither dimension rises further, and the total stays under 85.

## Packet answers

**Does it describe a genuine AI solution?** Yes. The preferred target is a staff-operated assistant. The model writes one customer reply from fields a coordinator has already approved. If those fields do not support a progress update, the draft says progress cannot be confirmed. The coordinator approves every field, checks the draft against the shipment record, and sends. The packet says the assistant has no shipment-system or mailbox access. The improved manual baseline is stated to be a different step. The preferred status is `hypothesis`. The capability row is `conditional`: drafting from approved fields is a design assumption, the assistant is not verified as safe for other customer data, and no supplied page names this assistant as a shipment tool. That is an AI-assisted design. It is not a verified product capability. A manual lookup plus a human-typed draft is the baseline, and the packet separates that baseline from this drafting step.

**Does it fit the constraints?** The drafting design fits the frozen constraints. Buy nothing. No new carrier connection and no API build are in the first pilot. Automatic send and automatic booking change stay forbidden. Synthetic inputs stay in force until the organization approves the assistant and the field set. The prompt bars inferred pickup, movement, delivery, and ETAs, and it says label creation is not shipment progress. The technology comparison does not fit the retrieved evidence: ShipStation is “Promising, conditional” in the same table that says the official help pages were not retrieved and no click path is documented. The security section adds residency, refund, ledger post, and order edit language the synthetic profile does not state.

**Does it separate verified facts from the hypothesis?** The executive summary and the capability table do. Lookup and email send are `architectural_assumption`. The assistant is `conditional`. Gmail draft saving is tied to a retrieved help page. The three ShipStation help URLs are disclosed as `http_403`, with no capability inferred. Remaining blur: the portfolio says saved playbook evidence and official pages support `promising_conditional`; the JSON verified-capability status for ShipStation is `documentation_retrieved` on a sentence that says the help pages were not retrieved; JSON `solution_architect.architectures` sets `usable: true` on hypotheses the prose calls usable hypotheses. The customer-facing markdown, HTML, and PDF do not show the archived `GET /v2/shipments` enum `pending`, `processing`, `label_purchased`, and `cancelled`. That enum is in the shared `sales-evidence.json`. Phase 7D stated in the customer report that this enum is not a customer tracking status. This packet’s prompt encodes the label rule and leaves the enum out of the report the buyer reads.

**Can a buyer see what to implement?** The buyer can see the drafting half and the Gmail half. Paste coordinator-approved fields, review the draft, save it in Gmail Drafts, and send only by a person. Tests P01–P08 cover identity, stale events, invented ETAs, booking changes, and a no-send rehearsal. The buyer cannot see the ShipStation screen. The documented path says official help pages were not retrieved, so no click path is documented. The first action still tells a coordinator to attempt a match in the existing account and record the event if one is available.

**Are the prompt and synthetic example usable?** Yes in the markdown, the HTML, the JSON, and `toolkit/ai-draft-prompt.md` with `toolkit/ai-draft-example.md`. The prompt limits the model to the approved fields, refuses an ETA, and requires the draft to say when progress cannot be confirmed. The synthetic input `FAKE-RCF-001` says a label was purchased and transit is not confirmed. The sample output names that reference, says a label exists, and says transit is not confirmed. It does not invent pickup, delivery, or an ETA. “Label was purchased” is paraphrased as “a label has been created,” which follows the prompt’s label rule and is a looser wording than the input. This review did not run the prompt in a model. The PDF clips the first prompt line after “ETA. Label.” The following prompt paragraphs, including the human-send line and the ban on invented tracking, remain in the PDF. The full first paragraph is in the toolkit and the HTML.

**Did the report complete meaningful preparation?** Partly. The drafting rehearsal, the Gmail no-send check, the failed help-page disclosures, the price references, and the go/no-go rules are prepared. The shipment-record lookup that defines the confirmed workload is not prepared. The coordinator still has to find the screen and decide which facts are safe to paste.

**Is `$49` of value plausible?** No. This judgment is not willingness to pay. The reason is in the `$49` judgment section below.

## Dimension reasons

**Business 13/15.** The packet uses Redcedar Freight as a 36-person US logistics brokerage, the stated stack, three coordinators, 9 total hours, the `$27` rate, ops capacity, the `$450` ceiling, and the 45-day horizon. Stated volume of about 180 status emails a month is in the opening assessment and the current-work statement. Those facts match the frozen synthetic profile. Forbidden automatic send and automatic booking change stay forbidden. Current spend, plans, and permissions stay unknown. Readiness is shown as 9 of 18. Google Sheets is on the stack and unused in the pilot design. Current work is one short statement. The held hypothesis “Draft client email” overlaps the confirmed status-email workload.

**Commercial 11/15.** The confirmed opportunity is 100% of confirmed base capacity. Published ShipStation prices match the pricing excerpt: Starter `$14.99`, Standard `$29.99`, and Premium `$349.99`. The packet now adds a drafting design with approved fields, a label rule, a human send, and a measurement line for unsupported progress claims. That is the one-point rise from the Phase 7D commercial score of 10, which failed the 10.5 floor. The score stays at 11 because the named opportunity is still “read shipment status from the system the team already opens,” and that read has no retrieved screen, no assistant price, and no specialist option with evidence. Gemini is named as a feature to qualify separately. The commercial floor is 10.5. This dimension passes. The hypothesis is not scored as a verified product.

**Financial 14/15.** Labor math recomputes: hours are total, so `9 × $27 = $243` a week. Eligible share is 100% of the stated workload. Recovery shares of 25%, 40%, and 55% produce conservative `$263.25`, base `$421.2`, and optimistic `$579.15` monthly capacity. Markdown, HTML, and PDF state those shares and the × 52 / 12 conversion. Capacity is not cash. Cash savings and payback stay unknown. Incremental software is `$0`. The executive sentence rounds the base figure to `$421`; the metric tile and the table keep `$421.2`. The 40% share remains an unmeasured planning assumption, and implementation cost stays unknown.

**Workflow 13/15.** The graph has trigger, action, decision, approval, exception, and outcome. Tests forbid substituting order status for shipment status, inventing an ETA, and taking a booking action. The assisted target now says the model drafts from an already verified status. The score stays at 13 because the ShipStation lookup still has no click path, current work has no graph, several arrows are the generic word “then,” and the success path ends on the outcome sentence. The manual baseline still tells the coordinator to inspect “the shipment record” without a screen.

**Technology 7/10.** Gmail draft and human-send behavior is documented. The assistant’s job, inputs, and exclusions are specified, and the capability row is `conditional` rather than verified. ShipStation prices are references. The packet states that no ShipStation click path is documented and tells the team not to start an API build. The technology floor is 7. Phase 7D scored technology 6 because there was no qualified draft and no coordinator screen. The specified hypothesis is what reaches the floor. The score stops there because ShipStation remains “Promising, conditional” without a retrieved help page, the JSON status `documentation_retrieved` does not match that sentence, Gemini is unqualified, and no supplier or price is confirmed. A hypothesis is not scored as a verified capability.

**Roadmap 8/10.** The 45-day plan has immediate actions, days 1–30, days 31–45, go/no-go rules, and success criteria. Days 16–30 include a draft-only comparison if the account is eligible. Days 61–90 stay outside the stated horizon. Validation hours stay unstated. Roles collapse to Owner and Operator. The later window still depends on shipment coverage the packet has not shown.

**Evidence 7/10.** Four customer-facing sources cover Gmail drafts, Gmail send, ShipStation pricing, and a ShipStation API marketing page labeled as not a click path. The three failed help-page retrievals are disclosed with URLs. The pricing excerpt supports the published prices. Documentation is labeled as not account proof. The score stays on the floor because the evidence required for a coordinator shipment screen is missing, the v2 enum in `sales-evidence.json` is absent from the customer source list and from the blueprint narrative, and `sales-evidence.json` is byte-identical to the Northline packet and includes Shopify Sidekick pages this report does not recommend. The packet does not fabricate a click path from the `http_403` results. That keeps the score on the floor rather than below it.

**Presentation 4/5.** The 10-page PDF is readable, has page numbers, metric tiles, the 180-email volume, labeled workflow branches, and relative toolkit links. The PDF clips the first prompt line after “ETA. Label.” The configuration checklist has an empty Restrictions section. The product-demo questionnaire asks about refunds. The security section is one paragraph. The markdown toolkit sentence says the toolkit includes prompts or templates; the HTML and PDF omit that sentence.

**Risk 4/5.** Forbidden automatic send and automatic booking change stay forbidden. Tests hold unauthorized requesters, mixed booking requests, and unverified events. A person sends every reply. The demo questionnaire uses refund language from another workflow. The security section adds refund, ledger post, order edit, and a residency stop that the frozen profile does not state. The safeguards also name refunds and order edits.

## Rendered PDF, HTML, JSON, and toolkit

The blueprint PDF is 10 letter pages, created 21 Dec 2026 07:18:09 UTC. Page 1 carries the hypothesis label, the “not a verified product recommendation” sentence, metric tiles, readiness, and the 180-email volume. Pages 4–5 carry the target architecture, the prompt, the synthetic example, and the capability table. Pages 7–8 show finance and the 45-day roadmap. Pages 8–9 disclose the three `http_403` ShipStation help-page failures. Toolkit links resolve to `toolkit/index.html` and `Redcedar-Freight-blueprint-toolkit.zip`. Page numbers appear as `Page N of 10`.

HTML matches the PDF on the core decisions and contains the full prompt. Toolkit index links resolve. The toolkit directory contains 25 files, including the index. The new files are `ai-draft-prompt`, `ai-draft-example`, and `ai-draft-safeguards`, in markdown and HTML. The configuration checklist, measurement sheet, synthetic cases, product-demo questionnaire, and go/no-go worksheet remain. The checklist’s Restrictions section is empty. JSON holds labor `$243`, base capacity `$421.2`, `purchase_authorized: false`, `commercial_release_approved: false`, `price_usd: 49`, and `commercial_acceptance.commercial_ready: false`. `commercial_acceptance.numeric_score` is null. JSON methodology records `model_called: false` and `degraded_fallback: true`. The blueprint manifest records `hypothesis_only: true`, `preferred_id: approved-fields-copy-paste`, and `commercial_ready: false`. This review does not change those fields.

## Required review questions

**Are technology recommendations evidence-backed?** Gmail’s draft-and-send control is evidence-backed as a human step. The assistant is a labeled hypothesis, not an evidence-backed product. ShipStation’s shipment screen is not evidence-backed. The pricing page and the API marketing page do not supply that screen. Documentation is not Redcedar account proof.

**Do commercially material opportunities have sufficient depth?** Enough to pass the floor, and no more. The drafting procedure, tests, and failed-page disclosures are present. The lookup that the opportunity is named for is still an attempt inside an undocumented account.

**Are canonical recommendations consistent across markdown, HTML, PDF, JSON, and toolkit?** Yes on the core safety decisions: the pilot is a hypothesis, buy nothing, no carrier connection, no API build, a person sends, booking changes stay forbidden, capacity is not cash, and new software is `$0`. Remaining inconsistencies: ShipStation is promising and conditional without a click path; the JSON retrieval status on that row does not match the sentence; the PDF clips the first prompt line; the demo questionnaire asks about refunds; the Restrictions section is empty; the v2 enum is in the sales archive and absent from the customer narrative.

**Are implementation materials usable?** Partly. The prompt, synthetic example, safeguards, measurement columns, and go/no-go tests can support a no-send drafting rehearsal. They do not tell the coordinator where the shipment status lives in ShipStation.

## Automatic-failure checks

Missing roadmap, generic workflow, fabricated price, wrong weekly labor figure, forbidden tool, double-counted labor, capacity treated as cash, invented hours, documentation treated as account proof, and unauthorized purchase all passed. Weekly labor `$243` matches `9 × $27` with hours marked total. The packet does not invent a ShipStation click path and does not treat the `http_403` pages as confirmed incompatibility. No automatic-failure override applies. The 85 gate failed on total score. Commercial release is not approved. Commercial acceptance is not met.

The unresolved material deficiency remains: the preferred ShipStation status is promising and conditional without a coordinator screen, and the customer blueprint does not show the v2 status enum that the sales archive contains.

## `$49` judgment

The `$49` price remains a product target. This judgment is not willingness to pay. This review does not infer willingness to pay from a model evaluation, and it does not claim owner acceptance.

The packet does not plausibly provide `$49` of personalized research, decision-making, and implementation preparation. A buyer receives a recomputable labor model, a no-send Gmail rehearsal, a staff-operated prompt, one synthetic label example, and a correct refusal to infer a click path from three blocked help pages. The buyer must still find where a coordinator reads one shipment, decide which fields are safe, choose an assistant, and obtain its price and data-handling terms. The drafting prompt is a usable rehearsal. It does not finish the shipment-status research the confirmed hours describe. A hypothesis is not a verified product. A manual lookup instruction without a screen is not that research.

The numeric result is separate. The total is 81/100. A higher numeric score would not by itself establish the `$49` finding. Commercial acceptance is not met.

## Remaining deficiencies

1. ShipStation coordinator shipment-status capability is unverified. The required help pages returned `http_403`.
2. No documented ShipStation click path is present. The customer blueprint does not state the archived v2 `shipment_status` enum or refuse it in the narrative.
3. The assistant supplier, price, and data-handling terms are unresolved. Gemini remains a feature to qualify separately.
4. The PDF clips the first line of the prompt. The configuration checklist has an empty Restrictions section. The demo questionnaire uses refund language.
5. The held client-email hypothesis overlaps the confirmed status-email workload.
6. The sales archive is shared with the Northline packet.
7. The assembled blueprint records `model_called: false` and `degraded_fallback: true`. `node scripts/verify-assessment-release.js` must still exit 0 before a premium assessment is approved. This review does not run that command and does not approve release.

Account facts that the customer still must record remain legitimate remaining work. Documentation is not Redcedar account proof. Unknown stays unknown.

## Independence

The reviewer did not author the packets, did not edit product files, generator code, tests, the profile, or the packets, did not regenerate the report, and did not call a paid model. Commercial release is not approved. `commercial_ready` remains false.
