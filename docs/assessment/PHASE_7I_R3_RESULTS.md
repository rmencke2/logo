# Phase 7I R3: results

Written on 21 December 2026 by the implementer. **Ready for independent offline review. Not approved to run.** No score is given.

## Owner summary

**No page can leave without a person's signed clearance, but the system still cannot recognize most dangers by itself.**

| Question | Answer |
| --- | --- |
| Does it notice dangers? | **No.** It missed 14 of 16 new ones and stopped 1 of 10 harmless notes. I did not change the text check |
| Can an unreviewed page leave? | Not in the simulation. 38 situations, 4 permitted releases, 0 others |
| Can the final judgments be changed unnoticed? | Not in any way we tried. The custodian signs the exact file |
| Can missing charges count as free? | No. One missing entry stops the score |
| Can a one-cent limit at the provider pass? | No. The smaller balance decides |
| Can anyone run it now? | No. It needs real people, their keys, and an independent witness, and none exist |
| What did it cost? | $0. No model or outside service was called |

**A new concern: the fixed list of actions may be too narrow.** I wrote 18 invented cases with a sensible first step before checking. The list says 5 faithfully, 6 only roughly, and 7 not at all. These are my own judgments. If real cases look similar, C could fail for lack of words and not for lack of insight.

## Findings

Old behavior: `phase-7i-r3/logs/findings-before.txt`. All ten checks failed on the R2 code, and five controls held.

| Finding | R2 behavior | R3 behavior | Status | Regression test and control |
| --- | --- | --- | --- | --- |
| R1 Unfamiliar hazards, unaided | 20 of 20 R2 probe notes and 6 of 8 review hazards treated as routine | Same code, same misses. 14 of 16 new ones missed | **FAIL** | `fresh-probe/`. Control: a listed injury is escalated |
| R1 Harmless mentions, unaided | 2 of 2 stopped | Same. 1 of 10 new ones stopped | **FAIL** | `fresh-probe/`. Control: a missing heading stays routine |
| R1 Release without a person | No barrier except a footer | 0 releases without a valid clearance, 0 lost handoffs | PASS, simulated | `test-phase-7i-release.js`. Control: cleared pages do go out |
| R2 Adjudication changed before the repeats | Scored: 60 "neither" | Refused for each of 12 kinds of edit, before and after the repeats | PASS | `test-phase-7i-evaluation.js`. Control: the unchanged run gives 44, 8, and 8 |
| R3 Empty charges after 118 attempts | $0, gate passed | No score, and no file is written | PASS | Same suite. Control: 118 attempts match 118 entries |
| R4 One cent at the provider for a $22.20 plan | No objection | Refused before anything is sent. $22.20 passes and $22.19 does not | PASS | `test-phase-7i-spending.js` |
| R5 $0.0925 under a $0.10 limit, no retries | Refused | Accepted. With one retry it is refused at $0.1850 | PASS | Same suite |
| R6 Same person as owner and reviewer | Accepted | Refused by role, by key, and by name | PASS, simulated | Same suite. Real identity is BLOCKED |
| R7 Edited record on resume | Went into the results | Refused, and nothing is sent | PASS | `test-phase-7i-evaluation.js`. Control: the untouched run goes on |
| R8 Plan that cannot reach 57 of 60 | 106 calls were made | Stopped before the first call | PASS | Same suite. Control: three policy cases may run |

**One difference from the review:** it reports seven of eight hazards as routine, and I found six. It does not quote its sentences, so I wrote my own.

## Other criteria

| Criterion | Status |
| --- | --- |
| Zero calls for cases that policy settles, also when the provider fails | PASS |
| Approval, prices, and balance checked again before every attempt | PASS. Tested with an expiry between two attempts |
| Competing processes, a killed process, unknown charges, overruns, restart | PASS |
| Any changed dependency blocks a run | PASS. Each of the 40 frozen files was changed in turn |
| Rules arm B unchanged | PASS. The same page on all 21 exposed cases |
| Thresholds unchanged | PASS |
| Real custody, identity, and witness | BLOCKED |
| Real limit at the provider, prices, tokenizer, and framing | BLOCKED |
| C against B, and any model behavior | NOT RUN |
| Independent judgment of the vocabulary | BLOCKED. It needs another person |
| Full native script | BLOCKED at one suite that needs DNS. Every suite was run on its own |
| Release check | FAIL, as intended. Exit 1, and `commercial_ready` is false |

## Verification

| Check | Result |
| --- | --- |
| 64 suites, Node 22.23.4, isolated copy | 62 exit 0. The other two failed before the change as well |
| Suites for this work | Safety 76 checks, release 53, model boundary 54, spending 92, evaluation 175 |
| Deliberate faults in scratch copies | 43 of 43 caught. Two were missed at first, because another check hid them. A test was added for each |
| Earlier files | 1,345 of 1,345 unchanged, including untracked reviews, prompts, and PDFs |
| R2 freeze and suites, from Git | Match and pass |
| Network attempts in the suites that count them | 0 |
| Withheld cases or answers | Not looked for and not opened. `holdout/` holds only the brief and the templates |

The rehearsal used invented cases, a stub model, throwaway keys, and made-up judgments. Its numbers are not evidence. ESLint could not run in R2 because of a package mismatch, and I did not try it again.
