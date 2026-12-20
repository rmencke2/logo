# Phase 6R Checkpoint D independent third review

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent agent. This reviewer did not author the Checkpoint D changes, commit `adcef5b`, commit `6090c86`, or commit `6940eec`.

Reviewed commit: `6940eec42a26658a45199ec03f579fa2e8b6e9a0` on `cursor/phase-6r-senior-advisor-34b4`.
Previous rejected commits: `adcef5b837e9aa4f89ce005c6847d83c23f408c3` and `6090c8670088a1b871ca770a492f2e5ede159a97`.
Diff base: `cursor/phase-6r-quality-recovery-34b4` at `6e45b496d4e632a45cea2093c4b055a5b448c119`.
Pull request: https://github.com/rmencke2/logo/pull/263
Previous reviews:
- `docs/assessment/PHASE_6R_CHECKPOINT_D_INDEPENDENT_CODE_REVIEW.md`
- `docs/assessment/PHASE_6R_CHECKPOINT_D_INDEPENDENT_REREVIEW.md`

Verdict: **REJECT** for proceeding to one Harbor generation.
Independent acceptance claimed: **false**. Owner acceptance claimed: **false**.
Commercial readiness: **not declared**. Experiment D remains the preferred architecture, scored 80/100, rejected, and not worth $49. The 85/100 gate is unchanged.

Product files were not modified. No Harbor assessment was generated. No model budget was spent. Nothing was deployed, billed, or merged.

## Independence statement

This third review treats `6940eec` as a new commit. Passing the author's tests is not treated as proof that markdown, JSON, HTML, and PDF express one material decision. The previous rejection required composition to fail on a purchase or connect instruction, fail when markdown claims `verified_ready` against a conditional JSON record, keep the advisor's named first candidate on incompatible paths, add regression tests for those defects plus HTML/PDF disagreement, and keep the already-landed Dext, missing-capability, `$468`, 50-credit, and stored-artifact checks. Stored Experiment D artifacts were inspected separately and were not used as evidence that the new composer is already repaired.

## Files reviewed

Changed in this commit:

- `services/assessmentEngine/seniorAdvisor.js`
- `scripts/test-senior-advisor.js`
- `scripts/verify-native.sh`

Also read because composition still calls them, or because Checkpoint D defects live there:

- `services/assessmentEngine/html.js`
- `services/assessmentEngine/recommendation.js`
- `services/assessmentEngine/intelligenceIntegration.js` (`applyMatchConstraints`)
- `services/assessmentEngine/schemas.js` (`interpretEvaluation`, 85/100)
- `services/assessmentEngine/evaluate.js`
- `scripts/check-phase-6r-d-render.js`
- `scripts/run-phase-6r-experiment.js`
- `docs/assessment/fixtures/harbor-verified-research.json`
- `docs/assessment/phase-6r-harbor-enrichment.json`
- `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d.json`
- `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d.html`
- `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d-manifest.json`
- `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d-evaluation.json`
- `docs/assessment/PHASE_6R_COMMERCIAL_REVIEW.md`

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
3. Advisor markdown `Buy AutoEntry this week.` failed composition: `markdown issued a purchase or connect instruction` and `html issued a purchase or connect instruction`. The same failure held for `Connect AutoEntry this week.`, `Purchase Dext now.`, `Buy AutoEntry.`, `Purchase AutoEntry immediately.`, and `Connect QuickBooks Online this week.` A later `Do not buy AutoEntry until verification passes.` sentence on the next line did not disable the check.
4. Advisor markdown `Buy AutoEntry this week. Do not buy until verified.` on one line composed with `failures: []`. HTML still printed `Buy AutoEntry this week.` The same-line bypass also held for `Connect AutoEntry now. Do not connect a live ledger.`
5. Advisor markdown `Status: verified_ready` failed composition while JSON stayed `promising_conditional`. HTML and PDF still printed both `Status: verified_ready` and `Status: promising_conditional`, but composition no longer returned an empty failure list.
6. Advisor markdown `Supplier bills are verified_ready.` and `Status = verified_ready` composed with `failures: []` while JSON stayed `promising_conditional`. HTML printed `verified_ready`.
7. Advisor markdown that correctly classified each opportunity as `supplier-bills Status: promising_conditional`, `client-email-draft Status: insufficient_evidence`, and `document-filing Status: insufficient_evidence` failed composition. `claimedStatus()` uses the first `Status:` match and compares that one token with every recommendation.
8. An `mcp_agent` payload that named Dext first stored `new_software[0] = Dext`, status `confirmed_incompatible`, and `failures: []`. Markdown, HTML, and PDF named Dext first. The same Dext preservation held on a `custom` path.
9. Isolated `formatParityFailures()` returned no failures on an agreeing AutoEntry HTML render. Mutating that HTML so Dext appeared first, inserting `Buy AutoEntry this week.`, or removing `promising_conditional` each produced a format failure. `scripts/test-senior-advisor.js` does not call `formatParityFailures()` and does not print a PDF.
10. A Dext JSON payload with AutoEntry-first markdown failed composition for both markdown and HTML first-candidate disagreement. Replaying stored Experiment D markdown with a Dext-first JSON recommendation failed for the same conflict.
11. Stored Experiment D JSON still has empty `new_software` and `specialist_candidates`, and still says `No official page shows a specialist`. Stored HTML still says `Not a live model assessment`. Those artifacts remain internally inconsistent.
12. An unsupported `Xero` recommendation stored empty `new_software`. AutoEntry and Dext remained comparable specialists.

## What the change does improve

- The previous purchase defect is closed for the demonstrated case. `Buy AutoEntry this week.` now fails even after the canonical `Do not buy, connect` sentence is appended, and even when a later line says not to buy.
- The previous status defect is closed for the demonstrated case. `Status: verified_ready` now fails while JSON stays `promising_conditional`.
- A Dext-first `mcp_agent` or `custom` payload now stores Dext. The previous AutoEntry substitution on that path is gone.
- `new_software` is deduplicated. AutoEntry-first stored `["AutoEntry", "Dext"]`.
- `applyAdvisorOutput()` now renders HTML and records format-parity failures. Agreeing compositions kept the same first candidate in markdown, HTML, and PDF.
- Dext-first preservation, Dext retention, missing-capability conditionality, `$468`, the 50-credit price note, and the stored-artifact disagreement check remain in place.
- `scripts/verify-native.sh` now runs `scripts/check-phase-6r-d-render.js`.
- No secrets, live billing, deploy, or 85/100 gate change appeared in the diff.
- The five required scripts passed on this commit.

Those repairs close the exact probes from the previous rejection. They do not yet make composition fail closed on every customer-facing purchase instruction or every `verified_ready` claim, and they do not add the required HTML/PDF disagreement tests.

## Findings

### Critical

None. The change does not expose secrets, enable live billing, or weaken the 85/100 release gate.

### High

1. **A later "Do not buy" sentence on the same line still disables the purchase check.** `affirmativePurchase()` scans line by line and skips any line that also matches `do not|don't|not an unconditional`. Advisor markdown `Buy AutoEntry this week. Do not buy until verified.` returned `failures: []`. HTML printed the purchase sentence. Required fix 1 asked composition to fail on an affirmative buy or connect instruction even when a later sentence says not to buy. The next-line case is fixed. The same-line case is not.

2. **Composition still accepts a `verified_ready` claim that does not use the `Status:` label.** `claimedStatus()` only matches `Status: <token>`. Advisor markdown `Supplier bills are verified_ready.` returned `failures: []` while JSON stayed `promising_conditional`. HTML printed `verified_ready`. Required fix 2 asked composition to fail when markdown claims `verified_ready` while JSON stays `promising_conditional`. The previous `Status: verified_ready` probe now fails. A claim without that label still succeeds.

3. **The new status check can reject a correctly classified Harbor report.** Harbor composition stores supplier bills as `promising_conditional` and stores client email and document filing as `insufficient_evidence`. `parityFailures()` takes the first advisor `Status:` token and compares it with every recommendation. Markdown that correctly wrote those three statuses failed composition. The live runner prompt tells the model to classify each recommendation with those tokens. One internal Harbor generation could therefore record validation failures on a report whose statuses agree with JSON.

4. **HTML/PDF disagreement regression tests were not added.** Required fix 4 asked for tests that fail if HTML or PDF names a different first product, status, or purchase instruction from JSON. `scripts/test-senior-advisor.js` now covers purchase, status, and incompatible-path cases. It still does not import `formatParityFailures()`, does not mutate HTML, and does not print or read a PDF. This reviewer confirmed the HTML check independently. The required regression lock is still absent.

### Medium

1. **`applyAdvisorOutput()` still does not inspect PDF.** Agreeing AutoEntry-first, Dext-first, and Dext-first `mcp_agent` compositions printed PDFs whose first candidate matched JSON. Composition itself compares HTML only. PDF remains a later Chrome print of that HTML.

2. **`formatParityFailures()` does not fail HTML that prints both a conflicting status and the canonical status.** After a `Status: verified_ready` claim, HTML contained both status strings. The HTML check only fails when the canonical status is omitted. Markdown parity now catches the `Status:` form, so this composition still failed. A non-`Status:` `verified_ready` claim would pass both checks.

3. **Dext remains absent from `verified_capabilities`.** The official Dext page still fails `pageEligible()` under Harbor mandatory capabilities. Dext is retained as a promising specialist, which meets the comparison requirement.

4. **The implementation playbook is still a generic verification sequence.** Failed advisor plans are replaced with an eight-step deterministic plan. Workflow diagrams render. There is still no AutoEntry, Dext, or QuickBooks click-path.

5. **Stored Experiment D artifacts remain internally inconsistent.** The render check mutates provenance in memory for stored-renderer cosmetics and separately records that stored recommendations still deny specialist evidence. That mutation is not proof that `harbor-ledger-d.json`, HTML, or PDF are already repaired.

6. **The live runner still writes HTML and PDF after a remaining composition failure.** `runD()` attempts one repair, then writes artifacts and records `validation_failures`. A failed composition is therefore still capable of producing a customer-looking internal artifact if the repair does not clear the failure.

### Low

1. `alignAdvisorMarkdown()` still appends a second canonical recommendations section when the advisor markdown already contains recommendations.
2. `factFailures()` still does not check unsupported operational claims such as an immediate live-ledger connection.
3. `Subscribe to AutoEntry this week.` and `This is an unconditional purchase of AutoEntry.` composed with `failures: []`. Those phrases sit next to the required buy/connect wording.
4. The five status values are still asserted mainly as unit calls to `recommendationStatus()`. Composition covers `promising_conditional` and `confirmed_incompatible`.

## Required fixes

1. Fail composition when markdown issues a buy or connect instruction even if a later sentence on the same line says not to buy or connect. Scan sentences, or ignore a `Do not buy` clause that follows an affirmative instruction.
2. Fail composition when markdown claims `verified_ready` while JSON stays `promising_conditional`, including claims that do not use the `Status:` label.
3. Compare claimed markdown status per opportunity. A correct supplier-bill `Status: promising_conditional` must not fail because email or filing is `insufficient_evidence`. A global status token must not be applied to every recommendation.
4. Add regression tests that fail if:
   - advisor markdown says to buy or connect AutoEntry or Dext and a later same-line sentence says not to buy, and composition still succeeds
   - advisor markdown claims `verified_ready` without the `Status:` label while JSON stays `promising_conditional`
   - correctly classified per-opportunity status lines fail composition
   - HTML or PDF names a different first product, status, or purchase instruction from JSON
5. Keep the already-landed Dext-first, Dext-retention, mcp_agent/custom candidate preservation, missing-capability, `$468`, 50-credit price-note, stored-artifact-disagreement, purchase-line, `Status: verified_ready`, and `new_software` dedupe checks.

## Gate and commercial status

- Experiment D remains preferred architecture, 80/100, rejected, not worth $49.
- This review does not authorize commercial release.
- The 85/100 gate is unchanged.
- `node scripts/verify-assessment-release.js` still exits 1.
- Human approval is still required. `interpretEvaluation()` still records `independent: false`.
- One improved Harbor generation must wait until the required fixes land and a later independent review approves the new commit.
- Stored Experiment D artifacts still disagree. That disagreement is expected until a new generation, and it is not evidence that `6940eec` is ready for that generation.

## Verdict

**REJECT.** Do not proceed to one Harbor generation on `6940eec`.
