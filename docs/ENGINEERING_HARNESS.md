# Engineering harness — bootstrap and execution

Current assessment state is in `docs/assessment/PHASE_6S_HANDOFF.md`. Product direction is in `docs/assessment/PHASE_6S_PRODUCT_DIRECTION.md`. Phase 6U results are in `docs/assessment/PHASE_6U_RESULTS.md`. Phase 7A preflight is in `docs/assessment/PHASE_7A_PREFLIGHT.md`. Phase 6T.2 results are in `docs/assessment/PHASE_6T2_RESULTS.md`. Phase 6R Checkpoint D remains in `docs/assessment/PHASE_6R_CHECKPOINT_D.md`. Phase 6 remains in `docs/assessment/PHASE_6_RESULTS.md`. Phase 5C remains in `docs/assessment/PHASE_5C_RESULTS.md`. Phase 5B remains in `docs/assessment/PHASE_5B_RESULTS.md`. Phase 5A remains in `docs/assessment/PHASE_5A_RESULTS.md`. The bootstrap notes below remain the installation record. They are not a claim that live assessment work has not happened.

This harness is installed. `bash scripts/verify.sh` is the general engineering command, and `.github/workflows/verify.yml` runs it on pull requests. Assessment controls live in `node scripts/verify-assessment-harness.js`. Playbook checks are `node scripts/test-playbook.js`, `node scripts/test-playbook-commercial.js`, `node scripts/test-playbook-completeness.js`, and `node scripts/test-playbook-generalization.js`. A saved Harbor playbook can be recomposed without a model call by `node scripts/recompose-playbook.js`. A saved Northline or Fieldnote playbook can be recomposed by `node scripts/recompose-saved-playbook.js`. A premium assessment is not approved until `node scripts/verify-assessment-release.js` exits 0. The inventory is `docs/assessment/HARNESS_INVENTORY.md`. Preserve existing agent instructions and CI; merge rather than overwrite.

## Bootstrap (blocking)
- Inventory repository stack, routes, schema, migrations, authentication, MCP tools, data sources, analytics, deployment, billing and existing tests. Run baseline checks without changing production. Document commands, versions, known failures and limitations in CURRENT_STATE.md.
- Create ARCHITECTURE.md, API_CONTRACTS.md, DATA_MODEL.md, SECURITY.md, DESIGN_SYSTEM.md and decisions/ as specified in PRODUCT_SPEC.md. Reconcile conflicting requirements explicitly. Record current production contracts and rollback strategy.
- Populate TASKS.yaml with small, independently reviewable issues and dependencies. Lead owns integration and schema changes. Use isolated worktrees/branches; avoid simultaneous edits to shared migrations and lockfiles. Review contracts before parallel work.
- Configure native format/lint, typecheck (or equivalent static analysis), unit, integration, end-to-end, build, migration and security checks. Wire actual commands into scripts/verify.sh or the native task runner and required CI checks. Missing checks must fail or be explicitly approved as not applicable with a rationale. Never use placeholder success commands.
- Set up isolated test DB, deterministic seed data, test payment credentials, mock external calls, staging and a safe feature-flag default. Test environment must not be able to access production write credentials. Record setup in README. Protect main branch with review and required checks; human owner configures permissions if agents lack access.

## First commercial vertical slice
A business user can enter goals and current stack, receive grounded recommendations and a free preview, purchase a premium assessment using test billing, and retrieve the full report. No vendor dashboard or marketplace settlement is necessary for this slice. Catalog evidence and ranking must be real or clearly labeled synthetic in tests. Include failure and retry states.

## Mandatory acceptance scenarios
- Existing directory URLs and MCP discovery calls still work; regression tests cover prior behavior.
- Assessment creation validates inputs, enforces ownership, and handles timeout/retry without duplication. Recommendations link to evidence; missing information is labeled unknown.
- Unpaid user cannot access premium report by direct API, altered client state or guessed ID. Another tenant cannot read or export it. Shared report access is explicit and revocable if sharing is implemented.
- Test payment uses signed webhook and verifies expected product, amount, currency and account; duplicate or reordered events cannot double-grant entitlements. Failed or canceled payment does not unlock report. Refund/revocation policy tested as applicable.
- Analytics record allowlisted events and deduplicate; no credentials, sensitive queries or unauthorized buyer details. Synthetic data is labeled, not reported as actual activity.
- Accessibility keyboard navigation, responsive layout, loading/empty/error states. Build and smoke tests succeed in staging or equivalent isolated environment.
- For future vendor work: claim requires verification; cross-tenant access denied; paid plan cannot affect organic ranking; lead delivery requires recipient-specific consent and idempotency.
- For future API work: scoped keys, hashed storage, rate limits, revocation, schema compatibility and safe error responses. No arbitrary execution of discovered servers.

## Evidence and review
Each task contains ID, objective, dependencies, owner, acceptance criteria, status, branch/commit, test commands/results, evidence paths and blockers. Status: todo, in_progress, blocked, review, done. Done requires code plus tests, verified acceptance, review, documentation, migration/rollback notes where relevant. A failed baseline must be recorded separately; it is not permission to introduce regressions. Reviewer checks actual diff, runs tests independently where feasible, challenges edge cases and rejects incomplete work. CI must run against the same commit. No merging with unresolved critical/high findings.

## Approval gates
Owner approves commercial scope changes, pricing activation, live billing, production deployments, destructive changes, new external data sharing and material security/privacy decisions. Agents may proceed autonomously on reversible, scoped local/staging work. Record decisions in docs/decisions/. If a blocker prevents safe execution, mark task blocked and proceed only with independent tasks.

## Observability and commercial validation
Instrument assessment_started, assessment_completed, preview_viewed, checkout_started, payment_confirmed, report_unlocked with minimal allowlisted metadata. Define event semantics and source of truth; reconcile billing events. Track paid organizations, recurring MRR, one-time revenue, conversion, report generation cost and retention separately. Set cost ceilings and rate limits before public launch. Validate willingness to pay through real customer pilots; passing tests does not validate market demand.
