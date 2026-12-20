# Start here

Current assessment handoff: `docs/assessment/PHASE_6S_HANDOFF.md`.

That file is the entry point for a new coding session. It records the branch stack, exact baseline commit, pull requests #258 through #263, what is implemented, what is experimental or rejected, the Harbor score history, commercial failure causes, artifact paths, and the commands re-run on 20 Dec 2026 (Europe/Rome).

## Read before editing

1. `AGENTS.md`
2. `docs/assessment/PHASE_6S_HANDOFF.md`
3. `docs/assessment/PHASE_6S_PRODUCT_DIRECTION.md`
4. `docs/PRODUCT_SPEC.md`
5. `docs/ENGINEERING_HARNESS.md`
6. `docs/TASKS.yaml`
7. `docs/PROJECT_STATUS.md`

Phase 6S has not been implemented. The next task is a Harbor Ledger supplier-bill reference playbook for owner approval. Do not regenerate complete assessments. Do not deploy. Do not enable `LIVE_BILLING`. Do not start a catalog-wide backfill.

## Current base

Fetch `cursor/phase-6s-handoff-34b4` and start from its tip. That tip contains the Phase 6S handoff on top of product baseline `133f47962b613b73f1a12d25c1e8ad1976644cf2` from `cursor/phase-6r-senior-advisor-34b4`.

Do not start from `main`. `main` does not contain the unmerged intelligence and assessment stack. Do not start from rejected Phase 6 pull request #261.

Historical handoffs remain available:

- `docs/assessment/PHASE_5A_HANDOFF.md`
- `docs/assessment/PHASE_5B_HANDOFF.md`
- `docs/assessment/PHASE_5C_HANDOFF.md`
- `docs/assessment/PHASE_6_HANDOFF.md`

Those files describe earlier branch states. They are not the current starting point.

## Historical kickoff

The harness was installed on 16 Dec 2026 (Europe/Rome). The original bootstrap tasks `BOOT-01` and `BOOT-02` are done. Their audit remains in `docs/CURRENT_STATE.md`. Later assessment phases are listed in the Phase 6S handoff. Do not treat the 16 Dec audit as the current assessment status.

## Owner inputs

Staging or test environment, sandbox billing through a secret manager, and owner approval for deploy, live billing, or a production backfill. If those are unavailable, use synthetic fixtures and keep billing off. Never print API keys.
