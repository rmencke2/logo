# Phase 3E — Pipeline reliability and commercial research

Updated: 18 Dec 2026 (Europe/Rome). The 85/100 release gate is unchanged. Evaluator weights are unchanged. Northline Goods and Fieldnote were not generated. Live billing was not turned on. This pass did not deploy.

## Workflow failure

The Harbor Ledger run that cost $0.854 stopped after 483485 ms. `client-email-draft is missing a decision node` is in `docs/assessments/internal-qa/live/harbor-ledger-manifest.json`. Repair ran twice. `report-author` and `independent-evaluator` were not called. The saved PDF is the four-page deterministic draft.

The model graph was not stored. The failure string is. A linear client-email graph with a trigger, a draft action, and an outcome now passes `validateWorkflows`. That reproduces the rule that rejected the run. It does not replay the discarded model JSON.

The old rule required every graph to contain a trigger, an action, a decision, an approval, an exception, and an outcome. The v2 workflow prompt told the model to add a decision with two edges on every graph. A draft that is ready for review was rejected for lacking a decision node.

`services/assessmentEngine/workflowSemantics.js` now checks the work, not a fixed set of roles.

- A linear or draft graph needs a trigger, an outcome, and a path from the trigger to every node. It does not need a decision.
- A decision, when present, needs two outgoing edges.
- Posting, sending, refunding, or publishing needs an approval and a rejection path.
- An automatic post, send, refund, or publish without a person, bookkeeper, or approver is an unauthorized write.
- A failed operation needs an exception node.
- Supplier bills must still keep a supplier bill, a sales invoice, and a paid expense distinct.

`scripts/test-workflow-semantics.js` covers the eight required cases and the saved failure string.

## Pricing research

The $0.854 run fetched 12 pages and extracted no verified unit price. Homepage and help text were stored as `pricing_absent` on the same outcome list as a missing pricing URL. Those are different failures.

`services/assessmentEngine/pricingResearch.js` classifies a pricing investigation as one of: `published_price`, `sales_quote`, `unit_unavailable`, `dynamic_render`, `pricing_page_not_discovered`, `pricing_inaccessible`, `plan_not_applicable`, or `extraction_failed`.

The pricing pass runs after product-page retrieval. It uses a pricing URL already fetched, or a separate `official pricing` search. A pricing page does not select a product. `research_quality.complete` stays false unless a non-pricing page was fetched and every pricing host returned a price, a sales quote, or a plan restriction.

Official pages used as fixtures, not as production constants:

- QuickBooks `https://quickbooks.intuit.com/pricing/`
- Dext `https://dext.com/us/business/pricing`
- AutoEntry `https://www.autoentry.com/pricing`

`scripts/test-pricing-research.js` parses fixture text. It does not import the golden assessment. `scripts/pricing-benchmark.js` fetches the live pages and searches for them. Results are in `docs/assessments/internal-qa/pricing-benchmark.json`.

Benchmark on 18 Dec 2026, 23:06 Europe/Rome, then a parse correction:

- Search discovered all three official pricing URLs. Discovery is not the failure.
- QuickBooks pricing did not respond. The fetch aborted at 12009 ms. A separate 20 second probe also aborted. Status is `pricing_inaccessible`, not “no such page” and not “no price on the page”.
- Dext returned in 65 ms. The business line is `$ 25.21 Per Month`, with add-on lines at $7.50, $4, $20.50, and $13. The earlier parser missed `$ 25.21` because of the space after the dollar sign and returned the Vault add-on. The page price is not a Harbor contract.
- AutoEntry returned in 103 ms. The retrieved text shows `$ 13`, `$ 19`, and `$ 24 per month` with VAT. It does not show a US Gold $46 plan. Those amounts are published tiers, not proof that a Harbor plan was identified.

## Canonical recommendation

The client-email canonical record named Spark because `https://sparkmailapp.com/pricing` matched the product name. The fallback cards printed the design reason, “No new system is required.”

`reconcileRecommendation` now accepts a specialized product only from a non-pricing page whose text describes the workflow. A pricing-only match stays unresolved: “A pricing page names a product, but no capability page shows that it performs this workflow.” Fallback cards render `canonical.next_action`, or “A recommendation was not completed for this opportunity.” They do not invent a second recommendation.

## Checkpoints and generation state

Each successful model stage can write `data/assessment-checkpoints/<assessment>/<stage>.json` with the assessment id, stage, input hash, prompt version, model, evidence version, output, validation status, cost, latency, and dependency ids. `reusable` refuses a missing, failed, or stale record. A changed prompt hash is prompt drift: the saved output can be shown for this resume, and it is not written back as a passed checkpoint.

`node scripts/retry-assessment-stage.js --stage workflow-architecture --snapshot docs/assessments/internal-qa/live/harbor-ledger.json` reruns workflow architecture and everything after it. `--dry-run` prints the plan and does not call a model. The saved Harbor snapshot has three priority ids and 12 fetched pages.

Generation states are `running`, `awaiting_research`, `repair_required`, `failed_validation`, `degraded`, `ready_for_evaluation`, `rejected`, and `approved`. A failed validation keeps `workflow_attempt`, replaces the “No model API was called” line with a diagnostic, and sets `customer_deliverable` false. `recovery.entitlement_retained` is true and `duplicate_payment_required` is false. That is the policy for a later paid run. No charge is made here.

## Latency

The failed run spent 301112 ms in external research out of 483485 ms. Model stages were 10325, 46246, 19198, 38638, 11872, 30964, and 24067 ms. It stopped before the author and the evaluator. Cost $0.854. Astra reasoning tokens were 0.

Search now waits 400 ms, and 2000 ms only after a provider failure. Page fetches abort at 12 seconds. Search diagnostics include `elapsed_ms`. Opportunities still run two at a time, and web searches are serialized so a burst does not fire every query at once. A stack product’s pricing search runs once per assessment, not once per opportunity. The measured fresh run below still repeated that lookup, because the once-per-assessment guard landed after it.

Running the searches in parallel cut research to 106363 ms and the whole run to 341031 ms ($0.9919, score 70). DuckDuckGo returned HTTP 202 on 56 search attempts. That run is `harbor-ledger-burst-summary.json`. Serializing the searches did not remove the 202s. The final fresh run still recorded 60 `provider_unavailable` outcomes, 38 from the HTML endpoint and 22 from the lite endpoint, all HTTP 202.

## Resume

`node scripts/retry-assessment-stage.js --stage workflow-architecture --snapshot docs/assessments/internal-qa/live/harbor-ledger.json` reused the saved analysis, proposals, and 12 fetched pages. It did not repeat external research.

The first resume cost $0.7052, took 143757 ms, and scored 73/100. The client-email path was still `specialized_app` with no product, while the next action said no new product was selected. That file is `harbor-ledger-resume-73.json`. The path is now cleared when no capability page supports a product.

The corrected resume cost $0.378, took 99090 ms, passed workflow validation without a repair, and scored 67/100. Quality failures were empty. Recommendation conflicts were empty. Client email stayed on the current software, with the unresolved note that no capability page supported a new product. `generation_state` is `rejected`. It is not a customer deliverable. `independent` is false. The 85 gate is unchanged.

## Fresh Harbor generation

One new end-to-end run, 18 Dec 2026, 23:42 Europe/Rome. Astra wrote the narrative. Sol scored it.

- Cost $1.1505. Tokens: input 47889, output 20272, cache write 45139, cached input 2723, reasoning 139.
- Latency 492718 ms. Research 211630 ms. Business analysis 10756. Opportunity discovery 60891. Research synthesis 14627. Workflow 46471. Roadmap 15234. Two repairs 41484 and 36388. Author 38553. Evaluator 15494.
- 5184 words. 22-page PDF. `generation_state` `rejected`. `customer_deliverable` false. Quality failures empty. Recommendation conflicts empty.
- Score 69/100. Dimensions: business 13, commercial 7, financial 12, workflow 14, technology 5, roadmap 8, evidence 4, presentation 2, risk 4. No critical findings. `independent` is false. The release gate remains 85. The previous scored report remains 72. The baseline remains 69.
- 11 pages fetched. Research was not marked complete.
- QuickBooks pricing was discovered at `https://quickbooks.intuit.com/pricing/` and classified `pricing_inaccessible`. Gmail pricing was fetched from `https://workspace.google.com/pricing` and classified `extraction_failed`. One unrelated host published $59 per month and was not selected.
- Client email selected AI Emaily and Client Hub from `https://aiemaily.com/blog/accounting-client-email-templates`. “Client Hub” matched because the matcher ignored the three-letter word “hub” and kept “client”. A blog is not a capability page. The matcher now keeps words of three letters or more, and blog, resource, template, magazine, and article URLs cannot select a product. This PDF was generated before that correction.

Northline Goods and Fieldnote were not generated. Live billing was not turned on. No production deploy.

## Remaining limits

DuckDuckGo still answers this client with HTTP 202 on many queries. Serializing searches did not remove that. QuickBooks pricing does not respond from this environment within 20 seconds. Workspace pricing text did not yield a parseable unit price. A published price on an unrelated host is not a recommendation. The fresh PDF names AI Emaily from a template article; the corrected matcher will not do that on the next run. Sol is not a separate evaluator process, so `independent` stays false. The 85 gate was not met.
