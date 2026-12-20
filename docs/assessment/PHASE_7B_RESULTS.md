# Phase 7B results — Fieldnote buyer value, AI solution design, and blueprint completeness

Date: 20 Dec 2026, Europe/Rome. Status: owner accepted as an internal quality milestone. Commercial release is not approved. Current continuation state is `docs/assessment/PHASE_7C_HANDOFF.md`.

The owner accepted Phase 7A as an engineering milestone and directed Phase 7B. The 7A Fieldnote blueprint scored 80/100 and failed the unchanged 85/100 gate. Phase 7B keeps the `$49` price, the rubric, and the safety rules unchanged. Nothing was deployed, billed, or merged. Harbor and Northline complete blueprints were not regenerated.

## Budget and cost

The budget was declared before live calls in `docs/assessment/PHASE_7B_EXPERIMENT_BUDGET.md`. Combined ceiling `$6`. Retrieval `$0`.

| Item | Result |
| --- | --- |
| Sales-note generation | `$0.372`. Requests `req_f2ecca045771408e9410e16bacea23ee` and `req_ac38ca7023ae45fa96b48a55e4fd2cb0`. Latency `231549` ms |
| Sales-note pages | 21 fetched. Retrieval `$0`. One page over the declared 20-page ceiling |
| Blueprint assembly | `$0`. Deterministic composition. Latency `34` ms |
| Later recomposes | No model call. Recorded sales-note generation cost remains `$0.372` |
| Support playbook | Reused from Phase 6U. Not regenerated |

## Packet

Path: `docs/assessment/phase-7b/fieldnote-blueprint/`

- PDF, HTML, markdown, and canonical JSON
- Toolkit with support and sales prompts, synthetic cases, measurement templates, configuration checklists, and an offline zip
- Sales-note playbook: `docs/assessment/phase-7b/fieldnote-sales-notes/`
- Support playbook reused from `docs/assessment/phase-6u/fieldnote-support-drafts/`

Portfolio:

1. Support drafts: detailed playbook. About 53% of combined base capacity. A person sends every reply. Copilot stays off for the first dry run.
2. Sales notes: detailed playbook. About 47% of combined base capacity. The seller reviews, corrects, and saves every note.
3. Billing lookup: held hypothesis. No hours or value were invented.

Combined weekly labor is `$4,560`. Base recoverable capacity is `$7,904` a month and `$94,848` a year. Recovery shares are planning assumptions: conservative 25%, base 40%, optimistic 55%. Capacity is not cash. Implementation hours are not invented. Payback is unknown. Recommended new software spend is `$0`.

The owner later approved the 20% materiality threshold as the Phase 7C default, with exceptions for strategically important opportunities and inexpensive quick wins. It is a research-prioritization rule. It does not invent value.

## Review

| Packet | Score | Gate | `$49` judgment |
| --- | ---: | --- | --- |
| Phase 7A, commit `db8bee3` | 80 | Fail | Does not yet appear worth `$49` |
| Phase 7B pass 1, commit `6da795d` | 83 | Fail | Some planning value, but not yet worth `$49` as a complete blueprint |
| Phase 7B pass 2, commit `cf061d2` | 89 | Pass on total score | A business owner could reasonably find `$49` of planning and pilot-preparation value |

The current independent review is `docs/assessment/PHASE_7B_COMMERCIAL_REVIEW.md`. The pass-1 review is preserved in `docs/assessment/PHASE_7B_COMMERCIAL_REVIEW_PASS1.md`. Every dimension floor was met. No automatic-failure override applied. Real willingness to pay is not claimed. Owner acceptance is not claimed.

The numeric 85/100 gate passed on the independent score. `node scripts/verify-assessment-release.js` still exits 1. A premium assessment is not approved until that command exits 0. Commercial release is not approved.

## Verification

- `bash scripts/verify-native.sh` exited 0
- `node scripts/test-blueprint.js` exited 0
- `node scripts/verify-assessment-harness.js` exited 0
- `node scripts/verify-assessment-release.js` exited 1
- Harbor recompose to `/tmp/harbor-7b-regression` matched the saved Phase 6T.2 markdown

## Stop

Owner review is required. Do not deploy, enable billing, lower `$49`, weaken the 85/100 gate, release customer reports, or merge without owner approval.
