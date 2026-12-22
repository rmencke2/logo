# Phase 7D experiment budget

Date: 21 Dec 2026, Europe/Rome. Declared before any Phase 7D live retrieval or model call.

## Scope

One bounded repair cycle for Northline Goods and Redcedar Freight. Fieldnote and Harbor packets stay frozen. No catalog-wide enrichment. No deployment, billing, customer release, price change, or rubric change.

## Limits

| Item | Limit |
| --- | --- |
| Model | `gpt-6.2-sol` |
| Northline repair | `$0` deterministic composition from retrieved official pages. No advisor call |
| Redcedar repair | `$0` deterministic composition from retrieved official pages. No advisor call |
| Clarification experiment | `$0`. Deterministic comparison. No model call |
| Combined Phase 7D ceiling | `$0` model spend. A model call requires a later owner decision |
| Retrieval | Official pages only. Retrieval cost `$0`. At most 12 new pages across both repairs |
| Independent review | No paid authoring call. Reviewers do not edit packets |

Spend stays fail-closed. This phase does not set `ASSESSMENT_ALLOW_MODEL_SPEND=1`.

A retrieved page is documentation, not account proof. A blocked page does not end discovery. Unsupported capabilities stay unverified.
