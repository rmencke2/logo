# Project status

Updated: 19 Dec 2026 (Europe/Rome). Phase 6 results: `docs/assessment/PHASE_6_RESULTS.md`.

## Current milestone

Phase 6 wired stored intelligence into assessment generation and measured Harbor Ledger, Northline Goods, and Fieldnote. No generated report passed the 85/100 gate. The latest scores are 66, 65, and 68. The best rejected Harbor score remains 77/100. Phase 5A, Phase 5B, Phase 5C, and Phase 6 are in review, not done.

Catalog seed, deterministic assessment, and test-mode entitlement remain behind `COMMERCIAL_ASSESSMENTS`, default off. `LIVE_BILLING` is off. Nothing in this status authorizes a deploy.

## Current branch

- Phase 6 branch: `cursor/phase-6-assessment-intelligence-34b4`
- Phase 5C branch: `cursor/phase-5c-adaptive-intelligence-34b4`
- Phase 5B branch: `cursor/phase-5b-deep-intelligence-34b4`
- Phase 5A branch: `cursor/phase-5a-intelligence-34b4`
- Base: `origin/main` at `3e389a6`, which already contains the merged assessment stack
- The 19 Dec handoff still named `cursor/intelligence-experiment-aee2`. That branch was later merged to `main`.

## Last verified environment

Local Linux, Node v22.24.0, 19 Dec 2026.

- `bash scripts/verify-native.sh` exited 0.
- `node scripts/verify-assessment-harness.js` exited 0.
- `node scripts/verify-assessment-release.js` exited 1.
- `scripts/run-live-assessment.js` exited 2 when live model settings were unset. No model call was made.

`ASSESSMENT_MODEL_API_KEY` was present in the environment and was not printed. Production credentials were not read.

## Assessment scores

| Phase | Score | Record |
|---|---:|---|
| 3B | 69 | `docs/assessment/PHASE_3B_LIVE_BASELINE.md` |
| 3C | 72 | `docs/assessment/PHASE_3C_COMMERCIAL_INTELLIGENCE.md` |
| 3E | 69 | `docs/assessment/PHASE_3E_PIPELINE_RELIABILITY.md` |
| 4A | 67 | `docs/assessment/PHASE_4A_COMMERCIAL_ADVISORY.md` |
| 4B fixture run B | 77 | `docs/assessment/PHASE_4B_INTELLIGENCE_EXPERIMENT.md` |
| 4B fixture run C | 73 | same record |
| 6 Harbor Ledger | 66 | `docs/assessment/PHASE_6_RESULTS.md` |
| 6 Northline Goods | 65 | same record |
| 6 Fieldnote | 68 | same record |

All of these reports are rejected internal QA. `independent` is false.

## Implemented

- Premium assessment pipeline, deterministic finance, workflow validation, canonical recommendations, and advisory review.
- Live research with SSRF checks, plus a seeded Harbor research fixture.
- Vendor help-center `/articles/` pages can count as capability evidence. Other `/articles/` paths remain roundups.
- Native verification, assessment harness, and fixture tests.

## Implemented in Phase 5A

- Versioned JSON intelligence store and deterministic enrichment.
- Submission enqueue that does not block acceptance.
- Bounded 25-listing catalog pilot and inspectable records.
- Business library, implementation patterns, and cross-business matching matrices.
- Live assessment research can read stored intelligence before external search.

## Implemented in Phase 5B

- Hardened JSON intelligence store with lock, atomic write, backup recovery, and idempotent persist.
- Tier 1 deterministic enrichment and Tier 2 model-assisted extraction with excerpt validation.
- Ten inspectable deep profiles, independent review records, and a Phase 5A versus 5B matching comparison.

## Implemented in Phase 5C

- Independent re-review of the repaired Phase 5B claims, followed by an author downgrade of remaining unsupported claims.
- Local-first processing, intelligence depth levels, on-demand jobs, demand ranking, incremental refresh, and budget ceilings.
- Feature-flagged sponsored enrichment design with live billing still off.
- Bounded 10-product benchmark of deep, deterministic, and local-first strategies.

## Implemented in Phase 6

- Assessment generation reads stored intelligence, matches required capabilities, discovers products beyond the deep cohort, and reuses fresh stack records.
- Harbor Ledger, Northline Goods, and Fieldnote were generated without profile edits and rejected below 85/100.
- Independent commercial review judged none of the three reports worth $49.

## Still not done

- Independent human review of the remaining deep claims.
- Unrestricted catalog backfill.
- A publishable Harbor, Northline Goods, or Fieldnote assessment.

## Decisions

- `docs/decisions/0001-keep-the-stack.md` through `docs/decisions/0012-premium-model-pipeline.md`
- Assessment prices in the spec are hypotheses. One-time fees are not MRR.
- The golden Harbor pack is a quality reference. The generator must not import it.

## Risks and blockers

- `GATE-01` stays blocked for a real Stripe secret, a customer sample, and production sign-off.
- QuickBooks Online documentation retrieval is intermittent. Native capability and price stay unknown until an official page is retrieved.
- `npm run lint:js` is broken and is not a gate.
- Branch protection on `main` is an owner setting.
- Human review is required. Independent Phase 5C reviews rejected remaining timeout and budget gaps; later fixes are not independently accepted.

## Next task

Owner review of `docs/assessment/PHASE_6_RESULTS.md`, `docs/assessment/PHASE_6_COMMERCIAL_REVIEW.md`, and `docs/assessment/PHASE_6_INDEPENDENT_CODE_REVIEW.md`. Do not deploy. Do not set `LIVE_BILLING`. Do not start an unrestricted backfill. Do not release the rejected Phase 6 assessments.

## Checks

`npm test` runs `scripts/verify.sh`, which runs `scripts/verify-native.sh`.
