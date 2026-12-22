# Phase 6T results

Date: 20 Dec 2026, Europe/Rome. Status: ready for owner review. Commercial release is not approved.

## Delivered

- Frozen reference: `docs/assessment/reference/harbor-supplier-bill-v1/`
- Contract: `docs/assessment/PLAYBOOK_CONTRACT.md`
- Generator: `services/playbook/` and `scripts/generate-playbook.js`
- Automated Harbor packet: `docs/assessment/phase-6t/harbor-ledger-supplier-bills/`
- Comparison: `docs/assessment/PHASE_6T_COMPARISON.md`
- Independent review: `docs/assessment/PHASE_6T_COMMERCIAL_REVIEW.md`
- Generalization proposal: `docs/assessment/PHASE_6T_GENERALIZATION.md`
- Experiment budget: `docs/assessment/PHASE_6T_EXPERIMENT_BUDGET.md`

## Generation measurements

Successful current generation: model `gpt-6.2-sol`, cost `$0.3036`, latency `253615` ms, retrieval cost `$0`, retrieval latency `3315` ms, 18 official pages fetched, budget `$3`.

Earlier packets scored 58 and 65. The current independent review scored 67/100 and rejected the packet. A later re-render added a published-plan reconciliation note and made no new model call. That note was not independently re-reviewed. Spend without `ASSESSMENT_ALLOW_MODEL_SPEND=1` exits 2 and makes no model call.

## Checks

- `node scripts/test-playbook.js` passed
- `bash scripts/verify-native.sh` passed
- `node scripts/verify-assessment-harness.js` passed
- `node scripts/verify-assessment-release.js` exited 1, as required while release remains closed

## Stop

Do not deploy, enable billing, generate Northline or Fieldnote playbooks, or claim commercial readiness. Willingness to pay is unknown.
