# Start here

Current assessment handoff: `docs/assessment/PHASE_7D_HANDOFF.md`. The Phase 7C handoff remains `docs/assessment/PHASE_7C_HANDOFF.md`.

That file is the entry point for a new coding session. It records the branch stack, exact baseline commit, pull requests, what is implemented, what is independently validated, frozen benchmarks, remaining deficiencies, approved Phase 7C direction, costs, and the commands re-run for this closeout.

The executable start prompt is `docs/assessment/PHASE_7C_START_PROMPT.md`.

## Read before editing

1. `AGENTS.md`
2. `docs/assessment/PHASE_7D_HANDOFF.md`
3. `docs/assessment/PHASE_7C_HANDOFF.md`
4. `docs/assessment/PHASE_7C_START_PROMPT.md`
5. `docs/PRODUCT_SPEC.md`
6. `docs/assessment/MASTER_PRODUCT_SPEC.md`
7. `docs/ENGINEERING_HARNESS.md`
8. `docs/TASKS.yaml`
9. `docs/PROJECT_STATUS.md`
10. `docs/assessment/QUALITY_STANDARDS.md`
11. `docs/assessment/COMMERCIAL_RUBRIC.md`

Phase 7D stopped for owner review after one repair cycle. Fieldnote remains 89/100 and Harbor remains 88/100. The revised Northline packet scored 83/100 and the revised Redcedar packet scored 79/100. Neither met commercial acceptance. Commercial release is not approved. Do not deploy. Do not enable `LIVE_BILLING`. Do not start a catalog-wide backfill. Do not merge without owner approval. Read `docs/assessment/PHASE_7D_RESULTS.md`.

## Current base

Fetch `cursor/phase-7c-handoff-2ae6` and start from its tip. That tip contains this handoff on top of the accepted Phase 7B product commit `9af328c8c62cd56afefd315b66b99b03511fc707` from `cursor/phase-7b-blueprint-2ae6`.

Do not start from `main`. `main` does not contain the unmerged intelligence, playbook, or blueprint stack. Do not start from Phase 6S, Phase 6T, Phase 6U, or Phase 7A. Those branches lack the accepted Phase 7B implementation. Do not start from rejected Phase 6 pull request #261.

Historical handoffs remain available:

- `docs/assessment/PHASE_5A_HANDOFF.md`
- `docs/assessment/PHASE_5B_HANDOFF.md`
- `docs/assessment/PHASE_5C_HANDOFF.md`
- `docs/assessment/PHASE_6_HANDOFF.md`
- `docs/assessment/PHASE_6S_HANDOFF.md`

Those files describe earlier branch states. They are not the current starting point.

## Historical kickoff

The harness was installed on 16 Dec 2026 (Europe/Rome). The original bootstrap tasks `BOOT-01` and `BOOT-02` are done. Their audit remains in `docs/CURRENT_STATE.md`. Later assessment phases are listed in the Phase 7C handoff. Do not treat the 16 Dec audit as the current assessment status.

## Owner inputs

Staging or test environment, sandbox billing through a secret manager, and owner approval for deploy, live billing, or a production backfill. If those are unavailable, use synthetic fixtures and keep billing off. Never print API keys.
