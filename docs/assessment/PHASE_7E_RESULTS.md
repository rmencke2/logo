# Phase 7E results

Date: 21 Dec 2026, Europe/Rome. One architect experiment per benchmark. Stopped for owner review.

## Scores

| Packet | Phase 7D | Phase 7E | 85 gate | $49 judgment | Commercial release |
| --- | ---: | ---: | --- | --- | --- |
| Fieldnote | Frozen 89 | Not regenerated | Passed earlier | Not re-scored | Not a release |
| Harbor Ledger | Frozen 88 | Not regenerated | Passed earlier | Not re-scored | Not a release |
| Northline Goods | 83 | 84 | Failed | Plausible preparation value. Not willingness to pay | Not accepted |
| Redcedar Freight | 79 | 81 | Failed | Not found. Not willingness to pay | Not accepted |

Reviews: `docs/assessment/PHASE_7E_COMMERCIAL_REVIEW.md`, `docs/assessment/PHASE_7E_NORTHLINE_REVIEW.md`, `docs/assessment/PHASE_7E_REDCEDAR_REVIEW.md`.

Redcedar's commercial and technology floors, which failed in Phase 7D, passed in this review. The total still fails the gate. Northline's commercial score rose because the packet now specifies a staff-operated draft and keeps it labeled as a hypothesis.

## What the experiment produced

The preferred Northline hypothesis turns approved status fields into an unsent reply. It does not connect an assistant to Shopify, and it does not treat a label as proof of shipment. The preferred Redcedar hypothesis does the same from a status a coordinator has already checked. ShipStation retrieval stays unverified. The v2 status enum is not customer tracking progress.

Prompts, synthetic examples, workflow graphs, and capability tables are in `docs/assessment/phase-7e/`. Combined model spend was `$0.1400`. Retrieval cost was `$0`.

## Recommendation

Keep the architect as a hypothesis step on the existing advisor path when a drafting product cannot be verified. See `docs/assessment/PHASE_7E_DECISION.md`.

## Release blockers

- Neither packet reaches 85/100.
- Redcedar was not judged to provide $49 of preparation value.
- The assistant supplier, price, and data-handling terms are unresolved. Northline EU handling is unresolved.
- `node scripts/verify-assessment-release.js` exits 1.
- Owner review is required. Do not deploy, enable billing, change $49, or merge without approval.
