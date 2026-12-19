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

For the first quality run, set `ASSESSMENT_MODEL_PROVIDER=openai`, `ASSESSMENT_MODEL_REASONING=gpt-6.3-astra`, and `ASSESSMENT_MODEL_EVALUATION=gpt-6.2-sol`. Those ids are from OpenAI's pricing page on 18 Dec 2026. This repository has not called them. Astra's short-context rate that day was $8 per million input tokens and $40 per million output tokens. Sol was $2 and $10. One planning rate cannot price both exactly.

Run `node scripts/run-live-assessment.js` only after `ASSESSMENT_ALLOW_MODEL_SPEND=1` and a key are present. The command exits 2 otherwise. It does not fall back to the deterministic provider. The unset cost ceiling for that command is $25. The default engine ceiling remains $3 for other callers.

Anthropic's native API is not wired. An OpenAI-compatible gateway can be used through `ASSESSMENT_MODEL_BASE_URL`.
