# Phase 7G reviewer handoff

For a new independent reviewer. Judge the actual files and change nothing. The implementer gives no score.

## What to review

- Branch `resume/phase-7g`, local only. Base `656d1009`. List the changes with `git diff --stat 656d1009 resume/phase-7g`
- Phase 7F review and scores, Northline 85 and Redcedar 82: `PHASE_7F_COMMERCIAL_REVIEW.md`

Paths are under `docs/assessment/`.

| Artifact | Northline | Redcedar |
| --- | --- | --- |
| Packet folder | `phase-7g/northline-goods-blueprint/` | `phase-7g/redcedar-freight-blueprint/` |
| Report | `Northline-Goods-blueprint.md`, `.html`, `.json` | `Redcedar-Freight-blueprint.md`, `.html`, `.json` |
| PDF | Not printed yet | Not printed yet |
| Evidence | `evidence-ledger.json`, `evidence-archive.json` | same names |
| Qualification | `qualification.json` | same name |
| Toolkit | `toolkit/`, `Northline-Goods-blueprint-toolkit.zip` | `toolkit/`, `Redcedar-Freight-blueprint-toolkit.zip` |
| Open validation | `manifest.json` | same name |

Supporting records: `PHASE_7G_ENGINEERING_FIXES.md`, `PHASE_7G_EVIDENCE_VALIDATION.md`, `PHASE_7G_MODEL_VALIDATION.md`, `PHASE_7G_COMMERCIAL_EXPERIMENT.md`, `PHASE_7G_REGRESSION.md`, `PHASE_7G_RESULTS.md`.

## Rubric, unchanged

Business 15, commercial 15, financial 15, workflow 15, technology 10, roadmap 10, evidence 10, presentation 5, risk 5. Each dimension has a 70% floor. The gate is 85. See `COMMERCIAL_RUBRIC.md` and `QUALITY_STANDARDS.md`.

Please give each packet a score by dimension, any automatic failure, and a separate yes or no: is it plausibly worth $49 of preparation? A pass does not show willingness to pay or production readiness.

Acceptance also needs empirical validation, a passing release check, and owner approval. The first two are open, so scores alone cannot complete it.

## Commands

```
node scripts/test-evidence-qualification.js
node scripts/test-evidence-freshness.js
node scripts/test-approved-fields-draft.js
node scripts/test-assistant-qualification.js
node scripts/test-phase-7g-regression.js
node scripts/draft-model-experiment.js
node scripts/verify-assessment-release.js
bash scripts/verify.sh
node scripts/phase-7g-print.js --check-only
```

`verify-assessment-release.js` is expected to exit 1. `verify.sh` needs Node 22.23.4, installed packages, and network name lookup. The print check needs printed PDFs and Poppler.

## Worth challenging

- Does each quote support the claim beside it? The automatic subject check only looks for words.
- Is "start with saved replies, buy nothing" worth $49, or does the packet now say too little?
- Is any open residency requirement described in a way a customer could read as met?
- Are the ShipStation steps useful when five of six lookup questions are unresolved?
- Is Gemini a fair first check for Redcedar, when it has no US price and two other products do?
- Do the older playbook sheets in each toolkit agree with the new rules? Several that did not were removed.
- Are the reports still too long, at about 8,300 and 6,600 words?
