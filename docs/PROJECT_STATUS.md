# Project status

Updated: 16 Dec 2026 (Europe/Rome).

## Current milestone

Harness installed and audited. First paid assessment slice is not started.

## Last verified environment

Local Linux, Node v22.24.0, repository `/agent/repos/logo`, branch `cursor/engineering-harness-readiness-4211`. No staging host was provided. Production credentials were not read.

## Completed tasks and evidence

None marked done until this note. Independent review of `BOOT-01` and `BOOT-02` approved with no required changes. `npm test` passed on that review. `CAT-01` continues on the commercial slice branch.

## Decisions

- `docs/decisions/0001-keep-the-stack.md`
- `docs/decisions/0002-billing-boundary.md`
- `docs/decisions/0003-preserve-routes.md`
- `docs/decisions/0004-verification-gates.md`
- `docs/decisions/0005-do-not-retune-mcp-rank.md`
- `docs/decisions/0006-scope-cut.md`

## Risks and blockers

- No sandbox Stripe price, webhook secret, sample assessment, approval channel, or model-cost ceiling (`GATE-01`). `PAY-01` is blocked.
- No organization or entitlement model yet. Do not bolt assessment access onto `subscription_tier`.
- Sponsored checkout has no webhook. Do not copy that pattern for assessments.
- `npm run lint:js` is broken (ESLint 8 vs Expo flat config). Documented, not bypassed.
- GitHub branch protection and required checks are an owner setting. Catalog cron jobs can still push to the default branch.
- Commercial targets (10 accounts, $5k MRR) are hypotheses. This audit does not validate demand.
- Prices in the spec are hypotheses. One-time assessment fees are not MRR.

## Next task

After this review: the commercial slice branch.

Do not enable live billing or deploy this branch to production.

## Checks

`npm test` is the gate (`scripts/verify.sh`). Results belong in the commit that introduces a change. The pre-change discovery failure and the Zendesk assertion update are described in `docs/CURRENT_STATE.md` and `docs/decisions/0005-do-not-retune-mcp-rank.md`.
