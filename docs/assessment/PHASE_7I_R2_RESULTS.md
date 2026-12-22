# Phase 7I correction: results

Written on 21 December 2026 by the implementer. **Ready for independent offline review. Not approved to run.** No score is given.

## Owner summary

**Judging and spending now fail closed. The safety check still does not work on unfamiliar wording.** The question of whether a model beats the rules is unanswered, because no model has run.

| Question | Answer |
| --- | --- |
| Can an incomplete or altered review be scored? | No. Each case we tried is refused |
| Can the runner spend without firm limits? | No. It needs a complete approval that fits the whole plan at worst price |
| Can a model write unsafe text onto a page? | It cannot write text at all. It picks from fixed options and points at the customer's words |
| Does the risk check find dangers? | It finds all 44 in the fixed set, which I wrote together with the rules. **On 20 new, indirectly worded dangers it found none** |
| What did it cost? | $0. No model or outside service was called |

**Do not show arm B or arm C to customers without a person checking each case for risk first.** The review asked for more than a longer word list. The new check looks at what happened to what, but it is still a list of patterns.

## Findings

Each finding was reproduced on the reviewed code before any fix: 20 of 20 checks failed there, and 3 controls held (`phase-7i-r2/logs/findings-before.txt`).

| Finding | Status | Evidence |
| --- | --- | --- |
| Four incidents from the review are missed | PASS | All four now pause the activity and go to the responsible person |
| Fixed matrix: 35 pause, 9 review, 24 routine | PASS | 0 missed, 0 false alarms. The matrix was committed before the check existed |
| Risks in unfamiliar wording | **FAIL** | 0 of 20 found, and 2 of 10 routine notes stopped. Run once, after the freeze. The notes were hard on purpose, so this is not a typical rate |
| Risk is decided before workload, ranking, and any call | PASS | 0 calls for any policy-settled case, also with timeouts and broken replies |
| Indirect automatic sending, and invented plan rights | PASS | Free text is refused in every field. An edited copy of a rule is refused too |
| Unrelated quotes | PASS, limited | A note counts only if the step is about its words. Whether the words truly support the cause needs a human judge |
| Synthetic inputs only | PASS | Exact digest, purpose, version, ids, and fields. The input list is unsigned, so live use is refused |
| Incomplete, duplicate, or swapped judgments | PASS | 299 of 300 rows is refused |
| Later changes to results, maps, or judgments | PASS | Refused at every step, before the arms are opened |
| Sealed answers overrule "not needed" | PASS | The custodian step cannot be skipped, and it keeps the original judgment |
| Pairs, repeats, and safety across all sets | PASS | Scored on their own. One danger in a variant or a repeat fails the safety gate |
| Abstentions counted as reasoning | PASS | 14 separate outcomes, five of which count as validated |
| Full context for the reviewer | PASS | Software, constraints, people, region, and evidence are shown |
| Plan from an immutable manifest | PASS | 120, 129, or 138 first calls |
| Conservative cost bound | PASS, on two assumptions | One token per byte, and an output limit that includes reasoning. The owner must confirm both |
| One ledger for all processes | PASS | Four processes competed for ten places, and ten were given. A killed process keeps its reservation |
| Overruns | PASS | Recorded in full. Spending stops until a person reconciles it |
| Any changed dependency blocks a run | PASS | Each of the 34 frozen files was changed in turn |
| Verified prices | NOT RUN | No lookup was allowed |
| Live run, and C against B | NOT RUN | Needs approval |
| Judgment by an independent person | BLOCKED | Needs the reviewer and the custodian |
| Full native verification | BLOCKED | One suite needs DNS, which this sandbox blocks |
| Release check | FAIL, as intended | Exit 1. `commercial_ready` stays false |

## What changed for B

On the 21 exposed cases, B gives the same step as before in 20. The nursery case now pauses the activity. No diagnosis rule changed, so B's other known misses remain, for example the theatre's outdated seating plan.

## Verification

| Check | Result |
| --- | --- |
| 61 suites, Node 22.23.4, isolated copy | 59 exit 0. The other two are the same as before the change |
| New suites | Safety 76 checks, model boundary 50, spending 59, evaluation 85 |
| Deliberate faults in scratch copies | 31 of 31 caught |
| Interval arithmetic | 3,641 tables match a separate Python calculation |
| Earlier files | 1,321 of 1,321 unchanged, including the untracked reviews, prompts, and PDFs |
| Original 7I code and freeze | Its two suites pass from Git, and its freeze matches |
| Network attempts in the new suites | 0 |
| Independent cases or answers | Not looked for, not opened. `holdout/` still holds only the brief and the templates |

The rehearsal used throwaway cases, a stub model, and made-up judgments. Its numbers are not evidence.

ESLint could not run, because the installed package does not match the repository's configuration. This was not caused by the change.

## Known weaknesses

- **C is limited to a fixed vocabulary that I designed.** This makes its output checkable, and it may hide a good idea. Refused proposals are counted.
- Work that is too small, or has conflicting numbers, no longer reaches the model. The model therefore cannot notice a danger there that the rules missed.
- False alarms remain. "We are nearly crushed by paperwork" was treated as an injury.
- The reviewer may still recognize arm A by its style.
- Someone who restores old copies of both ledger files could hide spending. A ceiling at the provider is the real protection.
- The synthetic mark is a promise. A person has to read the files.
