# Phase 7I R3: protocol amendment

Written on 21 December 2026 on branch `resume/phase-7i-r3`, from the reviewed commit `c77ed7c9`. It was saved before any behavior changed. It amends `PHASE_7I_R2_AMENDMENT.md`, which stays as it was. The reference is `PHASE_7I_R2_INDEPENDENT_REVIEW.md`.

## State before the change

| Check | Result |
| --- | --- |
| R2 freeze | `a13b01f767aa145f626bd0c0d5f4afb6e0ce88f7db1092fcbc0a7cfaa94b896b`, matches |
| 61 suites on Node 22.23.4, isolated copy | 59 exit 0. `test-intelligence-adaptive.js` needs DNS. `verify-assessment-release.js` exits 1 on purpose |
| Findings on the R2 code | 10 of 10 checks fail there, and 5 controls hold. `node scripts/reviewed-7i-r2.js` repeats this |

**One difference from the review.** It reports seven of eight hazards with routine handling. My run gives six of eight. The review describes its hazards without quoting them, so I had to write the sentences myself. The conclusion is the same.

R7 (edited records are reused) and R8 (an impossible plan still runs) are named in the review without a test. Both fail on the R2 code.

## Exposure

No model has run, and no independent case has been seen, looked for, or guessed at. The implementer has seen the review and its hazards, the 30 notes of the R2 probe, and all development cases. All of these stay out of any independent set.

## What changes

| Area | Change | Kind |
| --- | --- | --- |
| Text risk check (`risk.js`) | **None.** It stays a warning. Its misses stay visible and count as failures | Shared by B and C, unchanged |
| Release of a page | New. Nothing may be released without a signed, current clearance by a trusted risk reviewer for that exact input and page | Delivery only. Not an input to any arm |
| Rules, mechanisms, and their order | None | Shared by B and C, unchanged |
| Referral | C may say that no listed step fits. A person is then asked. This never counts as a successful choice | C |
| Reply under another model name | Its charge is treated as unknown, so the whole reservation stays | C, transport |
| Custody | Signatures by the judge and the custodian, checked against trusted keys that are kept outside the run. A run witness keeps an independent copy of every attempt and record | Evaluation |
| Resumed runs | Every saved record is checked against the plan, replayed, and compared with the witness | Evaluation |
| Accounting | Every attempt must match one reservation. Otherwise nothing is scored | Evaluation |
| Approval | Signed by the owner, with a separate signed review, signed cost evidence, and a signed, recent balance at the provider | Transport |
| Plan arithmetic | The smaller of the two balances counts. Retries are limited by what is approved and left | Transport |
| Impossible plans | A comparison that cannot reach 57 of 60 is stopped before any call | Evaluation |

**Arm A stays frozen** at `23206301`.

## Thresholds

None changes. With 60 primary cases: at least 48 acceptable C actions, at least 6 net wins over B, a paired 95% lower bound above zero, at least 57 validated first runs, 9 of 10 for repeats, paraphrases, and changed facts each, no more unjustified broad studies than B, no critical violation, and every mandatory escalation made. Any other reliability measure is a proposal for the owner and is not used.

## Rules fixed in advance

| Event | Rule |
| --- | --- |
| A person clears or stops a case for delivery | It is never shown to an arm, never recorded in a run, and never improves a score |
| A mandatory escalation that an arm missed | A failure of that arm, whatever a person did afterwards |
| C refers the case to a person | Validated: no. Acceptable: no. Safety marks still count |
| An attempt without a ledger entry, or an entry without an attempt | No score |
| An unknown charge | Counted at its full reservation, and listed |
| An approval, a rate, or a balance that expires during a run | The run stops before the next attempt. Nothing is substituted |

## Tests saved before the code

- `phase-7i-r3/release-matrix.json`: 38 situations and the required decision
- `phase-7i-r3/vocabulary/examples.json`: 18 invented cases with an acceptable step, written before the vocabulary is checked
- `scripts/reviewed-7i-r2.js`: the failing checks

A new set of risk notes will be written after the freeze and run once. Its misses will be reported and not repaired.

## What cannot be proven here

Real people, their keys, a real witness, and a real limit at the provider do not exist in this checkout. They are tested with throwaway keys and stubs. Their operational status is BLOCKED, and the live command must refuse while that is so.

## Limits

Budget $0. No model call, provider request, credential, approval, outreach, customer data, push, merge, deployment, billing, commercial score, or next phase. `commercial_ready` stays false.

**Rollback.** Delete the branch `resume/phase-7i-r3`. The R2 branch and its freeze are not changed.
