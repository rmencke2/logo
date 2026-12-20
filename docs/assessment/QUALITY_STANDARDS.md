# Assessment quality standards

A premium assessment is a researched implementation plan for one business. `services/assessmentEngine/quality.js` is the deterministic gate. `scripts/verify-assessment-quality.js` must reject `docs/assessments/v2/harbor-ledger.json` together with its HTML and PDF.

The gate fails a report that:

- was produced with no model call, or is flagged as a degraded fallback
- is missing an executive overview, readiness, opportunities, recommendations, a workflow section, a financial section, a roadmap, an implementation playbook, security or privacy, or sources
- renders a workflow as "a person, existing system" or "person keeps the system"
- has no structured workflow graph, or a graph without a trigger, an action, a decision, a human approval, an exception, and an outcome, joined by directed edges
- treats a supplier bill, a sales invoice, and a paid expense as one step when the opportunity is supplier bills
- offers fewer than six implementation steps for a priority plan
- lists vendors with neither a verified price nor a labeled price scenario
- states a numeric price that no verified claim supports
- allows a tool that posts, sends, deletes, or refunds when the profile forbids it
- calculates a weekly labor figure that disagrees with the profile's people, hours, and rate

Word count is recorded and is not the gate. A long generic report still fails. A short report that meets the checks can pass the deterministic gate and still fail the rubric in `EVALUATION_RUBRIC.md`.

`node scripts/verify-assessment-harness.js` runs the structural tests, the workflow rules, the golden reference, the rejected V2 control, and a fresh pipeline trace for more than one business. `node scripts/verify-assessment-release.js` is the approval command. It exits non-zero while generation is a fallback, the model evaluation is unconfigured, or an independent review is missing.

`scripts/verify-golden-reference.sh` proves the vendored Harbor reference still passes its own starter checker and that the rejected V2 PDF still fails it. Those title and price checks are specific to that reference. They are not applied to other businesses. The extended checker in `services/assessmentEngine/referenceCheck.js` recomputes the reference math and checks rendered content. The same function accepts a non-Harbor fixture.

A decision node in a workflow graph needs two outgoing edges, so a reject or exception path exists. That rule comes from the golden supplier-bill graph, which sends a "no" from approval to a manual exception queue, and it applies to every priority workflow.

Do not publish a report the gate rejects. Do not weaken the gate to accept the V2 Harbor file.

The Fieldnote Phase 7B complete blueprint scored 89/100 in an independent review and met every dimension floor. That numeric result is not commercial approval. `node scripts/verify-assessment-release.js` must still exit 0 before a premium assessment is approved. The assembled Phase 7B packet records `model_called: false` and `degraded_fallback: true` because composition reused saved playbooks. Those flags remain release-process facts. They do not authorize a customer release.
