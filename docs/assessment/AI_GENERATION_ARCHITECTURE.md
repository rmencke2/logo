# AI generation architecture

The premium path is `runPremiumAssessment` in `services/assessmentEngine/premium.js`. It keeps the deterministic pipeline for labor math, catalog research, and constraint checks, then asks a model for the narrative, the workflow graph, and the implementation steps.

## Stages

The implemented order in `premium.js` is:

1. Business analysis. The profile already separates stated fields from gaps. The model is asked to copy facts and label assumptions.
2. Opportunity discovery. Ids must come from the profile and the deterministic opportunity list. This stage runs before external research.
3. External research. Live runs fetch public pages. A seeded `researchFixture` can supply those pages instead. The model may discuss only URLs that were retrieved or injected.
4. Research synthesis. Any URL that was not retrieved is recorded as dropped.
5. Canonical recommendation. `reconcileRecommendation` sets the path. Advisory review can withdraw a product. It cannot add one or change finance.
6. Workflow architecture. The model returns a graph. It does not return HTML.
7. Implementation roadmap. At least six steps per priority opportunity.
8. Repair. If the graph or the plan fails validation, the repair prompt runs. The limit is two attempts.
9. Report authoring. Prose is wrapped around the deterministic finance figures.
10. Evaluation. A separate prompt scores the finished markdown. A critical finding or a dimension under 70 percent of its points blocks `publishable`. The stored `independent` flag stays false.

`loadStagePrompt` uses prompt `v2` when that file exists. Current v2 stages are opportunity discovery, research synthesis, workflow architecture, implementation roadmap, and report author.

Finance totals are not taken from the model. `services/assessmentEngine/finance.js` remains the calculator. A numeric price from the model is removed. Unknown prices are stored as an unknown scenario, not as a verified amount.

## Provider

`services/assessmentEngine/providers/openaiCompatible.js` speaks the chat-completions JSON API. It records the response id, the model id, token counts, and a cost only when a rate is configured. It retries rate limits and server errors, and it classifies timeouts. `createProvider` returns that client only when spend is approved, a provider other than `deterministic` is set, and an API key is present. Otherwise the deterministic provider is used and the premium run is not publishable.

## Diagrams

`workflowSvg.js` draws the validated graph. Consecutive steps are stacked. A reject edge is drawn beside the column so it does not pass through the approval step. Labels wrap onto extra lines.

## What this does not do

A run against a local mock is not a live assessment. `live_validation` stays false. The release command still requires a configured provider and an independent reviewer. Live billing stays off.
