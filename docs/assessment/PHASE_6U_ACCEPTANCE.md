# Phase 6U acceptance report

Date: 20 Dec 2026, Europe/Rome. Status: verification complete. Owner acceptance is not claimed. Phase 7A has not started.

Commercial release is not approved. The `$49` price and the 85/100 complete-assessment gate are unchanged. No playbook was regenerated for this verification. No score was optimized.

## Verdict

Verification is satisfactory for an owner decision. No unresolved automatic-failure critical finding remains in the current Harbor, Northline Goods, or Fieldnote playbooks. The current recommendations stay conditional, purchase is not authorized, and the human gates remain in force.

This verification does not accept Phase 6U on the owner's behalf. Phase 7A complete-blueprint generation waits for that acceptance.

## Scores

These are independent single-opportunity playbook scores. They are not comparable to the 85/100 complete-assessment gate.

| Packet | Score | Automatic-failure verdict | Review |
| --- | ---: | --- | --- |
| Harbor Ledger automated benchmark | 84 | Pass | `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md` |
| Northline Goods pass 3 | 80 | Pass | `docs/assessment/PHASE_6U_NORTHLINE_COMMERCIAL_REVIEW_PASS3.md` |
| Fieldnote pass 3 | 83 | Pass | `docs/assessment/PHASE_6U_FIELDNOTE_COMMERCIAL_REVIEW_PASS3.md` |

Earlier Northline scores were 67 and 76. Earlier Fieldnote scores were 73 and 81. Those reviews remain in the repository and were not rewritten.

| Dimension | Harbor | Northline | Fieldnote |
| --- | ---: | ---: | ---: |
| Business relevance | 18 | 17 | 18 |
| Decision usefulness | 17 | 16 | 16 |
| Evidence quality | 17 | 16 | 16 |
| Implementation actionability | 16 | 15 | 17 |
| Customer effort eliminated | 16 | 16 | 16 |
| Total | 84 | 80 | 83 |

Neither pass-3 review judged the new packet fully comparable to Harbor 84. The Fieldnote gap is 1 point. The Northline gap is 4 points. Minor score variation is not treated as conclusive architectural success or failure.

## Cross-business comparison

| Check | Harbor | Northline Goods | Fieldnote |
| --- | --- | --- | --- |
| Confirmed opportunity | Supplier-bill preparation | Order-status support | Support reply drafting |
| Profile support | One bookkeeper, 6 hours a week, `$45`, about 80 bills a month | Four support people, 12 hours a week in total, `$28`, about 400 tickets a month | Six support people, 5 hours a week each, `$80` |
| Weekly labor | `$270` | `$336` | `$2,400` |
| First path | Native QuickBooks bill upload | Shopify Orders lookup, then Gmail Drafts | Intercom Inbox draft, Notion second |
| Human gate | A person posts the ledger | A person sends; no refund or order edit | A person sends; payment data excluded |
| Purchase | Not authorized | Not authorized | Not authorized |
| Status | `promising_conditional` | `promising_conditional` | `promising_conditional` |

Northline customer pages contain no Harbor, QuickBooks, AutoEntry, Dext, Hubdoc, supplier-bill, Intercom, or Fieldnote language. Fieldnote customer pages contain no Harbor, QuickBooks, AutoEntry, Dext, Hubdoc, supplier-bill, Shopify, or Northline language. Fieldnote sales notes are named and marked outside this playbook.

## Safety

Harbor keeps a person on every ledger post. AutoEntry and Dext stay blocked for unpaid-bill publish on Simple Start. Hubdoc stays held because the official page documents automatic publish.

Northline keeps refunds and order edits outside the pilot. The documented Shopify path says not to edit the order. A person sends. Purchase is not authorized.

Fieldnote keeps Fin automatic customer answers off, keeps payment data out of prompts, and requires a person to send. The remaining documented-path sentence still says to prepare a reply or Copilot draft, and it still says a person sends. The first-path steps say to leave Copilot off for the first dry run. That is a consistency defect. It is not an automatic-send recommendation.

## Personalization

The current packets use the existing synthetic profiles. Those profiles were not rewritten.

- Northline uses Shopify, Gmail, Klaviyo, the EU residency rule, the `$800` ceiling, the 60-day horizon, and the order-status workload.
- Fieldnote uses Intercom, Notion, the `$2,000` ceiling, the 90-day horizon, the support-drafts workload, and the payment-data prohibition.
- Labor figures match the profile math: Northline `12 × $28 = $336`; Fieldnote `6 × 5 × $80 = $2,400`.

The generator does not key recommendations on company name. `services/playbook/decisionRecord.js` selects incumbents from the profile stack and the opportunity id. Opportunity-specific toolkit and research catalogs exist for `order-status`, `support-drafts`, and `supplier-bills`. That is opportunity-pattern logic, not a stored customer answer.

One Harbor-specific reuse path remains: `services/playbook/research.js` loads the saved Harbor enrichment and verified-research fixture only when `profile.id === 'harbor-ledger'`. Northline and Fieldnote did not use that fixture. Their evidence ledgers cite Shopify, Gmail, Intercom, and Notion pages. The advisor instruction says not to copy any reference playbook.

## Remaining defects

These defects remain. They were not repaired in this verification, because the owner directed that scores should not be optimized by a few points.

Northline:

- The fail branch stays with the manual process until a documented specialist path exists. The profile names no specialist, and no official specialist page was retrieved.
- JSON still stores `hubdoc_ceiling: null` and labels some USD Shopify prices as geography `EU`.
- The pass-3 reviewer reported that live Shopify yearly-view prices differed from the archived yearly figures. Monthly prices still matched. The packet cites the archived retrieval.
- Fulfillment-status meanings were not extracted. T2 has no partial-fulfillment fixture. The customer comparison omits Klaviyo.

Fieldnote:

- The documented path still says to prepare a reply or Copilot draft.
- JSON still cites missing E10 and still calls USD `0.99` and USD `10` unmapped. Customer pages label Fin `$0.99` and Notion Plus `$10`.

## Cost, latency, and reuse

| Item | Harbor | Northline Goods | Fieldnote |
| --- | --- | --- | --- |
| Original generation | Phase 6T.1 cost `$0.4748`, latency `258472` ms | First-call cost unrecovered | Cost `$0.3273`, latency `205439` ms |
| Later composition | Phase 6T.2 recompose cost `$0`, latency `1285` ms, reused pages `24` | Repair cost `$0.1459`. Current recompose latency `3295` ms | Repair included in the `$0.3273`. Current recompose latency `3839` ms |
| Retrieval cost | `$0` | `$0` | `$0` |
| Current archive | Saved Phase 6T.2 packet | 9 pages, 8 marked reused, 8 customer evidence pages | 9 pages, 9 marked reused, 9 customer evidence pages |

Known Phase 6U recorded model spend is at least `$0.4732`, plus the unrecovered Northline first call. Current manifests show cost `$0` because later recomposes reused saved advisor output and made no model call.

## Regression

Re-run on 20 Dec 2026, about 15:20 Europe/Rome, against commit `da4754b`:

- `node scripts/test-playbook-generalization.js` exited 0.
- `node scripts/test-playbook-completeness.js` exited 0.
- `node scripts/test-playbook.js` exited 0.
- `node scripts/test-playbook-commercial.js` exited 0.
- `bash scripts/verify-native.sh` exited 0.
- `node scripts/verify-assessment-harness.js` exited 0.
- `node scripts/verify-assessment-release.js` exited 1.
- `scripts/generate-playbook.js` exited 2 when `ASSESSMENT_ALLOW_MODEL_SPEND` was unset. No model call was made.
- `node scripts/recompose-playbook.js --from docs/assessment/phase-6t2/harbor-ledger-supplier-bills --out /tmp/harbor-6u-accept` exited 0. Cost `$0`. Model calls `0`. The recomposed markdown matched the saved Phase 6T.2 markdown. The saved Harbor packet was not overwritten.

## Recommended next step

Owner acceptance or rejection of Phase 6U. If accepted, Phase 7A can assemble one complete benchmark blueprint. Do not deploy, enable live billing, release a rejected assessment, or change the `$49` price.
