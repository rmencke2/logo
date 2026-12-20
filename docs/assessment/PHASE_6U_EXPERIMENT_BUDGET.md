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
