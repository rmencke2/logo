# Phase 6T.2 experiment budget

Date: 20 Dec 2026, Europe/Rome.

Declared before execution.

| Item | Limit |
| --- | --- |
| Model | None for the recompose. Do not call the advisor again to recover facts already in saved JSON |
| Ceiling | `$0` model spend |
| Calls | Zero advisor calls. One saved Phase 6T.1 advisor call avoided |
| Retrieval | Reuse the saved Phase 6T.1 research archive. Fetch one official page only if a material documented fact is missing from that archive |
| Out of scope | Complete assessments, Northline or Fieldnote generation, deployment, live billing |

Spend stays fail-closed unless `ASSESSMENT_ALLOW_MODEL_SPEND=1` is set for a generation command. This phase recomposes the saved packet. It does not authorize a new advisor generation.

## Actual

The first recompose fetched one official AutoEntry trial page because those terms were missing from the saved archive. Later recomposes reused that page. Current manifest: model spend `$0`, advisor calls `0`, model calls avoided `1`, pages fetched `0`, reused pages `24`, retrieval cost `$0`.
