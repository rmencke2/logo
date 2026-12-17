# Project status

Updated: 17 Dec 2026 (Europe/Rome), after independent review of the commercial slice.

## Current milestone

Catalog seed, deterministic assessment, and test-mode entitlement are implemented behind `COMMERCIAL_ASSESSMENTS` (default off). Hosted checkout and production are not.

## Last verified environment

Local Linux, Node v22.24.0. `npm test` passed, including the commercial catalog, rank, assessment, and billing scripts. No Stripe API call. Production credentials were not read.

## Completed tasks and evidence

`BOOT-01`, `BOOT-02`, `CAT-01`, `DISC-01`, `PAY-01`, and `ADV-02` are done. Independent review of the commercial slice approved with no required changes. Verify passed on commit `aa3efa1`.

`ADV-01` stays in review. The API review passed. `/assessments` now renders the intake form, a three-item preview, an empty catalog state, and a local checkout note. An independent review of the page is still required.

Seed result from the business Top 100: 97 providers, 19 use cases, 2 skipped rows (no slug). `azure` is listed twice and stored once. No pricing snapshots. No `verified_pass` rows.

## Decisions

- `docs/decisions/0001-keep-the-stack.md` through `docs/decisions/0006-scope-cut.md`
- `docs/decisions/0007-commercial-slice-without-live-billing.md`

## Risks and blockers

- `GATE-01` stays blocked for a real Stripe secret, a customer sample, and production sign-off. The owner allowed local work to continue without those.
- Checkout returns `delivery: "not_sent"`. Turning on a live charge is an approval gate.
- The assessment page is in this branch and still needs an independent review.
- `npm run lint:js` is still broken and is not a gate.
- Branch protection on `main` is still an owner setting.
- Prices in the spec are hypotheses. One-time assessment fees are not MRR.

## Next task

Independent review of `/assessments`, still with `LIVE_BILLING` off. Hosted Stripe checkout waits on `GATE-01`.

Do not deploy this to production and do not set `LIVE_BILLING` from an agent.

## Checks

`npm test` runs `scripts/verify.sh`. The Zendesk assertion change is described in `docs/decisions/0005-do-not-retune-mcp-rank.md`.
