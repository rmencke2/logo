# Phase 6R Checkpoint C — Harbor comparison

Date: 19 Dec 2026, Europe/Rome. Status: comparison complete. Stopped for owner review.

Checkpoint B passed independent code review of `256412e` and CI. Checkpoint C then ran two controlled Harbor Ledger experiments on the repaired code. Northline Goods and Fieldnote were not regenerated. Nothing was deployed. Billing stayed off. The 85/100 gate is unchanged.

A model score is not willingness to pay. Successful CI is not product validation. No assessment is released. Owner acceptance is not claimed.

## What was held constant

- Customer profile: Harbor Ledger synthetic fixture. Facts were not rewritten.
- Evidence: `docs/assessment/fixtures/harbor-verified-research.json`, the same frozen Phase 4B fixture used by the 77-point Harbor report.
- Finance: deterministic labor math. `$270` weekly and `$468` base monthly capacity.
- Rubric: existing engine score. Weights were not modified.
- Commercial requirements: human posting, no engineer, `$200` monthly budget, 30-day horizon, no automatic post, send, or refund.
- Budget: declared in `docs/assessment/PHASE_6R_EXPERIMENT_BUDGET.md` before live calls. C `$3`, D `$3`, combined `$6`.

Experiments A and B reused existing scored artifacts and made no new model call.

## Results

| Arm | Architecture | Score | Cost | Latency | PDF | Outcome |
|---|---|---:|---:|---:|---:|---|
| A | Phase 4B pipeline on the frozen fixture | 77 | `$1.0363` | 245549 ms | 16 pages | Rejected. Previous best. |
| B | Phase 6 pipeline on live research | 66 | `$0.5954` | 306778 ms | 34 pages | Rejected. |
| C | Repaired current pipeline on the frozen fixture | 66 | `$0.2633` | 124797 ms | 26 pages | Rejected. Critical finding. |
| D | Senior-advisor architecture on the same fixture | 80 | `$0.1835` | 137840 ms | 4 pages | Rejected. Below 85. |

Repaired C and D together cost `$0.4468`, under the `$6` ceiling. Earlier pre-repair C and D attempts cost `$0.2806` and `$0.1629`. Combined Phase 6R live spend is `$0.8903`. Those earlier attempts are not this comparison.

Model: `gpt-6.2-sol` for reasoning and evaluation. D requested high reasoning effort for the advisor call.

### Dimensions

| Dimension | A 77 | B 66 | C 66 | D 80 |
|---|---:|---:|---:|---:|
| Business /15 | 13 | 12 | 13 | 14 |
| Commercial /15 | 9 | 8 | 8 | 11 |
| Financial /15 | 11 | 10 | 11 | 12 |
| Workflow /15 | 14 | 12 | 12 | 12 |
| Technology /10 | 7 | 7 | 7 | 7 |
| Roadmap /10 | 9 | 7 | 6 | 8 |
| Evidence /10 | 7 | 4 | 4 | 7 |
| Presentation /5 | 3 | 2 | 1 | 5 |
| Risk /5 | 4 | 4 | 4 | 4 |

A failed commercial and presentation. B failed commercial, financial, evidence, and presentation. C failed commercial, roadmap, evidence, and presentation, and recorded a critical conflict. D’s only recorded model failure is `total 80 is below 85`.

## Validation failures

### C

- Critical: the executive overview says do not configure software; the duplicate supplier-bill item `proposed-prepare-supplier-bill-drafts-for-bookkeeper-revi` stores `configure_existing` and prints “configure the current software.”
- Quality: `unconfirmed_as_fact` twice, on `proposed-draft-recurring-client-emails-without-sending-th` and `proposed-test-a-monthly-close-checklist-and-reviewer-sign`.
- Confirmed supplier-bills path is `conditional_verify`, with gaps `extract_document_data` and `create_unpaid_supplier_bill`.
- Manifest dropped AutoEntry and Dext because the fixture pages do not establish unpaid-bill creation with posting left to the bookkeeper.
- No specialist selected. Repairs: 0.

### D

- After the advisor graph failed workflow validation, a deterministic safety structure was attached. Remaining `validation_failures`: empty.
- Canonical recommendations still store `conditional_verify` and “No official page shows a specialist product performing this workflow,” while the PDF recommends an AutoEntry demo first and Dext second.
- Renderer banner: “Not a live model assessment,” although the manifest records live advisor, repair, and evaluator calls.
- Commercial-figures table prints Unknown for gross monthly productivity. Finance JSON stores `$468` for the base supplier-bill scenario.
- One repair call. PDF is 4 pages and prints raw markdown.

## Independent commercial review

Full record: `docs/assessment/PHASE_6R_COMMERCIAL_REVIEW.md`. The reviewer did not generate the reports.

| Report | Worth $49? |
|---|---|
| A, 77 | No |
| B, 66 | No |
| C, 66 | No |
| D, 80 | No |

Buyer ranking on usefulness, not model score: D, then A, then C, then B.

D is the strongest report for owner review. It is still rejected internal QA. 80 is not release approval.

## Which architectural decisions contribute to commercial quality

- **Official fixture pages.** A, C, and D could cite AutoEntry, Dext, Gmail, and Drive excerpts. B’s live research produced unrelated hosts. Evidence quality still decides whether a buyer sees a real product.
- **One senior-advisor authoring pass.** D was allowed to write a single customer decision: classify the sample, time the bill process, request an AutoEntry demo, treat Dext as second, do not buy yet. That is why D’s PDF is more useful than C’s 26-page packet.
- **Hypothesis labels and official-host filtering.** C and D no longer print WinRAR, CNN, or Yahoo. Discovered email and filing work is labeled. That removes a Phase 6 trust failure.
- **Human approval and no-engineer constraints.** All four reports keep posting with a person at the narrative level.
- **Deterministic finance.** `$270` and `$468` remain reproducible when the renderer uses the finance module.

## Which architectural decisions constrain commercial quality

- **Match constraints that refuse a specialist unless unpaid-bill creation is fully verified.** C had the same AutoEntry and Dext pages as A and D, then told the owner that no official specialist page existed. The Checkpoint B repair stopped the confirmed bill item from saying “configure current software.” It also left C with no product comparison.
- **Multi-stage composition.** C still invents a duplicate bill-draft opportunity, leaks `configure_existing` on that duplicate, repeats capability-gap sentences, and dumps MCP catalog sources. Presentation scored 1/5.
- **Canonical rewrite after advisor authorship.** D’s PDF and recommendations JSON disagree. A buyer packet that recommends AutoEntry while the stored path says no specialist page exists is not releasable.
- **Renderer and workflow fallback on D.** The live run is labeled as not live. Markdown is printed raw. Workflow diagrams are missing. The figures table drops `$468`. The safety graph keeps an invariant and removes the operating diagram A provided.
- **Fixture gap.** No QuickBooks Online capability page is in the frozen fixture. None of the four reports can compare native capture with AutoEntry or Dext.

## What this comparison does not authorize

- No Northline or Fieldnote regeneration.
- No customer release, deploy, or live billing.
- No weakening of the 85/100 gate.
- No merge of PR #261 or PR #262.
- Checkpoint D, including the architecture recommendation and strongest-assessment selection, waits for owner review of this comparison.

## Artifacts

- C: `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-c.pdf` and matching JSON, evaluation, recommendations, and manifest.
- D: `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d.pdf` and matching JSON, evaluation, recommendations, and manifest.
- A: `docs/assessments/internal-qa/live/experiment/harbor-ledger-b.pdf`
- B: `docs/assessments/internal-qa/live/phase-6/harbor-ledger.pdf`

`node scripts/verify-assessment-release.js` still exits 1. The 85/100 gate is unchanged.
