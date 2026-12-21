# Phase 7I correction: spending plan

**Planning only. Nothing is approved.** The rates are list prices saved in this repository, and nobody has verified them. Request sizes come from the exposed cases. `node scripts/phase-7i-run.js plan` prints the full table.

## First calls

| Part | Calls |
| --- | --- |
| Primary cases | 60 |
| Two more runs of ten primary cases | 20 |
| Ten paraphrase pairs | 20 |
| Ten changed-fact pairs | 20 |
| **Holdout** | **120** |
| One trial pass over the nine exposed cases | 9. At most 8 can call, because policy settles one |
| A second trial pass, only if it is planned | 9 |

## Cost

| Plan | First calls | Attempts if all are retried | `gpt-6.2-sol`: expected / worst, no retry / worst, all retried | `gpt-6.3-astra`: the same |
| --- | --- | --- | --- | --- |
| Holdout only | 120 | 240 | $3.60 / $11.20 / $22.39 | $14.41 / $44.78 / $89.56 |
| With one trial pass | 129 | 258 | $3.87 / $12.03 / $24.07 | $15.49 / $48.14 / $96.28 |
| With two trial passes | 138 | 276 | $4.14 / $12.87 / $25.75 | $16.57 / $51.50 / $102.99 |

The worst case is higher than in the review because every byte now counts as a token, and 2,000 tokens are added for framing we cannot see. The expected cost assumes 2,500 output tokens a call, which is a guess. Each case that policy settles saves up to $0.19 with `gpt-6.2-sol`.

## $15 and 216 attempts are not enough

For the 120 holdout calls with `gpt-6.2-sol`, the check refuses all three earlier proposals:

- It may need 240 attempts, and 216 were proposed.
- It may cost $22.39, and $15 was proposed.
- One decision with a retry may cost $0.19, and $0.10 was proposed.

$15 would cover 120 first calls and 40 retries. That is possible only if the owner approves a limit of 40 retries beforehand. After that, a failed call falls back to B's answer and stays in the count.

## Limits the owner must set

| Limit | What it means |
| --- | --- |
| `hard_total_usd` | Stops any call that could pass it. Trials, retries, and unknown charges count |
| `hard_per_decision_usd` | Stops a retry if one decision could pass it |
| `hard_total_attempts`, `max_total_retries` | Counts, across all runs |
| `attempt_timeout_ms` | Ends one attempt. It is not a target |
| `gate_average_usd_per_primary_case` | Judged after the run, over the 60 first runs with their retries |
| `gate_p95_decision_ms` | Judged after the run, from the first attempt to the final answer |

The approval must also hold rates that were verified in the last seven days, the exact model version, an end date within 31 days, the digests of the method, inputs, and manifests, an independent reviewer's verdict, and **a spending ceiling set at the provider**. Our ledger can stop only our own calls.

A reservation is the most a call may cost. A charge is computed from the reported usage. Neither one is an invoice.
