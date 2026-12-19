# Report output formats

Date: 18 Dec 2026 (Europe/Rome).

Markdown in `docs/assessments/samples/` is the source. The other files are rendered from it by `scripts/render-assessment-sample.py`.

| Format | Role | This pass |
| --- | --- | --- |
| Markdown | Stored assessment, diffable, what a generator should emit | The three samples |
| PDF | The file a buyer forwards. Carries the Influzer mark from `public/favicon.svg`, the terracotta wordmark, and the evidence table | `docs/assessments/export/*.pdf` |
| DOCX | An editable copy for a consultant. Text only in this pass. The logo is not embedded in the Word file | `docs/assessments/export/*.docx` |
| Slides | A short briefing of the executive summary. Not the assessment. A slide cannot hold the evidence table or a playbook without dropping the part that makes the report honest | Not rendered. Do this only as a cut of section A, after the PDF is accepted |

The PDF is the shareable sample. It does not add facts that are absent from the markdown.
