# Phase 7F reviewer handoff

For an independent reviewer. Please judge the actual files and change nothing during the review. The implementer gives no score.

## What to review

- Branch: `resume/phase-7f`, local only, not pushed
- Implementation and packets: commit `d7a80bd57230218d47f617d506bc2c46dec5738e`
- Base: `0a16e10f` (Phase 7E)
- Later commits add documents, and the PDFs once the owner prints them

| Artifact | Northline | Redcedar |
| --- | --- | --- |
| Previous packet | `phase-7e/northline-goods-blueprint/` | `phase-7e/redcedar-freight-blueprint/` |
| Previous score | 84 | 81 |
| Revised packet | `phase-7f/northline-goods-blueprint/` | `phase-7f/redcedar-freight-blueprint/` |
| Canonical JSON | `Northline-Goods-blueprint.json` | `Redcedar-Freight-blueprint.json` |
| Evidence | `evidence-ledger.json`, `evidence-archive.json` | same names |
| Qualification | `phase-7f/northline-goods-qualification.json` | `phase-7f/redcedar-freight-qualification.json` |

Paths are under `docs/assessment/`. Previous reviews: `PHASE_7E_NORTHLINE_REVIEW.md`, `PHASE_7E_REDCEDAR_REVIEW.md`.

## Standards

- Rubric: `COMMERCIAL_RUBRIC.md`. Quality rules: `QUALITY_STANDARDS.md`. Both unchanged.
- The complete-assessment gate is 85/100 with every dimension floor met.
- Commercial value is a separate judgment: does the packet plausibly save  of research and preparation? A numeric pass does not answer it, and neither shows willingness to pay.

## Changed files

- New: `services/intelligence/aiCohort.js`, `services/playbook/{assistantQualification,approvedFieldsDraft,scopedActions}.js`, `services/blueprint/{assistantOverlay,blocks}.js`, `scripts/{phase-7f-cycle,phase-7f-print,test-assistant-qualification}.js`, `data/intelligence/{ai-cohort,status-systems}.json`
- Changed: `services/blueprint/{architectOverlay,compose,generate,pdf,portfolio,render,roadmap,toolkit}.js`, `services/playbook/{generate,solutionArchitect,toolkit}.js`, `data/intelligence/implementation-patterns.json`, `scripts/{test-blueprint.js,verify-native.sh}`
- Full list: `git diff --stat 0a16e10f d7a80bd57230218d47f617d506bc2c46dec5738e`

## Commands

```
node scripts/test-assistant-qualification.js
node scripts/test-blueprint.js
node scripts/test-solution-architect.js
node scripts/verify-assessment-harness.js
node scripts/phase-7f-print.js --check-only
```

The last command needs printed PDFs and Poppler. Results so far are in `PHASE_7F_REGRESSION.md`. Known limits are in `PHASE_7F_RESULTS.md`.

## Worth challenging

- Is each quoted excerpt enough for the claim beside it?
- Is Gemini the right first check for Northline, when its Europe region is not shown to be EU only and processing is not covered?
- Does the assistant add enough over a fixed reply template?
- Is Redcedar's status lookup specific enough, given that it rests on a feature page?
- Did any claim about one customer reach the other's packet?
