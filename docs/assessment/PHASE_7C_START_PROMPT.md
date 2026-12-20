# Phase 7C start prompt

You are a fresh coding agent. You do not have the previous conversation. Use the repository alone.

## Starting point

1. Fetch `origin/cursor/phase-7c-handoff-2ae6`.
2. Check out that branch.
3. Confirm the tip contains `docs/assessment/PHASE_7C_HANDOFF.md` and `docs/assessment/phase-7b/fieldnote-blueprint/Fieldnote-blueprint.pdf`.
4. Confirm the accepted Phase 7B product commit `9af328c8c62cd56afefd315b66b99b03511fc707` is an ancestor of the tip.
5. Do not start from `main`. `main` does not contain the accepted Phase 7B implementation.
6. Do not start from Phase 6S, Phase 6T, Phase 6U, Phase 7A, or rejected pull request #261.

Record the starting branch and commit before editing.

## Required reading order

1. `AGENTS.md`
2. `START_HERE.md`
3. `docs/assessment/PHASE_7C_HANDOFF.md`
4. `docs/PRODUCT_SPEC.md`
5. `docs/assessment/MASTER_PRODUCT_SPEC.md`
6. `docs/ENGINEERING_HARNESS.md`
7. `docs/TASKS.yaml`
8. `docs/PROJECT_STATUS.md`
9. `docs/assessment/QUALITY_STANDARDS.md`
10. `docs/assessment/COMMERCIAL_RUBRIC.md`
11. `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md`
12. `docs/assessment/PHASE_7B_RESULTS.md`
13. `docs/assessment/PHASE_7B_COMMERCIAL_REVIEW.md`

## Product and commercial objectives

Influzer sells a `$49` personalized AI Business Blueprint. The customer should receive useful, trustworthy commercial advice without conducting dozens of separate LLM conversations.

The blueprint must include personalized analysis, prioritized opportunities, researched technology, existing-software use, pricing and compatibility, current-versus-target AI workflows, financial cases, detailed playbooks, ready-to-use prompts and worksheets, a prioritized roadmap, and evidence-backed reasoning.

The objective is useful commercial advice. Report length and evaluator scores are not the objective.

`$49` stays unchanged. The release gate stays 85/100. Deployment, live billing, and customer release stay disabled unless the owner later approves them.

## Accepted benchmarks

These are frozen. Do not overwrite them. Do not copy them into the generator.

- Harbor supplier-bill playbook 84/100: `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/`
- Northline order-status playbook 80/100: `docs/assessment/phase-6u/northline-goods-order-status/`
- Fieldnote support-drafts playbook 83/100: `docs/assessment/phase-6u/fieldnote-support-drafts/`
- Fieldnote Phase 7A complete blueprint 80/100: `docs/assessment/phase-7a/fieldnote-blueprint/`
- Fieldnote Phase 7B complete blueprint 89/100: `docs/assessment/phase-7b/fieldnote-blueprint/`

Playbook scores and complete-assessment scores are not comparable.

## Architectural constraints

- Preserve public URLs and MCP contracts.
- Keep tenant isolation and backend entitlements.
- Organic ranking never depends on payment.
- Distinguish unknown, claimed, and verified.
- Capacity is not cash.
- A retrieved page is not customer-account proof.
- Documented restrictions are not overridden by positive capability evidence.
- Conditional recommendations are not production authorization.
- Do not invent prices, hours, rates, volumes, plans, click paths, or specialist capabilities.
- Do not enable automatic sends, refunds, Fin, Copilot, Breeze, or MCP unless official evidence and the customer profile support it.
- Do not copy golden or frozen reference reports into the generator.
- The author does not score the packet.

## Approved Phase 7C scope

1. Common blueprint rendering and composition repairs.
2. Stronger AI solution recommendations.
3. Adaptive customer clarification.
4. Complete Harbor and Northline blueprint generation.
5. One previously unseen business benchmark.
6. Independent commercial evaluation.
7. Preparation for a controlled human-customer pilot.

Approved default opportunity materiality threshold: 20% of confirmed modeled business value, with exceptions for strategically important opportunities and inexpensive quick wins. The threshold prioritizes research depth. It does not authorize invented opportunities, financial value, or unsupported vendor recommendations.

## Required test commands

```bash
bash scripts/verify-native.sh
node scripts/verify-assessment-harness.js
node scripts/test-playbook.js
node scripts/test-playbook-commercial.js
node scripts/test-playbook-completeness.js
node scripts/test-playbook-generalization.js
node scripts/test-blueprint.js
node scripts/test-assessment-engine.js
node scripts/test-intelligence-store.js
node scripts/test-intelligence-foundation.js
node scripts/test-intelligence-deep.js
node scripts/test-intelligence-adaptive.js
node scripts/test-assessment-intelligence.js
node scripts/verify-assessment-release.js
```

`node scripts/verify-assessment-release.js` is expected to remain blocked until a premium assessment is independently approved. Do not alter release controls to make it pass.

Without `ASSESSMENT_ALLOW_MODEL_SPEND=1`, live playbook and blueprint commands must exit 2 and make no model call.

## Spending and safety controls

- Spend fails closed unless `ASSESSMENT_ALLOW_MODEL_SPEND=1`.
- A present API key does not authorize spend.
- Do not print secrets.
- Use synthetic fixtures and official public pages.
- Do not deploy, enable live billing, or contact customers.
- Do not merge without owner approval.
- Prefer deterministic repair and recomposition before a new model call.
- Reuse saved research and saved playbooks. Do not repeat paid generation merely to inspect an accepted packet.

## Acceptance criteria

Phase 7C is not accepted by this prompt. The next agent must still:

- Repair the documented rendering and composition deficiencies without dropping playbook content.
- Make AI target recommendations more specific without enabling unverified products.
- Keep unknown customer facts unknown unless the customer supplies them.
- Generate complete Harbor and Northline blueprints and one unseen-business benchmark.
- Obtain independent commercial evaluation against the unchanged rubric.
- Keep the Fieldnote 89/100 packet and earlier playbook benchmarks intact.
- Stop for owner review before any customer pilot, deployment, or billing change.

## Stopping conditions

Stop and report if:

- The starting branch does not contain the Phase 7B Fieldnote packet.
- A required fact is unknown and would have to be invented.
- Spend is not authorized and the work would require a model call.
- A change would weaken the 85 gate, change the `$49` price, or enable release.
- Independent review is unavailable and the packet would otherwise be self-scored.
- The owner has not approved deployment, billing, merge, or customer release.

Do not begin work from this prompt until the reading list above has been read.
