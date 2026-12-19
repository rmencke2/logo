# Why the V2 Harbor report was worse than V1

Later live Harbor results are in `docs/assessment/PHASE_5A_HANDOFF.md`. This file explains the rejected V2 draft. The sentence that no model was configured describes that 18 Dec 2026 run.

Date: 18 Dec 2026 (Europe/Rome). The V2 implementation is rejected. This file traces the pipeline that produced `docs/assessments/v2/harbor-ledger.pdf`.

## What ran

`scripts/run-assessment-v2-samples.js` calls `runAssessment` in `services/assessmentEngine/pipeline.js`. The stages are profile, model, opportunities, research, architecture, finance, plan, readiness, and report. The Harbor input is the fixture in `services/assessmentEngine/fixtures.js`. No production route calls this pipeline. The live assessment page still uses `services/commercialAssessment.js` and the keyword ranker.

## Stage trace

| Stage | What the code does | What reached the PDF |
| --- | --- | --- |
| Profile | Copies the fixture fields. No model reads them. | One summary sentence plus the blocker. |
| Model | `services/assessmentEngine/model.js` returns `used: false` and `reason: model_not_configured`. No prompt is sent. No token limit is involved, because there is no response to truncate. | The report says no model was called. |
| Opportunities | `opportunities.js` matches `data/taxonomy.json` by industry and stack. Harbor yields three items. | Three short paragraphs. The supplier-bill item is real. The other two are discovered templates. |
| Research | Reads the local catalog and `data/evidence-claims.json`. It does not open a pricing page during generation. | Vendor rows with a URL and `price: null`. |
| Architecture | Picks `configure_existing` from a fixed status table. | "Keep QuickBooks Online, Gmail, Google Drive." |
| Workflow | `html.js` draws two boxes labeled "Now: a person, existing system" and "Next: person keeps the system" for every company. There is no graph of steps. | The placeholder diagram. |
| Finance | `finance.js` computes 1 × 6 × $45 = $270 a week and the 25/40/55 scenarios. Payback stays null because no price exists. The math is correct and thin. | The scenario table, with payback withheld. |
| Plan | Four fixed sentences in `plan.js`. | Four bullets. |
| Report | `report.js` concatenates those fields into markdown. | 1,344 words. The V1 memo is 2,755 words. |
| PDF | Chrome prints the HTML. The HTML does not drop fields the JSON had. The JSON never had the workflow, the playbook, or a price. | A four-page brief. |

## Requirement status

| Requirement | Status |
| --- | --- |
| Business profile | Partially implemented. Fields are stored. They are not analyzed. |
| Opportunity discovery | Implemented incorrectly. A taxonomy lookup, capped by design, replaced discovery. |
| Model invocation | Missing. The provider is a stub. |
| Vendor research | Partially implemented. Stored pages from 18 Dec are attached. No new research runs. |
| Evidence | Partially implemented. Claims are real. They are not tied to a workflow step. |
| Recommendations | Implemented incorrectly. A status table, not a comparison of ways to do the work. |
| Workflow | Implemented incorrectly. One placeholder for every customer. |
| Finance | Partially implemented. Labor math is tested. Price scenarios are absent. |
| Implementation plan | Implemented incorrectly. Four generic steps. |
| Report assembly | Implemented and connected. It faithfully prints the thin objects. |
| Interactive report | Partially implemented. An hours field on the HTML. Not the assessment page. |
| PDF | Implemented and connected. It prints the HTML, including the placeholder. |

## What did not cause the failure

Output token limits did not truncate a model response. Research tools were not executed and then discarded. Schema validation did not delete sections. The sample is not a hand edit of model output. It is the deterministic pipeline, and the renderer shows that output.

The golden pack is now in `docs/assessment/golden/`. Its starter checker passes the 14-page reference and fails the V2 PDF at 457 words. The reference keeps six opportunities, labels four of them as hypotheses, compares native QuickBooks capture with AutoEntry and Dext before any custom agent, and draws a supplier-bill graph with an explicit reject path. The V2 PDF has none of that structure. The reference is an evaluation fixture. The generator does not read it.
