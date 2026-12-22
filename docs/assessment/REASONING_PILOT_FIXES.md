# Reasoning pilot: fixes for the independent offline review

Written on 22 December 2026 by the implementer, on local branch `fix/public-beta-readiness-and-pilot-fixes`, which starts at `2287cc08` on `resume/reasoning-pilot`.

**No model was called and spend is $0.** Nothing was pushed or deployed, and no account setting was changed. The pilot is still not approved to run. Any earlier approval or review does not carry over, because the method digest changed.

The independent review file sits under `~/Documents`, and this session's sandbox does not allow reading there. These fixes follow the essentials quoted in the owner's request.

## What was wrong, and what changed

Each finding was reproduced on the unchanged code before any fix:
- the reproduction is `reasoning-pilot/logs/fix-reproduction.js`;
- its output before the fixes is `logs/fix-reproduction-before.txt`;
- the same situations against the fixed code are in `logs/fix-reproduction-after.txt`.

### 1. Provider backstop

**Before.** `approvalProblems` accepted both a $200 and a $0.01 provider limit. It checked only that some room was left. It also took the provider's usage off the limit and then counted the same spend again in the ledger, so a legitimate continuation could be refused.

**Now.**
- **The limit itself.** The approval states `provider_stop.hard_limit_micros` and `provider_stop.used_micros` in whole micro-dollars. The limit may be no larger than the plan's approved total and never above $2 (`approvalProblems`).
- **Room before the first request, and again before every attempt.** `backstopProblems` recomputes every reservation the plan may still make from the exact eligible inputs (`costTable`). It skips calls that already hold a ledger entry, and it requires:
  - limit − max(ledger committed, provider used) ≥ the rest of the planned reservation;
  - ledger committed + the rest ≤ the approved total.
- **Where it runs.** `run --live` checks it before opening anything. The authorizer then checks it before every attempt.
- **Unexplained usage.** If the provider shows more used than the ledger explains, the run is refused.
- **No double counting.** `externalOf` now passes the limit as the ceiling and the provider usage as ours. The ledger then compares our own record with that usage once, instead of counting it twice.
- **Kept.** The per-attempt authorization and the ledger's own checks are unchanged:
  - 16 attempts;
  - no retries;
  - one at a time;
  - 60 seconds;
  - $0.125 an attempt;
  - $2 in total.

**Not claimed.**
- Provider enforcement can lag, so this is not a guaranteed dollar ceiling.
- The runner cannot verify the project, its settings, the hidden framing allowance, or which key belongs to the project. Those stay as a person's statement, and `plan.json` still marks the provider stop and the prices as not verified.

### 2. Input integrity

**Before.** `exportBlind` loaded the cases again at export. An edited note under the same id was shown next to the old answers.

**Now.**
- **The binding.** Before any answer exists, `runPilot` writes `binding.json` once. It holds:
  - the plan digest;
  - the digest of the exact input bytes;
  - the case ids.

  Every record also carries both digests.
- **Where the binding is checked against the records and the source.**
  - **On restart:** other inputs are refused before anything is written.
  - **At export:** a changed input, other case membership, a stray record, or another plan is refused.
  - **At the lock:** the same checks, plus any record that changed after the export. Only digests are compared, and no arm is decoded.
  - **At the score:** the same checks, plus a binding that changed after the lock.
- **What the evaluator sees.** The binding and the mapping stay outside `export/`. The export still holds only `positions.md` and `judging-sheet.csv`, with no digests, case ids or arm names. The unchanged stub path still gives 24 masked positions.

### 3. Interpretation

**Unchanged.** The primary comparison keeps the frozen rule and all eight cases.

**New in the score report:**
- **Status.** `status` is `complete` or `inconclusive`. A halt, a call never made, or a lost call makes the comparison inconclusive. No arm then advances, and the verdict says this is not evidence that an arm failed.
  - An arm's own unreadable answer is not a halt. It still counts against that arm.
- **Missing results.** `missing` lists every position without an answer.
- **A secondary view.** `secondary` is clearly labeled as descriptive only. It covers the model-eligible cases and lists shared policy outcomes separately, marked "no model credit".
  - Fallbacks earn no credit there either.
  - It does not change the decision, the thresholds or the denominator.

No cases were replaced, no prompt was changed, and no threshold was tuned.

### 4. An unknown final charge (second pass, same day)

**Before.** The runner's `halts(record)` stops the run on any sent attempt whose charge is unknown. The score used a narrower outcome list. So a valid last D reply with no usage halted the run, but all 24 records existed and the score called the comparison `complete`. Arms could advance. The failing test was written first; its output is in `reasoning-pilot/logs/unknown-charge-before.txt`.

**Now.** The score uses the runner's own `halts` rule, and any unknown charge in the ledger blocks advancement with its own reason. Such a run is `inconclusive`. The uncertain charge keeps its whole reservation. The test gives judgments under which C and D would pass on answers alone (8 of 8, 8 net wins over B), and asserts that neither advances. The thresholds, the binding checks and the budget checks are unchanged, and the eligible-only view stays separate.

## Tests

Command: `node scripts/test-reasoning-pilot.js`. It runs offline with stubs and reports **95 checks passing and 0 network attempts**. Before these fixes it ran 70 checks. The 95th is the unknown-final-charge test.

New and changed tests cover:

| Area | Situations |
| --- | --- |
| Provider limit | A $200 limit (above the approved total and the $2 ceiling); a limit above a $1.50 plan total; a limit in dollars instead of micro-dollars; more used than the limit |
| Room | A $0.01 limit; a valid limit with too little room left; exactly the planned reservation; one micro-dollar short; a check older than 24 hours by one millisecond |
| Zero sends | Every invalid case above runs through `runPilot` and makes 0 stub calls and 0 ledger entries |
| Restart | The run is paused after 4 calls with charges close to the worst case. Then: an exact-fit limit finishes all 16 calls; one micro-dollar less sends nothing more; unexplained provider usage is refused |
| Ledger still enforced | A valid provider check with a smaller ledger room stops at `external_limit` before sending |
| Integrity | The binding is written before any answer. Refused at export: an edited note under the same id, changed membership, a stray record, another plan. Refused on restart: other inputs. Refused at the lock: a changed source or a changed record. Refused at the score: a changed source or a binding changed after the lock |
| Blind export | No plan digest, input digest, case id, "binding" or "mapping" in the export. Still 24 positions |
| Interpretation | A halted run is inconclusive, neither arm advances, and 15 positions are listed as missing. A complete run with one unreadable D answer is complete and costs D a credit. With one policy case, the primary keeps 8 positions per arm, and the secondary shows 7 eligible cases, 1 shared outcome with no model credit, and a C fallback with no credit |

**Deliberate faults.** 12 faults were inserted into the runner, one at a time, and the suite caught all 12. Two survived at first, and the tests were strengthened. The log is `reasoning-pilot/logs/fix-mutations.txt`.

**Rehearsal.** `node -r ./scripts/offline-guard.js scripts/reasoning-pilot.js rehearse --write` gave:
- 16 stub calls and 24 masked positions, 0 missing;
- accounting complete, status `complete`;
- 8 eligible cases on the throwaway set.

It uses fake answers and a stub judge, so its verdict means nothing. The output is in `reasoning-pilot/rehearsal/summary.json`.

**Planning table.** `node -r ./scripts/offline-guard.js scripts/reasoning-pilot.js plan` uses the throwaway set, because there are no pilot cases. It gives 16 attempts, $1.292959 worst total and $0.091148 largest attempt. It still lists every open problem for a live run.

The review's reference figures for the real cases were computed outside this repository and are not hard-coded:
- 7 eligible cases and 1 shared decision;
- 14 potential attempts;
- $1.135294 planned and $0.090783 at most for one reservation.

## Method freeze

Each old freeze was moved, unchanged, to `reasoning-pilot/freeze-history/` (`2026-12-22-798bc78a.json` and `2026-12-22-1e4f034f.json`). A new freeze was written each time, and `check` confirms the current one.

| | Method digest |
| --- | --- |
| First | `798bc78af155fc5ca83078988850fd21a5a91f271cf31462a2401b0aba2faaa0` |
| After the review fixes | `1e4f034fa247397e6e3db6bd9d178b958790215afc4d008d71fc097b6130e8a4` |
| Now, after the unknown-charge fix | `b687c4e615e84897bd190ea4abebf8117bf30d9834c283b23ae40b2fa6841bec` |

Only `scripts/reasoning-pilot.js` differs among the 31 frozen files. The C and D prompt digests are identical. `plan.json` gained one explanatory field, so its digest also changed. No approval exists, and none carries over.

## Not tested, blocked, or still assumed

- **Real provider behavior.** Nobody has seen the provider's limit, its lag, or its usage figures. `used_micros` is whatever a person reads on the provider's page.
- **Lint.** ESLint could not load its config in this worktree, because a module is missing from `node_modules`. It was not run.
- **Shared Phase 7I tests.** They were not run. No shared file (`services/advisor/*`) changed, so the R3 freeze inputs are untouched.
- **Earlier assumptions still hold:**
  - the framing allowance;
  - the official prices;
  - that the roles are kept separate;
  - that nobody deletes the ledger.

## Still required before any model call

1. The evaluator's eight cases and criteria digest.
2. An independent offline review of this code, the new freeze and the exact plan.
3. A person's check of the official prices.
4. A dedicated project whose enforced limit fits the rules above.
5. The owner's separate approval of the exact plan digest.

## Files

**Changed:**
- `scripts/reasoning-pilot.js`
- `scripts/test-reasoning-pilot.js`
- `docs/assessment/reasoning-pilot/plan.json`: one note field
- `docs/assessment/reasoning-pilot/freeze.json`: refreshed
- `docs/assessment/reasoning-pilot/rehearsal/summary.json`
- `docs/assessment/REASONING_PILOT.md`: the digest, the test count and the approval fields

**Added:**
- `docs/assessment/reasoning-pilot/freeze-history/2026-12-22-798bc78a.json`: moved
- `docs/assessment/reasoning-pilot/logs/fix-reproduction.js`
- `docs/assessment/reasoning-pilot/logs/fix-reproduction-before.txt`
- `docs/assessment/reasoning-pilot/logs/fix-reproduction-after.js`
- `docs/assessment/reasoning-pilot/logs/fix-reproduction-after.txt`
- `docs/assessment/reasoning-pilot/logs/fix-mutations.txt`
- `docs/assessment/reasoning-pilot/logs/unknown-charge-before.txt`
- `docs/assessment/reasoning-pilot/freeze-history/2026-12-22-1e4f034f.json`: moved
- this file

**Rollback.** Delete the local branch `fix/public-beta-readiness-and-pilot-fixes`.
