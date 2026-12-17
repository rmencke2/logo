# Project status

Updated: 17 Dec 2026 (Europe/Rome), after independent review of the assessment page.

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

## Risks and blockers

- `GATE-01` stays blocked for a real Stripe secret, a customer sample, and production sign-off. The owner allowed local work to continue without those.
- Checkout returns `delivery: "not_sent"`. Turning on a live charge is an approval gate.
- A visitor who already belongs to more than one organization is asked to choose, and the page does not pick one. There is no organization picker yet.
- `npm run lint:js` is still broken and is not a gate.
- Branch protection on `main` is still an owner setting.
- Prices in the spec are hypotheses. One-time assessment fees are not MRR.

## Next task

The saved assessment page shows the full ranked list after a local entitlement. Editing that page keeps the earlier version. The browser print command prints the version on screen and leaves out the site header and buttons. `LIVE_BILLING` stays off. `GATE-01` is still the stop for a hosted charge.

Do not deploy this to production and do not set `LIVE_BILLING` from an agent.

## Checks

`npm test` runs `scripts/verify.sh`. The Zendesk assertion change is described in `docs/decisions/0005-do-not-retune-mcp-rank.md`.
