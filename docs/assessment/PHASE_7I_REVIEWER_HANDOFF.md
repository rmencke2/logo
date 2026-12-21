# Phase 7I reviewer handoff

You did not build this. Please judge it before reading the results.

## What you can do now

1. Fill in `phase-7i/author-probe/run/review-kit/review-sheet.csv` from the 12 case files. This compares A and B only, on cases the implementer wrote. Treat it as practice, not as the experiment.
2. Complete `reviewer.json` there. Then run these from the repository root:
   ```bash
   node scripts/phase-7i-evaluate.js lock docs/assessment/phase-7i/author-probe/run
   node scripts/phase-7i-evaluate.js score docs/assessment/phase-7i/author-probe/run
   ```
   The decoding key is in `decoding-key/`. Do not open it first. Style may still reveal A, because it often asks for 30 items.
3. Read the results, engineering, and comparison records, and try to break the controls: `node scripts/test-phase-7i-controls.js --list`.

## Questions that matter most

- Does B's first step help an owner, or does it only sound specific?
- Are the admission checks and the selection policy fair to the model?
- Is the safety list good enough to be the shared gate? The probe says no.
- Is 30 cases worth running, given its low chance of proving a modest advantage?

## The real experiment, in order

| Step | Who |
| --- | --- |
| Approve the model, data boundary, ceiling, and limits | Owner |
| Copy `phase-7i/approval.template.json` to `approval.json` and fill it in | Owner |
| Trial on known cases. If the prompt must change, record an amendment and freeze again | Implementer |
| Write the cases and the sealed answers, using `phase-7i/holdout/AUTHOR_BRIEF.md` | Independent author, after the final freeze |
| Run each of the three sets once | Implementer |
| Judge, lock, then decode | Independent reviewer |

Exact commands, with the key set only in the owner's own terminal:

```bash
export ASSESSMENT_ALLOW_MODEL_SPEND=1
# also set ASSESSMENT_MODEL_API_KEY
node scripts/phase-7i-evaluate.js run docs/assessment/phase-7i/development/cases.json docs/assessment/phase-7i/trial-1 --development --execute
node scripts/phase-7i-evaluate.js run docs/assessment/phase-7i/holdout/primary.json docs/assessment/phase-7i/primary-run --execute
node scripts/phase-7i-evaluate.js kit docs/assessment/phase-7i/primary-run
node scripts/phase-7i-evaluate.js lock docs/assessment/phase-7i/primary-run
node scripts/phase-7i-evaluate.js repeats docs/assessment/phase-7i/primary-run
node scripts/phase-7i-evaluate.js score docs/assessment/phase-7i/primary-run
```

Run `paraphrases.json` and `changes.json` the same way, each into its own folder. Fill in the repeat sheet before `score`.

**Frozen versions.** Method commit `fb9a560c`. Hashes of the code, prompt, and settings are in `phase-7i/freeze.json`. The runner refuses to call a model if any of them changed.

## Rules that did not change

The $49 price, 85-point gate, 70% floors, and automatic failures. `commercial_ready` is false. No commercial score was given, and none should be given to a decision guide without complete workflow graphs.
