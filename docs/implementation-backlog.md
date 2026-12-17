# Implementation backlog

Source of truth for status: [TASKS.yaml](./TASKS.yaml). This file is the map. Do not mark work done here.

## Verdict

The harness is installed and the repository can be verified locally. It is not ready to charge for an assessment or to start the paid slice. Catalog and discovery fixture work can start after this branch is reviewed. Checkout cannot start until sandbox billing and a sample assessment exist.

## Graph

```
GATE-01 owner inputs (blocked)
BOOT-01 audit -------- review
    \
     BOOT-02 contracts and verify.sh -- review
         \
          CAT-01 evidence-backed seed -------- todo
              \
               DISC-01 task match on fixtures -- todo
                   \
                    ADV-01 intake + free preview
                        \
                         ADV-02 paid report e2e
GATE-01 + BOOT-02 -> PAY-01 sandbox entitlement (blocked on GATE-01)
ADV-02 + owner signoff -> REL-01 staging acceptance (blocked)
```

`PAY-01` can be built in parallel with `CAT-01` only after `GATE-01` is cleared. It must not merge an entitlement that production can grant.

## First pull request

This branch: audit docs, decisions, native verify script, pull-request workflow, commercial flags defaulting off, MCP tool contract test, isolated SQLite test, Zendesk golden-test correction.

Next pull request after review: `CAT-01` only. Map a small set of business Top 100 listings into provider, capability, and evidence records. Label report-sourced fields as claims. No checkout, no new public marketing page.

## Effort shape (not a calendar)

- `CAT-01`: one migration, one mapper from existing JSON, fixture tests. No new dependency.
- `DISC-01`: new ranker module plus a judged fixture file. Does not edit `textRelevance`.
- `ADV-01`: one EJS intake, validation, org ownership, preview of three items, flag off in production.
- `PAY-01`: Stripe test webhook and entitlement rows. Blocked on secrets.
- `ADV-02`: wires preview to entitlement. Depends on the two above.
- `REL-01`: staging smoke, analytics reconciliation, owner acceptance. No production deploy from an agent.

## Parallelism

One owner for the SQLite migration and `docs/API_CONTRACTS.md`. Directory JSON and MCP tool handlers stay untouched unless a regression test fails.
