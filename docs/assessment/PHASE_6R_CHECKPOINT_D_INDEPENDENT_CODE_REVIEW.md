# Phase 6R Checkpoint D independent code review

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent agent. This reviewer did not author the Checkpoint D changes.

Reviewed commit: `adcef5b837e9aa4f89ce005c6847d83c23f408c3` on `cursor/phase-6r-senior-advisor-34b4`.
Diff base: `cursor/phase-6r-quality-recovery-34b4` at `6e45b496d4e632a45cea2093c4b055a5b448c119`.
Pull request: https://github.com/rmencke2/logo/pull/263

Verdict: **REJECT** for proceeding to one Harbor generation.
Independent acceptance claimed: **false**. Owner acceptance claimed: **false**.
Commercial readiness: **not declared**. Experiment D remains the preferred architecture, scored 80/100, rejected, and not worth $49. The 85/100 gate is unchanged.

Product files were not modified. No Harbor assessment was generated. No model budget was spent. Nothing was deployed, billed, or merged.

## Independence statement

This review challenges the author claims in pull request 263 against the diff, the stored Experiment D artifacts, the required test output, and additional deterministic probes. Passing the author's tests is not treated as proof that the senior advisor is authoritative, that Dext remains in the Harbor comparison, or that JSON, HTML, and PDF express the same material decision.

## Files reviewed

Changed in this commit:

- `services/assessmentEngine/seniorAdvisor.js`
- `services/assessmentEngine/html.js`
- `services/assessmentEngine/recommendation.js`
- `scripts/run-phase-6r-experiment.js`
- `scripts/test-senior-advisor.js`
- `scripts/check-phase-6r-d-render.js`
- `scripts/enrich-harbor-checkpoint-d.js`
- `scripts/verify-native.sh`
- `docs/assessment/phase-6r-harbor-enrichment.json`
- `docs/assessment/PHASE_6R_CHECKPOINT_D_BUDGET.md`

Also read because the new path still calls them, or because Checkpoint D defects live there:

- `services/assessmentEngine/recommendation.js` (`reconcileRecommendation`, `pageEligible`, `specialistPages`)
- `services/assessmentEngine/intelligenceIntegration.js` (`applyMatchConstraints`)
- `services/assessmentEngine/quality.js`
- `services/assessmentEngine/schemas.js` (`interpretEvaluation`, 85/100)
- `services/assessmentEngine/finance.js`
- `docs/assessment/fixtures/harbor-verified-research.json`
- `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d.json`
- `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d.html`
- `docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d-manifest.json`
- `docs/assessment/PHASE_6R_COMMERCIAL_REVIEW.md`
- `docs/assessment/PHASE_6R_CHECKPOINT_C.md`

Unrelated dirty `node_modules` files and untracked intake notes were ignored.

## Commands and results

```
node scripts/test-senior-advisor.js
# senior-advisor composition ok
# exit 0

node scripts/check-phase-6r-d-render.js
# live_banner, monthly_capacity, workflow_diagram, markdown_bold, markdown_table, markdown_links, no_unrelated_sources: true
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

node scripts/test-assessment-premium.js
# assessment-premium mock path ok; live validation was not run
# exit 0
```

`services/assessmentEngine/schemas.js` still fails any total below 85. `services/assessmentEngine/evaluate.js` still requires `total >= 85`. The Checkpoint D diff does not touch those files.

Independent probes, without a model call:

1. Replayed the author's AutoEntry-first payload through `applyAdvisorOutput()`. Supplier bills stayed `promising_conditional`, named AutoEntry, kept mandatory gaps `extract_document_data` and `create_unpaid_supplier_bill`, and rendered `$468`, an SVG workflow, and the live-rejected banner.
2. Sent an advisor payload that named Dext first and AutoEntry second. Canonical JSON stored `new_software: ["AutoEntry"]`. Markdown still said Dext first. The appended canonical block said `Recommended candidate: AutoEntry`. `applyAdvisorOutput().failures` was empty.
3. Replayed the stored Experiment D markdown through the new composer with enrichment pages. Canonical specialists were AutoEntry only. Dext remained in the advisor markdown and was absent from the canonical recommendation block.
4. Confirmed `pageSupportsLabels()` for the official Dext integration page is false once Harbor mandatory capabilities are attached. `reconcileRecommendation()` then keeps AutoEntry even when the proposal considers Dext first.
5. Rendered the stored Experiment D JSON without mutation. The stored HTML still says `Not a live model assessment`, and the stored recommendations still deny specialist evidence. The new renderer can print `$468` from the finance scenario fallback. `scripts/check-phase-6r-d-render.js` mutates `run.live_validation` and `methodology.live_validation` in memory before rendering, so it does not prove the stored artifact is already consistent.

## What the change does improve

- `applyAdvisorOutput()` now writes `recommendation_status`, attaches `$468` through `attachCommercial()`, and sets live provenance flags on a live composition.
- `html.js` renders markdown bold, tables, and https links; injects workflow SVGs; and can show `$468` when commercial gross productivity is missing.
- Harbor enrichment records official QuickBooks, AutoEntry, and Dext URLs, sets `preferred_product` to `null`, and stores unresolved questions with validation procedures. The note states that a retrieved excerpt is not proof of Harbor account behavior.
- A missing mandatory capability still keeps Harbor supplier bills conditional. The author's AutoEntry-first test shows the promising candidate and verification language can coexist.
- No secrets, live billing, deploy, or 85/100 gate change appeared in the diff.
- The five required scripts passed on this commit.

Those repairs are not enough for another Harbor generation. The known Experiment D disagreement can still be produced, and the tests do not catch it.

## Findings

### Critical

None. The change does not expose secrets, enable live billing, or weaken the 85/100 release gate.

### High

1. **The senior advisor is not the authoritative decision record.** `canonicalizeRecommendations()` still runs `reconcileRecommendation()` and `applyMatchConstraints()` after the advisor payload. Downstream code may validate, but it currently replaces the named candidate. An advisor payload that considered Dext first stored AutoEntry as the canonical product. The customer markdown kept “Dext first,” and the appended canonical block said AutoEntry. JSON, HTML, and the eventual PDF would not express the same material decision. This is the same class of defect as Experiment D, where the PDF recommended AutoEntry while stored recommendations denied specialist evidence.

2. **Dext is dropped from the canonical Harbor comparison.** With Harbor mandatory capabilities attached, the official Dext integration page fails `pageEligible()`. Canonical `specialist_candidates` contain only AutoEntry, including after replaying the stored Experiment D markdown with enrichment pages. The live prompt tells the advisor to compare native QuickBooks Online capture, AutoEntry, and Dext. The stored decision record then omits Dext. `scripts/test-senior-advisor.js` asserts AutoEntry and never asserts that Dext remains a promising candidate.

3. **Parity checks do not enforce one material decision.** `parityFailures()` only requires that the canonical product name appear somewhere in markdown, and that the canonical next action not deny specialist evidence. It does not fail when markdown names a different first product, when markdown says to buy Dext this week, or when HTML would print both stories. The Dext-first probe returned `failures: []`.

4. **Regression tests do not lock the Checkpoint D defects they claim to cover.** `scripts/test-senior-advisor.js` uses an AutoEntry-first payload and does not assert `failures.length === 0`. The author's short markdown omits executive, readiness, and opportunities headings; `checkReport()` then records those missing sections, and the test still passes. `scripts/check-phase-6r-d-render.js` rewrites provenance on the old rejected D JSON and checks renderer cosmetics. It does not recompose recommendations, does not compare JSON with HTML, and does not generate or read a PDF. The five status values exist in `STATUSES`, but the tests assert only `promising_conditional`.

### Medium

1. **Native QuickBooks capture is only partly carried into the decision record.** Enrichment retrieved the enter-bills, upload, and email-capture pages. After composition with enrichment, verified capabilities included the upload and email pages. The enter-bills page was absent. The canonical block still names AutoEntry and does not state the native-versus-specialist comparison or the unpaid-bill account test, except insofar as sources and unresolved validation lines are appended.

2. **The commercial-figures table can present AutoEntry `$13` as monthly software.** After `attachCommercial()`, HTML showed `13` in the monthly-software column. The AutoEntry page price is a 50-credit Bronze reference, not a quote for about 80 Harbor bills. The footer says published page prices are not contracts. The table itself does not carry the credit or firm-price caveat.

3. **Implementation detail is still a generic verification playbook.** Failed advisor plans are replaced with an eight-step deterministic plan. That is longer than the old six-step safety plan, and it still has no AutoEntry, Dext, or QuickBooks click-path. Workflow diagrams now render, including the deterministic safety graph used when advisor workflows fail validation.

4. **`recommendationStatus()` can mark `mcp_agent` as `confirmed_incompatible`, but `applyMatchConstraints()` rewrites `mcp_agent` before that status is stored.** The author's incompatible-path test only asserts that the stored path is not `mcp_agent` and that the record stays conditional.

5. **Stored Experiment D artifacts remain internally inconsistent.** That is expected until a new generation, but the render check's in-memory provenance patch can be misread as proof that those artifacts are already repaired. They are not.

### Low

1. Canonical `specialist_candidates` repeats AutoEntry once per matching page, and the canonical markdown prints `Promising candidates: AutoEntry, AutoEntry, AutoEntry`.
2. `alignAdvisorMarkdown()` appends a second canonical recommendations section even when the advisor markdown already contains recommendations, so a buyer can see two decision blocks.
3. `factFailures()` checks Harbor prices and unrelated hosts. It does not check unsupported operational claims such as an immediate live-ledger connection.
4. Enrichment fetch uses the existing public HTTPS safety check. The recorded pages stayed on `quickbooks.intuit.com`, `help.autoentry.com`, `www.autoentry.com`, and `dext.com`. The enrichment script itself does not hard-code an official-host allowlist beyond the target URL list.

## Required fixes

1. Make the senior-advisor recommendation the stored decision after validation. Downstream code may reject an unsupported or incompatible proposal and may keep a recommendation conditional. It must not silently replace the advisor's named first candidate with a different product.
2. Keep Dext in the canonical Harbor comparison when an official Dext page is supplied. If that page does not verify every mandatory capability, store Dext as `promising_conditional` or `insufficient_evidence` with a verification procedure. Do not drop Dext and leave AutoEntry as the only specialist.
3. Fail composition when markdown, canonical JSON, HTML, and PDF would disagree on the first candidate, the conditional status, or a purchase/connect instruction. Append the canonical block only as a rendering of that same record.
4. Add regression tests that fail if:
   - an advisor Dext-first payload stores AutoEntry
   - Dext disappears from Harbor `specialist_candidates` while the official Dext page is in evidence
   - markdown or HTML names a different first product from canonical JSON
   - a missing mandatory capability becomes `verified_ready` or an unconditional purchase
   - any of `verified_ready`, `promising_conditional`, `unsupported`, `confirmed_incompatible`, or `insufficient_evidence` is unused or mis-assigned
   - live provenance, `$468`, workflow diagrams, markdown rendering, or unrelated-source rejection regress
5. Make `scripts/test-senior-advisor.js` assert that a realistic Harbor composition has no remaining failures. Make `scripts/check-phase-6r-d-render.js` compare recommendation fields, not only renderer cosmetics on a mutated old artifact.
6. Keep native QuickBooks capture, AutoEntry, and Dext comparable in the customer record, with unresolved unpaid-bill behavior labeled as a validation procedure. Do not treat retrieved help text as proof of Harbor account behavior.
7. Label the AutoEntry `$13` figure as a 50-credit page reference in the commercial-figures table, not as Harbor's monthly software cost.

## Gate and commercial status

- Experiment D remains preferred architecture, 80/100, rejected, not worth $49.
- This review does not authorize commercial release.
- The 85/100 gate is unchanged.
- `node scripts/verify-assessment-release.js` still exits 1.
- Human approval is still required. `interpretEvaluation()` still records `independent: false`.
- One improved Harbor generation must wait until the required fixes land and a later independent review approves the new commit.

## Verdict

**REJECT.** Do not proceed to one Harbor generation on `adcef5b`.
