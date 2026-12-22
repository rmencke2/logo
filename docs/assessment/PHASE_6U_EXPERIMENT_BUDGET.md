# Phase 6U experiment budget

Date: 20 Dec 2026, Europe/Rome.

Declared before execution.

| Item | Limit |
| --- | --- |
| Model | `gpt-6.2-sol` |
| Ceiling | `$3` per business. Two businesses. Combined model ceiling `$6` |
| Calls | One senior-advisor call and at most one repair per business |
| Retrieval | Official-page fetch only. Retrieval cost recorded as `$0` because no paid search API is used. At most 28 pages per business |
| Harbor regression | Reuse the saved Phase 6T.2 packet. Do not regenerate Harbor to test rendering |
| Repairs | Targeted deterministic repairs from saved artifacts before any additional full model call |
| Out of scope | Complete assessments, deployment, live billing, commercial release |

Spend stays fail-closed unless `ASSESSMENT_ALLOW_MODEL_SPEND=1` is set for the generation command.

Northline Goods `order-status` and Fieldnote `support-drafts` are the only generation targets. The frozen Harbor reference and the successful automated Harbor packet are evaluation targets. They are not production authoring content.

## Actuals

Recorded after execution. Later recomposes used saved advisor output and made no model call.

| Item | Northline Goods | Fieldnote |
| --- | --- | --- |
| Model | `gpt-6.2-sol` | `gpt-6.2-sol` |
| First senior-advisor call | Cost unrecovered. The first run failed before the manifest was written. | `$0.156` |
| Repair call | `$0.1459` | `$0.1713` |
| Recorded model cost | At least `$0.1459` | `$0.3273` |
| Original generation latency | Not recovered | `205439` ms |
| Current recompose latency | `3295` ms | `3839` ms |
| Retrieval cost | `$0` | `$0` |
| Current pages fetched | 9 | 9 |
| Current customer evidence pages | 8 | 9 |
| Validation failures after repair | None | None |

Known recorded model spend is at least `$0.4732`, plus the unrecovered Northline first call. That remains inside the `$3` per-business and `$6` combined ceilings only if the unrecovered Northline call stayed inside the remaining Northline budget. The saved repair cost alone is inside that budget. No additional full model call was made for the later repairs.

Harbor regression reused the saved Phase 6T.2 packet. Recompose cost was `$0`. Model calls: none.
