# Project status

Updated: 18 Dec 2026 (Europe/Rome), after the AI Business Assessment sample review package, the ChatGPT plugin / MCP App category, and the WebMCP Trust & Quality tiers retuned to webmcp-trust-2.

## Current milestone

Catalog seed, deterministic assessment, and test-mode entitlement are implemented behind `COMMERCIAL_ASSESSMENTS` (default off). Hosted checkout and production are not.

## Last verified environment

Local Linux, Node v22.24.0. `npm test` passed, including the commercial catalog, rank, assessment, and billing scripts. No Stripe API call. Production credentials were not read.

## Completed tasks and evidence

`BOOT-01`, `BOOT-02`, `CAT-01`, `DISC-01`, `ADV-01`, `PAY-01`, and `ADV-02` are done. Independent review of the assessment page approved pull request 206 with no required changes. Verify passed on commit `9c1c71c`.

Seed result from the business Top 100: 97 providers, 19 use cases, 2 skipped rows (no slug). `azure` is listed twice and stored once. No pricing snapshots. No `verified_pass` rows.

## Decisions

- `docs/decisions/0001-keep-the-stack.md` through `docs/decisions/0006-scope-cut.md`
- `docs/decisions/0007-commercial-slice-without-live-billing.md`
- `docs/decisions/0008-ai-business-assessment.md` — $49 implementation-plan hypothesis. Samples are not a release.

## Risks and blockers

- `GATE-01` stays blocked for a real Stripe secret, a customer sample, and production sign-off. The owner allowed local work to continue without those.
- Checkout returns `delivery: "not_sent"` while `LIVE_BILLING` is off, even if a Stripe secret is present. Turning that flag on is the approval gate for a hosted charge.
- A member of more than one organization chooses one on the intake form. A foreign organization id is rejected.
- `npm run lint:js` is still broken and is not a gate.
- Branch protection on `main` is still an owner setting.
- Prices in the spec are hypotheses. One-time assessment fees are not MRR.

## Next task

The owner reviews the three synthetic premium samples and `docs/assessments/sample-evaluation.md`. After a fetch of the cited pages on 18 Dec 2026, the author-scored average is 79.3 of 100. The 85 release bar is not met. The samples now name stored tools, not only product names, and the retrieval boundary is the 15,412-server directory. The business Top 100 remains the evidence-rich tier. A server outside that tier is named only when a public page loads. Branded PDF and plain DOCX copies are in `docs/assessments/export/`. Product code for the new questionnaire and generator stays unstarted until that review. `WEBMCP-GEN`, `WEBMCP-APPS`, and `WEBMCP-TRUST` are in review. The directory category `chatgpt-plugin-mcp-app` lists ChatGPT plugins and MCP Apps. `npm run monitor-openai-webmcp` records OpenAI's WebMCP platform row. `services/webmcp/webmcpScorer.js` (`webmcp-trust-2`) attaches a Trust & Quality score at catalog load. Strong is the high badge. Needs Review is not used for a high score with ordinary origin warnings. Human review is still required before those tasks are done. `LIVE_BILLING` stays off. The checkout default remains 49900 cents. `GATE-01` is still the stop for a hosted charge.

Do not deploy this to production and do not set `LIVE_BILLING` from an agent.

## Checks

`npm test` runs `scripts/verify.sh`. The Zendesk assertion change is described in `docs/decisions/0005-do-not-retune-mcp-rank.md`.
