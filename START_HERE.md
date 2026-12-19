# Start here

Current assessment handoff: `docs/assessment/PHASE_5A_HANDOFF.md`.

That file is the entry point for a new coding session. It records the branch, commit, pull request stack, what is implemented, what is only proposed, the Harbor score history, and the commands that were re-run on 19 Dec 2026 (Europe/Rome).

## Read before editing

1. `AGENTS.md`
2. `docs/assessment/PHASE_5A_HANDOFF.md`
3. `docs/PRODUCT_SPEC.md`
4. `docs/ENGINEERING_HARNESS.md`
5. `docs/TASKS.yaml`
6. `docs/PROJECT_STATUS.md`

Phase 5A, Influzer Intelligence Foundation, has not been started. Do not deploy. Do not enable `LIVE_BILLING`. Do not start a catalog-wide backfill.

## Current base

Assessment work is on `cursor/intelligence-experiment-aee2`, pull request https://github.com/rmencke2/logo/pull/254. Fetch that branch and start from its tip. The Phase 4B code commit is `5b7a15c`. The branch is stacked on `cursor/commercial-advisory-aee2`. `main` does not contain this assessment stack.

## Historical kickoff

The harness was installed on 16 Dec 2026 (Europe/Rome). The original bootstrap tasks `BOOT-01` and `BOOT-02` are done. Their audit remains in `docs/CURRENT_STATE.md`. Later assessment phases are listed in the Phase 5A handoff. Do not treat the 16 Dec audit as the current assessment status.

## Owner inputs

Staging or test environment, sandbox billing through a secret manager, and owner approval for deploy, live billing, or a production backfill. If those are unavailable, use synthetic fixtures and keep billing off. Never print API keys.
