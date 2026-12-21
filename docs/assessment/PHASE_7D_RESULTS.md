# Phase 7D results

Date: 21 Dec 2026, Europe/Rome. One repair cycle. Stopped for owner review.

## Scores

Independent review of the revised packets, using the unchanged rubric:

| Packet | Phase 7C | Phase 7D | Numeric gate | $49 judgment | Commercial acceptance |
| --- | ---: | ---: | --- | --- | --- |
| Fieldnote | 89 | Frozen | Passed in Phase 7B | Not re-scored | Not a release |
| Harbor Ledger | 88 | Frozen | Passed in Phase 7C | Not re-scored | Not a release |
| Northline Goods | 86 | 83 | Failed | Does not plausibly provide $49 of implementation preparation | Not met |
| Redcedar Freight | 79 | 79 | Failed | Does not plausibly provide $49 of implementation preparation | Not met |

The Northline numeric score fell because the revised packet no longer treats a manual draft as an AI solution. That is a correction, not a rubric change. The independent $49 judgment is not willingness to pay.

Reviews: `docs/assessment/PHASE_7D_COMMERCIAL_REVIEW.md`, `docs/assessment/PHASE_7D_NORTHLINE_REVIEW.md`, `docs/assessment/PHASE_7D_REDCEDAR_REVIEW.md`.

## What changed

- Root cause: `docs/assessment/PHASE_7D_ROOT_CAUSE.md`.
- Retrieval continues after a blocked page. HTTP 403 is an unavailable page. HTTP 404 is missing documentation. A v2 API status enum is not a coordinator click path.
- Alternative strategies are compared and none is marked verified. No purchase and no MCP integration is recommended.
- Revised packets: `docs/assessment/phase-7d/northline-goods-blueprint/` and `docs/assessment/phase-7d/redcedar-freight-blueprint/`.
- Clarification comparison: `docs/assessment/phase-7d/clarification/COMPARISON.md`. Arm B records five synthetic answers, changes eligibility mode from conditional to account facts recorded, and does not add a researched capability. The questions are useful before a pilot and do not replace missing vendor evidence.
- Reusable findings are in `docs/assessment/phase-7d/intelligence/`. The live catalog store was not backfilled.

## Release blockers

- No qualified AI drafting product for Northline or Redcedar.
- Northline 83/100 and Redcedar 79/100. Redcedar still misses the commercial and technology floors.
- Commercial acceptance is not met.
- `node scripts/verify-assessment-release.js` exits 1.
- Owner review is required. Do not deploy, enable billing, release customer reports, change $49, or merge without approval.
