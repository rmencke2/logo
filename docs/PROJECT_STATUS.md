# Project status

Updated: 19 Dec 2026 (Europe/Rome), after MCP listing output hardening, `submit_mcp_server`, the listing-safety dry-run scan, and assessment-profile capture on submit.

## Current milestone

Catalog seed, deterministic assessment, and test-mode entitlement are implemented behind `COMMERCIAL_ASSESSMENTS` (default off). Hosted checkout and production are not.

## Last verified environment

Local Linux, Node v22.24.0. `npm test` passed, including listing sanitiser fixtures, `submit_mcp_server` tests, the backfill dry-run tests, and the commercial catalog, rank, assessment, and billing scripts. No Stripe API call. Production credentials were not read. The listing-safety backfill was run as a dry run only.

## Completed tasks and evidence

`BOOT-01`, `BOOT-02`, `CAT-01`, `DISC-01`, `ADV-01`, `PAY-01`, and `ADV-02` are done. Independent review of the assessment page approved pull request 206 with no required changes. Verify passed on commit `9c1c71c`.

Seed result from the business Top 100: 97 providers, 19 use cases, 2 skipped rows (no slug). `azure` is listed twice and stored once. No pricing snapshots. No `verified_pass` rows.

## Decisions

- `docs/decisions/0001-keep-the-stack.md` through `docs/decisions/0006-scope-cut.md`
- `docs/decisions/0007-commercial-slice-without-live-billing.md`
- `docs/decisions/0008-mcp-listing-untrusted-text.md`
- `docs/decisions/0009-mcp-submit-assessment-profile.md`

## Risks and blockers

- `GATE-01` stays blocked for a real Stripe secret, a customer sample, and production sign-off. The owner allowed local work to continue without those.
- Checkout returns `delivery: "not_sent"` while `LIVE_BILLING` is off, even if a Stripe secret is present. Turning that flag on is the approval gate for a hosted charge.
- A member of more than one organization chooses one on the intake form. A foreign organization id is rejected.
- `npm run lint:js` is still broken and is not a gate.
- Branch protection on `main` is still an owner setting.
- Prices in the spec are hypotheses. One-time assessment fees are not MRR.

## Next task

`MCP-SAFE-01`, `MCP-SUBMIT-01`, `MCP-BACKFILL-01`, and `MCP-PROFILE-01` are in review. Discovery tools sanitise listing text and return labelled untrusted fields. `submit_mcp_server` stores pending submissions only. Submissions can carry docs, business URL, use case, claimed pricing, observed GitHub stars and contributors, and live probe metadata. The backfill dry run scanned 15472 listings and flagged 24; `--apply` has not been run. Human review is still required. `WEBMCP-GEN`, `WEBMCP-APPS`, and `WEBMCP-TRUST` remain in review. `LIVE_BILLING` stays off. `GATE-01` is still the stop for a hosted charge.

Do not deploy this to production and do not set `LIVE_BILLING` from an agent.

## Checks

`npm test` runs `scripts/verify.sh`. The Zendesk assertion change is described in `docs/decisions/0005-do-not-retune-mcp-rank.md`.
