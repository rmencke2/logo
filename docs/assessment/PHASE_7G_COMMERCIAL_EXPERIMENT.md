# Phase 7G commercial experiment

**Recommendation to both customers: start with saved replies and buy nothing.**

This follows from the design, not from a timing result. Each approved status has one fixed sentence. A saved reply already returns that sentence, so an assistant adds nothing to the content of an English reply. It could still help with translation or adapting tone. Nobody has measured that.

## Status of each method

| Method | Content | Time and errors |
| --- | --- | --- |
| Current handling | NOT RUN | NOT RUN, needs people |
| Saved replies | Reply table agrees with the rules on 32 of 32 and 35 of 35 cases. The same rules set the expected answers, so this is a consistency check, not evidence of performance | NOT RUN, needs people |
| Assistant with review | BLOCKED | BLOCKED |

## Financial assumptions

| Figure | Northline | Redcedar | Status |
| --- | ---: | ---: | --- |
| Weekly labor | 12 × $28 = $336 | 9 × $27 = $243 | Stated by the profile |
| Theoretical base capacity a month | $582.40 | $421.20 | 40% planning assumption |
| Minutes per message now | 7.8 | 13 | Calculated from stated hours and volume |
| Minutes to save per message | 3.1 | 5.2 | Not tested |
| Measured capacity | | | NOT RUN |
| Gain over saved replies | | | NOT RUN |
| Eligible share | | | Unknown. The model still assumes 100% |
| Setup effort | | | Unknown |
| Cash savings | | | Unknown |
| Minutes an assistant must save beyond a saved reply to repay itself | No supported price | 0.9 at $75 a month | Calculated, on every message |

**Challenged:** the 40% base assumes that drafting removes 3.1 or 5.2 minutes. If writing takes less than that today, no drafting method can reach the figure. The packets say so. The 100% eligible share is also doubtful, because many cases go to a person.

## To close this

Time at least ten similar messages per method with `method-comparison.csv` from each toolkit. Ten is a first signal and cannot prove a small difference. If lookup dominates, work on the lookup.

Data: [method-comparison.json](phase-7g/method-comparison.json).
