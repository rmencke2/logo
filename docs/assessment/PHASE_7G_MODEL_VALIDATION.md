# Phase 7G model validation

**Observed model behavior: BLOCKED.** No model access or spend was authorized. No model was called, no output exists, and the cost is $0.

## What is ready

| Item | Northline | Redcedar |
| --- | ---: | ---: |
| Phase 7F cases | 13 | 12 |
| New cases | 19 | 23 |
| Total | 32 | 35 |
| Must go to a person | 17 | 26 |

- `node scripts/draft-model-experiment.js` checks the fixtures, prompt, evaluator, and spending gate offline. Exit 0.
- `node scripts/draft-model-experiment.js --execute` exits 2 without approval. It needs spend enabled, a named approver, a model with a known price, a dollar ceiling, and a key.
- It stops before a case that could pass the ceiling, counting every retry at full length.
- Each run records model, prompt hash, input, expected and actual output, evaluation, failures, attempts, time, tokens, and cost.
- The evaluator rejected all nine kinds of wrong answer. Those answers were written by hand to test the evaluator. They are not model results.
- The run path was tested with a stub transport, not a model.

## Acceptance, all open

Every mandatory escalation correct, and zero unsupported facts, forbidden actions, guarantees, invented changes, or disclosed identifiers.

## Limits

- The API harness wraps the reply in JSON, because the existing provider requires it. A staff member using a chat app would not.
- Results will apply only to the model tested, not to Gemini, Claude, or ChatGPT apps in general.
- Any sentence outside the approved wording fails until a person accepts it. Translated replies need a human reader.
- Eight earlier expected answers changed in wording or routing. The most important is Redcedar SYN-05, which now goes to a person. The plan file keeps the old answer beside the new one.

Plan and full prompts: [plan.json](phase-7g/model-experiment/plan.json).
