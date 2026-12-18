# Golden reports

The sprint named these files as the Harbor Ledger reference:

- `Harbor-Ledger-Golden-Engineering-Pack.zip`
- `Harbor-Ledger-Golden-Assessment.pdf`
- `Harbor-Ledger-Golden-Content.json`
- `START-HERE-Golden-Benchmark.md`

They were not in the workspace when this sprint started. They are not vendored here, and they must not be pasted into the generator.

Until those files are added, the quality gate uses the sprint rules in `QUALITY_STANDARDS.md` and `WORKFLOW_STANDARDS.md`. A future change may point the verifier at the golden JSON as an additional semantic check. It must not require the candidate to repeat the golden wording.

Rejected artifacts, kept so the gate has something to fail:

- V1 memo: `docs/assessments/samples/01-harbor-ledger.md` (2,755 words, written by hand)
- V2 pipeline output: `docs/assessments/v2/harbor-ledger.json`, `.html`, and `.pdf` (1,344 words, placeholder workflow)

Northline Goods and Fieldnote stay on hold until a publishable Harbor report is approved.
