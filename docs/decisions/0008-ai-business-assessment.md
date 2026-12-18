# 0008 — The paid assessment is an implementation plan, priced as a $49 hypothesis

Date: 18 Dec 2026 (Europe/Rome). Status: accepted for design and sample reports. The 18 Dec V2 assignment authorizes the engine in `docs/decisions/0009-assessment-engine-v2.md`. Live billing stays off. The owner still reviews the generated samples before the product is called done.

## Context

The shipped milestone in `docs/decisions/0006-scope-cut.md` ranks catalog rows and shows three free matches or ten after an entitlement. On the live site, "list invoices" returns QuickBooks and Xero, then seven other tools that only share the word "list". That list is not worth the $499 hypothesis in `docs/decisions/0002-billing-boundary.md`.

The owner approved a new product scope on 18 Dec 2026: an Influzer AI Business Assessment a customer might buy for $49. The paid deliverable is a personalized implementation plan. It is not a longer search result.

## Decision

- Keep 0006 and 0007. The ranker, preview, webhook entitlement, and `LIVE_BILLING` default remain. This decision does not delete them and does not turn charging on.
- Reposition the one-time product as the Influzer AI Business Assessment. Working value proposition: "Discover where AI can create the most value in your business, which tools you should use, what they will cost, and how to implement them."
- The price hypothesis is $49 once, stored as 4900 cents. `COMMERCIAL_ASSESSMENT_AMOUNT_CENTS` already overrides `services/commercialBilling.js`. The code default stays 49900, and `STRIPE_ASSESSMENT_PRICE_ID` still points at the existing price, until a later change is approved after the sample review. One-time fees are not MRR. Subscription, agency, and vendor prices in the master spec are unchanged and are not part of this milestone.
- Free discovery stays $0 and must be useful on its own. Premium adds how to implement, what it costs, and how to measure the result.
- The model may write prose only from retrieved catalog evidence. It may not invent providers, prices, certifications, or compatibility results. Money math is deterministic code. Retrieved pages and MCP metadata stay untrusted.
- Direct generation and research cost target is under $3 per completed paid assessment. Free visitors do not each receive a paid-depth model run.
- Vendor dashboards, lead sales, and marketplace settlement stay behind this work.
- Three synthetic sample reports are the gate. Product code for the new questionnaire and generator starts only after the owner reviews them.

## Alternatives

- Keep selling the ten-row ranking at $499. Rejected. The stored full report for assessment 2 does not change a purchasing decision.
- Drop the price of the current ranking to $49 without changing the deliverable. Rejected. A cheaper version of the same list is still a search result.
- Call a model on the current keyword matches and present the prose as the product. Rejected. The samples show the useful advice is often "do not connect that tool yet", which keyword rank does not produce.
