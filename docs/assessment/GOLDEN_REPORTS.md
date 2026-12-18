# Golden reports

The Harbor Ledger golden pack is vendored, unchanged, in `docs/assessment/golden/`.

- `Harbor-Ledger-Golden-Assessment.pdf` is a 14-page customer-experience reference, 3,604 words. It was written as a benchmark. It is not output from this application.
- `Harbor-Ledger-Golden-Content.json` is the matching content fixture.
- `START-HERE-Golden-Benchmark.md` is the handoff.
- `verify_golden.py` is the starter checker. It looks for this reference's section titles, four dollar figures, and the invoice reject edge `f4` to `f7`.

`scripts/verify-golden-reference.sh` runs that checker on the golden PDF and expects a pass, then runs it on `docs/assessments/v2/harbor-ledger.pdf` and expects a failure. The same script fails if application JavaScript imports the golden files.

That phrase check is only for this reference pair. A report for another company must not be required to repeat Harbor's headings, the `$46` tier, or the golden sentences. The publishable-report gate remains `services/assessmentEngine/quality.js`.

The generator must not read this directory. A future Harbor candidate is produced from the original synthetic inputs, then compared with this PDF. It is not a copy of the PDF.

The separately supplied PDF has the same 14 pages and the same 3,604 words. Its file hash differs from the pack copy. The pack copy is the file the checker was written against, so that copy is the one stored here.

Northline Goods and Fieldnote stay on hold until the owner approves a publishable Harbor candidate. No model provider is configured, so that candidate is not generated in this change.
