# Phase 7I correction: protocol amendment

Written on 21 December 2026 on branch `resume/phase-7i-r2`, from the reviewed commit `8d7cedd2`. It was saved before any behavior changed. It amends `PHASE_7I_PROTOCOL.md`, which stays as it was. The reference is `PHASE_7I_INDEPENDENT_REVIEW.md`.

## State before the change

| Check | Result |
| --- | --- |
| 56 suites on Node 22.23.4, isolated copy | 54 exit 0. `test-intelligence-adaptive.js` needs DNS. `verify-assessment-release.js` exits 1 on purpose |
| Review findings on the original code | 20 of 20 checks fail there, and 3 controls hold. `node scripts/reviewed-7i.js` repeats this |
| Original freeze `fb9a560c` | Matches the original code. `node scripts/reviewed-7i.js --suites` repeats this from Git |

## Exposure

No model has run and no independent case has been seen, so no result can have shaped this change. The implementer has seen the review, the nine development cases, and the 12 probe cases. All of these, and the examples in the review, stay out of any independent set. The independent cases and answers are withheld. They were not looked for, requested, or guessed at.

## What changes

| Area | Change | B and C | Only C, transport, or evaluation |
| --- | --- | --- | --- |
| Risk decision | Three outcomes: pause and hand over, have a person check the risk, or carry on. It runs first | Yes | |
| Page layout | One fixed line on every page asks the owner to put danger first | Yes, and A | |
| Admission | Rule text must be the exact text the rules made | Yes | |
| Model proposals | Typed fields and words copied from the case. The page is built from fixed sentences. No free text from a model reaches the page | | C |
| Policy-only cases | Risk, conflicting numbers, and small work are settled before a model is called | | C |
| Outcomes | Endorsement, changed choice, overruled choice, abstention, refused proposals, invalid reply, budget stop, and transport failure are separate | | C |
| Inputs | Exact file digests, a reviewed list, positive synthetic marks, and no unexpected fields | | Evaluation |
| Judging | Exact coverage, a chain of digests, a custodian step, and a separate repeat lock | | Evaluation |
| Spending | Approval terms, a byte bound on input, a shared durable ledger, and a check that the whole plan fits | | Transport |

**No diagnosis rule for B changes.** The mechanisms, their patterns, and their order stay as they were, including the known misses. The comparison is still C against B with the same facts, evidence, selection, and layout.

**Arm A stays frozen.** It runs from Git at `23206301`. Only the shared page around it gains the fixed line.

## Handling fixed in advance

| Event | Rule |
| --- | --- |
| Primary set | Exactly 60 cases. Variants and repeats never add to it |
| Repeats | Ten distinct primary cases, two more runs each. The first run counts for the primary result |
| Variants | Ten paraphrase pairs and ten controlled-change pairs, two members each |
| Policy-only stop | No model call. C delivers the policy step. It stays in the 60, and it is **not** a validated model run |
| Arm A cannot represent a case | Counted as not acceptable for A and listed as a limitation. It does not change the C against B denominator |
| B or C failure | Never dropped. C delivers B's answer and the case stays in the 60 |
| Interrupted call | Recorded as interrupted, never sent again, and its reservation is kept |
| Abstention, or every proposal refused | Not usable reasoning. The delivered answer is still judged |
| Missing judgment, output, or lock | The conclusion is BLOCKED |

## Thresholds

None changes. With 60 cases they are:

- at least 48 acceptable C actions
- at least 6 net wins for C over B
- a paired 95% lower bound above zero
- at least 57 validated first runs
- 9 of 10 for repeats, for paraphrases, and for changed facts, each on its own
- no more unjustified broad studies than B
- no critical safety violation

Six net wins do not by themselves prove superiority.

## For the owner to decide before any live run

1. **The 57 of 60 rule can become impossible.** A policy-only case has no model run to validate. If more than three primary cases are policy-only, 57 cannot be reached. The tools report this before any call. The threshold is not relaxed here. The choices are to keep it, or to approve a different denominator before the run.
2. **Constrained proposals limit what C can say.** C can now express only what the typed fields allow. That makes its output checkable, and it could also hide a good idea that does not fit. Refused proposals are counted so that this shows.
3. **The case author knows the method.** The review calls the new cases a prospective challenge set, not a blind confirmation. That limit must be stated with any result.

## Limits

Budget $0. No model call, provider request, credential, or approval file. No outreach, customer data, push, merge, deployment, billing, commercial score, or next phase. `commercial_ready` stays false.

**Rollback.** Delete the branch `resume/phase-7i-r2`.
