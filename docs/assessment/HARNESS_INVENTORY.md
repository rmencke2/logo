# Harness inventory

Current assessment status is in `docs/assessment/PHASE_6_RESULTS.md`. `scripts/verify-native.sh` now also runs `scripts/test-intelligence-foundation.js`, `scripts/test-intelligence-store.js`, `scripts/test-intelligence-deep.js`, `scripts/test-intelligence-adaptive.js`, and `scripts/test-assessment-intelligence.js`. The rows below are the 18 Dec 2026 harness audit. Live Harbor reports have since been generated and rejected. The best rejected fixture score is 77/100. A model key can be present while the default shell still leaves the provider unset, so `verify-assessment-release.js` still exits 1.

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
| Model configuration | Implemented against a mock, live call missing | `providers/openaiCompatible.js` retries, records tokens, and prices only from a configured rate. No API key is present, so live validation is blocked. |
| Prompt registry | Implemented and verified by the mock test | Eight versioned files under `services/assessmentEngine/prompts/`. Hashes are copied into the run manifest. |
| Specialist prompts | Implemented, not yet used by a live model | See the prompt registry row. `docs/assessment/prompts/README.md` points at the files. |
| Live model evaluation | Missing | `node scripts/verify-assessment-release.js` reports it as unconfigured and exits 1. |
| Assessment generation pipeline | Two paths | The default path is still deterministic and not publishable. `runPremiumAssessment` calls a model when a provider is passed. Without a key, that path stops. |
| Structural score in `evaluate.js` | Incorrectly implemented as an approval signal | It can print 70. It is not the release gate. The comment in that file says so. |
| PDF rendering | Implemented for internal QA | Headless Chrome wrote the labeled mock Harbor PDF. A fallback run still does not publish a customer PDF. |
| Evaluation datasets | Partially implemented | `services/assessmentEngine/fixtures.js` has Harbor, Northline, Fieldnote, and 27 other profiles. They are structural fixtures, not scored golden businesses. |
| Lint and typecheck | Missing, recorded | `docs/decisions/0004-verification-gates.md`. They are not given a passing result. |
| Browser end-to-end tests | Missing, recorded | Same decision. |
| Live billing and production deploy | Not in this harness | They stay off until the owner approves them. |
