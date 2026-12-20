# Phase 6U results

Date: 20 Dec 2026, Europe/Rome. Status: ready for owner review. Commercial release is not approved.

Phase 6U tested whether the Harbor playbook architecture can produce a comparable single-opportunity playbook for two other synthetic businesses. The profiles were not rewritten. Complete assessments were not generated. Nothing was deployed, billed, or merged. The `$49` price and the 85/100 complete-assessment gate are unchanged.

## Delivered

- Northline Goods order-status playbook: `docs/assessment/phase-6u/northline-goods-order-status/`
- Fieldnote support-drafts playbook: `docs/assessment/phase-6u/fieldnote-support-drafts/`
- Canonical JSON, commercial decision records, evidence ledgers, research archives, HTML, PDF, and toolkits in those folders
- Independent reviews: first pass 67 and 73, pass 2 at 76 and 81, pass 3 at 80 and 83
- Comparison: `docs/assessment/PHASE_6U_COMPARISON.md`
- Budget and actuals: `docs/assessment/PHASE_6U_EXPERIMENT_BUDGET.md`
- Harbor regression reference: `docs/assessment/reference/harbor-supplier-bill-auto-v1/MANIFEST.json`

The Harbor frozen reference and the automated Harbor 84 packet were evaluation targets. They were not production authoring content.

## Opportunities

Northline Goods `order-status` is supported by the profile: four support people, 12 hours a week in total, `$28`, about 400 tickets a month, Shopify and Gmail, no refund and no order edit. Weekly labor is `$336`.

Fieldnote `support-drafts` is supported by the profile: six support people, 5 hours a week each, `$80`, Intercom and Notion, a person sends, payment data excluded. Weekly labor is `$2,400`. Sales notes stay outside this playbook.

## Scores

| Packet | Score | Automatic-failure verdict |
| --- | ---: | --- |
| Harbor automated benchmark | 84 | Pass |
| Northline first pass | 67 | Fail |
| Northline pass 2 | 76 | Pass |
| Northline pass 3 | 80 | Pass |
| Fieldnote first pass | 73 | Fail |
| Fieldnote pass 2 | 81 | Pass |
| Fieldnote pass 3 | 83 | Pass |

These are playbook scores. They are not comparable to the 85/100 complete-assessment gate. Pass 3 found no critical findings. Neither packet was judged fully comparable to Harbor 84. The Fieldnote gap is 1 point. The Northline gap is 4 points. Minor score variation is not treated as conclusive architectural success or failure.

## Remaining gaps

Northline: the fail branch still stays with the manual process until a documented specialist path exists. The profile names no specialist, and no official specialist page was retrieved. JSON still stores `hubdoc_ceiling: null`. The pass-3 reviewer also reported that live Shopify yearly-view prices differed from the archived yearly figures, while monthly prices still matched. The packet cites the archived retrieval.

Fieldnote: the documented path still says to prepare a reply or Copilot draft, while the setup steps say to leave Copilot off for the first dry run. JSON still cites a missing E10 and still calls some published prices unmapped.

## Regression

`node scripts/recompose-playbook.js --from docs/assessment/phase-6t2/harbor-ledger-supplier-bills --out /tmp/harbor-6u-regression` exited 0 with cost `$0` and no model call. The recomposed Harbor markdown matched the saved Phase 6T.2 markdown. The saved Harbor packet was not overwritten.

`bash scripts/verify-native.sh` passed. `node scripts/verify-assessment-harness.js` passed. `node scripts/verify-assessment-release.js` exited 1. Spend without `ASSESSMENT_ALLOW_MODEL_SPEND=1` exits 2 and makes no model call.

## Recommended next step

Owner review of the two generalization packets. Do not begin complete business blueprint generation, deployment, live billing, or commercial release without approval.
