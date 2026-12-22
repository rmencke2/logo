# Phase 7I R3: options for the study

**These are proposals. No threshold has changed.** The owner decides before any run.

## 1. The 57 of 60 rule

If policy settles four or more of the 60 cases, 57 validated runs are impossible. The runner now stops such a comparison before the first call. No call is made only to fill the count, and a policy stop never counts as a model success.

**A possible later rule:** at least 95% of the cases that may call a model, rounded up, with at least 48 such cases. The 48 of 60 rule, the six net wins, and all safety rules would stay on all 60.

| Policy-only | Validated | Original | Proposed, not adopted |
| --- | --- | --- | --- |
| 0 | 57 of 60 | Pass | 57 needed, pass |
| 3 | 57 of 57 | Pass | 55 needed, pass |
| 4 | 54 of 56 | Impossible | 54 needed, pass |
| 4 | 53 of 56 | Impossible | 54 needed, fail |
| 12 | 46 of 48 | Impossible | 46 needed, pass |
| 13 | 47 of 47 | Impossible | Too few cases |

These counts are made up. `node scripts/reliability-proposal-7i.js` also prints coverage and uncertainty. With 46 of 48, the true rate could be as low as 86%. The minimum of 48 is my suggestion.

**The proposal is easier to pass.** With three policy cases it needs 55 validated runs and not 57. The original result should always be shown beside it, and someone independent should approve it before the run.

## 2. What the fixed list of actions can show

| 18 invented cases | Count | Examples of what is missing |
| --- | --- | --- |
| Said faithfully | 5 | |
| Said only roughly | 6 | Asking customers, checking an export, bringing two people together |
| Cannot be said | 7 | Stopping a report to see who misses it, talking to a supplier, moving demand, comparing costs, prices |

I wrote the sensible step first and gave the verdict myself. This is not a benchmark and not independent. I did not extend the list to fit these cases.

**A study with this list can show** if a model chooses, orders, and combines the listed steps better than the rules do.

**It cannot show** if a model finds new solutions, or if a refused idea was a good one.

Reports keep these four apart:

| What happened | How it shows |
| --- | --- |
| The list cannot say it | `referred` |
| The proposal broke a rule | `all_proposals_refused`, with reasons |
| Policy overruled the choice | `preference_overruled` or `policy_only` |
| The choice was poor | A valid choice that the judge does not accept |

**"No suitable action".** The model can now say this. The page then asks a person to choose. It counts as neither validated nor acceptable. The judge may recognize such a page as coming from C.

## 3. Choices

| Option | For | Against |
| --- | --- | --- |
| A. Run as planned | Simple | May measure the list and not the model |
| **B. First have someone independent check the list on separate, disposable cases** | Cheap, and it needs no model | Takes a person's time. A changed list needs a new freeze |
| C. A separate offline study of free reasoning, judged by people | Answers the larger question | A new protocol, and never a path to a customer page |

**I recommend B, and a decision on the detector, before any money is spent.** A single missed mandatory escalation fails C's safety gate, and C relies on the same text check as B unless the model raises a concern.
