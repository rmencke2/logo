# Commercial rubric and the engine score

The release gate stays 85/100. Dimension weights are unchanged.

The golden benchmark in `docs/assessment/golden/START-HERE-Golden-Benchmark.md` scores a different split: business 15, opportunity 15, evidence 20, vendor and price 15, financial 10, implementation 15, presentation 10.

The engine score in `services/assessmentEngine/schemas.js` is the release score: business 15, commercial 15, financial 15, workflow 15, technology 10, roadmap 10, evidence 10, presentation 5, risk 5.

How they relate:

- Golden opportunity and business map onto engine business and commercial.
- Golden evidence and vendor/price map onto engine evidence and technology. A fetched page is evidence. A catalog row or a homepage is not a recommendation.
- Golden financial maps onto engine financial. The engine weight is higher, and the figures still come from the deterministic module.
- Golden implementation maps onto engine workflow, roadmap, and risk.
- Golden presentation maps onto engine presentation. The engine weight is smaller, so a readable report cannot carry a weak commercial or evidence score.

A critical factual, financial, security, or mandatory-constraint failure still overrides the total. `independent` stays false until a person who did not author the run reviews it.

Playbook scores use `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md` and are not comparable to this complete-assessment score. The Fieldnote Phase 7B complete blueprint scored 89/100 on this rubric. Harbor 84, Northline 80, and Fieldnote support 83 are playbook scores. Do not change these weights, floors, or automatic-failure conditions to make a packet pass.
