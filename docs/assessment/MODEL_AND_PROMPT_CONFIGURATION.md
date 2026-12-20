# Model and prompt configuration

Prompts live in `services/assessmentEngine/prompts/<stage>/v1.md`. The registry loads the id, version, purpose, and a SHA-256 of the body. A premium run copies those versions into the manifest. Do not add prompt text as loose strings in the pipeline.

Stages: `business-analysis`, `opportunity-discovery`, `research-synthesis`, `advisory-review`, `workflow-architecture`, `implementation-roadmap`, `report-author`, `independent-evaluator`, `repair`.

`loadStagePrompt` in `premium.js` loads `v2` when `services/assessmentEngine/prompts/<stage>/v2.md` exists. Otherwise it loads `v1`. As of 19 Dec 2026, v2 exists for opportunity discovery, research synthesis, workflow architecture, implementation roadmap, and report author. Advisory review and the evaluator use v1 and the evaluation model.

## Environment

| Variable | Role |
| --- | --- |
| `ASSESSMENT_MODEL_PROVIDER` | `openai` or `xai`. `deterministic` keeps the offline path. |
| `ASSESSMENT_ALLOW_MODEL_SPEND` | Must be `1` before a live call. |
| `ASSESSMENT_MODEL_API_KEY` | Bearer token. `OPENAI_API_KEY` or `XAI_API_KEY` is also read. |
| `ASSESSMENT_MODEL_BASE_URL` | Optional. Defaults to `https://api.openai.com/v1` or `https://api.x.ai/v1`. |
| `ASSESSMENT_MODEL_REASONING` | Model id for analysis, workflows, and writing. |
| `ASSESSMENT_MODEL_EVALUATION` | Model id for the independent evaluator. Use a different model when one is available. |
| `ASSESSMENT_MAX_TOKENS` | Completion budget, default 2000. On GPT-6 this is `max_completion_tokens` and includes reasoning tokens. |
| `ASSESSMENT_TIMEOUT_MS` | Client abort for one attempt, default 20000. A failed attempt can be retried up to three times. |
| `ASSESSMENT_MAX_COST_USD` | Ceiling, default 3. The live command uses 25 when this is unset. |
| `ASSESSMENT_REASONING_EFFORT` | Optional. The live command uses `medium` when unset. |
| `ASSESSMENT_EVALUATION_REASONING_EFFORT` | Optional. The live command uses `medium` when unset. |
| `ASSESSMENT_EFFORT_DISCOVERY` | Optional stage override for opportunity discovery. |
| `ASSESSMENT_EFFORT_SYNTHESIS` | Optional stage override for research synthesis. |
| `ASSESSMENT_EFFORT_ADVISORY` | Optional stage override for advisory review. |
| `ASSESSMENT_EFFORT_AUTHOR` | Optional stage override for report authoring. |

Cost uses the model id, not one blended rate. Standard short-context list prices are $8 input and $40 output per million tokens for `gpt-6.3-astra`, and $2 input and $10 output for `gpt-6.2-sol`. Cached reads are $0.40 and $0.10. Thirty-minute cache writes are $10 and $2.50. A request with more than 272,000 input tokens uses that model's long-context rates for every token in the request. Reasoning tokens are billed inside the output count and are not added a second time. Usage from a retried response is added. A client timeout is recorded as unmetered because the provider may still bill it. These figures are list prices, not an invoice. A single `ASSESSMENT_INPUT_USD_PER_MILLION` value is ignored.

## Suggested live setup

For the first quality run, set `ASSESSMENT_MODEL_PROVIDER=openai`, `ASSESSMENT_MODEL_REASONING=gpt-6.3-astra`, and `ASSESSMENT_MODEL_EVALUATION=gpt-6.2-sol`. Those ids are OpenAI model ids. The live command sends `max_completion_tokens` and `reasoning_effort`. It does not send `max_tokens` or `temperature`, which these models reject.

Accepted playbook and Phase 7B sales-note generations used `gpt-6.2-sol`. Higher effort did not consistently improve output. Do not treat the older `gpt-6.3-astra` suggestion as a requirement to regenerate accepted packets.

Run `node scripts/run-live-assessment.js` only after `ASSESSMENT_ALLOW_MODEL_SPEND=1` and a key are present. The command exits 2 otherwise. It does not fall back to the deterministic provider. The unset cost ceiling for that command is $25, checked before each stage against that stage's full output budget. The default engine ceiling remains $3 for other callers. The live command raises the generation completion budget to 25,000 tokens and the evaluator budget to 12,000. The 180-second timeout is the client abort for one attempt.

Anthropic's native API is not wired. An OpenAI-compatible gateway can be used through `ASSESSMENT_MODEL_BASE_URL`.
