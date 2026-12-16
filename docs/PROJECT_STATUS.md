# Project status

Updated: 16 Dec 2026 (Europe/Rome), after the local commercial slice.

## Current milestone

Catalog seed, deterministic assessment, and test-mode entitlement are implemented behind `COMMERCIAL_ASSESSMENTS` (default off). Hosted checkout and production are not.

## Last verified environment

Local Linux, Node v22.24.0. `npm test` passed, including the commercial catalog, rank, assessment, and billing scripts. No Stripe API call. Production credentials were not read.

## Completed tasks and evidence

`BOOT-01` and `BOOT-02` are done. Independent review approved them with no required changes, and `npm test` passed on that review.

`CAT-01`, `DISC-01`, `ADV-01`, `PAY-01`, and `ADV-02` are in review on this branch. They are not done until that review finishes.

Seed result from the business Top 100: 97 providers, 19 use cases, 2 skipped rows (no slug). `azure` is listed twice and stored once. No pricing snapshots. No `verified_pass` rows.

## Decisions

- `docs/decisions/0001-keep-the-stack.md` through `docs/decisions/0006-scope-cut.md`
- `docs/decisions/0007-commercial-slice-without-live-billing.md`

## Risks and blockers

- `GATE-01` stays blocked for a real Stripe secret, a customer sample, and production sign-off. The owner allowed local work to continue without those.
- Checkout returns `delivery: "not_sent"`. Turning on a live charge is an approval gate.
- No assessment page. Keyboard and responsive checks are not done.
- `npm run lint:js` is still broken and is not a gate.
- Branch protection on `main` is still an owner setting.
- Prices in the spec are hypotheses. One-time assessment fees are not MRR.

## Next task

Independent review of this slice. After that, an intake page can be added without enabling `LIVE_BILLING`.

Do not deploy this to production and do not set `LIVE_BILLING` from an agent.

## Checks

`npm test` runs `scripts/verify.sh`. The Zendesk assertion change is described in `docs/decisions/0005-do-not-retune-mcp-rank.md`.
