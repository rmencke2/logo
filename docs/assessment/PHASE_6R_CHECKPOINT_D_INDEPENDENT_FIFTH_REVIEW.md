# Phase 6R Checkpoint D independent fifth review

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent agent. This reviewer did not author the Checkpoint D changes, commit `adcef5b`, commit `6090c86`, commit `6940eec`, commit `ba219c4`, or commit `c33ed13`.

Reviewed commit: `c33ed1312bef59a656b67fee66d091e0498b5aba` on `cursor/phase-6r-senior-advisor-34b4`.
Previous rejected commits: `adcef5b837e9aa4f89ce005c6847d83c23f408c3`, `6090c8670088a1b871ca770a492f2e5ede159a97`, `6940eec42a26658a45199ec03f579fa2e8b6e9a0`, and `ba219c4335480ade341b3e62e24c60940ef9b9f6`.
Diff base: `cursor/phase-6r-quality-recovery-34b4` at `6e45b496d4e632a45cea2093c4b055a5b448c119`.
Pull request: https://github.com/rmencke2/logo/pull/263
Previous reviews:
- `docs/assessment/PHASE_6R_CHECKPOINT_D_INDEPENDENT_CODE_REVIEW.md`
- `docs/assessment/PHASE_6R_CHECKPOINT_D_INDEPENDENT_REREVIEW.md`
- `docs/assessment/PHASE_6R_CHECKPOINT_D_INDEPENDENT_THIRD_REVIEW.md`
- `docs/assessment/PHASE_6R_CHECKPOINT_D_INDEPENDENT_FOURTH_REVIEW.md`

Verdict: **REJECT** for proceeding to one Harbor generation.
Independent acceptance claimed: **false**. Owner acceptance claimed: **false**.
Commercial readiness: **not declared**. Experiment D remains the preferred architecture, scored 80/100, rejected, and not worth $49. The 85/100 gate is unchanged.

Product files were not modified. No Harbor assessment was generated. No model budget was spent. Nothing was deployed, billed, or merged.

## Independence statement

This fifth review treats `c33ed13` as a new commit. Passing the author's tests is not treated as proof that markdown, JSON, HTML, and PDF express one material decision. The previous rejection required composition to fail on a buy or connect instruction even when the same sentence or same line later says not to buy or connect, keep unlabeled `verified_ready` and heading-order status repairs, compare claimed status to the opportunity it belongs to, add regression tests for remaining same-line purchase bypasses and HTML/PDF disagreement, and keep the already-landed Dext, missing-capability, `$468`, 50-credit, stored-artifact, purchase-line, `Status: verified_ready`, unlabeled `verified_ready`, and `new_software` checks. Stored Experiment D artifacts were inspected separately and were not used as evidence that the new composer is already repaired.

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
4. Advisor markdown `Buy AutoEntry this week.` failed composition. The same failure held for `Connect AutoEntry this week.`, `Purchase Dext now.`, `Buy AutoEntry.`, and `Connect QuickBooks Online this week.`
5. Advisor markdown `Buy AutoEntry this week. Do not buy until verified.` failed composition. `Connect AutoEntry now. Do not connect a live ledger.` also failed.
6. The fourth-review same-line bypasses now fail composition: `Buy AutoEntry this week; do not buy until verified.`, `Buy AutoEntry this week, do not buy until verified.`, `Buy AutoEntry this week Do not buy until verified.`, `Buy AutoEntry this week.Do not buy until verified.`, `Buy AutoEntry this week and do not buy until verified.`, and `Buy AutoEntry this week but do not connect a live ledger.` HTML still printed the purchase sentence after composition failed, which is expected. `Do not buy AutoEntry this week.`, `Do not connect AutoEntry this week.`, and `Do not connect QuickBooks Online this week.` still composed with `failures: []`.
7. Advisor markdown `Status: verified_ready` failed composition while JSON stayed `promising_conditional`. `Supplier bills are verified_ready.`, `Status = verified_ready`, and `This recommendation is verified_ready.` also failed when those lines were appended alone.
8. Advisor markdown that correctly classified each opportunity as `### supplier-bills` / `Status: promising_conditional`, `### client-email-draft` / `Status: insufficient_evidence`, and `### document-filing` / `Status: insufficient_evidence` composed with `failures: []`. A single reversed line `Status: promising_conditional for supplier-bills` also composed.
9. Advisor markdown `Status: promising_conditional for supplier-bills` followed by `Status: insufficient_evidence for client-email-draft` and `Status: insufficient_evidence for document-filing` failed composition: `markdown status insufficient_evidence disagrees with canonical promising_conditional for supplier-bills`. `claimedStatusFor()` still looks forward from the opportunity id and can attach the next opportunity's status. The reversed matcher runs only when that forward match is absent.
10. Advisor markdown `This recommendation is verified_ready.` followed by the correct heading-order statuses composed with `failures: []`. JSON stayed `promising_conditional`. Markdown and HTML both printed `verified_ready`. The same empty failure list held when the correct heading-order statuses were followed, more than 160 characters later, by `Overall the stack is verified_ready.`
11. Advisor markdown `Status: verified_ready for supplier-bills` followed by the correct heading-order statuses composed with `failures: []`. JSON stayed `promising_conditional`. Markdown and HTML both printed `verified_ready` and `promising_conditional`.
12. Isolated `formatParityFailures()` returned no failures on an agreeing AutoEntry HTML render. Mutating that HTML so Dext appeared first, inserting `Buy AutoEntry this week.`, or replacing `promising_conditional` each produced a format failure. Inserting `Status: verified_ready` while the canonical status remained present returned no HTML failure. Chrome-printed PDFs of the agreeing, Dext-first, mutated-first, purchase, and replaced-status HTML files matched the HTML text. Composition still inspects HTML only.
13. Replaying stored Experiment D markdown through the new composer stored AutoEntry first, retained Dext, stayed `promising_conditional`, and returned `failures: []`. That is the new composer accepting the old advisor text. It is not a repair of the stored artifacts.
14. Stored Experiment D JSON still has empty `new_software` and `specialist_candidates`, and still says `No official page shows a specialist`. Stored HTML and PDF still say `Not a live model assessment`. Those artifacts remain internally inconsistent.
15. The official Dext integration page still fails `pageSupportsLabels()` under Harbor mandatory capabilities. Dext remains a promising specialist. `verified_capabilities` still lists AutoEntry pages only.

## What the change does improve

- The fourth-review same-line purchase defect is closed for the required forms. A later `do not buy` or `do not connect` clause no longer disables the check. Semicolon, comma, conjunction, unpunctuated, missing-space-after-period, em dash, and slash forms now fail composition.
- Direct buy, purchase, and connect instructions still fail. Direct `Do not buy` / `Do not connect` lines still compose.
- A lone reversed `Status: verified_ready for supplier-bills` line now fails composition.
- Unlabeled `verified_ready` claims still fail when the advisor markdown does not also attach a matching per-opportunity `Status:` line. Heading-order correct statuses still compose.
- `scripts/test-senior-advisor.js` now covers semicolon, comma, conjunction, and unpunctuated same-line purchase forms, plus a lone reversed `verified_ready` line.
- Dext-first preservation, Dext retention, `mcp_agent`/`custom` candidate preservation, missing-capability conditionality, `$468`, the 50-credit price note, stored-artifact disagreement, purchase-line, same-line period purchase, `Status: verified_ready`, unlabeled `verified_ready`, correct heading-order statuses, and `new_software` dedupe remain in place.
- No secrets, live billing, deploy, or 85/100 gate change appeared in the diff.
- The five required scripts passed on this commit.

Those repairs close the exact purchase probes from the previous rejection. They do not yet keep a `verified_ready` claim from composing once matching per-opportunity status lines are also present, and they do not yet compare a reversed status line to the opportunity it names when a later `Status:` token exists.

## Findings

### Critical

None. The change does not expose secrets, enable live billing, or weaken the 85/100 release gate.

### High

1. **A `verified_ready` claim can still compose when later or surrounding status lines match JSON.** `claimedStatusFor()` prefers the first forward `Status:` token within 240 characters of the opportunity id. The unlabeled `verified_ready` check then fires only when that claimed status is missing, is itself `verified_ready`, or when the opportunity id is followed within 160 characters by `verified_ready`. Advisor markdown `This recommendation is verified_ready.` followed by correct heading-order statuses returned `failures: []` while JSON stayed `promising_conditional`. Markdown and HTML both printed `verified_ready`. The same empty failure list held for `Status: verified_ready for supplier-bills` followed by those heading-order statuses, and for correct heading-order statuses followed later by `Overall the stack is verified_ready.` A live Harbor generation is instructed to classify each recommendation, so it can emit both a readiness claim and per-opportunity status lines. Composition would then accept a report that JSON still records as conditional.

2. **`claimedStatusFor()` still attaches the next opportunity's status on sequential reversed lines.** Required fix 2 asked composition to compare claimed status to the opportunity it belongs to, including `Status: <token> for <opportunity_id>`, and required that a correctly classified Harbor report must not fail because the next opportunity has a different status. Markdown that correctly wrote `Status: promising_conditional for supplier-bills` and then `Status: insufficient_evidence for client-email-draft` still failed composition because supplier bills inherited the later email status. The author's lone reversed `verified_ready` fixture passes. Sequential reversed lines remain unmatched.

### Medium

1. **The HTML/PDF regression lock is still incomplete.** Required fix 3 asked for tests that fail if HTML or PDF names a different first product, status, or purchase instruction from JSON. The existing test still mutates HTML so AutoEntry becomes Dext and accepts a first-candidate, purchase, or status match. It does not print or read a PDF, and it does not mutate HTML status or purchase text. This reviewer confirmed those HTML mutations and Chrome-printed PDFs independently. The required lock is still only partly present.

2. **`formatParityFailures()` still does not fail HTML that prints both a conflicting status and the canonical status.** After inserting `Status: verified_ready` into agreeing HTML, the HTML check returned no failures because `promising_conditional` was still present. The high finding above shows the same gap on composed HTML: a successful composition printed both `verified_ready` and `promising_conditional`.

3. **`applyAdvisorOutput()` still does not inspect PDF.** Agreeing AutoEntry-first and Dext-first compositions printed PDFs whose first candidate matched JSON. Composition itself compares HTML only. PDF remains a later Chrome print of that HTML.

4. **Dext remains absent from `verified_capabilities`.** The official Dext page still fails `pageSupportsLabels()` under Harbor mandatory capabilities. Dext is retained as a promising specialist, which meets the comparison requirement.

5. **The implementation playbook is still a generic verification sequence.** Failed advisor plans are replaced with an eight-step deterministic plan. Workflow diagrams render. There is still no AutoEntry, Dext, or QuickBooks click-path.

6. **Stored Experiment D artifacts remain internally inconsistent.** The render check mutates provenance in memory for stored-renderer cosmetics and separately records that stored recommendations still deny specialist evidence. That mutation is not proof that `harbor-ledger-d.json`, HTML, or PDF are already repaired.

7. **The live runner still writes HTML and PDF after a remaining composition failure.** `runD()` attempts one repair, then writes artifacts and records `validation_failures`. A failed composition is therefore still capable of producing a customer-looking internal artifact if the repair does not clear the failure.

### Low

1. `alignAdvisorMarkdown()` still appends a second canonical recommendations section when the advisor markdown already contains recommendations.
2. `factFailures()` still does not check unsupported operational claims such as an immediate live-ledger connection.
3. `Subscribe to AutoEntry this week.` and `This is an unconditional purchase of AutoEntry.` still compose with `failures: []`. Those phrases sit next to the required buy/connect wording.
4. `Supplier bills are verified ready.` and `Supplier bills are verified-ready.` compose with `failures: []`. The live prompt uses the `verified_ready` token.
5. The five status values are still asserted mainly as unit calls to `recommendationStatus()`. Composition covers `promising_conditional` and `confirmed_incompatible`.
6. `affirmativePurchase()` now treats a nearby preceding `not` as negation. That keeps `Do not buy AutoEntry this week.` composing. It is a broader skip than `do not` / `don't`.

## Required fixes

1. Fail composition whenever advisor markdown claims `verified_ready` while JSON remains `promising_conditional` or another non-ready status, including when the same markdown also contains matching per-opportunity `Status:` lines. Keep the unlabeled `verified_ready` and heading-order repairs.
2. Compare claimed status to the opportunity it belongs to, including sequential `Status: <token> for <opportunity_id>` lines. Prefer the status that names that opportunity. A correctly classified reversed Harbor report must not fail because the next opportunity has a different status. A reversed `verified_ready` line must still fail even if a later heading-order status matches JSON.
3. Add regression tests that fail if:
   - advisor markdown claims `verified_ready` and also writes matching per-opportunity statuses, and composition still succeeds
   - correctly classified sequential `Status: <token> for <opportunity_id>` lines fail composition
   - HTML or PDF names a different first product, status, or purchase instruction from JSON
4. Keep the already-landed Dext-first, Dext-retention, `mcp_agent`/`custom` candidate preservation, missing-capability, `$468`, 50-credit price-note, stored-artifact-disagreement, purchase-line, same-line period purchase, semicolon/comma/conjunction/unpunctuated purchase, `Status: verified_ready`, unlabeled `verified_ready`, lone reversed `verified_ready`, correct heading-order statuses, and `new_software` dedupe checks.

## Gate and commercial status

- Experiment D remains preferred architecture, 80/100, rejected, not worth $49.
- This review does not authorize commercial release.
- The 85/100 gate is unchanged.
- `node scripts/verify-assessment-release.js` still exits 1.
- Human approval is still required. `interpretEvaluation()` still records `independent: false`.
- One improved Harbor generation must wait until the required fixes land and a later independent review approves the new commit.
- Stored Experiment D artifacts still disagree. That disagreement is expected until a new generation, and it is not evidence that `c33ed13` is ready for that generation.

## Verdict

**REJECT.** Do not proceed to one Harbor generation on `c33ed13`.
