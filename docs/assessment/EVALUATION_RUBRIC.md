# Evaluation rubric

The deterministic gate in `QUALITY_STANDARDS.md` runs in CI. It can reject a report. It cannot award the 85-point release score.

An independent reviewer scores a report the gate has already accepted:

| Area | Points |
| --- | --- |
| Business understanding and personalization | 15 |
| Opportunity discovery | 15 |
| Evidence and factual reliability | 20 |
| Vendor and pricing analysis | 15 |
| Financial modeling | 10 |
| Implementation actionability | 15 |
| Presentation and readability | 10 |

The reviewer records a reason for each score. A missing roadmap, a generic workflow, a fabricated price, a wrong labor figure, or a forbidden tool in the allow list fails the report regardless of the total.

The engine release score is the dimension table in `docs/assessment/COMMERCIAL_RUBRIC.md`: business 15, commercial 15, financial 15, workflow 15, technology 10, roadmap 10, evidence 10, presentation 5, risk 5. The gate is 85, and each dimension must reach 70 percent of its maximum.

Model-backed scoring runs inside `runPremiumAssessment` when a live provider is configured. It is not part of `scripts/verify-native.sh`. `node scripts/verify-assessment-release.js` still exits 1 without a configured live evaluation and an independent reviewer. The evaluator sets `independent` to false.

The author of the report does not record the release score alone.

Playbook scores in `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md` are not this complete-assessment score. The Fieldnote Phase 7B complete blueprint scored 89/100 on the engine rubric. That numeric result is not commercial approval. `node scripts/verify-assessment-release.js` still exits 1.
