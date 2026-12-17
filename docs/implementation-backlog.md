# Implementation backlog

Source of truth for status: [TASKS.yaml](./TASKS.yaml). This file is the map. Do not mark work done here.

## Verdict

Independent review approved the local commercial slice. It seeds the business directory, ranks tasks without calling a model, and grants a report only after a signed test webhook. It does not call Stripe and it does not deploy. `GATE-01` remains the stop for a live charge. `/assessments` is the intake page and still needs its own review.

## Graph

```
GATE-01 owner inputs (blocked for live billing and production)
BOOT-01 and BOOT-02 -- review
CAT-01, DISC-01, ADV-01, PAY-01, ADV-02 -- review on the commercial slice
REL-01 -- blocked until owner sign-off
```

`PAY-01` verifies signed webhooks locally. It does not call Stripe, and a deploy must not turn on `LIVE_BILLING`.

## Pull requests

The harness pull request is the audit and `npm test` gate. This branch is the catalog, ranker, assessment API, and webhook entitlement. Neither is marked done until an independent review finishes.

## Effort shape (not a calendar)

- `CAT-01`: one migration, one mapper from existing JSON, fixture tests. No new dependency.
- `DISC-01`: new ranker module plus a judged fixture file. Does not edit `textRelevance`.
- `ADV-01`: one EJS intake, validation, org ownership, preview of three items, flag off in production.
- `PAY-01`: Stripe test webhook and entitlement rows. Blocked on secrets.
- `ADV-02`: wires preview to entitlement. Depends on the two above.
- `REL-01`: staging smoke, analytics reconciliation, owner acceptance. No production deploy from an agent.

## Parallelism

One owner for the SQLite migration and `docs/API_CONTRACTS.md`. Directory JSON and MCP tool handlers stay untouched unless a regression test fails.
