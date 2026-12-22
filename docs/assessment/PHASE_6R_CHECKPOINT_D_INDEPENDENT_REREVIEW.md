# Phase 6R Checkpoint D independent code rereview

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent agent. This reviewer did not author the Checkpoint D changes, commit `adcef5b`, or commit `6090c86`.

Reviewed commit: `6090c8670088a1b871ca770a492f2e5ede159a97` on `cursor/phase-6r-senior-advisor-34b4`.
Previous rejected commit: `adcef5b837e9aa4f89ce005c6847d83c23f408c3`.
Diff base: `cursor/phase-6r-quality-recovery-34b4` at `6e45b496d4e632a45cea2093c4b055a5b448c119`.
Pull request: https://github.com/rmencke2/logo/pull/263
Previous review: `docs/assessment/PHASE_6R_CHECKPOINT_D_INDEPENDENT_CODE_REVIEW.md`

Verdict: **REJECT** for proceeding to one Harbor generation.
Independent acceptance claimed: **false**. Owner acceptance claimed: **false**.
Commercial readiness: **not declared**. Experiment D remains the preferred architecture, scored 80/100, rejected, and not worth $49. The 85/100 gate is unchanged.

Product files were not modified. No Harbor assessment was generated. No model budget was spent. Nothing was deployed, billed, or merged.

## Independence statement

This rereview treats `6090c86` as a new commit. Passing the author's tests is not treated as proof that markdown, JSON, HTML, and PDF express one material decision. The previous rejection required the advisor's named first candidate to survive validation, Dext to remain in the Harbor comparison, composition to fail on cross-format disagreement, and regression tests to lock those defects. Stored Experiment D artifacts were inspected separately and were not used as evidence that the new composer is already repaired.

## Files reviewed

Changed since `adcef5b`:

- `services/assessmentEngine/seniorAdvisor.js`
- `services/assessmentEngine/html.js`
- `scripts/test-senior-advisor.js`
- `scripts/check-phase-6r-d-render.js`

Also read because composition still calls them, or because Checkpoint D defects live there:

- `services/assessmentEngine/recommendation.js`
- `services/assessmentEngine/intelligenceIntegration.js` (`applyMatchConstraints`)
- `services/assessmentEngine/html.js`
- `services/assessmentEngine/schemas.js` (`interpretEvaluation`, 85/100)
- `services/assessmentEngine/quality.js`
- `scripts/run-phase-6r-experiment.js`
- `docs/assessment/fixtures/harbor-verified-research.json`
- `docs/assessment/phase-6r-harbor-enrichment.json`
- `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d.json`
- `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d.html`
- `docs/assessment/PHASE_6R_COMMERCIAL_REVIEW.md`
- `docs/assessment/PHASE_6R_CHECKPOINT_D_BUDGET.md`

Unrelated dirty `node_modules` files and untracked intake notes were ignored. The untracked previous review file was read and left unchanged.

## Commands and results

```
node scripts/test-senior-advisor.js
# senior-advisor composition ok
# exit 0

node scripts/check-phase-6r-d-render.js
# stored renderer cosmetics true
# recomposed AutoEntry first, Dext retained, conditional, markdown/HTML match JSON, no failures
# stored_artifacts_still_disagree: true
# exit 0

node scripts/test-assessment-intelligence.js
# assessment intelligence ok
# exit 0

node scripts/test-recommendation-consistency.js
# recommendation consistency ok
# exit 0

node scripts/test-assessment-quality.js
# assessment-quality rules ok
# exit 0
```

Additional checks run by this reviewer:

```
node scripts/verify-assessment-release.js
# approved: false
# exit 1
```

`services/assessmentEngine/schemas.js` still fails any total below 85. The Checkpoint D diff does not touch `schemas.js` or `evaluate.js`.

Independent probes, without a model call:

1. AutoEntry-first advisor payload stored `new_software[0] = AutoEntry`, kept Dext in `specialist_candidates`, stayed `promising_conditional` with gaps `extract_document_data` and `create_unpaid_supplier_bill`, and rendered matching markdown, HTML, and PDF first candidates. `failures` was empty. Monthly software stayed unknown. The commercial note labeled AutoEntry `$13` as a 50-credit page reference, not Harbor monthly software cost.
2. Dext-first advisor payload stored `new_software[0] = Dext`, not AutoEntry. Markdown, HTML, and a Chrome-printed PDF all named Dext first. The same result held with enrichment pages attached. `pageSupportsLabels()` for the official Dext integration page is still false once Harbor mandatory capabilities are attached; Dext now survives through `promisingSpecialists()`.
3. A Dext JSON payload with AutoEntry-first markdown failed composition: `markdown first candidate AutoEntry disagrees with canonical Dext`. The reverse disagreement also failed.
4. Replaying stored Experiment D markdown with a Dext-first JSON recommendation failed for the same first-candidate disagreement. That is the new composer catching a conflict. It is not a repair of the stored artifacts.
5. Stored Experiment D JSON still has empty `new_software` and `specialist_candidates`, and still says `No official page shows a specialist`. Stored HTML still says `Not a live model assessment`. Those artifacts remain internally inconsistent.
6. Advisor markdown `Buy AutoEntry this week.` composed with `failures: []`. JSON stayed `promising_conditional`. HTML printed both `Buy AutoEntry this week` and the canonical `Do not buy, connect`. Isolated `parityFailures()` on the advisor sentence alone did report a purchase instruction. After `alignAdvisorMarkdown()` appended the canonical next action, the same check was skipped because that next action contains `Do not buy, connect`.
7. Advisor markdown `Connect AutoEntry this week.` also composed with `failures: []`.
8. Advisor markdown `Status: verified_ready` composed with `failures: []` while JSON stayed `promising_conditional`. The composed markdown then contained both `Status: verified_ready` and `Status: promising_conditional`.
9. An `mcp_agent` payload that named Dext first stored `new_software: ["AutoEntry"]`, path `specialized_app`, and status `confirmed_incompatible`. `failures` was empty.
10. An unsupported `Xero` recommendation stored empty `new_software` and recorded that no other product was substituted. AutoEntry and Dext remained comparable specialists.

## What the change does improve

- A specialized-app Dext-first payload now stores Dext. The previous silent replacement with AutoEntry is gone on that path.
- AutoEntry-first composition keeps Dext in canonical `specialist_candidates` when the official Dext page is in evidence.
- First-candidate disagreement between advisor markdown and canonical JSON now fails composition.
- `scripts/test-senior-advisor.js` now asserts a realistic Harbor composition has no remaining failures, covers Dext-first preservation, Dext retention, HTML first-candidate agreement, missing mandatory capabilities, and all five status values.
- `scripts/check-phase-6r-d-render.js` now recomposes recommendations and compares first-candidate fields. It also records that stored Experiment D artifacts still disagree.
- Native QuickBooks Online capture, AutoEntry, and Dext are named as comparable in the canonical supplier-bill block. Unpaid-bill behavior is labeled as a validation procedure. Enrichment still states that a retrieved excerpt is not proof of Harbor account behavior.
- AutoEntry `$13` is no longer written into monthly software cost. HTML shows the 50-credit page-reference note.
- No secrets, live billing, deploy, or 85/100 gate change appeared in the diff.
- The five required scripts passed on this commit.

Those repairs close the exact Dext-to-AutoEntry substitution from the previous review. They do not yet make composition fail when the customer text issues a purchase or connect instruction, or when markdown claims a different status from JSON.

## Findings

### Critical

None. The change does not expose secrets, enable live billing, or weaken the 85/100 release gate.

### High

1. **Composition still accepts a purchase or connect instruction.** `parityFailures()` looks for `buy|purchase|connect` plus AutoEntry or Dext plus `now|this week`, then skips the failure if the full markdown matches `do not (buy|purchase|connect)`. `canonicalDecisionBlock()` always appends a next action that contains `Do not buy, connect`. After that append, the purchase check cannot fire. A Harbor composition whose advisor markdown said `Buy AutoEntry this week.` returned `failures: []`. HTML printed both the purchase sentence and the later do-not-buy sentence. The live runner writes HTML and PDF from that markdown. Required fix 3 from the previous review is not met.

2. **Composition still accepts a conditional-status disagreement.** Advisor markdown can say `Status: verified_ready` while JSON stores `promising_conditional`. Composition returned `failures: []`. The composed markdown then contained both status lines. HTML and PDF would print both. Required fix 3 asked composition to fail when the formats disagree on conditional status. That check is absent.

3. **An incompatible advisor path can still replace the named first candidate.** `canonicalizeRecommendations()` skips the advisor-order overwrite when `proposal.path` is `mcp_agent` or `custom`. `applyMatchConstraints()` has already rewritten the path and, when mandatory gaps exist, filled `new_software` from `specialist_candidates[0]`. With Harbor evidence that first specialist is AutoEntry. A payload that named Dext first on an `mcp_agent` path stored AutoEntry, kept status `confirmed_incompatible`, and returned `failures: []`. Downstream code may reject an incompatible proposal. It still substituted a different product for the advisor's named candidate.

### Medium

1. **`applyAdvisorOutput()` still does not inspect HTML or PDF.** First-candidate agreement held in this reviewer's HTML render and Chrome PDF print of agreeing compositions, because those formats are derived from markdown. Composition itself never compares HTML or PDF fields. A later renderer change could diverge without failing the composer.

2. **`new_software` repeats the first candidate.** Advisor order concatenates `recommended` and `consider`, so AutoEntry-first stored `["AutoEntry", "AutoEntry"]` and Dext-first stored `["Dext", "Dext"]`. `uniqueCandidates()` is applied to `specialist_candidates`, not to `new_software`. The next action still names the first product once.

3. **Dext remains absent from `verified_capabilities`.** The official Dext page still fails `pageEligible()` under Harbor mandatory capabilities. Dext is retained as a promising specialist, which meets the comparison requirement, but the verified-capability list still shows AutoEntry pages and, after enrichment, native QuickBooks upload and email pages. The enter-bills page is cited in enrichment sources and is still absent from `verified_capabilities`.

4. **The implementation playbook is still a generic verification sequence.** Failed advisor plans are replaced with an eight-step deterministic plan. Workflow diagrams render. There is still no AutoEntry, Dext, or QuickBooks click-path.

5. **Stored Experiment D artifacts remain internally inconsistent.** The render check mutates provenance in memory for stored-renderer cosmetics and separately records that stored recommendations still deny specialist evidence. That mutation is not proof that `harbor-ledger-d.json`, HTML, or PDF are already repaired.

### Low

1. `alignAdvisorMarkdown()` still appends a second canonical recommendations section when the advisor markdown already contains recommendations.
2. `factFailures()` still does not check unsupported operational claims such as an immediate live-ledger connection.
3. `scripts/verify-native.sh` runs `scripts/test-senior-advisor.js` and does not run `scripts/check-phase-6r-d-render.js`.
4. The five status values are asserted mainly as unit calls to `recommendationStatus()`. Composition covers `promising_conditional` and `confirmed_incompatible`. `verified_ready`, `unsupported`, and `insufficient_evidence` are not locked by a Harbor composition.

## Required fixes

1. Fail composition when advisor markdown, canonical JSON, HTML, or the HTML used for PDF disagree on a purchase or connect instruction. Do not let the appended canonical `Do not buy, connect` sentence disable that check. Scan the advisor markdown, or scan the full customer text for an affirmative buy/connect instruction even when a later sentence says not to buy.
2. Fail composition when markdown claims `verified_ready`, an unconditional purchase, or another status that disagrees with the stored conditional status.
3. Keep the advisor's named first candidate after validation on every path, including `mcp_agent` and `custom`. Downstream code may reject the incompatible path. It must not store AutoEntry when the advisor named Dext.
4. Add regression tests that fail if:
   - advisor markdown says to buy or connect AutoEntry or Dext this week and composition still succeeds
   - advisor markdown claims `verified_ready` while JSON stays `promising_conditional`
   - an `mcp_agent` or `custom` payload that named Dext stores AutoEntry
   - HTML or PDF names a different first product, status, or purchase instruction from JSON
5. Keep the already-landed Dext-first, Dext-retention, missing-capability, `$468`, 50-credit price-note, and stored-artifact-disagreement checks. Deduplicate `new_software` while doing that work.

## Gate and commercial status

- Experiment D remains preferred architecture, 80/100, rejected, not worth $49.
- This review does not authorize commercial release.
- The 85/100 gate is unchanged.
- `node scripts/verify-assessment-release.js` still exits 1.
- Human approval is still required. `interpretEvaluation()` still records `independent: false`.
- One improved Harbor generation must wait until the required fixes land and a later independent review approves the new commit.
- Stored Experiment D artifacts still disagree. That disagreement is expected until a new generation, and it is not evidence that `6090c86` is ready for that generation.

## Verdict

**REJECT.** Do not proceed to one Harbor generation on `6090c86`.
