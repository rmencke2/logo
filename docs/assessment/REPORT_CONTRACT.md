# Premium report contract

Schema is the object produced by the assessment pipeline. Version 2 remains readable. A publishable report adds the fields below. The golden customer PDF is an evaluation reference. It is not an input to the generator and it is not copied into production code.

Required narrative sections, as markdown headings: executive overview, readiness, opportunities, recommendations, workflow, financial model, roadmap, implementation playbook, security and privacy, sources.

Required structured fields:

- `methodology.model_called` is true, and `methodology.degraded_fallback` is not true
- `workflows[]` with `nodes` and `edges` as defined in `WORKFLOW_STANDARDS.md`
- `research[].vendors[]` with a source URL, a retrieval date, and either `price` backed by a claim with `supports_price` or `pricing_scenario.status` of `assumption` or `unknown`
- `plans[].steps` with at least six steps that name the actor and the system
- `finance` figures computed by `services/assessmentEngine/finance.js`, with `guaranteed: false`

`scripts/run-assessment-v2-samples.js` calls `assertPublishable` before it writes. A degraded run exits without replacing the files.

The free preview may omit playbooks and prompts. It may not contradict the premium report.
