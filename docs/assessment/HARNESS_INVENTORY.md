# Harness inventory

Audit date: 18 Dec 2026 (Europe/Rome), on the assessment-harness branch. This compares the installed repository with `Influzer-AI-Engineering-Harness` and `Harbor-Ledger-Golden-Engineering-Pack`. Working checks were left in place.

| Component | State | Evidence |
| --- | --- | --- |
| `AGENTS.md` operating rules | Implemented and verified | Present since 16 Dec 2026. Points at the assessment contracts. |
| `docs/PRODUCT_SPEC.md` and `docs/ENGINEERING_HARNESS.md` | Implemented, previously stale | The harness file still said it was not installed. That sentence is corrected. The product spec was not replaced. |
| `docs/TASKS.yaml` and `docs/PROJECT_STATUS.md` | Implemented and verified | Tasks exist. Status is updated by the same change as this inventory. |
| `docs/decisions/0001` through `0010` | Implemented and verified | Billing, routes, and the V2 rejection are recorded. |
| `scripts/verify.sh` and `scripts/verify-native.sh` | Implemented and verified | CI runs them from `.github/workflows/verify.yml`. |
| Security, catalog, commercial, and billing tests | Implemented and verified | They remain inside `verify-native.sh`. |
| Isolated SQLite check | Implemented and verified | `scripts/test-isolated-db.js`. |
| Assessment engine on 30 profiles | Implemented and verified | `scripts/test-assessment-engine.js`. Finance math is covered. The run does not call a model. |
| Quality gate for a premium report | Implemented and verified | `services/assessmentEngine/quality.js` rejects the V2 Harbor draft. |
| Golden pack | Implemented and verified | `docs/assessment/golden/`. The starter checker passes the golden PDF and fails the V2 PDF. |
| Sample runner fail-closed | Implemented and verified | `scripts/run-assessment-v2-samples.js` exits before it writes a degraded draft. |
| Model configuration | Partially implemented | `services/assessmentEngine/config.js` reads provider, model, token, timeout, and spend flags. The provider implementation returns `used: false`. |
| Specialist prompts | Missing | No versioned prompt files. `docs/assessment/prompts/README.md` records that. |
| Live model evaluation | Missing | `node scripts/verify-assessment-release.js` reports it as unconfigured and exits 1. |
| Assessment generation pipeline | Incorrectly implemented | The stages run, then the deterministic provider fills them. The HTML workflow is two generic boxes. A fresh run is evaluated and is not publishable. |
| Structural score in `evaluate.js` | Incorrectly implemented as an approval signal | It can print 70. It is not the release gate. The comment in that file says so. |
| PDF rendering | Partially implemented | `scripts/render-assessment-sample.py` exists. Parity is now checked. A fallback run does not write a new PDF. |
| Evaluation datasets | Partially implemented | `services/assessmentEngine/fixtures.js` has Harbor, Northline, Fieldnote, and 27 other profiles. They are structural fixtures, not scored golden businesses. |
| Lint and typecheck | Missing, recorded | `docs/decisions/0004-verification-gates.md`. They are not given a passing result. |
| Browser end-to-end tests | Missing, recorded | Same decision. |
| Live billing and production deploy | Not in this harness | They stay off until the owner approves them. |
