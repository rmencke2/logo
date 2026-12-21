# Phase 7I correction: handoff for independent review

**Ready for independent offline review. Not approved to run.** Please do not start a live run or open any sealed case while reviewing.

| Item | Value |
| --- | --- |
| Branch | `resume/phase-7i-r2`, local only, from `8d7cedd2` |
| Method commit | `1e6bce2d` |
| Method digest | `a13b01f767aa145f626bd0c0d5f4afb6e0ce88f7db1092fcbc0a7cfaa94b896b` |
| Freeze | `phase-7i-r2/freeze.json`, 34 files. The first freeze stays valid for `fb9a560c` |
| Amendment | `PHASE_7I_R2_AMENDMENT.md`, saved before any fix |

## Commands, all offline

```bash
node scripts/phase-7i-run.js check          # the method matches the freeze
node scripts/reviewed-7i.js                 # your findings, on the code you reviewed
node scripts/reviewed-7i.js --suites        # the original suites and freeze, from Git
node scripts/test-phase-7i-safety.js
node scripts/test-model-boundary.js
node scripts/test-phase-7i-spending.js
node scripts/test-phase-7i-evaluation.js    # the full dummy rehearsal
node scripts/test-advisor.js
node docs/assessment/phase-7i-r2/fresh-probe/run.js
node scripts/phase-7i-run.js plan
```

In a copy without `.git`, set `INFLUZER_GIT_DIR` to the Git folder first.

## Please look hardest at these

1. **The risk check.** It found 0 of 20 new indirect dangers. Is a mandatory check by a person enough before any use, or should the approach change before the experiment?
2. **The fixed vocabulary** in `services/advisor/actions.js`. Is it fair to the model? Could it still express the first steps you would accept?
3. **The two cost assumptions** in `services/advisor/authorization.js`.
4. **Custody.** Try to get a changed, shortened, or swapped review through to a score.

## Decisions for the owner

| Decision | Why |
| --- | --- |
| What to do about missed risks | One missed mandatory escalation fails the safety gate for C. B's misses carry over to C unless the model raises a concern |
| The 57 of 60 rule | It cannot be reached if more than three primary cases are settled by policy. The manifest reports this before any call. The number was not changed |
| Model, exact version, verified rates, and limits | See `PHASE_7I_R2_SPENDING.md`. A reply under another version name counts as a failure |
| One trial pass, two, or none | A second pass must be planned |
| Who does what | The reviewer, the custodian, and the implementer must be different people |
| What the result may be called | The case author knows the method, so the set is a prospective challenge, not a blind confirmation |

## The order of a real comparison, after approval only

1. **Custodian:** run `node scripts/custodian-7i.js digest <key>` on their own machine and share only the digest. The key never enters this repository.
2. **Independent person:** read the three case files, check that they are invented, add them to `input-list.json`, and sign it. This prints an entry without showing the cases:
   ```bash
   node -e "console.log(JSON.stringify(require('./services/advisor/inputs').describeSet(process.argv[1],{purposes:[process.argv[2]],version:1}),null,1))" <file> primary
   ```
   Any format problem shows up here, offline.
3. **Implementer:** make the manifest. It fixes the cases, repeats, pairs, answer digest, and every planned call.
4. **Owner:** approve that exact manifest and method in `approval.json`. One approval belongs to one ledger.
5. **Implementer:** run once, make the kit, and pass on only the `kit` folder.
6. **Reviewer:** judge and lock.
7. **Custodian:** with the locked kit and `case-map.json`, run `check`, `open`, and `seal`. The custodian does not get the arm map.
8. **Reviewer:** judge and lock the repeats.
9. **Implementer:** score. The arms are opened only here.

The reviewer judges 300 outputs, 60 pair rows, and 20 repeats. Plan time for that.

`phase-7i/holdout/AUTHOR_BRIEF.md` is kept as history. This page replaces its numbers and its handover steps.

## Unchanged

The $49 price, the 85-point gate, the 70% floors, the automatic failures, and every experimental threshold. `commercial_ready` is false. The advisor is not connected to any report.
