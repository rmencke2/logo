# 0009 — Assessment engine V2 is a deterministic pipeline until model spend is approved

Date: 18 Dec 2026 (Europe/Rome). Status: accepted for local implementation. Live billing, production deploy, and richer stored intake stay off.

## Context

The V1 samples were written by hand from the business Top 100. The owner then asked for an assessment engine that discovers opportunities, researches vendors beyond that list, compares implementation paths, calculates money in code, and regenerates the three samples through the pipeline.

## Decision

- Add `services/assessmentEngine/` as a modular pipeline: profile, opportunities, research, constraints inside architecture, finance, plan, report, and evaluation. Stages share one job object with a retry for a transient failure and a cost ceiling.
- Model profiles (reasoning, extraction, research, evaluation, embedding) come from configuration. No model id is hardcoded in the engines. The default provider is deterministic and records `used: false` and `$0`. A non-deterministic provider throws unless `ASSESSMENT_ALLOW_MODEL_SPEND=1`, and a result over `ASSESSMENT_MAX_COST_USD` (default 3) fails the job.
- Do not call a live model in this milestone. There is no measured benchmark of model quality, latency, or cost. The `$3` target is not claimed as achieved.
- Research uses the merged MCP directory, not only `data/mcp-business-top100.json`. A server becomes a recommendation only when a stored evidence claim exists. Directory text is untrusted and stays in `also_listed` with state `unknown`.
- Prices stay null. Payback stays null. Unknown implementation cost is not stored as zero. Overlapping labor pools fail the job. A blocked agent path does not end the report: alternatives are listed, and the recommended path stays one that cleared the constraint.
- An EU endpoint does not clear a residency constraint. A customer answer about region does not verify the vendor.
- Free and paid views are a projection of the same report. The free view omits prompts and path detail. The live assessment page and the 49900-cent default are unchanged.
- Samples in `docs/assessments/v2/` are written by `scripts/run-assessment-v2-samples.js`. Do not hand-edit them to hide a weak recommendation.
- The automated rubric scores structure. The three samples score 70/100 with no critical failure. The 85 bar is not met. Passing tests is not willingness to pay.

## Alternatives

- Wait for another hand-written sample round. Rejected. The owner asked for a pipeline that can regenerate the reports.
- Call a model immediately and treat the prose as the product. Rejected. Spend is not approved, and the V1 decision already rejected wrapping a model around unmatched claims.
- Store the richer profile in the production assessment tables. Rejected for this change. The engine accepts a profile object. The live form still stores the version 1 fields.
