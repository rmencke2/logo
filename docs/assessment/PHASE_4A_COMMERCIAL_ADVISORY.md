# Phase 4A — Commercial intelligence and advisory quality

The release gate is still 85/100 on the engine rubric. Weights are unchanged. `independent` stays false. This note records why the 69, 72, 69, and 67 scores did not become advice a buyer would pay for, and what this phase changed before the next Harbor generation.

## Score comparison

Engine rubric. No critical findings. The evaluator is not an independent reviewer.

| Dimension | Max | Baseline 3B | Highest 3C | Latest 3E | Target |
|---|---:|---:|---:|---:|---:|
| Business | 15 | 14 | 13 | 13 | keep |
| Commercial | 15 | 7 | 8 | 7 | 12 |
| Financial | 15 | 10 | 11 | 12 | 13 |
| Workflow | 15 | 13 | 14 | 14 | keep |
| Technology | 10 | 5 | 6 | 5 | 8 |
| Roadmap | 10 | 8 | 8 | 8 | keep |
| Evidence | 10 | 5 | 5 | 4 | 8 |
| Presentation | 5 | 3 | 3 | 2 | 4 |
| Risk | 5 | 4 | 4 | 4 | keep |
| Total | 100 | 69 | 72 | 69 | 85 |

The 3E run, 18 Dec 2026 at 23:42 Europe/Rome, cost $1.1505 and took 492718 ms. It produced a 22-page PDF and 5184 words. Generation state was rejected. The 3C report scored 72 and stayed on current software, citing QuickBooks upload pages and no specialist price. The 3E report named AI Emaily and Client Hub from `https://aiemaily.com/blog/accounting-client-email-templates`. That PDF was generated before the blog-exclusion fix. The fix is in the pipeline. It was not yet reflected in a scored PDF.

## Root cause of the points not earned

The golden Harbor decision is a quality reference: keep QuickBooks Online, try native capture first, add one specialist capture product only if native capture misses the accuracy or time target, keep a person on every ledger post, and do not buy an agent gateway. The $5,616 annual figure is time capacity, not payroll savings. The profile already contains the budget ($200 per month), the stack, the bookkeeper hours, and `technical: none`.

| Lost points | Cause |
|---|---|
| Commercial 7/15, and the 1 point lost from the 72 | Poor product selection, missing research, and weak synthesis. The profile was sufficient. A blog title was treated as two products. No official specialist page was compared with QuickBooks. |
| Technology 5/10, and the 1 point lost from the 72 | Weak reasoning. The report did not compare configure-existing, a specialist, a general automation tool, an agent, and a manual step. Missing official capability pages made that comparison impossible for the specialist path. |
| Evidence 4/10, and the 1 point lost from the 72 | Missing research and incorrect research. The fresh run recorded 60 `provider_unavailable` responses (38 DuckDuckGo HTML HTTP 202, 22 lite HTTP 202), 16 retrieval failures, and a QuickBooks pricing fetch that timed out (`pricing_inaccessible`). The blog URL was stored as the product source. Evidence scores have sat between 3 and 5 across these runs, so the gap is not an inconsistent evaluator. |
| Presentation 2/5, and the 1 point lost from the 72 | Inadequate presentation. The markdown repeated every workflow node, the PDF grew from 18 pages to 22, and the stylesheet kept every paragraph from breaking. The evaluator scores the markdown, so a PDF-only fix would not move this dimension. |
| Financial, the remaining 3 points under 15 | The weekly labor math held, and the score rose from 11 to 12. The remaining gap is that capacity, cash, software cost, and first-year net were not labeled clearly enough when a price was unknown. This is weak presentation of a calculation, not a wrong formula. |
| Business, workflow, roadmap, and risk | These held at 13, 14, 8, and 4. This phase does not rewrite those prompts. |

Prompt edits alone do not fetch a page that the search provider refused, and they do not turn a timeout into a QuickBooks price. The product rule stays: a search hit or a blog mention is not a recommendation until an official page describes the workflow.

## What changed

- A vendor record is built only from a fetched page. Price is marked non-contractual. Security, seats, MCP, and applicability stay `unknown` unless the page states them. Cache freshness remains 30 days, and a new fetch replaces the same URL.
- Search tries DuckDuckGo HTML, then DuckDuckGo lite, then unkeyed Bing HTML. Bing cites are host names, not pricing paths. A fetched page may now follow a same-host pricing or help link. Brave returned HTTP 429 and Mojeek returned HTTP 403 on one probe each. Neither is adopted. There is no paid search key and no per-query contract.
- Each recommendation compares five approaches and appends why the others were not selected. An agent connection is not selected when `technical` is `none`.
- A deterministic advisory review withdraws a product whose URL is a blog, a template, or a pricing page. The model review cannot add a product or a price. A withdrawal without a URL does not remove an official product. The model stage uses the evaluation model because, on frozen evidence, it matched the reasoning model on the checks below and cost less.
- The customer markdown adds the canonical action, the scenario labels, a customer-action list, and the pricing investigation status. Workflow graphs are one path line plus the diagram. Paragraphs may break across pages. Tables and diagrams still stay intact.
- Reasoning effort stays medium for the reasoning stages. High effort did not improve the frozen checks.

## Research benchmark

`docs/assessments/internal-qa/search-provider-benchmark.json`. Three queries, one at a time, 10670 ms total.

| Query | Provider that returned links | DuckDuckGo HTML | Notes |
|---|---|---|---|
| QuickBooks Online official pricing | DuckDuckGo lite, 5 links | HTTP 202 twice | First hit was `https://quickbooks.intuit.com/pricing/`. Forbes, NerdWallet, and a comparison article were also returned and are not recommendations. |
| Dext Prepare official pricing | DuckDuckGo lite, 5 links | HTTP 202 twice | Official business and partner pricing URLs appeared, plus a PDF and two third-party pricing pages. |
| Bookkeeping document capture software | DuckDuckGo lite, 5 links | HTTP 202 twice | The hits were roundup and vendor-marketing pages. None is an official product source. |

One Bing probe returned HTTP 200 in 232 ms. The parsed cites were hosts such as `quickbooks.intuit.com`, not the pricing path. Under the 3E assessment load, lite also returned HTTP 202. This benchmark does not show that lite will survive that load. The Bing fallback exists for that case. It is not a production search contract.

## Model comparison

`docs/assessments/internal-qa/stage-effort-comparison.json`. Frozen Harbor profile, one frozen QuickBooks help page, and the canonical action from that page. Five calls, about $0.126 combined.

| Stage | Model | Effort | Latency | Cost | Reasoning tokens | Check |
|---|---|---|---:|---:|---:|---|
| Report author | gpt-6.3-astra | medium | 15892 ms | $0.0361 | 0 | Did not paste the full canonical sentence. Did not invent a blog product or guaranteed savings. Mentioned an alternative. |
| Report author | gpt-6.3-astra | high | 16234 ms | $0.0360 | 11 | Same checks. |
| Advisory review | gpt-6.3-astra | medium | 9163 ms | $0.0227 | 0 | Five findings, each named a stage, no new product, no new price. |
| Advisory review | gpt-6.3-astra | high | 10005 ms | $0.0248 | 36 | Same checks. |
| Advisory review | gpt-6.2-sol | medium | 6695 ms | $0.0065 | 0 | Same checks. |

Zero reported reasoning tokens on the medium calls did not mean an empty response. Astra medium author returned 722 output tokens. Sol advisory returned five findings with zero reported reasoning tokens. High effort reported 11 and 36 reasoning tokens and did not change the checks, so the reasoning stages stay at medium. Advisory review uses gpt-6.2-sol. That choice does not make the later evaluation independent. The author still cannot override the canonical action: the markdown is checked for that sentence, and the technology section is rewritten when the model omits it.

Opportunity discovery and workflow architecture were not re-run. Their dimension scores were already the ones this phase is required to preserve, and a new discovery call would not be a frozen-evidence comparison.

## Fresh Harbor generation

The release gate is not met. The scored report is rejected and is not a customer deliverable. Northline Goods and Fieldnote were not generated. Nothing was deployed and live billing stayed off.

Two full generations died in workflow validation before the author ran. Both had usable human approval graphs. The validator treated the first outcome in the node list as the only outcome, and it ignored a rejection edge whose `when` was `reject` when the target was a hold outcome. Those graphs now validate. The saved workflows and research from the second run were then resumed into advisory review, authorship, and evaluation. That is the scored report. It is not a single uninterrupted generation.

| Run | Europe/Rome | Result | Cost | Latency |
|---|---|---|---:|---:|
| Full generation 1 | 19 Dec 2026, about 00:10 | Blocked: client-email and document-filing approval had no rejection path the validator recognized | $0.8444 | 340270 ms |
| Full generation 2 | 19 Dec 2026, about 00:18 | Blocked: supplier-bill approval did not reach the first outcome node; document filing still failed the old reject check | $0.9143 | 431301 ms |
| Author resume, before the sign-in fix | 19 Dec 2026, about 00:25 | 68/100, one critical finding | $0.1827 | 52610 ms |
| Author resume, after the sign-in fix | 19 Dec 2026, about 00:31 | 67/100, no critical findings | $0.1857 | 55272 ms |

The frozen stage comparison cost about $0.126. An earlier attempt was stopped before it wrote a summary, so it is not included. The safety ceiling remained $25.

The scored dimensions, with `independent` false:

| Dimension | 3E | This report |
|---|---:|---:|
| Business | 13 | 14 |
| Commercial | 7 | 7 |
| Financial | 12 | 10 |
| Workflow | 14 | 13 |
| Technology | 5 | 6 |
| Roadmap | 8 | 8 |
| Evidence | 4 | 3 |
| Presentation | 2 | 2 |
| Risk | 4 | 4 |
| Total | 69 | 67 |

Commercial value did not move. Technology rose by one point. Evidence, financial, and workflow fell. The first author resume scored 68 and had a critical finding: the canonical action told the customer to use a capability on a QuickBooks sign-in page, while the advisory text said that page did not show the workflow. Sign-in, dictionary, and account-gate pages are no longer treated as workflow evidence. The corrected report's actions say to configure the current software and do not cite that sign-in page. The fetched pages behind the score were a Cambridge dictionary entry, a QuickBooks sign-in page, and three accounting explainers. None is an official product source for the customer's stack. QuickBooks pricing remained `pricing_inaccessible`. A separate pricing lookup followed a sign-in host because the cite parser had stored that host as a product name.

The PDF is `docs/assessments/internal-qa/live/harbor-ledger-resumed.pdf`, 19 A4 pages. The first page is a decision: test the current QuickBooks, Gmail, and Drive setup for supplier bills, keep a person on posting, and buy nothing yet. The finance page labels $468 a month as capacity, shows the $5,616 base as an assumed share, and says cash savings are not established. The last page is a figures table that wraps inside its cells. The inspected copy still prints `unknown (unknown)` for incremental software; the composer now omits a status that only repeats unknown. Page 2 is a long list of facts, assumptions, and missing fields. That list is readable and it is also why presentation stayed at 2/5.

## Would a buyer pay $49?

No. The report tells Harbor Ledger not to buy software yet, which is a defensible conclusion from the profile, and it does not invent a specialist price. It does not show an official page for the bill-entry workflow, it does not compare a real specialist with QuickBooks, and half of the customer-facing front is a list of unknowns. The 85 gate stays in force. This report stays rejected.

## Next phase

Do not add another review stage and do not raise reasoning effort. The next change is retrieval. Keep searching, or follow same-host documentation links, until an official host page is fetched or the opportunity records an explicit unknown. Drop dictionary, sign-in, and account-gate hosts before they consume the page cap. Then run one new Harbor assessment. Leave Northline Goods and Fieldnote until that Harbor report is worth reading.
