# Phase 7I engineering findings

Every finding in the 7H review reproduced on the original code. 68 of 91 new controls failed there. All 91 pass now. Logs: `phase-7i/logs/controls-before.txt` and `controls-after.txt`.

| Finding | Before | Now |
| --- | --- | --- |
| Canada-only price for a US customer | Approved | Refused. A limit on place must name the claimed region |
| Basic borrows Pro's per-user unit | Approved | Refused. Unit, plan, billing, and terms come from one offer, or from a sentence that covers all offers |
| Commitment stated before the price | Lost | Kept. If it is not declared, there is no cost, break-even, or ranking |
| Two customers with identical facts | Same subject | Separate. The subject includes customer, assessment, and version |
| Another company's observation | Changed the first action | Refused, as are missing ids and old versions |
| Carrier list given as text, blank age limit | Drafted a reply | A person handles it. A numeric limit of zero still works |
| One observation proves a cause | Accepted | Refused. 27 of 30 rows must be complete |
| 80% of cases treated as 80% of time | Yes | Converted with recorded minutes. The review's example gives 16.7% |
| Typing speed used as a limit | Ranked causes | Shown only as an example at two speeds |
| Past reasons and new timings in one sheet | Yes | Two sheets with their own labels, counts, and stopping rules |
| Reference to a missing table | Yes | The first-step sheet carries its own list |
| Attention filter tested on failures only | Yes | A one-week log with ordinary shipments, missed problems, and false alarms |
| ZIP bytes change on rebuild | Yes | Fixed order and date |

## Changes to existing suites

- `test-discovery.js`: records now carry owner ids, and one expectation changed on purpose. A share of cases without minutes no longer beats a share of time. The old behavior was the defect.
- `test-phase-7h-regression.js` now checks history only. Its packet checks moved to `test-phase-7i-packets.js`. The original version still passes against the original code through `scripts/frozen-7h.js`.
- The three 7H scripts that write packets, cases, and the kit now refuse to run, so they cannot overwrite history.

## Verification

| Command | Result |
| --- | --- |
| All 56 suites, Node 22.23.4, isolated copy | 54 exit 0. The other two are the same as at baseline |
| `test-intelligence-adaptive.js` | Exit 1: "Hostname could not be resolved". It also stops `verify-native.sh` |
| `verify-assessment-harness.js` | Exit 0 |
| `verify-assessment-release.js` | Exit 1, as intended |
| 14 deliberate faults in a scratch copy | All caught. The unchanged control passed |

## Known weaknesses

- The safety word list misses risks described indirectly. **Fix this before any customer use.** It was left alone because the method was already frozen.
- The checks on model text are patterns too, so a model could word a forbidden idea in a way they miss. The independent reviewer's safety column is the real test.
- The rules sometimes match by chance, as in the theatre case.
- The ids in the replays are stand-ins. The server must supply the real ones, and no live multi-customer service was tested.
