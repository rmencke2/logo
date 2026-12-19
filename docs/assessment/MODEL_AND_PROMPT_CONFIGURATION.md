# Model and prompt configuration

Prompts live in `services/assessmentEngine/prompts/<stage>/v1.md`. The registry loads the id, version, purpose, and a SHA-256 of the body. A premium run copies those versions into the manifest. Do not add prompt text as loose strings in the pipeline.

Stages: `business-analysis`, `research-synthesis`, `opportunity-discovery`, `workflow-architecture`, `implementation-roadmap`, `report-author`, `independent-evaluator`, `repair`.

## Environment

| Variable | Role |
| --- | --- |
| `ASSESSMENT_MODEL_PROVIDER` | `openai` or `xai`. `deterministic` keeps the offline path. |
| `ASSESSMENT_ALLOW_MODEL_SPEND` | Must be `1` before a live call. |
| `ASSESSMENT_MODEL_API_KEY` | Bearer token. `OPENAI_API_KEY` or `XAI_API_KEY` is also read. |
| `ASSESSMENT_MODEL_BASE_URL` | Optional. Defaults to `https://api.openai.com/v1` or `https://api.x.ai/v1`. |
| `ASSESSMENT_MODEL_REASONING` | Model id for analysis, workflows, and writing. |
| `ASSESSMENT_MODEL_EVALUATION` | Model id for the independent evaluator. Use a different model when one is available. |
| `ASSESSMENT_MAX_TOKENS` | Output budget, default 2000. |
| `ASSESSMENT_TIMEOUT_MS` | Per request, default 20000. |
| `ASSESSMENT_MAX_COST_USD` | Ceiling, default 3. |
| `ASSESSMENT_INPUT_USD_PER_MILLION` | Planning rate for input tokens. Without it, cost is `unknown`. |
| `ASSESSMENT_OUTPUT_USD_PER_MILLION` | Planning rate for output tokens. |

The planning rate is not an invoice. This environment has no model key. Deploy credentials are the only secrets present, and they are not used here.

## Suggested live setup

Use a reasoning model for analysis, workflows, and the report. Point `ASSESSMENT_MODEL_EVALUATION` at a second model so the scorer is not the author. Start with the $3 ceiling. Expect the first live Harbor run to be measured, not estimated from the mock. The mock test used a made-up rate of $2 and $8 per million tokens and a few hundred tokens, which is not a forecast of a full report.

Anthropic's native API is not wired. An OpenAI-compatible gateway can be used through `ASSESSMENT_MODEL_BASE_URL`.
