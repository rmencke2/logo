# Phase 7I R3: handoff for independent review

**Ready for independent offline review. Not approved to run.** Please do not open a sealed case or start a run while reviewing.

| Item | Value |
| --- | --- |
| Branch | `resume/phase-7i-r3`, local only, from `c77ed7c9` |
| Amendment and failing checks | `edf90fca` |
| Method commit | `c7cc9c3e` |
| Method digest | `68ee3c90e3552f378d955e7f79df2746a097c79413ee5642a9f7af17a268f4b6` |
| Freeze | `phase-7i-r3/freeze.json`, 40 files. The R2 freeze stays valid for `1e6bce2d` |

Read `PHASE_7I_R3_RESULTS.md` first, then `PHASE_7I_R3_DESIGN.md` and `PHASE_7I_R3_METHOD_OPTIONS.md`. The changed files and exit codes are in `phase-7i-r3/logs/`.

## Commands, all offline

```bash
node scripts/phase-7i-run.js check             # the method matches the freeze
node scripts/reviewed-7i-r2.js                 # your findings, on the code you reviewed
node scripts/reviewed-7i-r2.js --suites        # the R2 suites and freeze, from Git
node scripts/reviewed-7i.js                    # the first review's findings
node scripts/test-phase-7i-release.js          # the release desk, 38 situations
node scripts/test-phase-7i-evaluation.js       # the full rehearsal and every custody attack
node scripts/test-phase-7i-spending.js
node scripts/test-phase-7i-safety.js
node scripts/test-model-boundary.js
node scripts/test-advisor.js
node docs/assessment/phase-7i-r3/fresh-probe/run.js
node docs/assessment/phase-7i-r3/vocabulary/check.js
node scripts/reliability-proposal-7i.js
node scripts/phase-7i-run.js plan
```

In a copy without `.git`, set `INFLUZER_GIT_DIR` to the Git folder first. Each command exits 0. `verify-assessment-release.js` must exit 1.

## Please look hardest at these

1. **The release desk.** Try to get a page out while a danger is open, or lose a danger.
2. **The chain from the seal to the score.** Try any edit that you like, and recompute any digest.
3. **The witness.** It is a reference version. Is this the right thing to ask of an independent party?
4. **The balance formula** in `services/advisor/authorization.js`, above all for shared projects.
5. **The 18 vocabulary verdicts.** They are mine.

## Decisions for the owner

| Decision | Why |
| --- | --- |
| What to do about the detector | It misses most new dangers, and C inherits that |
| Who reviews risk, who is responsible, and when | Without these people, nothing can be released |
| Whether to check the list of actions first | It said 5 of 18 invented steps faithfully |
| Keep 57 of 60, or approve another rule before the run | Four policy cases stop the comparison |
| Model, verified prices, limits, and trial passes | See the design page |

## What has to come from outside

- An owner, a judge, a custodian, and an independent reviewer. The implementer is a fifth role. None may share a role with another.
- A run witness on a computer that the implementer does not control. The independent reviewer may do this. The judge and the custodian may not.
- A billing verifier other than the owner and the implementer. The independent reviewer may do this too.
- A list of these people and their public keys, checked in person. Its digest goes into `trust-root.json`, which needs a new freeze and a new review.
- Evidence from the provider for prices, token counting, hidden framing, and a limit that really stops charges.
- Someone independent who reads and signs the input list.

Private keys and the answer key never enter this repository. A key can be made on the person's own computer:

```bash
node -e "const c=require('crypto'),f=require('fs');const k=c.generateKeyPairSync('ed25519');f.writeFileSync('private.pem',k.privateKey.export({type:'pkcs8',format:'pem'}),{mode:0o600});console.log(k.publicKey.export({type:'spki',format:'pem'}))"
```

## The order of a real comparison, after approval only

1. The custodian shares the digest of the answer key, and nothing else.
2. Someone independent signs the input list. The implementer makes the plan, with everyone's name in it.
3. The reviewer, the billing verifier, and the owner sign their papers.
4. The implementer runs it once. The witness signs the results.
5. The judge judges, locks, signs, and sends the receipt to the witness.
6. The custodian audits, seals, signs, and sends the receipt to the witness directly.
7. The judge gets the repeats, locks, and signs.
8. The score is made, and someone independent repeats it on their own copy.

Today, steps 4, 7, and 8 stop with BLOCKED on the command line.

## Rollback and what has not changed

Delete the branch `resume/phase-7i-r3`. The R2 branch is untouched. The $49 price, the 85-point gate, the 70% floors, the automatic failures, and every experimental threshold are the same. `commercial_ready` is false.
