# 0010 — The V2 assessment draft is rejected and cannot be published

Later live runs are recorded in `docs/assessment/PHASE_5A_HANDOFF.md`. The sentence below that no model provider was configured is the 18 Dec 2026 condition. It is not the current environment description.

Date: 18 Dec 2026 (Europe/Rome). Status: accepted. Supersedes the claim in `0009` that the deterministic pipeline is the premium assessment. `0009` still records the module layout and the evidence rules.

## Decision

- The generated V2 reports are degraded drafts. `scripts/verify-assessment-quality.js` must keep rejecting the Harbor draft.
- A premium run with no configured model stops before it writes a report. `scripts/run-assessment-v2-samples.js` exits when `assertPublishable` fails.
- The next Harbor candidate has to come from a model and research call that fills the report contract. It is not a hand edit, and it is not a copy of the golden PDF.
- No model provider is configured in this environment. Secrets available to the agent are deploy credentials only. That blocks the candidate. It does not justify another placeholder.
- Live billing stays off. Northline and Fieldnote wait on the owner's approval of a publishable Harbor report.

## Update, 18 Dec 2026 (Europe/Rome)

The golden pack arrived and is stored under `docs/assessment/golden/`. `verify_golden.py` passes that PDF and fails the V2 PDF. Application code does not import the pack. The missing model provider still blocks a generated Harbor candidate.

## Alternatives

- Expand the taxonomy templates until the PDF looks long. Rejected. That is the failure this decision records.
- Paste the golden Harbor report into the repository and render it. Rejected. The golden file is a reference, and it was not in the workspace.
