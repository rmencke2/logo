# Phase 6S Checkpoint A — context acquisition and independent review

Date: 20 Dec 2026, Europe/Rome. Status: context verified. Reference playbook drafting is authorized by the Phase 6S task. Automation has not started. No complete assessment was regenerated. No model spend was authorized or used.

A model score is not willingness to pay. Successful CI is not product validation.

## Verified baseline

| Item | Verified value |
|---|---|
| Starting checkout | `main` at `0902473` did **not** contain the intelligence store or Phase 6 records. Phase 6S did not start from `main`. |
| Product baseline | `cursor/phase-6r-senior-advisor-34b4` at `133f47962b613b73f1a12d25c1e8ad1976644cf2` |
| Handoff branch | `cursor/phase-6s-handoff-34b4` at `0a8a97d588bc2e621efa38295f95b7f6fe0d9b20` |
| Product baseline is ancestor of handoff tip | Yes |
| Phase 6S development branch | `cursor/phase-6s-playbook-2ae6`, created from the handoff tip |
| Pull requests #258–#263 | Left unmerged. Stack was not rebased or consolidated. |
| Local leftover | `data/mcp-probe-history.json` on `main` was stashed, not committed. |

`docs/assessment/PHASE_5A_HANDOFF.md` is historical. The current entry point is `docs/assessment/PHASE_6S_HANDOFF.md`.

## Architecture assessment

Verified in source, not only in the handoff:

- Intelligence store, deep profiles, adaptive on-demand jobs, business library, and implementation patterns exist on this branch and are absent from `main`.
- Deterministic finance lives in `services/assessmentEngine/finance.js`. Harbor weekly labor is `$270`. Base monthly capacity is `$468`. Those figures are capacity, not cash.
- Senior-advisor composition lives in `services/assessmentEngine/seniorAdvisor.js`. If advisor workflows or plans fail validation, the code attaches `safetyWorkflow()` and `implementationPlan()`.
- Workflow validation lives in `services/assessmentEngine/schemas.js` and `workflowSemantics.js`. A supplier-bill graph must contain the strings `supplier`, `sales invoice`, and `expense`.
- Release remains `node scripts/verify-assessment-release.js`. Threshold remains 85/100.
- Spend remains fail-closed. `ASSESSMENT_MODEL_API_KEY` is present in the environment and was not printed. `ASSESSMENT_ALLOW_MODEL_SPEND` was unset. No model call was made.

Documentation drift: `scripts/run-live-assessment.js` now asks for `ASSESSMENT_MODEL_REASONING=gpt-6.3-astra`. The Phase 6S handoff still names `gpt-6.2-sol` for the Checkpoint D experiment command. Phase 6S did not run either command.

## Artifact inventory

Present: Harbor fixture, golden pack, Phase 4B Harbor B PDF/JSON, Phase 6 Harbor PDF, previous D PDF/JSON, Checkpoint D PDF/JSON/HTML/manifest/evaluation/recommendations, enrichment fixture, intelligence store, regression tests.

Missing, as the handoff already recorded: `docs/assessments/internal-qa/live/experiment/harbor-ledger-b-evaluation.json`.

Not present locally: `data/assessment-checkpoints/` is gitignored and empty in this environment. The original Checkpoint D advisor workflow and plan payloads were not stored in the committed packet. Only the post-fallback graphs and the manifest structure notes remain.

## Baseline tests

Environment: Linux, Node `v22.24.0`. First native run failed because `pdftotext` was absent. `poppler-utils` was installed. No product code was changed.

| Command | Result |
|---|---|
| `bash scripts/verify-native.sh` | exit 0 after `pdftotext` install |
| `node scripts/verify-assessment-harness.js` | exit 0, `assessment-harness ok (11 checks)` |
| `bash scripts/verify-golden-reference.sh` | exit 0. Golden PDF passed. Rejected V2 PDF failed, as required. |
| `node scripts/verify-assessment-release.js` | exit 1, `release blocked`. Expected commercial rejection. |
| live assessment with spend unset | exit 2. No model call. |
| `run-phase-6r-experiment.js --arm d` with spend unset | exit 2. No model call. |
| intelligence, engine, workflow, recommendation, senior-advisor, quality, and Checkpoint D render checks | exit 0 |

`check-phase-6r-d-render.js` still reports `stored_artifacts_still_disagree: true`. That is a recorded Checkpoint D defect, not a test failure.

Release rejection is expected. It is not an engineering regression.

## Previous commercial failures

The generated packets remain rejected and not worth $49.

| Packet | Score | Commercial result |
|---|---:|---|
| Phase 4B Harbor B | 77 | Rejected. Named a Dext pilot. Did not compare native capture. |
| Phase 6 Harbor | 66 | Rejected. No product selected. Unrelated sources. |
| Phase 6R C | 66 | Rejected. Official specialist pages unused. |
| Phase 6R D | 80 | Preferred brief. Still not an implementation playbook. PDF and JSON disagreed. |
| Checkpoint D | 73 | Rejected. Native-first executive, then AutoEntry as recommended candidate. Generic playbook attached. |
| Northline / Fieldnote | 65 / 68 | Rejected. Not regenerated in Phase 6S. |

Established causes that Phase 6S must not repeat:

1. Research work returned to the customer.
2. Unverified mandatory capabilities treated as ready, or used to withhold every useful candidate.
3. Contradictory first products across JSON, HTML, and PDF.
4. Advisor graphs and plans failed validation, then generic safety structures were attached and presented as the deliverable.
5. Capacity figures mixed with cash language, or `$468` omitted from the figures table.
6. Complete-assessment composition fragmented one decision across later stages.

## Workflow and plan failure reproduction

The committed Checkpoint D packet does not contain the original advisor graph. Reproduction therefore used the stored fallback artifacts plus the validator rules that the senior-advisor path actually runs.

Stored Checkpoint D supplier-bill workflow and plans pass validation. They are the generic safety structures:

- Action: “Read the supplier bill. Do not create a sales invoice.”
- Decision after the read: “Is this a supplier bill, a sales invoice, or a paid expense?”
- Plan step: “Evaluate AutoEntry as a conditional candidate.”
- Plan step: “Verify extract_document_data, create_unpaid_supplier_bill on an official product page…”

A commercially specific reconstructed graph failed with:

`supplier-bills graph collapses supplier bills, sales invoices, and paid expenses`

because the decision asked whether the document was an unpaid supplier bill for the correct client, and the graph text did not also contain the literal phrases `sales invoice` and `expense`.

A thin two-step plan failed with `has fewer than six steps`.

Root cause, demonstrated:

- Downstream composition silently replaced failed advisor output.
- The supplier-bill validator uses literal phrase matching, which can reject a specific graph that classifies documents correctly.
- The original advisor payload was not retained, so the exact Checkpoint D advisor failure strings cannot be re-read from the committed packet.
- The attached generic plan then contradicted the native-first executive.

Phase 6S does not repair that automation path yet. The reference playbook keeps one decision and does not attach a generic fallback.

## Smallest proposed scope

Checkpoint B produces one Harbor Ledger supplier-bill reference playbook for owner review.

Out of scope until owner approval:

- Automating the playbook
- Regenerating Harbor, Northline Goods, or Fieldnote assessments
- New intelligence infrastructure
- Additional model-review stages
- Deploy, live billing, or merge of #258–#263

Research for the playbook uses stored intelligence first, then official-page retrieval. No hosted extraction and no model spend.
