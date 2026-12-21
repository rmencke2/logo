# Phase 7H engineering evidence

## Before and after

`scripts/test-phase-7h-controls.js` ran on the unchanged 7G code first. 61 of 83 controls failed. Some failed because the old code had no such rule, not because it had the rule wrong. All 83 pass now, with no false approvals.

| Area | Before | After | Code |
| --- | --- | --- | --- |
| Price | A $10 quotation supported $1 | The exact amount, currency, unit, billing, and commitment must come from one offer. Unclear offers support no cost, ranking, or break-even | `services/intelligence/offers.js`, `aiCohort.js` |
| Seats | Changing 50 to 500 qualified 51 users | The limit must be in the plan's own evidence. Contradictions block it | `checkSeats` in `aiCohort.js` |
| Events | "4 March. Refund approved", blank, and impossible dates produced a draft | One full date, an approved source, one match, a tested carrier, and the owner's time zone and age limit. A clear flag is not enough | `services/playbook/eventPolicy.js` |
| Freshness | A vendor step with no evidence was shown | Steps are vendor evidence or a declared operator rule. Expired record-state lists still stop a reply, and are labeled | `currentSteps`, `currentSystem` |
| Isolation | Records carried no owner | Each record carries a fingerprint of the customer and workflow. A swapped record is refused | `services/discovery/subject.js` |
| Consistency | Architecture records still preferred an AI draft | One decision feeds the report, the JSON, and every sheet. Old designs are marked superseded. One stop list is printed everywhere | `services/blueprint/assistantOverlay.js` |

Removing each of the four evidence groups and seven residency checks, alone and together, always withdraws support (14 removals).

**Broken-code check.** 15 deliberate faults were made in a copy, such as letting an unmeasured cause win or dropping the date rule. Each made at least one suite fail. The unbroken copy passed.

**Tests that changed meaning.** Phase 7G packets are history now. `test-phase-7g-regression.js` checks their hashes and that the 7G build script refuses to run. The rebuild checks moved to `test-phase-7h-regression.js`. Older suites were moved to the 7H build. A few checks follow text that moved from the report to the toolkit. Two sets were replaced: those on older playbook research and those on one integration note, because 7H reports no longer print either.

## Commands

| Command | Node | Exit |
| --- | --- | --- |
| 51 suites and checks, in parallel, in a clean copy | 22.23.4 | 49 exit 0 |
| `scripts/test-intelligence-adaptive.js` | 22.23.4 | 1. BLOCKED: "Hostname could not be resolved" |
| `scripts/verify-native.sh`, `scripts/verify.sh` | 22.23.4 | 1. Both stop at the suite above |
| `scripts/verify-native.sh`, `scripts/verify.sh` | 20.20.2, this machine | 1. Node is too old |
| `scripts/verify-assessment-harness.js` | both | 0 |
| `scripts/verify-assessment-release.js` | both | 1. Release stays blocked |
| ZIP checks, both packets | | ok. 30 files each, same as the folder |
| `scripts/phase-7h-print.js --check-only` | 20.20.2 | 1. NOT RUN: no PDF has been printed |

## Freeze

`phase-7h/frozen-hashes.json` covers 1,029 files, including both 7G packets, their local PDFs, the review, rubrics, fixtures, and release checks. The 7G manifest was not edited. `store.json` is left out because existing suites rewrite it on every run. The two evidence files changed on purpose and are listed.

## What still needs a person

- Whether a quotation supports the meaning of a claim. The code checks that the words, amount, plan, and topic match. It cannot judge every paraphrase.
- Whether a page is true for this account. An archive match is not proof of a setting.
- Whether two offers on one page are really one. The code blocks these.
- The approved wording, time zone, age limit, and tested carriers.
- The general advice in `discovery-patterns.json`. It is Influzer's own judgment and has no outside source.
- A saved architect answer does not name its customer. The link to a customer was set by hand in `phase-7h-cycle.js`.

Independent code review was not available here. A person should review the diff.
