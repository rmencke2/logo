# Opportunity intelligence and research reliability

The release gate stays 85/100. Evaluator weights were not changed. Northline Goods and Fieldnote were not generated. Nothing was deployed, and live billing stays off.

This pass repairs two subsystems before another full Harbor Ledger generation. The 72/100 report remains the previous live result until that generation is recorded here.

## Why the 72 report rejected every new proposal

`validateProposals` treated a discovered opportunity as invalid unless a supporting string was copied from the profile, or contained a four-word stretch of a profile statement. Harbor's missing-receipt follow-up was a plausible hypothesis. The model paraphrased the workflow instead of copying it, so the harness rejected the proposal. That rule confuses a customer fact with a hypothesis.

A second rejection fired because the model wrote `$270`. That number is weekly labor from people, hours, and rate. It is a derived fact, not a customer statement, and it is not a fabricated loss. The old check could not tell those apart.

## Claim categories

| Category | Rule |
| --- | --- |
| `CUSTOMER_FACT` | `field` must exist on the profile and `value` must equal that field. |
| `DERIVED_FACT` | Inputs, the formula `people * hours_per_week * hourly_rate_usd`, and a result the server recomputes. |
| `DISCOVERED_HYPOTHESIS` | Relevance must cite real profile fields and use that company's industry, stack, or workflow in the reason. The customer does not have to have confirmed the problem. |
| `EXTERNAL_FACT` | `evidence_id` must point at a fetched page. |

A hypothesis is not upgraded to a customer fact. A dollar amount that is neither a profile field nor a recomputed result rejects the proposal. A mandatory constraint blocks the implementation and leaves the business opportunity accepted as `conditional`. A duplicate title merges into the taxonomy id. Missing hours leave `finance_status` at `insufficient_inputs` and do not invent a benefit.

`scripts/test-opportunity-evaluation.js` covers a confirmed problem, a derived $270, an unconfirmed industry hypothesis, an irrelevant proposal, a fabricated $18,000 loss, a duplicate, a blocked implementation, and an unquantified opportunity. None of those cases is a Harbor Ledger exception.

## Research failure

The previous search client used `Mozilla/5.0 (compatible; InfluzerResearch/1.0)`. DuckDuckGo HTML answered HTTP 202 with an anomaly page and zero `result__a` links. The same query with a browser user agent that still identifies InfluzerResearch returned HTTP 200 and result links, including Dext and AutoEntry pricing pages. POST to DuckDuckGo and Brave were not used. A later burst of queries can still return 202. That is `provider_unavailable`, recorded on its own. It is not the same as `no_results`, `url_rejected`, `retrieval_failed`, `evidence_absent`, or `pricing_absent`.

The client now sends the browser-style agent, retries a 202 once, then tries the DuckDuckGo lite endpoint. Questions come from the opportunity text and the stack, with separate pricing, integration, implementation, and security formulations. A homepage or a sign-in page is still not suitable. A price is stored only when the page text has an amount and a unit such as month or user. Compatibility copied from a page is labeled `documented_on_page` and `execution_tested: false`.

Fetched pages are cached for 30 days in `data/assessment-research-cache.json`.

## Benchmark

`node scripts/research-benchmark.js` on 18 Dec 2026, 22:35 Europe/Rome, took 105 seconds. Eight cases. Seven retrieved a `fetched_page`. None of the eight was entirely `provider_unavailable`. Zendesk's pricing page exposed `$19/month`. Dext (`dext.com/us/partner/pricing`) and AutoEntry (`autoentry.com/pricing`) were discovered by search, not by a hardcoded URL. The Dext page did not yield a price with a unit, so no Dext price was stored. The QuickBooks help articles for receipt upload timed out at 20 seconds (`retrieval_failed`). A Utilly guide in those results was a sign-in page (`login_wall`) and was not treated as evidence. Full records are in `docs/assessments/internal-qa/research-benchmark.json`.

## Finance

Gross monthly productivity for the Harbor base case remains $468. That figure is also the recurring break-even software cost when setup is ignored. First-year break-even is `(annual capacity - setup) / 12` and stays unknown until setup is known. Realizable cash savings stay null. Productivity is not cash.

## Harbor

One live run, commit `db964ae`, finished at 22:45 Europe/Rome. Same Harbor Ledger fixture. Models were still GPT-6.3 Astra for generation and the evaluator was not called. Cost $0.854. Latency 483 seconds. Astra again reported zero reasoning tokens at effort `medium`. Research fetches were unbilled and took 301 seconds.

The proposal stage accepted three candidates and merged all three into taxonomy ids. None received a new `proposed-*` id, because the titles matched supplier bills, client email, and document filing. Supplier bills carried a `DERIVED_FACT` of $270 from 1 × 6 hours × $45. That amount was accepted as a calculation. No proposal was rejected. No fabricated loss was stored.

External research kept 12 pages. Failure counts were separate: retrieval failed 13, filtered out 5, pricing absent 10, evidence absent 2, provider unavailable 4. No page published a unit price. The pages were not Dext or AutoEntry. The live questions were short workflow queries, and the hits were other products (including Odoo, Coupa, and Spark). The benchmark shows those specialist products are findable when the query names document capture. This run did not.

Gross monthly productivity and the recurring break-even stay $468. First-year break-even is null because setup was not published. Realizable cash savings are null.

The workflow gate then rejected the run: `client-email-draft is missing a decision node`. Repair ran twice and the author and the evaluator were not called. The saved PDF is the four-page deterministic fallback, not the 18-page premium narrative. `independent` is false. There is no new Sol score to put next to 69 and 72. The canonical record for client email names Spark from a fetched pricing page. The fallback cards still say no new system is required. That contradiction is the fallback path. It is not a scored narrative.
