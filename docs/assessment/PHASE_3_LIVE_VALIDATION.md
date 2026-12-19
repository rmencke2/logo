# Phase 3 live validation

Date: 18 Dec 2026 (Europe/Rome). This run did not call a model. No Harbor, Northline, or Fieldnote live PDF exists.

## Credential check

This machine has no `ASSESSMENT_MODEL_API_KEY`, `OPENAI_API_KEY`, `XAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, or `GOOGLE_API_KEY`. The Cloud Agent secret names are `LIGHTSAIL_SSH_PRIVATE_KEY`, `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_KEY`, and `DEPLOY_PATH`. Egress is unrestricted, so `api.openai.com` is reachable once a key exists. The key was not printed and is not in the repository.

`node scripts/run-live-assessment.js` exits 2 in that state and does not call a provider.

## Phase 2 inventory

Reviewed against PR #239 at `01802d8`, then the follow-up on this branch. CI on #239 was green. That does not mean a model ran.

| Component | Status | Source | Test | Real model |
| --- | --- | --- | --- | --- |
| Provider | Implemented. Retries, timeout, usage, request id, JSON schema parse. | `services/assessmentEngine/providers/openaiCompatible.js` | Mock server in `scripts/test-assessment-premium.js` | No |
| Prompts | Eight versioned files, hashed into the manifest. | `services/assessmentEngine/prompts/` | Mock run records all eight | No |
| Schemas | Workflow, plan, and rubric checks. Approval must reach the outcome. | `services/assessmentEngine/schemas.js` | Quality and premium tests | No |
| Research | Deterministic catalog. Model research text is kept only to drop URLs that were not already known. | `research.js`, `catalog.js` | Engine suite | No |
| Business Top 100 | The file `data/mcp-business-top100.json` is now attached by slug as provenance. A row is not a recommendation. | `catalog.js` `businessCatalogEntry` | Premium test expects QuickBooks `Official OSS` | No |
| Opportunities | Ids and finance stay deterministic. Model problem and proposal text is copied only when the id matches. | `premium.js` | Mock returns an empty list, so this path is unexercised by a model | No |
| Finance | Deterministic. Harbor weekly labor remains $270. | `finance.js` | 30-profile suite | Not a model |
| Workflows | Graph in, SVG out. The mock repairs a missing reject edge. | `workflowSvg.js`, `premium.js` | Premium test and the internal mock PDF | No |
| MCP recommendation | Architecture module still chooses the path. The Top 100 row adds official status, readiness, auth, and a docs URL. | `architecture.js`, `research.js` | Engine suite | No |
| Report author | Four short prose fields, plus optional context, technology, metrics, and assumptions. The mock fills only the four short fields. | `prompts/report-author/v1.md` | Mock | No |
| Evaluator | Separate prompt. Score cannot set `independent: true`. A critical finding fails the run. | `prompts/independent-evaluator/v1.md`, `schemas.js` | Mock returns 92 without reading the report | No |
| Repair | At most two attempts. Revalidates the graph and the plan. | `premium.js` | Mock repairs once | No |
| HTML and PDF | Premium HTML is rendered from the markdown, with the SVG inserted at the workflow heading. | `html.js` | Mock Harbor PDF | No |
| Cost | Recorded only when both per-million rates are set. | `openaiCompatible.js` | Mock rate $2 / $8 | No |
| Live command | Fail-closed. | `scripts/run-live-assessment.js` | Exits 2 when the key is absent | No |

The deterministic provider is still the default. A mock `publishable: true` means the structural gate passed. It is not release approval and it is not a live assessment.

## Configuration for the first live run

Use OpenAI. Do not paste the key into chat, a commit, or a log.

Add `ASSESSMENT_MODEL_API_KEY` as a Cloud Agent environment secret for this environment: https://cursor.com/dashboard/cloud-agents/environments/e/0864e503-a570-11f1-a7d1-d6b4613131ce

This already-running machine will not see a secret added after it booted. Start the follow-up after the secret is saved.

Then run:

```
ASSESSMENT_MODEL_PROVIDER=openai \
ASSESSMENT_ALLOW_MODEL_SPEND=1 \
ASSESSMENT_MODEL_REASONING=gpt-6.3-astra \
ASSESSMENT_MODEL_EVALUATION=gpt-6.2-sol \
ASSESSMENT_INPUT_USD_PER_MILLION=8 \
ASSESSMENT_OUTPUT_USD_PER_MILLION=40 \
node scripts/run-live-assessment.js
```

`gpt-6.3-astra` is the quality model for analysis, workflows, and the report. `gpt-6.2-sol` is the separate evaluator. Both names are from OpenAI's pricing page read on 18 Dec 2026. This repository has not called either model. If chat completions with `json_object` is rejected, the command exits and writes no customer file.

OpenAI's short-context rates that day were $8 input and $40 output per million tokens for Astra, and $2 input and $10 output for Sol. The rate variables are a planning rate for Astra. Sol usage will be mis-priced by that single rate. The command raises the token budget to 16,000 and the timeout to 180 seconds when those values are left at the defaults. If `ASSESSMENT_MAX_COST_USD` is unset, the command stops at $25. That ceiling is a safety stop, not a measured price.

A first Harbor run is likely several dollars if the report stays inside those budgets, and it can reach the $25 stop if the model spends the full output budget on every stage. There is no measured token total until the command runs.

No separate research API key is required. Evidence comes from the vendored claim file and `data/mcp-business-top100.json`. The model is not allowed to add a URL that was not already in that evidence.

The command writes internal files under `docs/assessments/internal-qa/live/`. They are labeled not publishable. Northline and Fieldnote run only after Harbor is structurally acceptable, the evaluator returns ok, and the markdown is at least 3,000 words. That floor is a continuation rule, not proof of commercial quality.

## Comparison

There is no new live Harbor assessment to compare. The rejected V2 PDF is 457 words with a two-box diagram. The golden reference is 3,604 words. The current mock Harbor markdown is 1,018 words, costs $0.0064 at the test rate, and is not a live model. It does not match the golden report.

## Release

Do not publish. Do not enable billing. Independent human review remains outstanding. `node scripts/verify-assessment-release.js` still exits 1.
