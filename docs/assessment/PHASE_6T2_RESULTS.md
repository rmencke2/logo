# Phase 6T.2 results

Date: 20 Dec 2026, Europe/Rome. Status: ready for owner review. Commercial release is not approved.

## Delivered

- Deterministic composition from the canonical commercial decision record in `services/playbook/completeness.js`, `services/playbook/implementation.js`, `services/playbook/render.js`, and `services/playbook/toolkit.js`
- Report completeness and cross-format tests: `scripts/test-playbook-completeness.js`
- Saved-packet recompose without a model call: `scripts/recompose-playbook.js`
- Experiment budget: `docs/assessment/PHASE_6T2_EXPERIMENT_BUDGET.md`
- Recomposed automated Harbor packet: `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/`
- Canonical decision record: `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/commercial-decision-record.json`
- Customer evidence ledger: `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/evidence-ledger.json`
- Internal research archive: `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/research-archive.json`
- Independent commercial reviews: `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW_PASS1.md` (81), `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW_PASS2.md` (83), and `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md` (84)
- Comparison: `docs/assessment/PHASE_6T2_COMPARISON.md`

The frozen reference remains an evaluation target. It was not copied into the advisor. The 78/100 packet remains at `docs/assessment/phase-6t1/harbor-ledger-supplier-bills/`. The rejected 67/100 packet remains at `docs/assessment/phase-6t/harbor-ledger-supplier-bills/`.

Specialist order stays AutoEntry then Dext. The rationale is that published credit rules size the stated volume without a sales quote, while the applicable Dext practice price is unpublished. The reference order was not forced.

## Recompose measurements

Declared before execution: `$0` model spend, zero advisor calls, and one official-page fetch only if a material documented fact was missing from the saved archive.

The first recompose fetched the AutoEntry free-trial help page because those terms were missing from the saved Phase 6T.1 archive. Later recomposes reused that page. The current manifest records cost `$0`, budget `$0`, model calls avoided `1`, pages fetched `0`, reused pages `24`, retrieval cost `$0`, and latency `1285` ms. Calls: none.

Spend without `ASSESSMENT_ALLOW_MODEL_SPEND=1` exits 2 and makes no model call.

## Scores

| Packet | Score | Verdict |
| --- | ---: | --- |
| Frozen reference | 84 | Evaluation target |
| Previous automated Harbor packet | 78 | Pass, no automatic failure |
| First Phase 6T.2 pass | 81 | Pass, no automatic failure |
| Second Phase 6T.2 pass | 83 | Pass, no automatic failure |
| Current recomposed Harbor packet | 84 | Pass, no automatic failure. Materially comparable to the reference |

Dimension comparison:

| Dimension | Previous 78 | First 6T.2 81 | Second 6T.2 83 | Current 84 | Reference 84 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Business relevance | 17 | 17 | 17 | 18 | 18 |
| Decision usefulness | 16 | 17 | 17 | 17 | 17 |
| Evidence quality | 16 | 16 | 17 | 17 | 17 |
| Implementation actionability | 15 | 16 | 16 | 16 | 16 |
| Customer effort eliminated | 14 | 15 | 16 | 16 | 16 |

The independent review found no critical or high findings. Remaining differences are citation, JSON-field hygiene, PDF wrapping, and HTML synthetic files. The review judged those differences minor and not material to commercial usefulness.

Northline Goods and Fieldnote generalization is recommended. Those playbooks were not generated. Complete assessments were not regenerated.

## Checks

- `node scripts/test-playbook-completeness.js` passed
- `node scripts/test-playbook-commercial.js` passed
- `node scripts/test-playbook.js` passed
- `bash scripts/verify-native.sh` passed
- `node scripts/verify-assessment-harness.js` passed
- `node scripts/verify-assessment-release.js` exited 1, as required while release remains closed
- `scripts/generate-playbook.js` exited 2 when spend was unset. No model call was made.

## Stop

Do not deploy, enable billing, lower the `$49` price, change the 85/100 complete-assessment gate, generate complete assessments, or claim commercial readiness. Willingness to pay is unknown. Owner review is required before Phase 6U generation.
