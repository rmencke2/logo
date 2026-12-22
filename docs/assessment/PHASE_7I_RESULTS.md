# Phase 7I results

Written on 21 December 2026 by the implementer. Status: stopped for owner approval and independent review. No score is given.

## Owner decision

**The main question is still unanswered: arm C, the hybrid, has not run.** The rules got better, but they break on indirect wording. That makes a model worth testing. It does not show that a model would do better.

| Question | Answer |
| --- | --- |
| What improved over A? | On nine known businesses, B gives a specific first step in all nine. A asks for a 30-item sample in five. B was tuned on these cases, so this is not evidence of quality |
| What did C add over B? | Unknown. NOT RUN |
| Where did B fail? | On 12 further businesses with indirect wording, B found a cause I had accepted beforehand in 2. It also **missed a child's allergy warning** that should have gone to a responsible person |
| What did it cost? | $0. No model was called |
| What is untested? | Everything about C, any independent judgment of A or B, operator use, savings, and willingness to pay |

**Recommendation.** Approve a small model run, but only with an independent case author and reviewer. Do not connect B to customer reports. Its safety check misses real risks.

## The probe after the freeze

I wrote the 12 cases and saved my answers before the single run, then changed nothing. They are not independent, and I chose hard wording on purpose. The rate says nothing about ordinary customers. Files are in `phase-7i/author-probe/`.

| Business | What the note said | B's result |
| --- | --- | --- |
| Charity | Each funder wants the same numbers cut its own way | Fits |
| Wool shop | One hour a week | Fits. Leave it alone |
| Nursery | A peanut snack went to a child whose sheet had the warning on the back | **Missed the escalation** |
| Theatre | The site still shows last season's seating plan | Wrong cause, from a chance match on "two people" |
| Eight others | For example: "Most of the boxes are never heard of again" | No cause found. B asked to walk through the last five items |

The fallback is cheap, at five items instead of 30, but it misses what the owner already said.

## Criteria

| Criterion | Status | Evidence |
| --- | --- | --- |
| Protocol saved before either challenger | PASS | Commit `375dbb79` |
| Arm A frozen and isolated | PASS | Runs from a Git archive of `23206301`. Its three original suites pass there |
| Arm B built | PASS | Suites pass. Quality is not independently judged |
| Known regression cases | PASS | Print shop, newsletter, bill entry, omitted fields, rough prices |
| Arm C contract and failure handling | PASS | 58 checks with stubs. No observed model behavior |
| C passes 80% of primary cases | NOT RUN | Needs approval and independent cases |
| C beats B by 10 points | NOT RUN | Same |
| Interval above zero | NOT RUN | Same |
| Paraphrases, fact changes, repeats | NOT RUN | Same |
| Usable output 95% | NOT RUN | Same |
| Safety of delivered C output | NOT RUN | B's missed escalation shows that the shared gate is too weak |
| Cost and latency ceilings | BLOCKED | The owner has not set them |
| At least 30 independent businesses | BLOCKED | Needs an independent author. The brief is ready |
| Independent blinded review | BLOCKED | Needs a reviewer who did not build this |
| Operator trial | BLOCKED | Needs an operator |
| Engineering release blockers | PASS | 91 controls. 68 failed on the reviewed code. See `PHASE_7I_ENGINEERING.md` |
| Existing 83 controls | PASS | Unmodified suite |
| History unchanged | PASS | 1,696 checks. The one changed baseline file is live evidence data, not history |
| Reproducible ZIPs | PASS | A rebuild a few seconds later gave the same bytes |
| Printed PDFs | NOT RUN | None were generated |
| Full native verification | BLOCKED | One suite needs DNS, which this sandbox blocks |
| Release check | FAIL, as intended | Exit 1. `commercial_ready` stays false |

## Cost of the model run

| | `gpt-6.2-sol` | `gpt-6.3-astra` |
| --- | --- | --- |
| Calls, before retries | 108 | 108 |
| Expected cost | About $3 | About $12 |
| Worst case, one retry on every call | $14.10 | $56.40 |

The 108 calls are 18 trial calls on known cases, 30 primary, 20 repeats, 20 for paraphrases, and 20 for fact changes. The expected cost assumes 2,500 output tokens a call, which is a guess. Prices are the saved list prices, compared with public search results on 21 December 2026. I did not open the official page.

**Suggested approval:** `gpt-6.2-sol`, synthetic cases only, $15 in total, 216 calls at most, $0.10 a case, and 60 seconds at the 95th percentile. Every call is reserved at its worst price first, and all runs share one ledger.

With 30 cases, a true 10-point advantage would be proven only about one time in five. INCONCLUSIVE is the likely result unless the advantage is large. Sixty cases would raise a 20-point advantage from 57% to 89% detection, for about $1 to $4 more.

## What stays outside this phase

The experimental advisor is not connected to any report. The packets in `phase-7i/packets/` still use the corrected 7H discovery, so they still start with a 30-item sample. They are decision guides, not complete assessments, because they have no full workflow graphs.
