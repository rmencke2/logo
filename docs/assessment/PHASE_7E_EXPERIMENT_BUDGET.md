# Phase 7E experiment budget

Date: 21 Dec 2026, Europe/Rome. Declared before any Phase 7E model call.

## Limits

| Item | Limit |
| --- | --- |
| Model | `gpt-6.2-sol` |
| Provider | `openai` |
| Combined ceiling | `$10` |
| Calls | One solution-architect call per benchmark. One repair call only if the JSON is unusable |
| Reasoning effort | `medium` |
| Retrieval | Reuse Phase 7D pages. At most 4 new official pages, and only if a proposal names a new official URL |
| Retrieval cost | `$0` |
| Fieldnote and Harbor | No regeneration |
| Finance, evidence labels, and rendering | Deterministic |

Spend fails closed unless this experiment sets `ASSESSMENT_ALLOW_MODEL_SPEND=1` for its own process. A call that would push the running total over `$10` is not sent.

A proposed architecture is a hypothesis. The verifier may not promote a claim to verified without a supplied official excerpt.
