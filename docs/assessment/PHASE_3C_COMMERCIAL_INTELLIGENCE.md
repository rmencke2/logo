# Commercial intelligence pass

The release gate is still 85/100. Weights were not changed. How those weights relate to the golden commercial rubric is in `docs/assessment/COMMERCIAL_RUBRIC.md`.

This pass did not promote any discovered opportunity into the global taxonomy. Northline Goods and Fieldnote were not generated. Nothing was deployed, and live billing stays off.

## Scores

| | Baseline | This report |
| --- | ---: | ---: |
| Total | 69 | 72 |
| Business | 14 | 13 |
| Commercial | 7 | 8 |
| Financial | 10 | 11 |
| Workflow | 13 | 14 |
| Technology | 5 | 6 |
| Roadmap | 8 | 8 |
| Evidence | 5 | 5 |
| Presentation | 3 | 3 |
| Risk | 4 | 4 |

The 72 is GPT-6.2 Sol scoring the narrative after the canonical sentences were recomputed from pages the run had already fetched. Before that correction the same generation scored 74. An earlier generation in this pass, with the same models and no citation sentence, scored 77. None of those totals clears 85. `independent` is false. There were no critical findings.

## What the pipeline now does

Opportunity proposals are validated before they receive an id. A supporting fact must be copied from the profile, or contain a four-word stretch of a profile statement. A dollar amount or an hour figure that is not in the profile is rejected. Accepted and rejected proposals are stored on the assessment. New ids stay on that assessment. The taxonomy is only a vocabulary, a classifier, and a deduplication list.

Vendor research builds short questions from the opportunity and the stack, searches the public web, and fetches a bounded number of https pages. Pages are untrusted. A homepage, a sign-in wall, or a video is not enough to recommend a product. A price is stored only when it is printed on the fetched page, and it is marked published, not contractual.

Each opportunity has one recommendation record. The narrative is rewritten so it cannot say that no new system is required when that record names a product or a fetched capability. Finance still comes from the deterministic module. When a published monthly price is present it adds software cost, first-year spend, and payback. When it is not, the labor capacity and the break-even software spend are still shown, and a row at the stated budget is labeled a planning assumption.

Each workflow diagram is placed once. A long graph is split, and a branch that skips a step is written under the diagram instead of being drawn across the page.

## Harbor Ledger

The profile is the same fixture as the baseline. The model proposed three opportunities. All three were rejected and kept, with reasons, in `harbor-ledger-proposals.json`. One repeated the supplier-bill work and added $270, which is a calculated weekly total, not a figure the customer supplied. The other two, including a missing-receipt follow-up, did not copy a profile fact. The tests show the same validator accepts a follow-up when the fact is copied, and rejects a refund loss that is not in the profile. Harbor is not a special case in that code.

Research fetched QuickBooks pages that describe uploading receipts and bills, and attaching documents to transactions. It also fetched a LedgerDocs page. Those pages did not print a price. Searches for specialist software often came back as HTTP 202 with no links, so Dext and AutoEntry were not fetched and are not recommended. The canonical action for supplier bills is to use the fetched QuickBooks upload page and keep a person on the approval step. No separate product is selected.

Weekly labor for supplier bills remains $270. The base capacity is $5,616 a year. The break-even software spend is $468 a month. Payback is not calculated because no page published a monthly price. If software cost the stated $200 budget, first-year spend would be $2,400. That is labeled a planning assumption. The email and filing opportunities have no hours, so they do not add a second labor value.

The PDF is 18 A4 pages. The baseline was 25, with the same diagram repeated under several headings. Each workflow now has one diagram, split when it is long. Page headers and page numbers are on the pages. The logo is the small mark.

## Cost and prompts

The deliverable generation, on 18 Dec 2026 in the evening Europe/Rome, used GPT-6.3 Astra for the writing stages and GPT-6.2 Sol for evaluation. List-price cost was $0.8344, plus $0.0299 to rescore the corrected narrative. Two earlier generations in this pass cost $0.6851 and $0.7574 and were replaced by this one. The safety ceiling stayed $25.

`reasoning_effort` was `medium` on every stage. Astra reported zero reasoning tokens on the structured stages. Sol reported reasoning tokens (97 on the generation's evaluation, 83 on the rescore). The parameter is accepted by the provider. The empty research on the first generation, not the zero reasoning count, is what left the recommendation with nothing to cite.

Eight prompts are registered. This run executed all eight. Repair ran twice because the workflow graphs failed validation. On the baseline, repair did not run, which is why that manifest showed seven billed calls against eight prompt files. Research fetches are recorded as unbilled actions.

## Limits

The report is rejected internal QA. Commercial, evidence, and presentation are still under the release line. The research loop depends on a public search page that sometimes returns no links. No specialist price was verified. Productivity figures are capacity, not cash savings. A person still has to read the PDF.
