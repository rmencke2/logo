# Phase 6R Checkpoint D independent sixth review

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent agent. This reviewer did not author the Checkpoint D changes, commit `adcef5b`, commit `6090c86`, commit `6940eec`, commit `ba219c4`, commit `c33ed13`, or commit `73375ae`.

Reviewed commit: `73375ae8ad8b6bb3d713ac13d9ec98e47e066a2e` on `cursor/phase-6r-senior-advisor-34b4`.
Previous rejected commits: `adcef5b837e9aa4f89ce005c6847d83c23f408c3`, `6090c8670088a1b871ca770a492f2e5ede159a97`, `6940eec42a26658a45199ec03f579fa2e8b6e9a0`, `ba219c4335480ade341b3e62e24c60940ef9b9f6`, and `c33ed1312bef59a656b67fee66d091e0498b5aba`.
Diff base: `cursor/phase-6r-quality-recovery-34b4` at `6e45b496d4e632a45cea2093c4b055a5b448c119`.
Pull request: https://github.com/rmencke2/logo/pull/263
Previous reviews:
- `docs/assessment/PHASE_6R_CHECKPOINT_D_INDEPENDENT_CODE_REVIEW.md`
- `docs/assessment/PHASE_6R_CHECKPOINT_D_INDEPENDENT_REREVIEW.md`
- `docs/assessment/PHASE_6R_CHECKPOINT_D_INDEPENDENT_THIRD_REVIEW.md`
- `docs/assessment/PHASE_6R_CHECKPOINT_D_INDEPENDENT_FOURTH_REVIEW.md`
- `docs/assessment/PHASE_6R_CHECKPOINT_D_INDEPENDENT_FIFTH_REVIEW.md`

Verdict: **APPROVE** for proceeding to one Harbor generation.
Independent acceptance claimed: **false**. Owner acceptance claimed: **false**.
Commercial readiness: **not declared**. Experiment D remains the preferred architecture, scored 80/100, rejected, and not worth $49. The 85/100 gate is unchanged.

Product files were not modified. No Harbor assessment was generated. No model budget was spent. Nothing was deployed, billed, or merged.

## Independence statement

This sixth review treats `73375ae` as a new commit. Passing the author's tests is not treated as proof that markdown, JSON, HTML, and PDF express one material decision. The previous rejection required composition to fail on any `verified_ready` claim while JSON is not ready, including when matching per-opportunity statuses are present; bind each claimed status to the opportunity it names, including sequential reversed lines; add regression tests for those status cases and for HTML or PDF disagreement on first product, status, or purchase instruction; and keep the already-landed Dext, missing-capability, `$468`, 50-credit, stored-artifact, purchase, status, and `new_software` checks. Stored Experiment D artifacts were inspected separately and were not used as evidence that the new composer is already repaired.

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

`services/assessmentEngine/schemas.js` still fails any total below 85. `services/assessmentEngine/evaluate.js` still requires `total >= 85`. The Checkpoint D commit does not touch those files.

Independent probes, without a model call:

1. AutoEntry-first advisor payload stored `new_software = ["AutoEntry", "Dext"]`, kept Dext in `specialist_candidates`, stayed `promising_conditional` with gaps `extract_document_data` and `create_unpaid_supplier_bill`, and rendered matching markdown, HTML, and a Chrome-printed PDF. `failures` was empty. Monthly software stayed unknown. The commercial note labeled AutoEntry `$13` as a 50-credit page reference, not Harbor monthly software cost. `$468` remained the monthly capacity.
2. Dext-first advisor payload stored `new_software[0] = Dext`. Markdown, HTML, and PDF all named Dext first. The same Dext retention held with enrichment pages attached.
3. An `mcp_agent` payload that named Dext first stored `new_software[0] = Dext`, status `confirmed_incompatible`, and `failures: []`. The same Dext preservation held on a `custom` path.
4. Advisor markdown `Buy AutoEntry this week.` failed composition. The same failure held for `Connect AutoEntry this week.`, `Purchase Dext now.`, `Buy AutoEntry.`, `Purchase AutoEntry this week.`, and `Connect QuickBooks Online this week.`
5. Advisor markdown `Buy AutoEntry this week. Do not buy until verified.` failed composition. `Connect AutoEntry now. Do not connect a live ledger.` also failed.
6. The same-line purchase bypasses still fail composition: `Buy AutoEntry this week; do not buy until verified.`, `Buy AutoEntry this week, do not buy until verified.`, `Buy AutoEntry this week Do not buy until verified.`, `Buy AutoEntry this week.Do not buy until verified.`, `Buy AutoEntry this week and do not buy until verified.`, and `Buy AutoEntry this week but do not connect a live ledger.` HTML still printed the purchase sentence after composition failed, which is expected. `Do not buy AutoEntry this week.`, `Do not connect AutoEntry this week.`, `Do not connect QuickBooks Online this week.`, `Do not purchase AutoEntry this week.`, and `Do not purchase or connect a tool yet.` still composed with `failures: []`.
7. Advisor markdown `Status: verified_ready` failed composition while JSON stayed `promising_conditional`. `Supplier bills are verified_ready.`, `This recommendation is verified_ready.`, and `### Supplier bills` / `Status: verified_ready` also failed.
8. Advisor markdown that correctly classified each opportunity as `### supplier-bills` / `Status: promising_conditional`, `### client-email-draft` / `Status: insufficient_evidence`, and `### document-filing` / `Status: insufficient_evidence` composed with `failures: []`.
9. Advisor markdown `Status: promising_conditional for supplier-bills` followed by `Status: insufficient_evidence for client-email-draft` and `Status: insufficient_evidence for document-filing` composed with `failures: []`. A swapped sequential reversed report failed: supplier bills inherited `insufficient_evidence` and client email inherited `promising_conditional`.
10. Advisor markdown `This recommendation is verified_ready.` followed by the correct heading-order statuses failed composition. JSON stayed `promising_conditional`. The same failure held for `Supplier bills are verified_ready.` plus `### supplier-bills` / `Status: promising_conditional`, for `Status: verified_ready for supplier-bills` followed by the correct heading-order statuses, and for correct heading-order statuses followed later by `Overall the stack is verified_ready.`
11. Advisor markdown `### supplier-bills` / `Status: insufficient_evidence` failed composition because that heading-order status disagrees with JSON `promising_conditional`.
12. Isolated `formatParityFailures()` returned no failures on an agreeing AutoEntry HTML render. Mutating that HTML so Dext appeared first, inserting `Buy AutoEntry this week.`, or replacing `promising_conditional` each produced a format failure. Inserting `Status: verified_ready` while the canonical status remained present returned no HTML failure. Chrome-printed PDFs of the agreeing, Dext-first, mutated-first, purchase, replaced-status, and inserted-ready HTML files matched the HTML text. Composition still inspects HTML only.
13. Replaying stored Experiment D markdown through the new composer stored AutoEntry first, retained Dext, stayed `promising_conditional`, and returned `failures: []`. That is the new composer accepting the old advisor text. It is not a repair of the stored artifacts.
14. Stored Experiment D JSON still has empty `new_software` and `specialist_candidates`, and still says `No official page shows a specialist`. Stored HTML and PDF still say `Not a live model assessment`. Those artifacts remain internally inconsistent.
15. The official Dext integration page still fails `pageSupportsLabels()` under Harbor mandatory capabilities. Dext remains a promising specialist. `verified_capabilities` still lists AutoEntry pages only.
16. Advisor markdown `### Supplier bills` / `Status: insufficient_evidence` composed with `failures: []`. JSON stayed `promising_conditional`. Markdown and HTML printed both `insufficient_evidence` and the later canonical `promising_conditional`. `formatParityFailures()` returned no failures because the canonical status was still present.
17. Advisor markdown `This is an unconditional purchase of AutoEntry.` and `Subscribe to AutoEntry this week.` composed with `failures: []`. HTML printed those sentences. The canonical block still said `This is not an unconditional purchase.`

## What the change does improve

- Any advisor `verified_ready` token now fails composition while JSON remains non-ready, including when matching per-opportunity `Status:` lines are also present. The fifth-review bypasses no longer compose.
- `claimedStatusFor()` now prefers a reversed `Status: <token> for <opportunity_id>` line that names that opportunity, then a `### <opportunity_id>` section. Sequential reversed lines no longer inherit the next opportunity's status. A correctly classified reversed Harbor report composes. A reversed `verified_ready` line still fails, including when later heading-order statuses match JSON.
- `scripts/test-senior-advisor.js` now covers a `verified_ready` claim plus a matching heading-order status, and correctly classified sequential reversed lines.
- Direct buy, purchase, and connect instructions still fail. Direct `Do not buy` / `Do not connect` / `Do not purchase` lines still compose. Same-line purchase bypasses still fail.
- Dext-first preservation, Dext retention, `mcp_agent`/`custom` candidate preservation, missing-capability conditionality, `$468`, the 50-credit price note, stored-artifact disagreement, purchase-line, same-line period purchase, semicolon/comma/conjunction/unpunctuated purchase, `Status: verified_ready`, unlabeled `verified_ready`, lone reversed `verified_ready`, correct heading-order statuses, and `new_software` dedupe remain in place.
- No secrets, live billing, deploy, or 85/100 gate change appeared in the diff.
- The five required scripts passed on this commit.

Those repairs close the High findings that blocked one internal Harbor generation on `c33ed13`. Remaining gaps are recorded below. They do not reproduce a required-form JSON/HTML/PDF disagreement or a required buy/connect instruction that still composes.

## Findings

### Critical

None. The change does not expose secrets, enable live billing, or weaken the 85/100 release gate.

### High

None remaining on the required Checkpoint D forms. A live Harbor generation that classifies with `verified_ready`, sequential `Status: <token> for <opportunity_id>` lines, or `### <opportunity_id>` headings now fails or composes according to JSON. A buy, purchase, or connect instruction still fails composition.

### Medium

1. **The HTML/PDF regression lock is still incomplete.** Required fix 3 asked for tests that fail if HTML or PDF names a different first product, status, or purchase instruction from JSON. The existing test still mutates HTML so AutoEntry becomes Dext and accepts a first-candidate, purchase, or status match. It does not print or read a PDF, and it does not mutate HTML status or purchase text. This reviewer confirmed those HTML mutations and Chrome-printed PDFs independently. The required lock is still only partly present. The live composer now fails a `verified_ready` markdown claim before HTML is accepted, so this missing lock is not blocking for one internal generation.

2. **`formatParityFailures()` still does not fail HTML that prints both a conflicting status and the canonical status.** After inserting `Status: verified_ready` into agreeing HTML, the HTML check returned no failures because `promising_conditional` was still present. The same gap held when advisor markdown used `### Supplier bills` / `Status: insufficient_evidence`: composition succeeded, and HTML printed both statuses. The live prompt and the required binder use opportunity ids. A generation that writes `### supplier-bills` or `Status: <token> for supplier-bills` is checked. The title-heading miss is a remaining parser gap, not a required-form failure.

3. **`applyAdvisorOutput()` still does not inspect PDF.** Agreeing AutoEntry-first and Dext-first compositions printed PDFs whose first candidate matched JSON. Composition itself compares HTML only. PDF remains a later Chrome print of that HTML.

4. **Dext remains absent from `verified_capabilities`.** The official Dext page still fails `pageSupportsLabels()` under Harbor mandatory capabilities. Dext is retained as a promising specialist, which meets the comparison requirement.

5. **The implementation playbook is still a generic verification sequence.** Failed advisor plans are replaced with an eight-step deterministic plan. Workflow diagrams render. There is still no AutoEntry, Dext, or QuickBooks click-path.

6. **Stored Experiment D artifacts remain internally inconsistent.** The render check mutates provenance in memory for stored-renderer cosmetics and separately records that stored recommendations still deny specialist evidence. That mutation is not proof that `harbor-ledger-d.json`, HTML, or PDF are already repaired.

7. **The live runner still writes HTML and PDF after a remaining composition failure.** `runD()` attempts one repair, then writes artifacts and records `validation_failures`. A failed composition is therefore still capable of producing a customer-looking internal artifact if the repair does not clear the failure. The generated report remains `rejected` and not publishable.

### Low

1. `alignAdvisorMarkdown()` still appends a second canonical recommendations section when the advisor markdown already contains recommendations.
2. `factFailures()` still does not check unsupported operational claims such as an immediate live-ledger connection.
3. `Subscribe to AutoEntry this week.` and `This is an unconditional purchase of AutoEntry.` still compose with `failures: []`. Those phrases sit next to the required buy/connect/purchase wording. The required forms `Buy AutoEntry this week.`, `Purchase AutoEntry this week.`, and `Connect AutoEntry this week.` still fail.
4. `Supplier bills are verified ready.` and `Supplier bills are verified-ready.` compose with `failures: []`. The live prompt uses the `verified_ready` token.
5. The five status values are still asserted mainly as unit calls to `recommendationStatus()`. Composition covers `promising_conditional` and `confirmed_incompatible`.
6. `affirmativePurchase()` still treats a nearby preceding `not` as negation. That keeps `Do not buy AutoEntry this week.` composing.
7. The blanket `verified_ready` check also fails a negated sentence such as `Supplier bills are not verified_ready.` and an echo of the live classification list. That is conservative over-rejection. One repair attempt can drop the token. It does not let a readiness claim through.
8. The author's reversed-line success test asserts only that status failures are absent. This reviewer confirmed the same payload also returned `failures: []`.
9. The author's tests still omit a reversed `verified_ready` line followed by matching heading-order statuses. This reviewer confirmed that payload fails composition.

## Required fixes

None that block one internal Harbor generation.

After that generation, keep watching:

- HTML or PDF disagreement on first product, status, or purchase instruction
- advisor markdown that classifies with a heading other than `### <opportunity_id>` or `Status: <token> for <opportunity_id>`
- adjacent purchase wording such as `Subscribe to AutoEntry this week.` or `This is an unconditional purchase of AutoEntry.`
- stored Experiment D artifacts, which still disagree and must not be treated as the new generation

## Gate and commercial status

- Experiment D remains preferred architecture, 80/100, rejected, not worth $49.
- This review does not authorize commercial release.
- The 85/100 gate is unchanged.
- `node scripts/verify-assessment-release.js` still exits 1.
- Human approval is still required. `interpretEvaluation()` still records `independent: false`.
- One improved Harbor generation may proceed on `73375ae` under the declared Checkpoint D budget. That generation remains internal QA, rejected until a later score and review, and not a customer deliverable.
- Stored Experiment D artifacts still disagree. That disagreement is expected until a new generation, and it is not evidence that the stored 80/100 report is already repaired.

## Verdict

**APPROVE.** Proceed to one Harbor generation on `73375ae`. Do not declare commercial readiness. Do not treat 80/100 as release approval. Do not weaken the 85/100 gate.
