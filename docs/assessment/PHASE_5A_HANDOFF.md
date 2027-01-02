# Phase 5A handoff — Influzer Intelligence Foundation

Read this file first. It describes the repository on 19 Dec 2026, Europe/Rome. Phase 5A implementation is recorded in `docs/assessment/PHASE_5A_RESULTS.md` and is waiting for owner review. This handoff does not authorize deployment, live billing, or a catalog-wide backfill. `origin/main` at `3e389a6` already contains the assessment stack, so later work should start from current `main` rather than the older branch tip named below.

A new agent should also read `AGENTS.md`, `docs/PRODUCT_SPEC.md`, `docs/ENGINEERING_HARNESS.md`, `docs/TASKS.yaml`, and `docs/PROJECT_STATUS.md` before editing.

## Where the work lives

| Item | Value |
|---|---|
| Assessment worktree used for this handoff | `/agent/repos/logo-phase3b` |
| Default branch checkout | `origin/main` was `2bda649` on 19 Dec 2026 and does not contain `services/assessmentEngine/premium.js` |
| Current branch | `cursor/intelligence-experiment-aee2` |
| Phase 4B code commit | `5b7a15cdb6368d979409b9a1e767d07cd5bf87b3` |
| Open pull request | https://github.com/rmencke2/logo/pull/254 |
| Pull request base | `cursor/commercial-advisory-aee2` |
| Recommended base for Phase 5A | Fetch `cursor/intelligence-experiment-aee2` and start from the branch tip. That tip includes this handoff on top of `5b7a15c`. |
| CI on `5b7a15c` | Verify succeeded. Merge state was clean against PR #250. |

Do not start Phase 5A from `main`. `main` does not contain the premium assessment engine.

Branch names created by a cloud agent must match `cursor/<descriptive-name>-aee2`.

## Pull request stack

These assessment pull requests were open on 19 Dec 2026. Each one targets the branch below it. Integrate from the top of this stack. Do not merge them unless the owner asks.

| PR | Branch | Base | What it holds |
|---|---|---|---|
| [#254](https://github.com/rmencke2/logo/pull/254) | `cursor/intelligence-experiment-aee2` | `cursor/commercial-advisory-aee2` | Phase 4B experiment, fixture injection, help-article evidence rule |
| [#250](https://github.com/rmencke2/logo/pull/250) | `cursor/commercial-advisory-aee2` | `cursor/pipeline-reliability-aee2` | Phase 4A advisory layer. Scored Harbor report stayed rejected at 67 |
| [#249](https://github.com/rmencke2/logo/pull/249) | `cursor/pipeline-reliability-aee2` | `cursor/opportunity-research-aee2` | Phase 3E workflow validation and research reliability |
| [#247](https://github.com/rmencke2/logo/pull/247) | `cursor/opportunity-research-aee2` | `cursor/commercial-intelligence-aee2` | Phase 3D opportunity validation |
| [#245](https://github.com/rmencke2/logo/pull/245) | `cursor/commercial-intelligence-aee2` | `cursor/live-harbor-assessment-aee2` | Phase 3C commercial intelligence. Harbor scored 72 |
| [#242](https://github.com/rmencke2/logo/pull/242) | `cursor/live-harbor-assessment-aee2` | `cursor/live-assessment-validation-4211` | Phase 3B first live Harbor assessment. Scored 69 |
| [#240](https://github.com/rmencke2/logo/pull/240) | `cursor/live-assessment-validation-4211` | `cursor/assessment-model-pipeline-4211` | Live assessment gate |
| [#239](https://github.com/rmencke2/logo/pull/239) | `cursor/assessment-model-pipeline-4211` | `cursor/assessment-harness-4211` | Model assessment pipeline |
| [#238](https://github.com/rmencke2/logo/pull/238) | `cursor/assessment-harness-4211` | `cursor/assessment-quality-gates-4211` | Assessment harness |
| [#237](https://github.com/rmencke2/logo/pull/237) | `cursor/assessment-quality-gates-4211` | `cursor/assessment-engine-v2-4211` | Quality gates. V2 draft rejected |
| [#235](https://github.com/rmencke2/logo/pull/235) | `cursor/assessment-engine-v2-4211` | `cursor/ai-business-assessment-4211` | V2 engine and three samples |
| [#234](https://github.com/rmencke2/logo/pull/234) | `cursor/ai-business-assessment-4211` | `main` | $49 assessment definition and sample review |

Separate open work, not part of this stack: #251, #252, and #255 change MCP listing sanitization and submission. Do not mix those branches into Phase 5A.

## Current architecture

The product is an Express monolith. `server.js` serves the logo tools and the MCP/WebMCP directory. Directory records are JSON. Accounts are SQLite.

Implemented assessment path:

- Deterministic intake, labor math, and catalog lookup live in `services/assessmentEngine/`.
- Premium generation is `runPremiumAssessment` in `services/assessmentEngine/premium.js`.
- Stage order is business analysis, opportunity discovery, external research, research synthesis, canonical recommendation, advisory review, workflow architecture, implementation roadmap, up to two repairs, report authoring, and evaluation.
- Finance stays in `services/assessmentEngine/finance.js`. The model does not set the labor totals. Unknown price is not treated as zero. Capacity is not cash.
- `reconcileRecommendation` in `services/assessmentEngine/recommendation.js` writes the canonical path. A pricing page, a blog, a sign-in page, and a dictionary page are not capability evidence.
- Vendor help hosts may publish capability pages under `/articles/`. The same path on other hosts is still treated as a roundup.
- Live research is `services/assessmentEngine/vendorResearch.js`. It uses SSRF checks, a page cap, and a cache. Search tries DuckDuckGo HTML, then DuckDuckGo lite, then unkeyed Bing cites.
- `options.researchFixture` can inject a seeded research fixture. The default live path still searches the web.
- Commercial SQLite tables in `scripts/migrations/001_commercial_slice.sql` exist and stay behind `COMMERCIAL_ASSESSMENTS`, which defaults off.
- `LIVE_BILLING` defaults off.

Proposed, not implemented:

- Asynchronous enrichment of vendor and MCP submissions.
- Versioned intelligence records with extraction method, verification method, plan, version, and expiry.
- Assessment lookup of stored intelligence before external search.
- A review queue for conflicting or stale claims.
- A bounded backfill of existing listings.

Details of the catalog review are in `docs/assessment/VENDOR_INTELLIGENCE_REVIEW.md`.

## Implemented versus proposed

Implemented and verified on this branch:

- Native checks in `bash scripts/verify-native.sh`.
- Assessment harness in `node scripts/verify-assessment-harness.js`.
- Fixture validation in `node scripts/test-intelligence-experiment.js`.
- Help-article recommendation regression in `node scripts/test-recommendation-consistency.js`.
- Seeded Harbor research fixture at `docs/assessment/fixtures/harbor-verified-research.json`.
- Experiment runner `scripts/run-intelligence-experiment.js`.
- Live generation command `scripts/run-live-assessment.js`, which refuses to call a model unless provider, spend flag, and both model ids are set.

Not implemented:

- Submission enrichment.
- A reusable vendor-intelligence store.
- Capability matching against stored intelligence.
- Northline Goods or Fieldnote live assessments in this phase.
- A publishable Harbor report.

## Assessment quality progression

Engine rubric, `independent` false. The release gate is 85/100, and each dimension must reach 70 percent of its maximum. Weights are business 15, commercial 15, financial 15, workflow 15, technology 10, roadmap 10, evidence 10, presentation 5, risk 5.

| Report | Score | Status |
|---|---:|---|
| Phase 3B live baseline | 69 | Rejected |
| Phase 3C | 72 | Rejected. Highest score before Phase 4B |
| Phase 3E fresh run | 69 | Rejected |
| Phase 4A author resume | 67 | Rejected. No critical findings. Evidence 3 |
| Phase 4B experiment B, verified fixture | 77 | Rejected. Evidence 7, commercial 9, presentation 3 |
| Phase 4B experiment C, higher effort on three stages | 73 | Rejected |
| Phase 4B experiment D, after the help-article fix | not scored | Blocked by workflow validation |

No Harbor report has met the 85 gate. A buyer-value claim is not supported. The golden Harbor PDF is a quality reference. It is not generator output, and its prices must not be copied into production.

## Controlled experiment

Recorded in `docs/assessment/PHASE_4B_INTELLIGENCE_EXPERIMENT.md`.

- A reused the 67-point low-quality research snapshot.
- B injected the verified fixture and kept current medium effort. Score 77. Cost $1.0363. Latency 245549 ms.
- C used the same fixture and requested high effort for opportunity discovery, research synthesis, and advisory review. Score 73. Cost $0.8611. Latency 231517 ms.
- D reran the fixture after help-center `/articles/` URLs were allowed as evidence. It selected AutoEntry, then failed validation. The saved graph labels the bookkeeper approval as a `decision` node. It does not assign an `approval` role. The summary says `supplier-bills performs a consequential action without an approval`. The same artifact also records the blocker `The fetched page describes a developer install, and this team has no engineer.` Cost $1.0037. Latency 251036 ms. Two repairs ran. The report was not scored.

Conclusion: weak research was the main cause of the 67 score. Higher effort on those three stages did not beat the fixture run. Remaining limits are missing QuickBooks Online evidence, recommendation rules, workflow validation, commercial comparison, and presentation. The C manifest labeled every stage `medium` because recording used the model default. Later runs record the requested stage effort. C was not rerun only to rewrite that label.

## Research retrieval lessons

- The 67-point report cited `dictionary.cambridge.org`, a QuickBooks sign-in redirect, and third-party explainers. Those pages are not official product documentation.
- QuickBooks Online hosts timed out repeatedly from this environment. The help center loaded once and later timed out again. The fixture build recorded timeouts for help, pricing, and manage-bills URLs.
- `https://developer.intuit.com/app/developer/qbo/docs/api/accounting/all-entities/bill` returned HTTP 200 and a script shell, `Compiling and pre-filling your Intuit info...`. That response is not bill-entry evidence.
- Do not fill a timeout with golden-assessment text.
- Dext `https://dext.com/us/business` returned 404. Business pricing and partner pricing returned 200. The partner page stated a per-client price and a 10-client minimum. The per-client dollar amount was not in the HTML.
- AutoEntry pricing published US Dollar Bronze at `$ 13 per month`, excluding VAT, with 50 credits. The page also showed `Targeted country: Global`. US firm applicability stays unresolved.
- Dext business pricing published `$ 25.21` per month, 250 documents, and 5 users. That page is labeled for businesses. Firm applicability stays unresolved.
- Bing cites can be hosts rather than pricing paths. Sign-in hosts and dictionary hosts must stay out of capability evidence.
- A fetched page is not a completed research result. A published price is not a customer contract.

## Catalog and submissions

Implemented:

- Public catalog: `data/mcp-servers.json` has 100 listings, 62 with `docs_url`. `data/mcp-business-top100.json` has 100 items. The larger generated directory is `data/servers-generated.json`.
- Assessment catalog reads go through `services/assessmentEngine/catalog.js`.
- `services/mcpSubmissionService.js` accepts a submission when a URL parses as `http` or `https`. It writes a JSON file. It does not fetch documentation or start enrichment.
- `services/assessmentEngine/data/evidence-claims.json` stores a small set of dated claims. `taxonomy.json` maps a few workflows to industries and systems.
- Per-assessment page records from `vendorIntelligence.js` are not a reusable catalog.

The commercial evidence table stores source URL, observation time, source type, confidence, and excerpt hash. It does not store extraction method, verification method, plan, version, or refresh expiry.

## Model configuration

Live runs used:

- `ASSESSMENT_MODEL_PROVIDER=openai`
- `ASSESSMENT_ALLOW_MODEL_SPEND=1`
- `ASSESSMENT_MODEL_REASONING=gpt-6.3-astra`
- `ASSESSMENT_MODEL_EVALUATION=gpt-6.2-sol`
- Reasoning effort `medium`, unless a stage override is set

Advisory review and the evaluator use the evaluation model. That does not make the evaluation independent. `interpretEvaluation` keeps `independent` false.

`loadStagePrompt` uses `v2` when that file exists, otherwise `v1`. Experiment B executed:

- v1: business analysis, advisory review, repair, independent evaluator
- v2: opportunity discovery, research synthesis, workflow architecture, implementation roadmap, report author

`loadRegistry()` still lists v1 for every stage. Trust the stage records in the manifest, not that summary list.

The live command raises generation output budget to 25,000 tokens, evaluator budget to 12,000, and the client timeout to 180 seconds. The live cost ceiling is $25 when `ASSESSMENT_MAX_COST_USD` is unset. The engine default ceiling is $3.

Optional stage overrides on the live command: `ASSESSMENT_EFFORT_DISCOVERY`, `ASSESSMENT_EFFORT_SYNTHESIS`, `ASSESSMENT_EFFORT_ADVISORY`, `ASSESSMENT_EFFORT_AUTHOR`.

Never print `ASSESSMENT_MODEL_API_KEY`, `OPENAI_API_KEY`, or `XAI_API_KEY`.

## Fixtures and golden assessments

| Path | Role |
|---|---|
| `services/assessmentEngine/fixtures.js` | Synthetic Harbor Ledger, Northline Goods, and Fieldnote profiles |
| `docs/assessment/fixtures/harbor-verified-research.json` | Seeded research fixture. 11 pages. `preferred_product` is null. Not production intelligence |
| `docs/assessment/golden/` | Harbor golden PDF, JSON, and starter checker. The generator must not import this directory |
| `docs/assessments/internal-qa/live/harbor-ledger-resumed.pdf` | Rejected 67-point Harbor PDF |
| `docs/assessments/internal-qa/live/experiment/harbor-ledger-b.pdf` | Rejected 77-point fixture report |
| `docs/assessments/internal-qa/live/prior-4a-second/harbor-ledger.json` | Low-quality research snapshot used as experiment A |
| `docs/assessments/samples/` and `docs/assessments/v2/` | Earlier sample reports. Not a release |

Harbor profile facts used by the engine: 15 people, US, technical capability none, budget $200 per month, stack QuickBooks Online, Gmail, and Google Drive, one bookkeeper at 6 hours a week and $45 an hour, about 80 bills a month. Forbidden actions are automatic ledger posting, automatic sending, and automatic refunds. Weekly labor is $270. Base annual capacity is $5,616. Base monthly capacity is $468.

## Commands verified for this handoff

Run these from the assessment worktree.

```bash
bash scripts/verify-native.sh
node scripts/verify-assessment-harness.js
node scripts/test-intelligence-experiment.js
node scripts/test-recommendation-consistency.js
node scripts/retry-assessment-stage.js --stage workflow-architecture --snapshot docs/assessments/internal-qa/live/harbor-ledger.json --dry-run
node scripts/run-intelligence-experiment.js
node scripts/verify-assessment-release.js
ASSESSMENT_ALLOW_MODEL_SPEND=0 node scripts/run-live-assessment.js
```

Results on 19 Dec 2026:

- `bash scripts/verify-native.sh` exited 0 and printed `verify-native ok`.
- `node scripts/verify-assessment-harness.js` exited 0.
- `node scripts/test-intelligence-experiment.js` printed `intelligence experiment fixture ok`.
- The resume dry run exited 0 and made no model call.
- `node scripts/run-intelligence-experiment.js` with no arm exited 2.
- `node scripts/verify-assessment-release.js` exited 1. Blockers included `model_evaluation_unconfigured`, `not_publishable`, and `independent_review_missing`.
- `scripts/run-live-assessment.js` exited 2 when the provider, spend flag, and model ids were unset. No model call was made.

`npm test` runs `scripts/verify.sh`, which runs `scripts/verify-native.sh`. `npm run lint:js` is broken and is not a gate.

These commands exist and spend money or use the network. Do not run them unless the task requires it and spend is approved:

```bash
ASSESSMENT_MODEL_PROVIDER=openai ASSESSMENT_ALLOW_MODEL_SPEND=1 ASSESSMENT_MODEL_REASONING=gpt-6.3-astra ASSESSMENT_MODEL_EVALUATION=gpt-6.2-sol node scripts/run-live-assessment.js
ASSESSMENT_MODEL_PROVIDER=openai ASSESSMENT_ALLOW_MODEL_SPEND=1 ASSESSMENT_MODEL_REASONING=gpt-6.3-astra ASSESSMENT_MODEL_EVALUATION=gpt-6.2-sol node scripts/run-intelligence-experiment.js --arm b
node scripts/build-harbor-research-fixture.js
node scripts/search-provider-benchmark.js
node scripts/compare-stage-effort.js
```

`node scripts/compare-stage-effort.js` exits 2 and prints `Refusing the comparison without ASSESSMENT_ALLOW_MODEL_SPEND=1` when spend is off.

`scripts/run-live-assessment.js` generates Harbor Ledger, then Northline Goods and Fieldnote if the cost ceiling allows. Do not run that full command while Harbor is below the gate. Northline and Fieldnote stay on hold until the owner accepts a Harbor report.

`scripts/verify-native.sh` and `scripts/verify-assessment-harness.js` rewrite `docs/assessments/internal-qa/harbor-mock.pdf` and `harbor-mock-manifest.json`. Restore those files if the task did not intend to change them. Do not commit `node_modules`.

## Known defects and limitations

- No live Harbor report has passed 85.
- QuickBooks Online official pages are intermittently unreachable, so native capability and price stay unknown.
- Live search can still return dictionary, sign-in, or third-party pages. The 67-point control shows that failure.
- Opportunity discovery runs before external research. Better research does not by itself change the discovered opportunities.
- When retained-software evidence is missing, the recommendation rule can select a specialist from a fetched specialist page. The golden reference prefers a native QuickBooks pilot first. That comparison cannot be made until an official QuickBooks capability page is retrieved.
- Experiment D labeled approval as a decision node and never assigned an approval role. Validation failed with `supplier-bills performs a consequential action without an approval`. The same run also recorded a developer-install blocker for a team with no engineer. Do not weaken the validator to accept that graph.
- Presentation remains a long fact, assumption, and missing-field list.
- `loadRegistry()` reports v1 even when a stage runs v2.
- Chrome headless PDF printing can write the file and then hang. Stop only the specific process id.
- Independent review has not been available. Human review is required.
- `docs/CURRENT_STATE.md` is the 16 Dec 2026 audit. Use this handoff for the assessment state after that date.

## Outstanding decisions

These are open. They are not decided by this handoff.

- Whether Phase 5A stores intelligence in the existing commercial SQLite tables, in versioned JSON, or in both.
- Whether a QuickBooks retrieval failure stays an explicit unknown, or whether a later official fetch is retried under a longer bound.
- Whether assessment research must query stored intelligence before any external search.
- Whether a specialist may be recommended when the retained ledger's native capability is unknown.
- When Northline Goods and Fieldnote may be generated.
- Whether the owner wants the assessment stack merged, and in what order.

A dedicated graph database is not justified by the current requirement. Prefer the existing SQLite and JSON stack.

## Phase 5A objectives

Phase 5A is the intelligence foundation. It is proposed work.

1. Review the current schema and submission pipeline again before editing. Start from `docs/assessment/VENDOR_INTELLIGENCE_REVIEW.md`.
2. Extend existing entities. Do not create a second catalog.
3. Define versioned intelligence records for vendors, products, MCP servers, documentation sources, evidence, pricing, capabilities, and verification status.
4. Keep source URL, excerpt or evidence, retrieval time, extraction method, verification method, product, plan, version, confidence, and refresh requirement on every substantive claim.
5. Distinguish vendor-declared, documentation-supported, technically observed, functionally tested, and unverified claims. A submission is not independent verification.
6. Add an asynchronous enrichment path that validates URLs, fetches permitted documentation within bounds, and saves records. A submission must still succeed when enrichment fields are unavailable.
7. Treat documentation as untrusted. Reuse SSRF checks. Do not execute submitted MCP code. Do not invoke consequential tools during enrichment.
8. Make assessment research able to read stored verified intelligence before external search, matching on business capability and respecting budget, region, current stack, complexity, security, and technical skill.
9. Keep canonical recommendations and deterministic finance unchanged unless a failing test shows a defect.
10. If a backfill is justified, limit the first sample to 20 to 30 listings and measure retrieval, extraction, pricing completeness, evidence coverage, cost, time, and reviewed accuracy. Do not start an unrestricted backfill.

## Phase 5A acceptance criteria

- Existing public URLs, MCP contracts, finance calculations, rubric weights, and the 85 gate are unchanged.
- A claim without a source URL, retrieval time, and verification status cannot be stored as verified.
- A vendor submission remains vendor-declared until a separate check supports it.
- Enrichment failure does not reject an otherwise valid submission.
- Unsafe URLs, private hosts, and non-https fetches are rejected before retrieval.
- Tests cover claim provenance, submission non-blocking, SSRF rejection, and assessment lookup of a stored fixture.
- `bash scripts/verify-native.sh` passes.
- No production deploy, no live billing, no unrestricted backfill, and no fabricated vendor facts.
- Documentation states what was implemented and what remains proposed.
- Human review is requested. Do not mark the phase done without it.

## Do not rebuild

- Do not replace Express, SQLite, or the JSON catalogs.
- Do not rewrite the premium pipeline, the finance module, or the evaluator weights.
- Do not copy the golden Harbor report, its prices, or its vendor choices into production code.
- Do not weaken workflow validation, SSRF checks, or the release gate to raise a score.
- Do not treat a search snippet, a submission, or a pricing page as verified capability evidence.
- Do not execute untrusted MCP server code.
- Do not deploy, enable `LIVE_BILLING`, or start a catalog-wide backfill.
- Do not regenerate Northline Goods or Fieldnote until Harbor is acceptable and the owner agrees.
- Do not start Phase 5A by redesigning the database before reading the experiment record.

## First actions for the next agent

1. Fetch `cursor/intelligence-experiment-aee2` and confirm the commit.
2. Read this handoff, the Phase 4B experiment record, and the vendor intelligence review.
3. Run `bash scripts/verify-native.sh` and record the result.
4. Write a short plan for the smallest intelligence slice. Do not implement until that plan names the store, the claim fields, and the tests.
5. Keep billing off and do not deploy.
