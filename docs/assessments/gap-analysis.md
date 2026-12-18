# Gap analysis — AI Business Assessment

Date: 18 Dec 2026 (Europe/Rome). Baseline is `main` after the ranking milestone. This file records the audit.

## V2 engine

`services/assessmentEngine/` runs profile, opportunity, research, architecture, finance, plan, and report stages. It reads the merged directory and the stored evidence claims. It does not replace the version 1 ranker or the live assessment page. Generated output is in `docs/assessments/v2/`. The automated score is 70/100. Prices, execution tests, and a model benchmark are still missing. A customer answer cannot verify a vendor. Overlapping labor pools fail the job instead of being added together.

## What is already true

A signed-in member can submit a goal, company-size band, industry, region, budget, and up to 20 software names. `services/commercialAssessment.js` validates that input, stores it on an organization, and writes two JSON blobs: a preview of at most 3 matches and a full list of at most 10. `services/commercialRank.js` scores keyword overlap at 40/25/15/10/10. Payment does not change the score. `services/commercialBilling.js` grants `assessment_report` only after a signed webhook whose amount matches the local intent. While `LIVE_BILLING` is off, checkout returns `delivery: "not_sent"` and does not call Stripe. The amount is `COMMERCIAL_ASSESSMENT_AMOUNT_CENTS` or the code default of 49900.

The commercial seed is `data/mcp-business-top100.json`: 97 providers. That file is the evidence-rich tier, not the retrieval boundary. `data/servers-generated.json` holds 15,412 servers. A recommendation may name a server outside the 97 only when a public page loads, and it names stored tools on a server the customer already runs before it adds a new one. The directory tool list and a vendor README can disagree. QuickBooks is stored as four tools and the fetched README claims 145, including delete. The report uses the overlap and does not offer the rest until the sources agree. A local seed of the business file stores 97 providers, 19 category use cases, 0 pricing snapshots, and 0 verified compatibility rows. Evidence URLs and OAuth notes in that file are editorial and vendor-reported. The ranker matches substrings, so "list invoices" also returns Airtable, S3, and Azure.

## What the $49 product needs that this does not do

| Need | Current behavior | Smallest change that preserves the stack |
| --- | --- | --- |
| Personalized intake | One goal string plus optional fields that do not affect rank | Schema version 2 beside the current validator. Keep reading version 1 rows. Ask follow-ups only after the first answers. |
| Business-intent retrieval | Token overlap on provider, capability, description, and use case | A controlled taxonomy file maps problems to capabilities, then to catalog slugs. Keep `commercialRank.js` as a labeled fallback, not the paid product. Do not edit `textRelevance`. |
| Advice that can say no | Every overlapping row can appear | Suitability is retain, trial, conditional, exclude, or not confirmed. A known hard miss is excluded. An unverified residency or security rule marks the provider not confirmed. |
| Model prose from evidence | Report text says no model was called | A generator receives a retrieved packet and must return JSON matching `docs/assessments/report-schema.json`. Timeout, one retry, and a per-report cost ceiling. Free preview does not run the paid-depth call. |
| Honest money | Unknown price becomes 0 ranking points | Code computes labor value from stated hours and rate. Published prices enter only as sourced snapshots. Missing prices stay "Pricing not verified". Payback is null until software cost is verified. |
| Premium is implementation | Premium is the other 7 rows | Same structured object. Free keeps summary, readiness, top opportunities, and roadmap headlines. Premium adds comparisons, investment, value math, playbooks, and the copyable prompt. |
| Charge $49 | Default intent is 49900 cents and the Stripe price id is the existing assessment price | After sample approval, set the hypothesis default to 4900 and require a matching sandbox price id. Do not retarget the live $499 price from an agent. |
| Quality bar | No 30-case harness and no claim of precision@5 | Cases and deterministic checks land with the generator. Subjective scores come from a reviewer that did not write the report. 85/100 is a release bar, not a number to invent. |

## Architecture that stays

Express, EJS, SQLite, the organization membership checks, the entitlement row, the signed webhook, and the feature flags stay. New tables are not required for the samples. When implementation starts, store the version 2 document in a new column or a new report row keyed by schema version so current `preview_json` and `full_json` still render.

## What this pass does not build

No questionnaire UI, no model client, no price-id change, no migration, no production deploy, and no `LIVE_BILLING` change. The owner reviews `docs/assessments/samples/` first.

## Risks

- The catalog can support "keep this tool" and "this MCP server is a developer install". It cannot support a quoted monthly software price or an EU data-residency pass.
- A model wrapped around today's keyword list would write a confident essay about S3 for an invoicing question. The taxonomy and the exclude/not-confirmed states have to exist before the model is allowed to write.
- Intake will collect operational details that the current assessment does not store. That is a privacy change. Implementation stops for explicit approval before a production database stores the richer input.
- `GATE-01` still blocks a live charge, a model cost ceiling in production, and a named staging host.
