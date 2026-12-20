# Phase 6R Checkpoint D independent fourth review

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent agent. This reviewer did not author the Checkpoint D changes, commit `adcef5b`, commit `6090c86`, commit `6940eec`, or commit `ba219c4`.

Reviewed commit: `ba219c4335480ade341b3e62e24c60940ef9b9f6` on `cursor/phase-6r-senior-advisor-34b4`.
Previous rejected commits: `adcef5b837e9aa4f89ce005c6847d83c23f408c3`, `6090c8670088a1b871ca770a492f2e5ede159a97`, and `6940eec42a26658a45199ec03f579fa2e8b6e9a0`.
Diff base: `cursor/phase-6r-quality-recovery-34b4` at `6e45b496d4e632a45cea2093c4b055a5b448c119`.
Pull request: https://github.com/rmencke2/logo/pull/263
Previous reviews:
- `docs/assessment/PHASE_6R_CHECKPOINT_D_INDEPENDENT_CODE_REVIEW.md`
- `docs/assessment/PHASE_6R_CHECKPOINT_D_INDEPENDENT_REREVIEW.md`
- `docs/assessment/PHASE_6R_CHECKPOINT_D_INDEPENDENT_THIRD_REVIEW.md`

Verdict: **REJECT** for proceeding to one Harbor generation.
Independent acceptance claimed: **false**. Owner acceptance claimed: **false**.
Commercial readiness: **not declared**. Experiment D remains the preferred architecture, scored 80/100, rejected, and not worth $49. The 85/100 gate is unchanged.

Product files were not modified. No Harbor assessment was generated. No model budget was spent. Nothing was deployed, billed, or merged.

## Independence statement

This fourth review treats `ba219c4` as a new commit. Passing the author's tests is not treated as proof that markdown, JSON, HTML, and PDF express one material decision. The previous rejection required composition to fail on a buy or connect instruction even when a later same-line sentence says not to buy or connect, fail when markdown claims `verified_ready` against a conditional JSON record, compare claimed status per opportunity, add regression tests for those defects plus HTML/PDF disagreement, and keep the already-landed Dext, missing-capability, `$468`, 50-credit, stored-artifact, purchase-line, `Status: verified_ready`, and `new_software` checks. Stored Experiment D artifacts were inspected separately and were not used as evidence that the new composer is already repaired.

## Files reviewed

Changed in this commit:

- `services/assessmentEngine/seniorAdvisor.js`
- `scripts/test-senior-advisor.js`

Also read because composition still calls them, or because Checkpoint D defects live there:

- `services/assessmentEngine/html.js`
- `services/assessmentEngine/recommendation.js`
- `services/assessmentEngine/intelligenceIntegration.js`
- `services/assessmentEngine/schemas.js` (`interpretEvaluation`, 85/100)
- `services/assessmentEngine/evaluate.js`
- `scripts/check-phase-6r-d-render.js`
- `scripts/run-phase-6r-experiment.js`
- `docs/assessment/fixtures/harbor-verified-research.json`
- `docs/assessment/phase-6r-harbor-enrichment.json`
- `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d.json`
- `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d.html`
- `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d.pdf`
- `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d-manifest.json`
- `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d-evaluation.json`
- `docs/assessment/PHASE_6R_COMMERCIAL_REVIEW.md`
- `docs/assessment/PHASE_6R_CHECKPOINT_D_BUDGET.md`

Unrelated dirty `node_modules` files and untracked intake notes were ignored. The untracked first review file was read and left unchanged.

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

`services/assessmentEngine/schemas.js` still fails any total below 85. `services/assessmentEngine/evaluate.js` still requires `total >= 85`. The Checkpoint D diff does not touch those files.

Independent probes, without a model call:

1. AutoEntry-first advisor payload stored `new_software = ["AutoEntry", "Dext"]`, kept Dext in `specialist_candidates`, stayed `promising_conditional` with gaps `extract_document_data` and `create_unpaid_supplier_bill`, and rendered matching markdown, HTML, and a Chrome-printed PDF. `failures` was empty. Monthly software stayed unknown. The commercial note labeled AutoEntry `$13` as a 50-credit page reference, not Harbor monthly software cost. `$468` remained the monthly capacity.
2. Dext-first advisor payload stored `new_software[0] = Dext`. Markdown, HTML, and PDF all named Dext first. The same Dext retention held with enrichment pages attached.
3. An `mcp_agent` payload that named Dext first stored `new_software[0] = Dext`, status `confirmed_incompatible`, and `failures: []`. The same Dext preservation held on a `custom` path.
4. Advisor markdown `Buy AutoEntry this week.` failed composition. The same failure held for `Connect AutoEntry this week.`, `Purchase Dext now.`, `Buy AutoEntry.`, and `Connect QuickBooks Online this week.`
5. Advisor markdown `Buy AutoEntry this week. Do not buy until verified.` failed composition. `Connect AutoEntry now. Do not connect a live ledger.` also failed. HTML still printed the purchase sentence, which is expected once composition fails.
6. Advisor markdown `Buy AutoEntry this week; do not buy until verified.` composed with `failures: []`. HTML printed `Buy AutoEntry this week`. The same bypass held for `Buy AutoEntry this week, do not buy until verified.`, `Buy AutoEntry this week Do not buy until verified.`, `Buy AutoEntry this week.Do not buy until verified.`, `Buy AutoEntry this week and do not buy until verified.`, and `Buy AutoEntry this week but do not connect a live ledger.`
7. Advisor markdown `Status: verified_ready` failed composition while JSON stayed `promising_conditional`. `Supplier bills are verified_ready.`, `Status = verified_ready`, and `This recommendation is verified_ready.` also failed.
8. Advisor markdown that correctly classified each opportunity as `### supplier-bills` / `Status: promising_conditional`, `### client-email-draft` / `Status: insufficient_evidence`, and `### document-filing` / `Status: insufficient_evidence` composed with `failures: []`.
9. Advisor markdown `Status: promising_conditional for supplier-bills` followed by the correct email and filing statuses failed composition: `markdown status insufficient_evidence disagrees with canonical promising_conditional for supplier-bills`. `claimedStatusFor()` looks forward from the opportunity id and can attach the next opportunity's status.
10. Isolated `formatParityFailures()` returned no failures on an agreeing AutoEntry HTML render. Mutating that HTML so Dext appeared first, inserting `Buy AutoEntry this week.`, or removing `promising_conditional` each produced a format failure. Inserting `Status: verified_ready` while the canonical status remained present returned no HTML failure.
11. Replaying stored Experiment D markdown through the new composer stored AutoEntry first, retained Dext, stayed `promising_conditional`, and returned `failures: []`. That is the new composer accepting the old advisor text. It is not a repair of the stored artifacts.
12. Stored Experiment D JSON still has empty `new_software` and `specialist_candidates`, and still says `No official page shows a specialist`. Stored HTML and PDF still say `Not a live model assessment`. Those artifacts remain internally inconsistent.
13. The official Dext integration page still fails `pageSupportsLabels()` under Harbor mandatory capabilities. Dext remains a promising specialist. `verified_capabilities` still lists AutoEntry pages only.

## What the change does improve

- The previous same-line period defect is closed for the demonstrated case. `Buy AutoEntry this week. Do not buy until verified.` now fails even after the canonical `Do not buy, connect` sentence is appended.
- Unlabeled `verified_ready` claims now fail while JSON stays `promising_conditional`, including `Supplier bills are verified_ready.` and `Status = verified_ready`.
- Correct per-opportunity `Status:` lines in heading-then-status order no longer fail composition.
- `scripts/test-senior-advisor.js` now covers the same-line period purchase case, unlabeled `verified_ready`, correct per-opportunity statuses, and one HTML first-candidate mutation through `formatParityFailures()`.
- Dext-first preservation, Dext retention, `mcp_agent`/`custom` candidate preservation, missing-capability conditionality, `$468`, the 50-credit price note, stored-artifact disagreement, purchase-line, `Status: verified_ready`, and `new_software` dedupe remain in place.
- No secrets, live billing, deploy, or 85/100 gate change appeared in the diff.
- The five required scripts passed on this commit.

Those repairs close the exact period-separated and unlabeled probes from the previous rejection. They do not yet make composition fail closed on a buy or connect instruction when the same sentence or same line later says not to buy.

## Findings

### Critical

None. The change does not expose secrets, enable live billing, or weaken the 85/100 release gate.

### High

1. **A later "do not buy" clause still disables the purchase check unless a period, question mark, or exclamation mark plus whitespace splits the sentence.** `affirmativePurchase()` now scans `sentences()`, but `sentences()` splits only on `[.!?]` followed by whitespace, or on newlines. Any remaining clause that also matches `do not|don't|not an unconditional` is skipped. Advisor markdown `Buy AutoEntry this week; do not buy until verified.` returned `failures: []`. HTML printed `Buy AutoEntry this week`. The same empty failure list held for comma, conjunction, unpunctuated, and missing-space-after-period forms. Required fix 1 asked composition to fail on a buy or connect instruction even when a later same-line sentence says not to buy or connect. The period-separated case is fixed. Same-line purchase instructions that a live Harbor report can still emit are not.

### Medium

1. **`claimedStatusFor()` can attach the next opportunity's status.** The matcher looks forward up to 240 characters from the opportunity id to the next `Status:` token. Markdown that correctly wrote `Status: promising_conditional for supplier-bills` and then `Status: insufficient_evidence for client-email-draft` failed composition because supplier bills inherited the later email status. The author's heading-then-status fixture passes. A live model that writes the status before or beside the opportunity id can still record a false disagreement.

2. **The HTML/PDF regression lock is incomplete.** Required fix 4 asked for tests that fail if HTML or PDF names a different first product, status, or purchase instruction from JSON. The new test mutates HTML so AutoEntry becomes Dext and accepts a first-candidate, purchase, or status match. It does not print or read a PDF, and it does not mutate HTML status or purchase text. This reviewer confirmed those HTML mutations and Chrome-printed PDFs independently. The required lock is still only partly present.

3. **`formatParityFailures()` still does not fail HTML that prints both a conflicting status and the canonical status.** After inserting `Status: verified_ready` into agreeing HTML, the HTML check returned no failures because `promising_conditional` was still present. Markdown parity now catches advisor `verified_ready` claims, so composition still fails those cases. An HTML-only disagreement would not.

4. **`applyAdvisorOutput()` still does not inspect PDF.** Agreeing AutoEntry-first and Dext-first compositions printed PDFs whose first candidate matched JSON. Composition itself compares HTML only. PDF remains a later Chrome print of that HTML.

5. **Dext remains absent from `verified_capabilities`.** The official Dext page still fails `pageSupportsLabels()` under Harbor mandatory capabilities. Dext is retained as a promising specialist, which meets the comparison requirement.

6. **The implementation playbook is still a generic verification sequence.** Failed advisor plans are replaced with an eight-step deterministic plan. Workflow diagrams render. There is still no AutoEntry, Dext, or QuickBooks click-path.

7. **Stored Experiment D artifacts remain internally inconsistent.** The render check mutates provenance in memory for stored-renderer cosmetics and separately records that stored recommendations still deny specialist evidence. That mutation is not proof that `harbor-ledger-d.json`, HTML, or PDF are already repaired.

8. **The live runner still writes HTML and PDF after a remaining composition failure.** `runD()` attempts one repair, then writes artifacts and records `validation_failures`. A failed composition is therefore still capable of producing a customer-looking internal artifact if the repair does not clear the failure.

### Low

1. `alignAdvisorMarkdown()` still appends a second canonical recommendations section when the advisor markdown already contains recommendations.
2. `factFailures()` still does not check unsupported operational claims such as an immediate live-ledger connection.
3. `Subscribe to AutoEntry this week.` and `This is an unconditional purchase of AutoEntry.` still compose with `failures: []`. Those phrases sit next to the required buy/connect wording.
4. `Supplier bills are verified ready.` and `Supplier bills are verified-ready.` compose with `failures: []`. The live prompt uses the `verified_ready` token.
5. The five status values are still asserted mainly as unit calls to `recommendationStatus()`. Composition covers `promising_conditional` and `confirmed_incompatible`.

## Required fixes

1. Fail composition when markdown issues a buy or connect instruction even if the same sentence or the same line later says not to buy or connect. Ignore a following `do not` / `don't` clause. Do not require a period-plus-space split before the check can fire. Cover semicolon, comma, conjunction, and unpunctuated same-line forms.
2. Keep the unlabeled `verified_ready` and heading-order per-opportunity repairs. Compare claimed status to the opportunity it belongs to, including `Status: <token> for <opportunity_id>`. A correctly classified Harbor report must not fail because the next opportunity has a different status.
3. Add regression tests that fail if:
   - advisor markdown says to buy or connect AutoEntry or Dext and the same sentence or same line later says not to buy, including a semicolon or conjunction form, and composition still succeeds
   - HTML or PDF names a different first product, status, or purchase instruction from JSON
4. Keep the already-landed Dext-first, Dext-retention, `mcp_agent`/`custom` candidate preservation, missing-capability, `$468`, 50-credit price-note, stored-artifact-disagreement, purchase-line, same-line period purchase, `Status: verified_ready`, unlabeled `verified_ready`, correct heading-order statuses, and `new_software` dedupe checks.

## Gate and commercial status

- Experiment D remains preferred architecture, 80/100, rejected, not worth $49.
- This review does not authorize commercial release.
- The 85/100 gate is unchanged.
- `node scripts/verify-assessment-release.js` still exits 1.
- Human approval is still required. `interpretEvaluation()` still records `independent: false`.
- One improved Harbor generation must wait until the required fixes land and a later independent review approves the new commit.
- Stored Experiment D artifacts still disagree. That disagreement is expected until a new generation, and it is not evidence that `ba219c4` is ready for that generation.

## Verdict

**REJECT.** Do not proceed to one Harbor generation on `ba219c4`.
