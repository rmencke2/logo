# Phase 7E independent commercial review — Northline Goods complete blueprint

Date: 21 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the Phase 7E generator, prompts, packets, or solution-architect step, and did not edit product code, tests, profiles, or blueprint packets. No report was regenerated. Nothing was committed or pushed. `commercial_ready` was not set to true.

Reviewed checkout: `cursor/phase-7e-solution-architecture-75df` at `36e87bde2f8a7f8655c48d31cc3b3829ede2b47e`. The packet is the current working-tree artifact at `docs/assessment/phase-7e/northline-goods-blueprint/`. Packet PDF creation: 21 Dec 2026 07:17 UTC. This is a complete-assessment review against the unchanged engine score in `docs/assessment/COMMERCIAL_RUBRIC.md` and `docs/assessment/EVALUATION_RUBRIC.md`: business 15, commercial 15, financial 15, workflow 15, technology 10, roadmap 10, evidence 10, presentation 5, risk 5. Each dimension must reach 70% of its maximum. The release gate remains 85/100. Weights, floors, and automatic-failure conditions were not changed. Phase 7D scored this packet 83. That figure is a comparison point. This score was rebuilt from the packet. Fieldnote 89, Harbor 84, and Northline playbook 80 were not used as a starting total. A playbook score is not this complete-assessment score. The `$49` price was not changed.

Customer facts were taken from `services/assessmentEngine/fixtures.js` export `northline`. The profile was not rewritten. Unknown stays unknown. Documentation is not Northline account proof. This `$49` judgment is not willingness to pay. Owner acceptance is not claimed. Commercial release is not approved.

The 10-page letter PDF was extracted with `pdftotext -layout` and read page by page. Markdown, HTML, canonical JSON, the toolkit, the evidence ledger, and `sales-evidence.json` were used. Scoring was not taken from markdown alone.

Also read: `docs/assessment/PHASE_7E_ROOT_CAUSE.md`, `docs/assessment/PHASE_7E_DECISION.md`, and `docs/assessment/phase-7e/COMPARISON.md`.

## Verdict

| Question | Answer |
| --- | --- |
| Total score | **84 / 100** |
| Release gate | **85 / 100. Failed on total score.** |
| Dimension floors | **All passed.** Technology 7/10 and evidence 7/10 sit on their floors. |
| Automatic-failure verdict | **Pass.** |
| Critical findings | **None** of the factual, financial, security, or mandatory-constraint class that overrides the total. The assistant supplier, price, and EU data terms remain unresolved. The capability row for the assistant is `missing_evidence`. |
| Commercial readiness | **Numeric gate failed. The separate `$49` finding is affirmative for this packet. Commercial release is not approved. `commercial_ready` stays false.** |
| `$49` judgment | **The packet plausibly provides `$49` of personalized research, decision-making, and implementation preparation. This judgment is not willingness to pay.** |
| Owner acceptance | **Not claimed.** |

| Dimension | Score | Maximum | Floor | Floor result |
| --- | ---: | ---: | ---: | --- |
| Business | 13 | 15 | 10.5 | Pass |
| Commercial | 12 | 15 | 10.5 | Pass |
| Financial | 14 | 15 | 10.5 | Pass |
| Workflow | 14 | 15 | 10.5 | Pass |
| Technology | 7 | 10 | 7 | Pass |
| Roadmap | 9 | 10 | 7 | Pass |
| Evidence | 7 | 10 | 7 | Pass |
| Presentation | 4 | 5 | 3.5 | Pass |
| Risk | 4 | 5 | 3.5 | Pass |
| **Total** | **84** | **100** | **85** | **Fail** |

Phase 7D scored this packet 83. The rebuilt score is 84. The one-point movement is commercial depth: the packet now specifies a staff-operated draft. Technology stays on the floor because that draft is a hypothesis with `missing_evidence`, an unknown price, and an unresolved EU eligibility test.

## Packet answers

**Does it describe a genuine AI solution?** Yes. The preferred target is a staff-operated assistant. The model writes a customer reply only from status fields a person has already checked. The person matches the ticket, approves the fields, compares the draft with those fields, and sends. The improved manual baseline is marked as the control and is stated to be a different step from the draft. The preferred status is `hypothesis`. The capability table marks the standalone assistant `missing_evidence`. That is an AI-assisted design. It is not a verified product capability.

**Does it fit the constraints?** Yes. Buy nothing. Production and purchase stay unauthorized. New software is `$0` against the `$800` ceiling. No connector is proposed. Refunds, order edits, and automatic sends stay forbidden. Live use waits on EU residency for the data path, including logs and retention. The prompt excludes customer identifiers, raw ticket text, order records, addresses, and tracking links. A label is defined as not confirmed shipment progress.

**Does it separate verified facts from the hypothesis?** Yes in the executive summary, the preferred-target status, and the capability table. Shopify order management and Gmail Drafts are tied to retrieved pages. The assistant row says no supplied official excerpt documents that component. Account plan, permissions, spend, and EU handling stay unknown. Remaining blur: the portfolio still says `promising_conditional` because saved playbook evidence supports a conditional path, and JSON `solution_architect.architectures` sets `usable: true` on the native and multi-product hypotheses. The rendered prose says “Usable hypothesis.”

**Can a buyer see what to implement?** Yes for a supervised synthetic rehearsal. The path is Shopify admin, Orders, search, order details and fulfillment status, then approved fields pasted into an assistant, then a human-sent Gmail draft. Tests T1–T8, exception routes, and the go/no-go rules are in the report. Live implementation waits on role access, assistant price and seats, and EU evidence. The technology decision log records plans and the no-purchase rule. It does not record the hypothesis or the `missing_evidence` result.

**Are the prompt and synthetic example usable?** Yes in the markdown, the HTML, the JSON, and `toolkit/ai-draft-prompt.md` with `toolkit/ai-draft-example.md`. The prompt bars shipping dates, delivery estimates, carrier events, and promises. It tells the model that a label is not transit, and it requires `NEEDS_CHECK` when the fields are missing or in conflict. The synthetic input `FAKE-CASE-001` has `label_created: true` and `shipping_progress_confirmed: false`. The sample output says a label exists and shipment is not confirmed. This review did not run the prompt in a model. The PDF clips the first prompt line after “delivery estimate, carr,” so a buyer who copies only from the PDF does not get the label rule or the `NEEDS_CHECK` instruction. Those sentences are in the toolkit and the HTML. The example does not show a `NEEDS_CHECK` output.

**Did the report complete meaningful preparation?** Yes for a no-purchase decision and a supervised synthetic pilot. The buyer receives the incumbent click path, the labor model, the draft procedure, the safeguards, and the tests. Assistant procurement and EU residency terms are still open, and the packet says so.

**Is `$49` of value plausible?** Yes. This judgment is not willingness to pay. The reason is in the `$49` judgment section below.

## Dimension reasons

**Business 13/15.** The packet uses Northline Goods as a 50-person EU ecommerce business, the stated stack, four support people, 12 total hours, the `$28` rate, ops capacity, the `$800` ceiling, the 60-day horizon, and required EU residency. Stated volume of about 400 tickets a month is in the opening assessment and the current-work statement. Those facts match `fixtures.js`. Forbidden automatic refund, order edit, and send stay forbidden. Current spend, plans, and permissions stay unknown. Readiness is shown as 9 of 18. The score stays at 13 because current per-ticket steps have not been observed, and the held hypothesis “Draft client email” overlaps the confirmed ticket workflow.

**Commercial 12/15.** The confirmed order-status opportunity is 100% of confirmed base capacity. It now includes a company-specific drafting design: approved fulfillment wording, a label-versus-progress input, `NEEDS_CHECK`, no store connection, human send, and a measurement line for handling time and unsupported claims. Shopify published prices, staff-account limits, and the promotional trial stay labeled as references. Klaviyo stays out of the pilot. A read/write connector is refused as a safe read-only deployment. The score is one point above the Phase 7D commercial score because that design is now in the packet. It stays at 12 because the portfolio feasibility line still leans on saved playbook evidence, no assistant offer or price is compared, and the native and multi-product strategies are one sentence each with no retrieved product page. The hypothesis is not scored as a verified capability. The commercial floor is 10.5. This dimension passes.

**Financial 14/15.** Labor math recomputes: hours are total, so `12 × $28 = $336` a week. Eligible share is 100% of the stated workload. Recovery shares of 25%, 40%, and 55% produce conservative `$364`, base `$582.4`, and optimistic `$800.8` monthly capacity, using weekly recoverable capacity × 52 / 12. Markdown, HTML, and PDF state those shares and the conversion. Capacity is not cash. Cash savings and payback stay unknown. Incremental software is `$0`. The figures are assigned to the assisted target, not to the manual baseline. The executive sentence rounds the base figure to `$582`; the metric tile and the table keep `$582.4`. The 40% share remains an unmeasured planning assumption, and implementation cost stays unknown.

**Workflow 14/15.** Current work, the improved manual baseline, and the assisted target are separate. The graph has trigger, action, decision, approval, exception, and outcome. The decision has a stop branch and a continue branch. Tests cover partial fulfillment, the wrong requester, refunds, edits, an unsent draft, missing access, and missing EU evidence. The architecture says the manual baseline is not the model step. The score stays at 14 because current work has no graph, several arrows are the generic word “then,” and the success path ends on the outcome sentence rather than a completed customer result.

**Technology 7/10.** The human control path is documented: `Shopify admin → Orders → search the order → view order details and fulfillment status`, then Gmail Drafts with a person sending. The Help Center Orders page is cited. The packet refuses a new connector. The assistant is specified and then marked `missing_evidence`, supplier “To be selected,” price unknown. The unresolved eligibility test still names EU residency with connectors disabled, Shopify Orders access, Gmail draft permissions, a Gmail drafting help URL that returned HTTP 404, and seat price. “What tools provide information” lists Shopify, Gmail, Klaviyo, and Google Sheet in the same architecture that says the assistant has no access to Shopify, Gmail, or other customer data. An unresolved eligibility test and a `missing_evidence` component do not raise this dimension above the floor. The technology floor is 7. The documented lookup path and the refusal to treat the hypothesis as a product capability keep the score on that floor.

**Roadmap 9/10.** The 60-day plan has immediate actions, dated operator steps, an EU evidence request, go/no-go rules, and success criteria. Days 1–30 cover days 1–20. Days 31–60 cover days 21–60. Days 61–90 stay outside the stated horizon. Validation hours stay unstated. Roles collapse to Owner and Operator. Days 46–60 say “adopt the checklist and draft process,” which leaves the manual checklist and the hypothesis in one phrase.

**Evidence 7/10.** Eight customer-facing sources keep ids, retrieval times, verification status, excerpts, and URLs. The Orders help excerpt and the Gmail draft excerpt support the human path. EU transfer and data-region pages are included. Documentation is labeled as not account proof. The capability table does not turn a missing excerpt into an assistant capability. The score stays on the floor because O-E1’s excerpt is only `$1/month`, O-E2 is a shipping-savings marketing line, section 9 does not list the Gmail drafting URL cited as HTTP 404, and `sales-evidence.json` is byte-identical to the Redcedar packet and includes ShipStation pages this report does not recommend. The technology decision log does not record the hypothesis result.

**Presentation 4/5.** The 10-page PDF is readable, has page numbers, metric tiles, the 400-ticket volume, EU residency, labeled workflow branches, and relative toolkit links. The deduction is the clipped prompt: the PDF `<pre>` line ends at “delivery estimate, carr,” while markdown, HTML, and the toolkit carry the full prompt. The security section is one paragraph. The markdown toolkit sentence says the toolkit includes prompts or templates; the HTML and PDF omit that sentence. The executive prose says `$582` where the table says `$582.4`.

**Risk 4/5.** Forbidden refunds, order edits, and automatic sends stay forbidden. Tests hold unknown orders, route refunds and edits, and keep live data off until EU evidence exists. The assistant is limited to approved fields. The safeguards and the stop line also name booking changes and a ledger post, which are not Northline forbidden actions. The human-gate line stays generic.

## Rendered PDF, HTML, JSON, and toolkit

The PDF is 10 letter pages, created 21 Dec 2026 07:17:44 UTC. Page 1 carries the hypothesis label, the “not a verified product recommendation” sentence, metric tiles, readiness, EU residency, and the 400-ticket volume. Pages 4–5 carry the target architecture, the prompt, the synthetic example, and the capability table with `missing_evidence`. Page 7 shows finance with 100% eligible workload and the 25/40/55 recovery shares. Source URLs for O-E1 through O-E8 are present. Toolkit links resolve to `toolkit/index.html` and `Northline-Goods-blueprint-toolkit.zip`. Page numbers appear as `Page N of 10`.

HTML matches the PDF on the core decisions and contains the full prompt. Toolkit index links resolve. The toolkit directory contains 33 files, including the index. The new files are `ai-draft-prompt`, `ai-draft-example`, and `ai-draft-safeguards`, in markdown and HTML. The earlier status templates, classification, exception rules, operating template, measurement sheets, and go/no-go worksheets remain. JSON holds labor `$336`, base capacity `$582.4`, `purchase_authorized: false`, `commercial_release_approved: false`, `price_usd: 49`, and `commercial_acceptance.commercial_ready: false`. `commercial_acceptance.numeric_score` is null. JSON methodology records `model_called: false` and `degraded_fallback: true`. The blueprint manifest records `hypothesis_only: true`, `preferred_id: staff-operated-draft`, and `commercial_ready: false`. This review does not change those fields.

## Required review questions

**Are technology recommendations evidence-backed?** The Shopify Orders lookup and the Gmail Drafts send control are evidence-backed as a no-purchase human path. The assistant is not evidence-backed. Its row is `missing_evidence`. Account plan, role access, assistant price, and EU handling remain untested. Documentation is not Northline account proof.

**Do commercially material opportunities have sufficient depth?** The confirmed opportunity has a directed draft design, tests, and a measurement definition. The assistant component has no supplier page and no price. That is enough depth to move commercial from the Phase 7D score of 11 to 12. It is not a qualified product.

**Are canonical recommendations consistent across markdown, HTML, PDF, JSON, and toolkit?** Yes on the core decisions: the pilot is a hypothesis, buy nothing, no connector, a person sends, refunds and edits stay human, capacity is not cash, and new software is `$0`. Remaining inconsistencies: the PDF clips the prompt; JSON marks the alternate architectures `usable: true`; the technology decision log omits the `missing_evidence` result; the portfolio feasibility line is stronger than the capability table.

**Are implementation materials usable?** Yes for a synthetic rehearsal and an account check. The support lead can use the operating template, response templates, classification sheet, prompt, example, safeguards, and go/no-go tests. The customer still records plan, role access, assistant terms, and EU handling before any live ticket.

## Automatic-failure checks

Missing roadmap, generic workflow, fabricated price, wrong weekly labor figure, forbidden tool, double-counted labor, capacity treated as cash, invented hours, documentation treated as account proof, and unauthorized purchase all passed. Weekly labor `$336` matches `12 × $28` with hours marked total. The packet does not invent an assistant capability from a missing excerpt or from the HTTP 404 result. No automatic-failure override applies. The 85 gate failed on total score. Commercial release is not approved.

## `$49` judgment

The `$49` price remains a product target. This judgment is not willingness to pay. This review does not infer willingness to pay from a model evaluation, and it does not claim owner acceptance.

The packet plausibly provides `$49` of personalized research, decision-making, and implementation preparation. A buyer receives a recomputable labor model, a documented Shopify order view, Gmail’s human send control, EU pages to check, a staff-operated prompt, a synthetic label-versus-progress example, safeguards, eight tests, and an explicit decision to buy nothing and to keep the assistant disconnected from Shopify and Gmail. The open items are the assistant supplier, its price and seats, and EU residency for that data path. Those items are named as gates. They are the remaining account and procurement checks, and the packet does not present them as finished. A hypothesis with `missing_evidence` is not scored here as a verified product. The `$49` finding is about the preparation package.

The numeric result is separate. The total is 84/100, so the numeric gate fails. An affirmative `$49` finding does not approve release. `commercial_ready` stays false.

## Remaining deficiencies

1. The standalone assistant is `missing_evidence`. Supplier, seat requirements, and price are unknown.
2. EU residency and retention for the proposed data path are unresolved. Live customer data stays gated.
3. The tried Gmail drafting help URL returned HTTP 404, and section 9 does not list that URL.
4. The PDF clips the ready-to-use prompt. The full text is in the toolkit and the HTML.
5. The portfolio line `promising_conditional` and the JSON `usable: true` flags are stronger than the capability table.
6. “What tools provide information” lists systems the security boundary says the assistant cannot access.
7. The held client-email hypothesis overlaps the confirmed ticket workflow.
8. `sales-evidence.json` is shared with the Redcedar packet.
9. The assembled packet records `model_called: false` and `degraded_fallback: true`. `node scripts/verify-assessment-release.js` must still exit 0 before a premium assessment is approved. This review does not run that command and does not approve release.

Account facts that the customer still must record remain legitimate remaining work. Documentation is not Northline account proof.

## Independence

The reviewer did not author the packet, did not edit product files, generator code, tests, profiles, or the packet, did not regenerate the report, and did not call a paid model. Commercial release is not approved. `commercial_ready` remains false.
