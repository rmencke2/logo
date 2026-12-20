# Phase 6T.1 results

Date: 20 Dec 2026, Europe/Rome. Status: ready for owner review. Commercial release is not approved.

## Delivered

- Quality-gap analysis: `docs/assessment/PHASE_6T1_QUALITY_GAP.md`
- Deterministic commercial plans, compatibility restrictions, retrieval catalog, and canonical decision record in `services/playbook/`
- Targeted regression tests: `scripts/test-playbook-commercial.js`
- Independent fix reviews: `docs/assessment/PHASE_6T1_FIX_REVIEW.md` (block generation) and `docs/assessment/PHASE_6T1_FIX_REVIEW_2.md` (approve one generation)
- Experiment budget: `docs/assessment/PHASE_6T1_EXPERIMENT_BUDGET.md`
- Revised automated Harbor packet: `docs/assessment/phase-6t1/harbor-ledger-supplier-bills/`
- Canonical decision record: `docs/assessment/phase-6t1/harbor-ledger-supplier-bills/commercial-decision-record.json`
- Evidence ledger: `docs/assessment/phase-6t1/harbor-ledger-supplier-bills/evidence-ledger.json`
- Independent commercial review: `docs/assessment/PHASE_6T1_COMMERCIAL_REVIEW.md`
- Comparison: `docs/assessment/PHASE_6T1_COMPARISON.md`

The frozen reference remains an evaluation target. It was not copied into the advisor. The rejected 67/100 packet remains at `docs/assessment/phase-6t/harbor-ledger-supplier-bills/`.

## Generation measurements

Declared before execution: model `gpt-6.2-sol`, ceiling `$3`, one senior-advisor call and at most one repair, retrieval cost `$0`.

Actual generation: model `gpt-6.2-sol`, cost `$0.4748`, latency `258472` ms, retrieval cost `$0`, retrieval latency `3646` ms, 24 official pages fetched, 10 pages reused, budget `$3`. Calls: senior-advisor `$0.2234`, repair `$0.2514`. Validation failures: none.

Spend without `ASSESSMENT_ALLOW_MODEL_SPEND=1` exits 2 and makes no model call.

## Scores

| Packet | Score | Verdict |
| --- | ---: | --- |
| Frozen reference | 84 | Evaluation target |
| Previous automated Harbor packet | 67 | Reject |
| Revised automated Harbor packet | 78 | Pass, no automatic failure. Not materially comparable to 84 |

Dimension comparison:

| Dimension | Previous 67 | Revised 78 | Reference 84 |
| --- | ---: | ---: | ---: |
| Business relevance | 15 | 17 | 18 |
| Decision usefulness | 14 | 16 | 17 |
| Evidence quality | 14 | 16 | 17 |
| Implementation actionability | 13 | 15 | 16 |
| Customer effort eliminated | 11 | 14 | 16 |

The two automatic failures from the 67 packet are repaired: 160 two-credit bills now size to Gold, and Simple Start unpaid-bill restrictions are present, sourced, and conditional. Remaining defects are customer-facing commercial completeness, toolkit JSON dumps, leftover evidence pages, schema dumps, and missing specialist trial click paths.

Northline and Fieldnote generalization is not recommended.

## Checks

- `node scripts/test-playbook-commercial.js` passed
- `node scripts/test-playbook.js` passed
- `bash scripts/verify-native.sh` passed
- `node scripts/verify-assessment-harness.js` passed
- `node scripts/verify-assessment-release.js` exited 1, as required while release remains closed
- `scripts/generate-playbook.js` exited 2 when spend was unset. No model call was made.

## Stop

Do not deploy, enable billing, lower the `$49` price, change the 85/100 complete-assessment gate, generate Northline or Fieldnote playbooks, or claim commercial readiness. Willingness to pay is unknown.
