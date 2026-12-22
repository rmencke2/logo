# Assessment product requirements

This is the assessment contract agents must follow. `docs/PRODUCT_SPEC.md` remains the product spec for the rest of Influzer. Decisions `0008`, `0009`, and `0010` record how the current code got here. Where this file is stricter than `0009`, this file wins: a deterministic draft is not a premium assessment.

Current commercial direction is in `docs/assessment/PHASE_7C_HANDOFF.md`. Influzer sells a `$49` personalized AI Business Blueprint that eliminates hours of research, vendor comparison, experimentation, prompt engineering, and implementation preparation. It is not merely an AI-generated PDF. The `$49` price is a firm product target. Willingness to pay is not validated. Phase 7B produced the first passing complete Fieldnote blueprint at 89/100. That score is not commercial release approval. Historical Phase 6S direction remains in `docs/assessment/PHASE_6S_PRODUCT_DIRECTION.md`.

## What a premium assessment is

A customer receives a researched implementation plan for one business. The plan uses that business's tools, constraints, and stated workload. It compares real options, shows the current and proposed work, prices what can be priced, and says what is unknown. The customer can hand the implementation section to the person who will do the work.

The golden Harbor Ledger PDF in `docs/assessment/golden/` is one example of that standard. It is not the required wording, the required vendors, or the required numbers for any other company. The generator must not read that directory.

## Required sections

Executive overview. Business profile and unknowns. Readiness, kept separate from how complete the evidence is. Opportunities, with confirmed work distinguished from hypotheses. A vendor or build comparison that starts from the customer's current software. Current and proposed workflow graphs. Playbooks for the priority opportunities. Scenario cost and value, with math that can be recomputed. A roadmap with owners. Approval rules and exception recovery. Copyable implementation instructions. Sources and methodology.

A section may be short when the intake does not support more. Missing material is a failed report, not a reason to invent it.

## Evidence, money, and constraints

External claims need a source URL, a retrieval date, and a verification state. A documentation page is not proof that the customer's account behaves that way. A public price is not a contract. Unknown prices stay conditional.

Labor math uses the stated hours, people, and rate. Do not add overlapping pools into a second total. Do not call productivity value cash savings. Do not publish a payback that divides by an unknown price.

A forbidden action stays forbidden. Posting, paying, refunding, and sending stay behind a human approval. An unverified integration is labeled conditional.

## Models

Reasoning, research, extraction, and evaluation are configured in `services/assessmentEngine/config.js`. A run records the provider, model id, prompt version, tokens, latency, and cost. No prompt version is approved yet. Spend stays off until `ASSESSMENT_ALLOW_MODEL_SPEND=1` and a credential exist. The $3 figure is a later cost target, not a reason to ship a thin report.

## Release

`node scripts/verify-assessment-release.js` must exit 0 before anyone calls an assessment done. A structural score, a fixture, or a fallback draft cannot approve it. The rubric in `EVALUATION_RUBRIC.md` needs an independent reviewer and at least 85 points, and a critical failure overrides that score.

Live billing and production deployment stay off.
