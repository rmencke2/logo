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

The Phase 4B intelligence experiment is in `docs/assessment/PHASE_4B_INTELLIGENCE_EXPERIMENT.md`. Verified official excerpts raised a rejected Harbor report from 67 to 77. A stronger effort setting scored 73. The 85 gate was not met. Catalog redesign and backfill were not started. Commercial advisory quality is in `docs/assessment/PHASE_4A_COMMERCIAL_ADVISORY.md`. The scored Harbor Ledger report, resumed into authorship on 19 Dec 2026 at about 00:31 Europe/Rome, cost $0.1857 for that resume and scored 67/100 with no critical findings. The research it used came from a generation that cost $0.9143 and was blocked by workflow validation. The 85 gate is unchanged. The report is rejected and is not a customer deliverable. The previous full scored report remains 69/100, and the highest remains 72/100. Pipeline reliability is in `docs/assessment/PHASE_3E_PIPELINE_RELIABILITY.md`. A fresh Harbor Ledger run on 18 Dec 2026, 23:42 Europe/Rome, cost $1.1505, took 492718 ms, and scored 69/100. The baseline was 69/100, recorded in `docs/assessment/PHASE_3B_LIVE_BASELINE.md`. Opportunity research remains in `docs/assessment/PHASE_3D_OPPORTUNITY_RESEARCH.md`. The commercial-intelligence pass remains in `docs/assessment/PHASE_3C_COMMERCIAL_INTELLIGENCE.md`. Northline Goods and Fieldnote were not generated. The owner still needs to read the PDF. `node scripts/verify-assessment-release.js` still exits 1. Branded PDF and plain DOCX copies are in `docs/assessments/export/`. `WEBMCP-GEN`, `WEBMCP-APPS`, and `WEBMCP-TRUST` are in review. The directory category `chatgpt-plugin-mcp-app` lists ChatGPT plugins and MCP Apps. `npm run monitor-openai-webmcp` records OpenAI's WebMCP platform row. `services/webmcp/webmcpScorer.js` (`webmcp-trust-2`) attaches a Trust & Quality score at catalog load. Strong is the high badge. Needs Review is not used for a high score with ordinary origin warnings. Human review is still required before those tasks are done. `LIVE_BILLING` stays off. The checkout default remains 49900 cents. `GATE-01` is still the stop for a hosted charge.

Do not deploy this to production and do not set `LIVE_BILLING` from an agent.

## Checks

`npm test` runs `scripts/verify.sh`. The Zendesk assertion change is described in `docs/decisions/0005-do-not-retune-mcp-rank.md`.
