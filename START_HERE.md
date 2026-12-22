# Start here

Newest, 22 Dec 2026, local branch `fix/public-beta-readiness-and-pilot-fixes`: `docs/assessment/PUBLIC_BETA_IMPLEMENTATION.md` (the public beta, built and tested locally, off by default, not deployed), `docs/assessment/PUBLIC_WEBSITE_BETA_READINESS.md` (the readiness memo behind it) and `docs/assessment/REASONING_PILOT_FIXES.md` (review fixes, method `b687c4e6…`, still not approved to run).

Current assessment work: `docs/assessment/REASONING_PILOT.md`, a small offline-built reasoning pilot that waits for its cases and review, and `docs/assessment/OWNER_FEEDBACK_PLAN.md`. R3 review: `docs/assessment/PHASE_7I_R3_INDEPENDENT_REVIEW.md`. R3 results: `docs/assessment/PHASE_7I_R3_RESULTS.md`. Reviewer handoff: `docs/assessment/PHASE_7I_R3_HANDOFF.md`. R2 results: `docs/assessment/PHASE_7I_R2_RESULTS.md`. First Phase 7I results: `docs/assessment/PHASE_7I_RESULTS.md`. Phase 7H results: `docs/assessment/PHASE_7H_RESULTS.md`. Phase 7G results: `docs/assessment/PHASE_7G_RESULTS.md`. Phase 7F review: `docs/assessment/PHASE_7F_COMMERCIAL_REVIEW.md`. Phase 7E decision: `docs/assessment/PHASE_7E_DECISION.md`. The Phase 7D handoff remains `docs/assessment/PHASE_7D_HANDOFF.md`.

That file is the entry point for a new coding session. It records the branch stack, exact baseline commit, pull requests, what is implemented, what is independently validated, frozen benchmarks, remaining deficiencies, approved Phase 7C direction, costs, and the commands re-run for this closeout.

The executable start prompt is `docs/assessment/PHASE_7C_START_PROMPT.md`.

## Read before editing

1. `AGENTS.md`
2. `docs/assessment/PHASE_7E_DECISION.md`
3. `docs/assessment/PHASE_7D_HANDOFF.md`
4. `docs/assessment/PHASE_7C_HANDOFF.md`
5. `docs/assessment/PHASE_7C_START_PROMPT.md`
6. `docs/PRODUCT_SPEC.md`
7. `docs/assessment/MASTER_PRODUCT_SPEC.md`
8. `docs/ENGINEERING_HARNESS.md`
9. `docs/TASKS.yaml`
10. `docs/PROJECT_STATUS.md`
11. `docs/assessment/QUALITY_STANDARDS.md`
12. `docs/assessment/COMMERCIAL_RUBRIC.md`

Phase 7H looks for the cause of the work before choosing a tool. It is on local branch `resume/phase-7h` and stopped for owner review. It is not scored, and nobody independent has compared it with Phase 7G. Phase 7G corrected the Phase 7F review findings and was reviewed at Northline 84/100 and Redcedar 77/100. Phase 7F was reviewed at Northline 85/100 and Redcedar 82/100. Phase 7E results follow. Phase 7E stopped for owner review. Fieldnote remains 89/100 and Harbor remains 88/100. The solution-architect Northline packet scored 84/100 and Redcedar scored 81/100. Northline was judged to make $49 of preparation plausible. Redcedar was not. Neither passed the 85 gate. Commercial release is not approved. Do not deploy. Do not enable `LIVE_BILLING`. Do not merge without owner approval. Read `docs/assessment/PHASE_7E_RESULTS.md`.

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
