# 0011 — One assessment harness, and it can refuse a report

Date: 18 Dec 2026 (Europe/Rome). Status: accepted.

## Decision

- General engineering verification stays `bash scripts/verify.sh`. It now includes `node scripts/verify-assessment-harness.js`.
- Assessment release is `node scripts/verify-assessment-release.js`. A non-zero exit blocks approval. That command is not wired into pull-request CI, because a missing model credential would turn every unrelated pull request red. The harness command still fails the pull request if the V2 draft starts passing, the golden reference breaks, or a fallback run is marked publishable.
- The golden pack remains an evaluation fixture. The extended checker uses the reference schema and recomputes its math. It does not require Harbor's headings for any other business.
- `evaluate.js` is not an approval score.

## Why the release command is separate

The deterministic suite proves the controls. The release command proves a specific run is good enough to show the owner. Today the second command exits 1, and that is the correct result.

## Not decided here

Which model provider to buy, or whether the owner accepts a future Harbor candidate. Both stay blocked.
