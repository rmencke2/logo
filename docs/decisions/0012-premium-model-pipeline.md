# 0012 — Premium assessments call a model, and a mock is not a release

Date: 18 Dec 2026 (Europe/Rome). Status: accepted.

## Decision

- `runPremiumAssessment` calls the OpenAI-compatible provider for the eight versioned prompts, then keeps labor math in `finance.js`.
- A deterministic run stays non-publishable. The release command is unchanged and still exits non-zero without a configured model and an independent reviewer.
- Tests use a local HTTP mock. Those runs set `live_validation` false. They are not a Harbor candidate for the owner.
- Workflow diagrams are rendered from the graph. The two-box placeholder is no longer drawn.

## Not decided

Which live model to buy. No key is configured, so that choice stays with the owner.
