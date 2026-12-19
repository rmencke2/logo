# Current sprint

Sprint: consolidate the engineering harness, then one Harbor Ledger candidate. Northline Goods and Fieldnote stay stopped. Live billing stays off.

## Harness, demonstrated 18 Dec 2026 (Europe/Rome)

Commands that were executed:

```text
node scripts/verify-assessment-harness.js
node scripts/verify-assessment-release.js
bash scripts/verify-native.sh
```

`verify-assessment-harness.js` exited 0. The controls behaved:

- Structural and financial tests passed for 30 profiles.
- The rejected V2 Harbor PDF failed the golden starter checker at 457 words, including the placeholder diagram.
- The same draft failed `checkReport` with 11 findings, and the PDF contains a placeholder workflow that the structured report does not.
- The golden PDF passed its starter checker at 3,604 words. The extended checker recomputed the scenario math and found the opportunity titles and the money figures in the PDF. One diagram label, "Manual exception queue", is not contiguous in the `pdftotext` extract. The words are present. The golden file was not changed.
- A non-Harbor fixture, Example Press, passed the same reference checker.
- Fresh pipeline runs for Harbor Ledger and Northline Goods were evaluated. Both used the deterministic provider, called no model, spent $0, made 3 local research reads, and were not publishable. In the `verify-native.sh` run, Harbor took 1,057 ms and Northline took 26 ms. No PDF was written.
- Model evaluation was `UNCONFIGURED`.
- Release approval was `BLOCKED`.

`verify-assessment-release.js` exited 1. Blockers: `model_evaluation_unconfigured`, `degraded_fallback`, `not_publishable`, `render_parity`, `prompt_unversioned`, `independent_review_missing`.

## Harbor candidate

Not generated. The pipeline that exists would produce another fallback, and the release gate rejects that. A candidate needs a configured model provider, an approved prompt version, and an independent score of at least 85 with no critical failure.

This sprint stops at that gate. It does not continue to Northline or Fieldnote, and it does not turn on billing.
