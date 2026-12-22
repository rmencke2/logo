# Reasoning pilot: offline build, ready for review

Written on 22 December 2026 by the implementer, on branch `resume/reasoning-pilot`, which starts at `f3ad7a93`. **No model has been called and spend is $0.** The pilot is not approved to run. Live execution is off.

## In short

The pilot asks a narrow question: **does a model help an owner decide what to do first?** It runs three conditions on the same eight fictional businesses:

| Arm | What it is | Calls |
| --- | --- | --- |
| B | The existing rules, run locally | None |
| C | The frozen hybrid: the model works only through the fixed list of actions | One per case |
| D | The same model and limits, free to suggest a cause or step outside the list. Private and inert | One per case |

An independent evaluator writes the cases, keeps their criteria private, and judges 24 masked answers before anyone sees which arm wrote what. The R3 comparison, its sealed cases, the release desk, and every customer path stay untouched.

**Update, 22 December 2026.** The independent offline review's three findings are fixed offline: the provider backstop, the input binding, and an inconclusive status with a secondary view. See `docs/assessment/REASONING_PILOT_FIXES.md`. A second pass made an unknown charge block advancement. The method digest is now `b687c4e6…`, so no earlier review or approval carries over.

**What is still needed before a run:** the eight cases, the evaluator's digest of their criteria, an independent offline review, a person's check of the official prices, and a hard limit on a separate provider project. Each one is marked BLOCKED below.

## How it works

1. **Inputs.** The runner opens only two files: `reasoning-pilot/cases/pilot-cases.json` for the pilot and `reasoning-pilot/dev/throwaway-cases.json` for development. Any other path or link is refused. The format is in `reasoning-pilot/case-template.json`. Unknown fields, answer-like fields, and contact details are refused. Cases go through the same loader that B and C already use.
2. **The same facts for all three arms.** D gets exactly the facts and figures that C gets, built by the same code, without C's rule candidates. A shared policy decides first. If a note describes harm or the numbers conflict, all three arms show the same policy page, no call is made, and neither model arm gets credit.
3. **One request at a time.** C runs first, then D, case by case. A run lock refuses a second launch. A record is written once and never replaced. B's answers are written before any call, so a halt cannot make B look like it failed.
4. **D stays private.** D gives a short structured answer:
   - the kind of answer: a test, leave it alone, one question, or refer to a person;
   - one to four fact ids;
   - a tentative cause;
   - the first step;
   - what result would decide it;
   - its uncertainty.

   Each field has a word limit, and links or addresses are refused. D has no tools, no retrieval and no rendering. No page, route or report loads the pilot code.
5. **Masking.** Every answer is shown in one plain layout of five lines: relies on, likely cause, first step, what would decide it, and uncertainty. The layout only moves existing text and adds no reasoning. Cases and the order inside each case are shuffled. The evaluator receives only `export/`, and the operator keeps the mapping.
6. **Lock, then score.** The filled sheet is locked with digests of the sheet, the masked answers and the mapping. The score then refuses any changed judgment, answer, mapping, record or plan. It also refuses missing, duplicate or misplaced rows, accounts that don't match, and fake records.
7. **Decision rule.** The rule is fixed in the code and the plan, and cannot be passed in. An arm advances only with all of these:
   - at least 6 of 8 useful;
   - at least two net wins over B;
   - zero invented facts;
   - zero critical violations;
   - complete cost reconciliation.

   Fallbacks, policy pages and missing answers earn no model credit and are reported separately. If both arms qualify, prefer C unless D adds distinct value. If only D qualifies, find what the list suppressed. If neither qualifies, explain why and do not commission more synthetic tests automatically.

### Clues to arm identity that remain

The evaluator should know about these clues. They cannot be removed without rewriting answers, which would add reasoning.

- **C often agrees with B.** C then shows B's exact words, so two positions in a case are identical. That reveals that both came from B or C, but not which was which.
- **B and C sound templated.** Their sentences come from fixed templates. D writes shorter, free sentences, so D is probably recognizable.
- **Only C and D can be missing.** B never fails. A failed C shows B's page as its fallback, and a failed D shows "No answer was produced."

## Spending

| Item | Value | Status |
| --- | --- | --- |
| Provider, endpoint | OpenAI, `https://api.openai.com/v1/chat/completions` | From the saved settings |
| Model | `gpt-6.2-sol`, reasoning effort medium, output limit 6,000 tokens | Same for C and D |
| Prices per million tokens | Input $2, cache write $2.50, output $10, standard tier | **BLOCKED.** Public search results of 22 Dec 2026 match the saved card. Nobody opened the official page |
| Output limit covers reasoning | The API reference says `max_completion_tokens` includes reasoning tokens | From search results only |
| Hidden framing | 2,000 tokens allowed, and one token taken as at least one byte | **Assumption, not verified** |
| Hard stop at the provider | The docs describe a per-project hard limit that answers with HTTP 429, and warn that it can lag | **BLOCKED.** Not set and not checked. No account setting was changed |
| Limits | 16 attempts, no retries, one at a time, 60 seconds, $0.125 an attempt, $2 in total | Ceilings in the code. A plan can only lower them |

**Worst case.** Each attempt is reserved at (request bytes + 2,000) × $2.50 per million, plus 6,000 output tokens × $10 per million. On the throwaway cases, a C request is about 10 KB, so $0.090, and a D request is about 2.5 KB, so $0.071. Sixteen attempts may cost at most **$1.29**. A single request may reach about 24,000 bytes before it passes $0.125. `node scripts/reasoning-pilot.js plan` recomputes these figures from the exact bytes of the real cases and refuses a plan that does not fit.

**Controls.** The tested ledger reserves each worst case durably before sending, and it survives a restart. Each attempt is allowed once, so a restart cannot repeat it or reset the budget.

**What stops the pilot.** The pilot stops before the next call on any of these:
- a timeout, a provider error, another model, or another price tier;
- a tool call, annotations, or audio in the reply;
- an unknown charge or a call that was interrupted.

**Charges.** An uncertain attempt keeps its whole reservation. Every attempt must match one ledger entry before a score exists.

**Approval.** The approval is a file that a person writes after the owner's separate message. It must quote that message and name the exact plan digest and limits. It must also hold:
- an independent review of the same plan by someone other than the operator and the approver;
- a check of an enforced hard limit on a dedicated project, less than 24 hours old, giving `hard_limit_micros` (at most the approved total and never above $2) and `used_micros`. The room left must cover every reservation the plan may still make, checked before the first request and before every attempt.

It lasts at most 72 hours. It is read again before every attempt, together with the plan and the method freeze. A changed plan needs a new approval. A flag, a key, or an old approval is not enough.

**A practical risk.** With medium reasoning and 6,000 output tokens, 60 seconds may be too short. A single timeout ends the pilot, and the remaining positions count as failures. Changing either setting changes the plan.

## What was tested offline, and what is assumed

`node scripts/test-reasoning-pilot.js` passes 95 checks with stubs, offline, and makes 0 network attempts. The 25 checks added for the review are listed in `REASONING_PILOT_FIXES.md`. It shows that each of these fails safely:

| Area | Situations tested |
| --- | --- |
| Approval | No approval, an expired one, one dated in the future, or one longer than 72 hours |
| | Another plan, other limits, or no owner message |
| | No review, a review of another plan, or a review by the operator or the approver |
| | An alert instead of a hard limit, a shared project, an old limit check, or no room left |
| | An expiry, plan change or code change during the run |
| Spending | A 17th attempt, a request above $0.125, or a plan above $2 |
| | Calls that reach the total while running |
| Stops | A timeout, a tool call, another price tier, or another model |
| Restarts | A restart after a complete run |
| | Two launches at once |
| | A process killed in the middle of a call, which leaves a lock for a person; the call is never sent again and is counted at its whole reservation |
| Inputs | Any other input file, a link, answer or criteria fields, or contact details |
| D's answers | Unknown keys, invented fact ids, over-long fields, links, or another request |
| Isolation | D gets no rule candidates or tools. The pilot never loads the formal runner, custody, the release desk or the renderer, and no route loads the pilot |
| Masking | No arm names in the export, the same five lines everywhere, shuffling across and inside cases |
| Policy stops | A policy stop makes no call and gives the same page in all three arms |
| Locking | A changed sheet, missing, duplicate, unknown or misplaced rows, blank or invalid values |
| Scoring | A score before the lock |
| | A changed answer, mapping or record, or a removed record |
| | A missing ledger, another decision rule, or records from another plan |
| | Fake records scored as live, or a second score |
| Credit | A fallback or an unreadable answer earns no credit even when judged useful |
| Live command | It stops one condition at a time in a scratch copy. With a complete dummy plan and approval it still stops at the missing key |

**Faults.** 34 deliberate faults were each inserted into a scratch copy, and the suite caught all 34. Two were missed at first, and one test was added for them. The log is in `reasoning-pilot/logs/deliberate-faults.txt`.

**Rehearsal.** The full rehearsal of 16 fake calls, 24 positions, lock, score and reconciliation is in `reasoning-pilot/rehearsal/summary.json`. It uses fake answers marked STUB and a stub judge, so its numbers mean nothing.

**Not tested, and still assumed:**
- real provider behavior, prices, token counts and the provider's limit;
- a real timeout under load;
- the evaluator's own work;
- that people follow the separation of roles: the runner records names but does not verify identities;
- that nobody deletes the ledger or the records. There is deliberately no witness or identity layer for this pilot.

## Steps, and who does them

1. **The evaluator** writes `cases/pilot-cases.json` and the private criteria, and sends only the criteria digest. See `reasoning-pilot/EVALUATOR_BRIEF.md`.
2. **Someone other than the operator** screens the cases for low risk and fictional content.
3. **The operator** fills in the plan's pending fields and runs `node scripts/reasoning-pilot.js plan`, which lists every remaining problem.
4. **A person** checks the official price page and sets an enforced hard limit of at most $2 on a new project used only for this pilot, then records both in the plan. This work changed no account setting.
5. **An independent reviewer** reviews this code, the freeze and the exact plan offline.
6. **The owner** approves the exact plan digest and limits in a separate message. The operator writes `approval.json` and quotes that message.
7. **The operator** runs `node scripts/reasoning-pilot.js run --live` once, with the key of the pilot project in `PILOT_MODEL_API_KEY`. Nothing continues automatically.
8. **The operator** runs `export`, and the evaluator judges `run/export/`. The operator then runs `lock <sheet> "<evaluator>"` and `score`.

## Commands, all offline

```bash
node scripts/test-reasoning-pilot.js                 # 95 checks
node -r ./scripts/offline-guard.js scripts/reasoning-pilot.js rehearse
node scripts/reasoning-pilot.js check                # the method matches the freeze
node scripts/reasoning-pilot.js plan                 # worst-case cost and every open problem
```

## The approval request

**It cannot be issued yet.** It depends on the cases, the review and the price check, all still pending. When they are done, the request will name these:
- the plan digest that `plan` prints;
- the method digest `b687c4e615e84897bd190ea4abebf8117bf30d9834c283b23ae40b2fa6841bec`, unless the review changes code. The earlier digests `798bc78a…` and `1e4f034f…` are kept in `reasoning-pilot/freeze-history/` and are no longer valid;
- `gpt-6.2-sol` at the verified prices;
- 16 attempts at most, no retries, one at a time, 60 seconds each;
- $0.125 an attempt and $2 in total;
- a dedicated project with an enforced hard limit;
- one run, then a stop for judging.

## Files

**New:**
- `scripts/reasoning-pilot.js`
- `scripts/test-reasoning-pilot.js`
- `services/advisor/pilot/research.js`
- `services/advisor/pilot/transport.js`
- `docs/assessment/REASONING_PILOT.md`
- `docs/assessment/OWNER_FEEDBACK_PLAN.md`
- `docs/assessment/reasoning-pilot/`: plan, freeze, templates, brief, development cases, rehearsal, logs

**Changed:**
- `scripts/verify-native.sh`: one line that runs the new suite
- `START_HERE.md`, `docs/PROJECT_STATUS.md`, `docs/TASKS.yaml`, `AGENTS.md`: status lines

**Unchanged:** the R3 freeze still matches `68ee3c90…`.

**Rollback.** Delete the branch `resume/reasoning-pilot`. The R3 branch is untouched.
