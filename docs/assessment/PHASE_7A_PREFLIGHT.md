# Phase 7A preflight

Date: 20 Dec 2026, Europe/Rome. Status: targeted corrections complete. Commercial release is not approved.

The owner accepted Phase 6U for engineering progression, subject to eight consistency fixes. Playbook scores were not reopened. The `$49` price and the 85/100 complete-assessment gate are unchanged. Nothing was deployed, billed, or merged.

`AGENTS.md` still describes an earlier stop: Phase 6S had not been implemented, and complete assessments were not to be regenerated until a reference playbook was approved. The owner has since accepted Phase 6U and directed Phase 7A. That later decision governs this work. Product requirements and security rules stay binding.

## Corrections

1. Fieldnote's documented path now says to prepare a reply in the Intercom Inbox composer and leave Copilot off for the first dry run. The setup steps already required that sequence.
2. Fieldnote no longer cites missing `E10`. Customer `E` references are checked against the customer evidence ledger. Commercial source ids such as `shopify-pricing` and `DX-practice` stay valid only when they resolve to a retrieved page.
3. Fin `$0.99 per outcome` and Notion Plus `$10 per seat` are labeled published prices. The Intercom `$10` figure from "Under $10M raised" is not treated as a price.
4. Shopify Basic, Grow, and Advanced now distinguish the monthly price from the yearly-view monthly equivalent. The pricing page was retrieved again at `2026-12-20T14:40:26.542Z`. The previous retrieval was `2026-12-20T13:36:35.674Z`. This refresh still showed Basic `$39` / `$29`, Grow `$105` / `$79`, and Advanced `$399` / `$299`. Those are published page figures, not a customer quote. The earlier pass-3 note that live yearly-view Grow and Advanced were `$89` and `$359` was not reproduced by this retrieval.
5. Northline's fail branch stays with the improved manual process. No specialist capability was researched, so none is recommended.
6. Northline no longer stores `hubdoc_ceiling: null`. Shopify geography stays the USD published page. The EU account region is not established by that page.
7. Cost accounting records Fieldnote generation `$0.3273` (`$0.156` senior-advisor plus `$0.1713` repair), Northline repair `$0.1459`, the unrecovered Northline first call, retrieval `$0`, and recompose cost `$0`. See `docs/assessment/phase-6u/cost-ledger.json`.
8. Normal playbook research no longer loads the frozen Harbor enrichment or `harbor-verified-research` fixture. Those pages load only when `benchmarkFixture` is explicitly true.

## Method

Northline and Fieldnote were recomposed from saved advisor output and research archives. No model call was made. Harbor was recomposed to `/tmp/harbor-7a-preflight`. The recomposed Harbor markdown matched the saved Phase 6T.2 markdown. The saved Harbor packet was not overwritten.

## Regression

- `node scripts/test-playbook.js` exited 0
- `node scripts/test-playbook-commercial.js` exited 0
- `node scripts/test-playbook-completeness.js` exited 0
- `node scripts/test-playbook-generalization.js` exited 0
- `bash scripts/verify-native.sh` exited 0
- `node scripts/verify-assessment-harness.js` exited 0
- `node scripts/verify-assessment-release.js` exited 1

The release gate remains blocked. That is expected until a complete assessment has a live evaluation and an independent review.
