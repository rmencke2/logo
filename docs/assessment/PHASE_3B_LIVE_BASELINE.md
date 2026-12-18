# Phase 3B live baseline

Date: 18 Dec 2026, 21:01 Europe/Rome. This is the first Harbor Ledger assessment produced by a live model. It is rejected internal QA. It is not publishable, and live billing stays off.

Commit `e70debd` on `cursor/live-harbor-assessment-aee2`, built on PR #240 at `0d6bd81`.

## Preflight

`ASSESSMENT_MODEL_API_KEY` was present and was not printed. `GET /v1/models` returned `gpt-6.3-astra` and `gpt-6.2-sol`.

The previous client sent `max_tokens` and `temperature: 0`. Both models reject those fields. Chat completions accepts `max_completion_tokens`, `response_format` `json_object`, strict `json_schema`, and `reasoning_effort`. The live run kept `json_object` and set `reasoning_effort` to `medium`.

`max_completion_tokens` counts reasoning tokens and visible output together. The old 16,000 floor would have been legal only after the parameter rename. OpenAI's starting buffer is 25,000, so generation stages used 25,000 and the evaluator used 12,000. The 180-second timeout is the client abort for one attempt, with up to three attempts. Neither cap bound this run: the largest stage wrote 1,686 completion tokens, and the slowest stage returned in 31.5 seconds. Every stage succeeded on the first attempt.

The $25 ceiling stayed in place and was checked before each stage. Spend stopped at $0.3305.

## Cost

List prices, not an invoice. Short context. Astra is $8 input, $0.40 cached read, $10 for a 30-minute cache write, and $40 output per million tokens. Sol is $2, $0.10, $2.50, and $10. Reasoning tokens are inside the output count. There were no cache reads. Cache writes are charged instead of the ordinary input rate.

| Stage | Model | Request | In | Write | Out | Reasoning | USD | ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| business-analysis | gpt-6.3-astra | `req_93f13732a5a64ed69c0bdadd6d1a94fa` | 834 | 0 | 540 | 0 | 0.0283 | 6662 |
| research-synthesis | gpt-6.3-astra | `req_637a013671a44a44855615ce492958ab` | 809 | 0 | 886 | 0 | 0.0419 | 18923 |
| opportunity-discovery | gpt-6.3-astra | `req_59e3493387ac4a19959e6740dc7636a8` | 812 | 0 | 738 | 0 | 0.0360 | 9391 |
| workflow-architecture | gpt-6.3-astra | `req_6c9cfb07d5c54186933968a890adaef2` | 975 | 0 | 1686 | 0 | 0.0752 | 31464 |
| implementation-roadmap | gpt-6.3-astra | `req_c429417eb37e43ad8b0dc2e9f250c0e6` | 806 | 0 | 841 | 0 | 0.0401 | 16503 |
| report-author | gpt-6.3-astra | `req_d0d2873d5d4e474aaee72e067ead8d50` | 2560 | 2557 | 1419 | 0 | 0.0824 | 19273 |
| independent-evaluator | gpt-6.2-sol | `req_7ce16a2085244c3a83365530b77fdb23` | 7346 | 7343 | 819 | 59 | 0.0266 | 13171 |

Prompt versions are all `v1`. Total input 14,142, output 6,929, reasoning 59, estimated cost $0.3305, wall time 116.5 seconds. Astra used no reasoning tokens at `medium`. The token budget did not starve this run. The model chose not to spend reasoning on these JSON tasks.

## Result

Harbor passed the structural gate with no repair. The markdown is 3,350 words. The evaluator returned 69, with no critical finding, and `independent` stays false because the model cannot certify itself. The first PDF render drew the logo at full page size. The committed PDF was reprinted from the same JSON with the logo constrained to the header. That reprint did not call the model. It is 25 A4 pages.

| Dimension | Score | Gate |
| --- | ---: | --- |
| Business | 14 / 15 | pass |
| Commercial | 7 / 15 | fail |
| Financial | 10 / 15 | fail |
| Workflow | 13 / 15 | pass |
| Technology | 5 / 10 | fail |
| Roadmap | 8 / 10 | pass |
| Evidence | 5 / 10 | fail |
| Presentation | 3 / 5 | fail |
| Risk | 4 / 5 | pass |
| Total | 69 | fail, below 85 |

Northline Goods and Fieldnote were not generated. The continuation rule requires a publishable Harbor report, an evaluator pass, and 3,000 words. The word floor was met. The evaluator was not.

## Artifacts

All of these are labeled rejected internal QA:

- `docs/assessments/internal-qa/live/harbor-ledger.pdf`
- `docs/assessments/internal-qa/live/harbor-ledger.html`
- `docs/assessments/internal-qa/live/harbor-ledger.json`
- `docs/assessments/internal-qa/live/harbor-ledger-workflows.json`
- `docs/assessments/internal-qa/live/harbor-ledger-research.json`
- `docs/assessments/internal-qa/live/harbor-ledger-finance.json`
- `docs/assessments/internal-qa/live/harbor-ledger-evaluation.json`
- `docs/assessments/internal-qa/live/harbor-ledger-cost.json`
- `docs/assessments/internal-qa/live/harbor-ledger-manifest.json`
- `docs/assessments/internal-qa/live/harbor-ledger-summary.json`

## Comparison with the golden assessment

The golden PDF is a 14-page, 3,604-word benchmark. The live PDF is 25 pages because the renderer inserts the same workflow diagram under Recommendations, Workflow, Financial model, and Roadmap. Edge labels are clipped, for example "A source document is ava". Facts are printed as "Assumption: Assumption:" because the composer adds a prefix the model already wrote.

What holds up:

- The profile is Harbor Ledger, 15 people, US bookkeeping, QuickBooks Online, Gmail, Google Drive, a $200 monthly budget, and no engineer.
- Weekly labor is the deterministic $270. The 40 percent case is $5,616 a year, and the prose says this is capacity, not payroll savings.
- The supplier-bill graph keeps a supplier bill, a sales invoice, and a paid expense apart, and a person posts the bill.
- Research synthesis refused unverified prices and refused to treat all six hours as supplier-bill time.

What a buyer would notice:

- The three opportunities are the taxonomy ids `supplier-bills`, `client-email-draft`, and `document-filing`. The golden priorities are capture-and-review, document intake, and missing-document requests. Chasing missing client documents is not in the closed list, so it cannot appear.
- The deterministic recommendation says keep QuickBooks and that no new system is required. The model prose tells the firm to pilot a no-code extraction tool. Those two answers sit in the same report.
- Named alternatives in the golden include Dext and AutoEntry. The live report's catalog rows are the QuickBooks MCP server, which is blocked because the fetched page is a developer install, plus Zapier, n8n, and CorpusIQ. None of those is a bookkeeping capture product, and no price is verified.
- Client email and document filing are labeled hypotheses with unknown labor, then still take two of the three priority slots.

## Opportunity constraint

`discoverOpportunities` only emits ids from `taxonomy.json`. `runPremiumAssessment` copies problem and proposal text only when the returned id already exists, and it does not record a dropped id. That prevents a fabricated vendor, price, or URL from becoming a new opportunity. It also prevents a grounded proposal that the taxonomy did not anticipate.

The current stages can already do the rest of the path. A proposed item can be given a server-minted id, accepted only when it cites a profile fact or an existing research record, passed through `design` for feasibility, matched to catalog rows without new URLs, left uncosted unless hours and a rate exist, scored by the evaluator, and rejected by the quality harness. That is an addition to opportunity intake, not a new report architecture. It should wait until this baseline has been read.

## Checks

`node scripts/test-assessment-premium.js`, `node scripts/test-assessment-quality.js`, and `node scripts/test-assessment-engine.js` passed before the live call. `node scripts/verify-assessment-release.js` was not treated as a release. No customer file was published.
