# Phase 7C handoff — engineering closeout after Phase 7B

Date: 20 Dec 2026, Europe/Rome. Status: Phase 7C implemented and stopped for owner review. Commercial release is not approved.

This is the current engineering entry point. Historical handoffs remain in place and are not rewritten. Do not deploy. Do not enable `LIVE_BILLING`. Do not start a catalog-wide backfill. Do not release a customer report. Do not merge without owner approval.

Phase 7C results are in `docs/assessment/PHASE_7C_RESULTS.md`. Independent scores: Harbor 88/100, Northline 86/100, Redcedar 79/100. Harbor and Northline passed the numeric gate. Redcedar failed. Northline was not judged worth `$49`. The release gate still exits 1. The sections below remain the Phase 7B closeout record that started this phase.

A model score is not willingness to pay. Successful CI is not commercial acceptance. The 89/100 Fieldnote blueprint is the first passing complete blueprint. It is not commercial release approval.

## Read before editing

1. `AGENTS.md`
2. `START_HERE.md`
3. This file
4. `docs/assessment/PHASE_7C_START_PROMPT.md`
5. `docs/PRODUCT_SPEC.md`
6. `docs/assessment/MASTER_PRODUCT_SPEC.md`
7. `docs/ENGINEERING_HARNESS.md`
8. `docs/TASKS.yaml`
9. `docs/PROJECT_STATUS.md`
10. `docs/assessment/QUALITY_STANDARDS.md`
11. `docs/assessment/COMMERCIAL_RUBRIC.md`
12. `docs/assessment/PHASE_7B_RESULTS.md`
13. `docs/assessment/PHASE_7B_COMMERCIAL_REVIEW.md`

## Owner decision

Phase 7B is accepted as a successful internal quality milestone. The Fieldnote blueprint scored 89/100 against the unchanged complete-assessment rubric. This is the first passing complete blueprint. The commercial price remains `$49`. The release gate remains 85/100. Deployment, live billing, and customer release remain disabled.

The approved default opportunity materiality threshold is 20% of confirmed modeled business value, with exceptions for strategically important opportunities and inexpensive quick wins. The threshold prioritizes research depth. It does not authorize invented opportunities, financial value, or unsupported vendor recommendations.

## Authoritative baseline

| Item | Value |
| --- | --- |
| Accepted Phase 7B product branch | `cursor/phase-7b-blueprint-2ae6` |
| Accepted Phase 7B product commit | `9af328c8c62cd56afefd315b66b99b03511fc707` |
| Accepted Phase 7B product subject | Record the Phase 7B owner-review stop after the 89/100 independent review. |
| Reviewed packet commit | `cf061d2c0f854fbc07d58f2347f20da1abb48555` |
| Independent pass-2 review commit | `a64f5cb0ffe31a888405d5fc6443083d3bccfc5e` |
| Handoff branch | `cursor/phase-7c-handoff-2ae6` |
| Recommended start | Fetch `cursor/phase-7c-handoff-2ae6` and start from its tip. That tip contains this handoff on top of `9af328c`. |
| `origin/main` on 20 Dec 2026 | `74f51aa73e10b07f0313e0afa16fe7d9c28e81b2` |
| Merge-base of Phase 5A and current `main` | `3e389a67e36e5c07dc2cf22a9d2037ccb5dd464a` |
| CI on `9af328c` | Verify succeeded |
| Release gate | `node scripts/verify-assessment-release.js` exits 1. Threshold remains 85/100. |

Do not start from `main`. `main` does not contain the unmerged intelligence, playbook, or blueprint stack. Do not start from Phase 6S, Phase 6T, Phase 6U, or Phase 7A. Those branches lack the accepted Phase 7B implementation. Do not start from rejected Phase 6 pull request #261.

The exact handoff commit SHA is the tip of `cursor/phase-7c-handoff-2ae6` after this closeout is pushed. Confirm that tip contains `docs/assessment/PHASE_7C_HANDOFF.md` and `docs/assessment/phase-7b/fieldnote-blueprint/Fieldnote-blueprint.pdf`.

## Product strategy

Influzer is not merely an MCP directory or an AI-generated report service.

Influzer sells a `$49` personalized AI Business Blueprint that eliminates hours of customer research, vendor comparison, experimentation, prompt engineering, and implementation preparation.

The product must provide:

- Personalized business analysis.
- Prioritized AI opportunities.
- Researched technology recommendations.
- Existing software utilization.
- Vendor pricing, restrictions, and compatibility.
- Current-versus-target AI workflows.
- Financial business cases.
- Detailed implementation playbooks.
- Ready-to-use prompts, templates, and worksheets.
- A prioritized implementation roadmap.
- Evidence-backed reasoning.

Customers should receive useful answers without having to conduct dozens of separate conversations with an LLM.

The objective is not to maximize report length or evaluator scores. The objective is to deliver genuinely useful, trustworthy commercial advice.

Influzer does not sell a completed consulting engagement, live account configuration, a negotiated vendor contract, or guaranteed production implementation. `$49` is a firm product target. Willingness to pay is not validated. One-time payments are not MRR.

## Open pull request stack

Each pull request targets the branch below it. Integrate from the bottom only if the owner later authorizes a merge. None of these pull requests is merged. On 20 Dec 2026, GitHub reported every stack pull request as mergeable and clean, with Verify success.

| PR | Branch | Tip | Base | Verify | Notes |
| --- | --- | --- | --- | --- | --- |
| [#258](https://github.com/rmencke2/logo/pull/258) | `cursor/phase-5a-intelligence-34b4` | `d1f2788` | `main` | success | Intelligence store. Owner review missing. |
| [#259](https://github.com/rmencke2/logo/pull/259) | `cursor/phase-5b-deep-intelligence-34b4` | `e39ff17` | Phase 5A | success | Deep intelligence. Remaining claims not independently accepted. |
| [#260](https://github.com/rmencke2/logo/pull/260) | `cursor/phase-5c-adaptive-intelligence-34b4` | `8d1479d` | Phase 5B | success | Adaptive enrichment. `INTELLIGENCE_ON_DEMAND` is not enforced inside every request path. |
| [#261](https://github.com/rmencke2/logo/pull/261) | `cursor/phase-6-assessment-intelligence-34b4` | `a7763e3` | Phase 5C | success | Independent code review rejected. Do not merge this branch as-is. |
| [#262](https://github.com/rmencke2/logo/pull/262) | `cursor/phase-6r-quality-recovery-34b4` | `6e45b49` | Phase 6 | success | Quality recovery. Generated reports remain rejected. |
| [#263](https://github.com/rmencke2/logo/pull/263) | `cursor/phase-6r-senior-advisor-34b4` | `133f479` | Phase 6R | success | Senior-advisor architecture. Checkpoint D report rejected at 73/100. |
| [#264](https://github.com/rmencke2/logo/pull/264) | `cursor/phase-6s-handoff-34b4` | `0a8a97d` | Phase 6R senior advisor | success | Historical Phase 6S handoff. |
| [#266](https://github.com/rmencke2/logo/pull/266) | `cursor/phase-6s-playbook-2ae6` | `1e972b7` | Phase 6S handoff | success | Harbor reference playbook. |
| [#267](https://github.com/rmencke2/logo/pull/267) | `cursor/phase-6t-playbooks-2ae6` | `ad71b2d` | Phase 6S playbook | success | First automated Harbor playbook, later rejected at 67/100. |
| [#268](https://github.com/rmencke2/logo/pull/268) | `cursor/phase-6t1-commercial-reliability-2ae6` | `c28734c` | Phase 6T | success | Commercial decision reliability. Harbor packet 78/100. |
| [#270](https://github.com/rmencke2/logo/pull/270) | `cursor/phase-6t2-deliverable-completeness-2ae6` | `6e5a477` | Phase 6T.1 | success | Harbor automated playbook 84/100. |
| [#271](https://github.com/rmencke2/logo/pull/271) | `cursor/phase-6u-generalization-2ae6` | `da4754b` | Phase 6T.2 | success | Northline 80 and Fieldnote support 83 playbook scores. |
| [#272](https://github.com/rmencke2/logo/pull/272) | `cursor/phase-6u-acceptance-2ae6` | `20e699c` | Phase 6U | success | Phase 6U acceptance verification. |
| [#273](https://github.com/rmencke2/logo/pull/273) | `cursor/phase-7a-blueprint-2ae6` | `4847628` | Phase 6U acceptance | success | Fieldnote complete blueprint 80/100. Gate failed. |
| [#274](https://github.com/rmencke2/logo/pull/274) | `cursor/phase-7b-blueprint-2ae6` | `9af328c` | Phase 7A | success | Fieldnote complete blueprint 89/100. Numeric gate passed. Commercial release not approved. |

There is no pull request #265 and no pull request #269 in this assessment stack. Pull request #269 was a separate WebMCP change and is merged to `main`.

The Phase 7C handoff pull request, once opened, targets `cursor/phase-7b-blueprint-2ae6`. It contains documentation only.

### What is merged into `main`

`main` contains the earlier assessment stack through the premium pipeline, deterministic finance, workflow validation, and the golden Harbor pack. `main` has moved since the Phase 5A branch point. The extra `main` commits are catalog, news, and WebMCP refreshes, including merged pull request #269.

### What remains unmerged

All Phase 5A through Phase 7B intelligence, playbook, and blueprint work remains on the stacked branches above. `main` does not contain `data/intelligence/store.json`, `services/playbook/`, `services/blueprint/`, or `docs/assessment/PHASE_7B_RESULTS.md`.

### Recommended merge sequence

Do not merge without explicit owner approval. If the owner later authorizes consolidation:

1. Merge the Phase 7C handoff into `cursor/phase-7b-blueprint-2ae6`, or keep the handoff branch as the continuation tip.
2. Do not merge #261 as-is. Later stacked branches repaired some of those defects, but #261 itself was independently rejected.
3. Integrate from the bottom only after owner approval: #258, then #259, #260, then a repaired successor of #261 or the later stack that already contains those repairs, then #262 through #274, then the handoff.
4. Rebase or merge `main` catalog refreshes only after checking for conflicts. On 20 Dec 2026 the stack pull requests were reported mergeable, but `main` is not an ancestor of the Phase 7B tip.
5. Do not squash away historical rejected packets, review files, or frozen references.

Safest continuation for the next agent: start from the Phase 7C handoff tip. Do not wait for the stack to merge.

### Outstanding conflicts

On 20 Dec 2026, assessment-stack pull requests #258 through #264, #266 through #268, and #270 through #274 were mergeable with no reported conflicts. Unrelated open pull requests outside this stack, including #255, are conflicting and are not part of the assessment continuation path.

### Superseded or historical branches

These branches are historical. They are not the continuation tip:

- `cursor/phase-6t-commercial-review-0604`
- `cursor/phase-6u-fieldnote-review-pass3-65f0`
- `cursor/phase-6u-northline-review-pass3-6697`
- `cursor/phase-6s-handoff-34b4`
- Every Phase 5A through Phase 7A branch listed above

## Product evolution

1. MCP and WebMCP discovery directory.
2. Automated business assessment with a release gate.
3. Reusable vendor and business intelligence.
4. Adaptive, local-first, and on-demand enrichment.
5. Senior-advisor assessment. Experiment D scored 80/100 and was still not worth `$49`.
6. Single-opportunity playbooks. Harbor automated playbook reached 84/100. Northline reached 80/100. Fieldnote support reached 83/100. These are playbook scores.
7. Complete Fieldnote blueprint. Phase 7A scored 80/100 and failed the gate. Phase 7B scored 89/100 and passed the numeric gate. Commercial release is not approved.

## Architectural map

Distinguish implemented, proposed, and independently validated functionality.

Important design decisions:

- Playbook schema is `playbook-1`. Blueprint schema is `blueprint-1`. Commercial decision schema is `commercial-decision-1`.
- Downstream composition must not rewrite the canonical recommendation.
- Capacity is not cash. Recovery shares are conservative 25%, base 40%, optimistic 55%. Monthly capacity is weekly recoverable capacity × 52 / 12.
- Recommendation statuses are `verified_ready`, `promising_conditional`, `unsupported`, `confirmed_incompatible`, and `insufficient_evidence`.
- A retrieved official page is evidence. It is not customer-account proof.
- Documented restrictions are not overridden by positive capability evidence.
- Assessment research cache lives in `data/assessment-research-cache.json` and treats a fetched page as fresh for 30 days.
- Playbook research defaults to 20 official pages. Phase 7B sales-note generation fetched 21 pages, one over that declared ceiling.
- `node scripts/generate-blueprint.js` without `--out` writes to `docs/assessment/phase-7b/fieldnote-blueprint/`. Regression runs must pass `--out` to a temporary directory so the accepted packet is not overwritten.
- Spend fails closed unless `ASSESSMENT_ALLOW_MODEL_SPEND=1`. Intelligence flags default off.

| Component | State | Implementation | Inputs | Outputs | Tests | Known limitations |
| --- | --- | --- | --- | --- | --- | --- |
| Customer profile and questionnaire | Implemented | `services/assessmentEngine/fixtures.js`, `profile.js`, intake routes | Synthetic or customer profile | Normalized profile | `scripts/test-assessment-engine.js` | Unknown facts stay unknown. Do not rewrite fixtures to raise a score. |
| Opportunity discovery and prioritization | Implemented | `opportunities.js`, `services/blueprint/portfolio.js` | Profile, confirmed workflows | Ranked portfolio | blueprint and opportunity tests | Closed taxonomies previously blocked grounded discovery. Do not invent hours or rates. |
| Vendor intelligence and submission enrichment | Implemented, unmerged | `services/intelligence/queue.js`, `pipeline.js`, `mcpSubmissionService.js` | Catalog and submissions | Store records | intelligence foundation tests | Submission enqueue must not block acceptance. |
| Deterministic base intelligence | Implemented, unmerged | `extract.js`, `evidence.js`, `store.js`, `data/intelligence/store.json` | Official pages and catalog | Versioned claims | `scripts/test-intelligence-store.js` | A listing claim is not capability proof. |
| On-demand deep enrichment | Implemented, flags default off | `ondemand.js`, `deepExtract.js`, `jobs.js`, `budget.js` | Required capabilities | Deeper records | deep and adaptive tests | Hosted extraction needs spend authorization. Level 4 verification is not claimed. |
| Evidence validation and verification levels | Implemented | `evidence.js`, playbook `evidenceRefs.js`, evidence ledgers | Retrieved pages | Claim, URL, retrieval time, verification status | completeness and harness tests | Documentation is not customer-account proof. |
| Commercial pricing and compatibility | Implemented | `services/playbook/commercialPlans.js`, `compatibility.js` | Official pricing and restriction pages | Plan rows and constraints | `scripts/test-playbook-commercial.js` | Unknown price stays unknown. A promotional price is not the regular price. |
| Product and capability matching | Implemented | `services/intelligence/match.js`, `intelligenceIntegration.js` | Required capabilities and store claims | Match and gap records | matching and assessment-intelligence tests | A missing mandatory capability blocks an unconditional recommendation. |
| Commercial decision records | Implemented | `services/playbook/decisionRecord.js` | Evidence, constraints, comparisons | Canonical decision record | commercial and completeness tests | Downstream stages must not silently replace the decision. |
| Playbook generation | Implemented | `services/playbook/generate.js`, `advisor.js`, `scripts/generate-playbook.js` | Profile, opportunity, research | Playbook packet | playbook tests | Spend fails closed. Do not copy frozen reference reports into the generator. |
| Deterministic finance | Implemented | `services/assessmentEngine/finance.js`, `services/playbook/finance.js`, `services/blueprint/finance.js` | People, hours, rates | Labor, capacity scenarios, cash unknown | engine and blueprint tests | Capacity is not cash. Recovery shares are 25/40/55 planning assumptions. |
| Workflow generation and validation | Implemented | `workflowSemantics.js`, `quality.js`, playbook and blueprint renderers | Advisor graph | Validated graph and customer diagram | workflow and quality tests | Customer diagrams still lack directed yes/no branches. |
| Blueprint composition | Implemented | `services/blueprint/compose.js`, `portfolio.js`, `technology.js`, `roadmap.js` | Saved playbooks and profile | Canonical blueprint JSON | `scripts/test-blueprint.js` | Composition must preserve playbook comparison, setup, and toolkit content. |
| PDF, HTML, and toolkit rendering | Implemented | `services/blueprint/render.js`, `toolkit.js`, `services/playbook/render.js`, Chrome print | Canonical JSON | Markdown, HTML, PDF, toolkit, zip | blueprint tests and PDF inspection | PDF toolkit links become machine-local `file://` paths. Page numbers are missing. HTML/PDF omit some markdown detail. |
| Independent evaluation | Implemented as a process | `COMMERCIAL_RUBRIC.md`, `PLAYBOOK_QUALITY_STANDARD.md`, review files | Rendered packet | Independent score | Human or independent agent review | The author must not score the packet. A model score is not willingness to pay. |
| Cost accounting and spending controls | Implemented | manifests, cost ledgers, `ASSESSMENT_ALLOW_MODEL_SPEND` | Model usage | Cost, latency, request ids | spend-exit checks | A present API key does not authorize spend. |
| Commercial release controls | Implemented and blocked | `scripts/verify-assessment-release.js`, `COMMERCIAL_ASSESSMENTS`, `LIVE_BILLING` | Evaluation and review state | Exit 0 only when approved | release verification | Expected to remain blocked. Do not weaken the gate. |

Proposed, not implemented in this handoff:

- Phase 7C rendering repairs, stronger AI solution recommendations, adaptive clarification, Harbor and Northline complete blueprints, one unseen-business benchmark, and a controlled human-customer pilot.
- Commercially released `$49` customer reports.

Independently validated:

- Harbor automated playbook 84/100.
- Northline order-status playbook 80/100.
- Fieldnote support-drafts playbook 83/100.
- Fieldnote Phase 7A complete blueprint 80/100, gate failed.
- Fieldnote Phase 7B complete blueprint 89/100, numeric gate passed, commercial release not approved.

## Frozen benchmarks

Playbook scores and complete-assessment scores are not comparable. The complete-assessment gate is 85/100. Playbook scores use the five-dimension playbook standard.

| Benchmark | Score type | Score | Artifacts | Review |
| --- | --- | ---: | --- | --- |
| Harbor supplier-bill playbook | Playbook | 84 | `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/` | `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md` |
| Harbor frozen reference | Playbook evaluation target | 84 | `docs/assessment/reference/harbor-supplier-bill-v1/` and `docs/assessment/reference/harbor-supplier-bill-auto-v1/MANIFEST.json` | Frozen. Do not copy into the generator. |
| Northline order-status playbook | Playbook | 80 | `docs/assessment/phase-6u/northline-goods-order-status/` | `docs/assessment/PHASE_6U_NORTHLINE_COMMERCIAL_REVIEW_PASS3.md` |
| Fieldnote support-drafts playbook | Playbook | 83 | `docs/assessment/phase-6u/fieldnote-support-drafts/` | `docs/assessment/PHASE_6U_FIELDNOTE_COMMERCIAL_REVIEW_PASS3.md` |
| Fieldnote Phase 7A blueprint | Complete assessment | 80 | `docs/assessment/phase-7a/fieldnote-blueprint/` | `docs/assessment/PHASE_7A_COMMERCIAL_REVIEW.md` |
| Fieldnote Phase 7B blueprint | Complete assessment | 89 | `docs/assessment/phase-7b/fieldnote-blueprint/` | `docs/assessment/PHASE_7B_COMMERCIAL_REVIEW.md` |
| Fieldnote Phase 7B sales-note playbook | Playbook component | Not separately scored as the complete-assessment gate | `docs/assessment/phase-7b/fieldnote-sales-notes/` | Used by the 89/100 blueprint review |

Each accepted packet keeps canonical JSON, commercial decision record where applicable, evidence ledger, research archive where applicable, markdown, HTML, PDF, and toolkit.

Preserve evaluator prompts under `services/assessmentEngine/prompts/`. Preserve rubric weights, automatic-failure conditions, and dimension floors in `docs/assessment/COMMERCIAL_RUBRIC.md` and `docs/assessment/EVALUATION_RUBRIC.md`. Do not change them to make a packet pass.

Do not give future authoring models frozen reference reports as content to copy. The generator must not import `docs/assessment/golden/` or `docs/assessment/reference/`.

### Reproduce the accepted Fieldnote blueprint without unnecessary model calls

The accepted customer packet was assembled deterministically from saved playbooks. Do not regenerate it merely to inspect it.

```bash
node scripts/recompose-saved-playbook.js --profile fieldnote --opportunity support-drafts --from docs/assessment/phase-6u/fieldnote-support-drafts --out /tmp/fieldnote-support-recompose
node scripts/recompose-saved-playbook.js --profile fieldnote --opportunity sales-notes --from docs/assessment/phase-7b/fieldnote-sales-notes --out /tmp/fieldnote-sales-recompose
node scripts/generate-blueprint.js --out /tmp/fieldnote-7b-recompose
node scripts/recompose-playbook.js --from docs/assessment/phase-6t2/harbor-ledger-supplier-bills --out /tmp/harbor-recompose
```

These commands must not be pointed at the saved packet directories if the goal is only regression. Write to a temporary directory. `node scripts/generate-blueprint.js` without `--out` overwrites the accepted Phase 7B packet. Recomposition makes no model call. Recorded generation costs remain the historical charges.

A live playbook or blueprint assembly requires `ASSESSMENT_ALLOW_MODEL_SPEND=1`, a provider, a reasoning model, and a credential. Without that authorization the command exits 2 and makes no model call.

## Remaining Phase 7B deficiencies

Do not repair these during the handoff.

| Deficiency | Location | Repair class |
| --- | --- | --- |
| AI-assisted targets remain insufficiently specific. Copilot, Breeze Assistant, and HubSpot MCP stay off or conditional. No enabled drafting product is named. | `docs/assessment/phase-7b/fieldnote-blueprint/`, support and sales playbooks | Additional research and model reasoning, still without enabling unverified integrations |
| Conditional target recommendations must stay distinct from production authorization. | decision records, blueprint JSON `purchase_authorized: false` | Deterministic labeling and composition |
| Customer account plans, volumes, spend, and permissions remain unknown. | Fieldnote fixture and blueprint unknowns | Customer clarification. Do not invent the missing facts. |
| Current workflow descriptions are too limited. | blueprint workflows and playbook current-work statements | Research and clarification. Do not invent volumes. |
| Workflow diagrams lack directed decision branches. | `services/blueprint/render.js` | Deterministic rendering |
| HTML and PDF omit some markdown content, including setup substeps, add-on prices, opportunity write-ups, and security exception bullets. | `services/blueprint/render.js` | Deterministic rendering |
| Customer evidence needs substantive claim-linked excerpts. | blueprint evidence rendering and evidence ledgers | Deterministic composition from saved excerpts, plus research if excerpts are missing |
| PDF toolkit links use machine-local `file://` paths. | Chrome print path in `services/playbook/generate.js` `writePdf` | Deterministic PDF post-processing or print-path change |
| PDF page numbering is missing. | blueprint HTML print CSS and Chrome print | Deterministic rendering |
| Commercial release verification still fails. | `scripts/verify-assessment-release.js` | Expected. Do not alter release controls to make it pass. |

Also still open from the pass-2 review: held meeting-note prices are omitted from customer comparison tables; readiness dimension scores stay in JSON; the assembled packet records `model_called: false` and `degraded_fallback: true`.

## Approved Phase 7C direction

The next agent will focus on:

1. Common blueprint rendering and composition repairs.
2. Stronger AI solution recommendations.
3. Adaptive customer clarification.
4. Complete Harbor and Northline blueprint generation.
5. One previously unseen business benchmark.
6. Independent commercial evaluation.
7. Preparation for a controlled human-customer pilot.

Do not start this implementation in the handoff session.

## Lessons learned

- Higher model effort did not consistently improve output. Checkpoint D and later playbook repairs showed that more stages or more effort can add contradictions.
- Better official research materially improved assessment quality. Phase 4B, Phase 6T.2, and Phase 7B improved when official capability, restriction, and pricing pages were retrieved and cited.
- Closed opportunity taxonomies prevented grounded discovery. Opportunities must come from the customer's confirmed work, not from a fixed catalog of AI ideas.
- Excessive multi-stage authoring introduced inconsistencies. Later stages rewrote earlier decisions.
- Canonical decision records reduced contradictions. Downstream composition must preserve the decision record.
- Deterministic pricing and finance outperformed model recalculation. Labor, recovery shares, and capacity conversion stay in code.
- Documented restrictions must not be overridden by positive capability evidence. A product that can draft is not usable if the account cannot keep a human gate.
- Individual detailed playbooks produced better implementation guidance than broad report generation.
- Deterministic recomposition improved quality without additional model spend.
- Complete blueprint assembly must preserve valuable playbook content. Phase 7A dropped comparison tables and alternatives. Phase 7B restored them.
- Manual validation procedures are not substitutes for actual AI solutions. A dry run is a control, not the target workflow.
- Safety requirements are solution design constraints. They are not reasons to abandon solution discovery.
- CI success is not commercial acceptance.
- Independent model evaluation is not real customer willingness to pay.

Failed approaches to avoid repeating:

- Starting from `main` or from rejected PR #261.
- Regenerating complete assessments before a reference playbook existed.
- Treating a generic fallback playbook as implementation-ready.
- Inventing prices, hours, click paths, or account permissions.
- Enabling automatic sends, refunds, Fin, Copilot, Breeze, or MCP to make a recommendation look more specific.
- Copying the golden Harbor report or a frozen reference playbook into the generator.
- Optimizing only for five evaluation points while dropping customer content.
- Treating a playbook score as a complete-assessment score.

## Cost and operational knowledge

Model that performed well for playbooks and the Phase 7B sales-note packet: `gpt-6.2-sol`.

| Work | Cost | Latency | Notes |
| --- | ---: | ---: | --- |
| Phase 6T Harbor generation | `$0.3036` | `253615` ms | Later rejected at 67/100 |
| Phase 6T.1 Harbor generation | `$0.4748` | `258472` ms | Packet later recomposed |
| Phase 6T.2 Harbor recompose | `$0` | `1285` ms | No model call |
| Fieldnote support playbook generation | `$0.3273` | `205439` ms | Requests `req_c37926abe75a44ddb7605b4b956e5180`, `req_d37af65e87a14e02ab5731f2587fd6b8` |
| Northline repair call | `$0.1459` | not fully recorded | First Northline call cost was not recovered and was not invented |
| Phase 7A blueprint assembly | `$0.009` | `7152` ms | Request `req_6ad6d8a56ac047ba869ee1c8d38c5f03` |
| Phase 7B sales-note generation | `$0.372` | `231549` ms | Requests `req_f2ecca045771408e9410e16bacea23ee`, `req_ac38ca7023ae45fa96b48a55e4fd2cb0`. 21 pages fetched, one over the declared 20-page ceiling |
| Phase 7B blueprint assembly | `$0` | `34` ms | Deterministic. No model call |

Full attributable Fieldnote 7B cost is the saved support playbook `$0.3273` plus sales-note generation `$0.372`. Assembly-only cost is `$0`. Retrieval cost was `$0`.

Spending ceilings used in recent phases: playbook `$3`, blueprint assembly `$3`, Phase 7B combined `$6`. Default engine ceiling remains `$3` unless a command documents otherwise.

Deterministic operations that require no model call: finance, portfolio ranking, decision-record composition, playbook recompose, blueprint composition, rendering, toolkit zip, Harbor recompose, native verification, harness verification.

Model-dependent operations: playbook advisor and repair, live blueprint narrative assembly, hosted intelligence extraction, live premium assessment.

Resume and retry:

- Recompose a saved Harbor playbook with `node scripts/recompose-playbook.js`.
- Recompose a saved Northline or Fieldnote playbook with `node scripts/recompose-saved-playbook.js`.
- Recompose a blueprint with `node scripts/generate-blueprint.js`.
- Retry an assessment stage with `scripts/retry-assessment-stage.js` only when spend is authorized.

Known failure modes:

- Official pricing pages can return only a title. Label that retrieval incomplete. Do not invent the price.
- Guessed knowledge-base URLs can 404. Search for the working official page.
- Chrome PDF writes can return status 124 and still produce a usable file if the size is adequate. Inspect the PDF.
- `zip` may be unavailable. The blueprint writer falls back to Python `zipfile`.
- A client timeout can be unmetered because the provider may still bill it.
- QuickBooks Online documentation retrieval has been intermittent in earlier phases.

Required environment variables, without values:

- `ASSESSMENT_ALLOW_MODEL_SPEND`
- `ASSESSMENT_MODEL_PROVIDER`
- `ASSESSMENT_MODEL_API_KEY` or `OPENAI_API_KEY` or `XAI_API_KEY`
- `ASSESSMENT_MODEL_REASONING`
- `ASSESSMENT_MODEL_EVALUATION`
- `ASSESSMENT_MODEL_BASE_URL`
- `ASSESSMENT_MAX_TOKENS`
- `ASSESSMENT_TIMEOUT_MS`
- `ASSESSMENT_MAX_COST_USD`
- `ASSESSMENT_REASONING_EFFORT`
- `COMMERCIAL_ASSESSMENTS`
- `LIVE_BILLING`
- `INTELLIGENCE_ON_DEMAND`

Never print secret values. A present key does not authorize spend.

## Final verification

Verification for this handoff is recorded in `docs/assessment/PHASE_7C_HANDOFF_VERIFICATION.md`. Commercial release verification is expected to remain blocked.

## Stopping conditions

Stop after the handoff is complete. Do not deploy, activate billing, merge without owner approval, generate new customer reports, alter the `$49` price, weaken the quality gates, or begin Phase 7C implementation.
