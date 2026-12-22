# Project status

Updated: 21 Dec 2026 (Europe/Rome). Current work: `docs/assessment/REASONING_PILOT.md` and `docs/assessment/OWNER_FEEDBACK_PLAN.md`. R3 results: `docs/assessment/PHASE_7I_R3_RESULTS.md`. R2 results: `docs/assessment/PHASE_7I_R2_RESULTS.md`. First Phase 7I results: `docs/assessment/PHASE_7I_RESULTS.md`. Phase 7H results: `docs/assessment/PHASE_7H_RESULTS.md`. Phase 7G results: `docs/assessment/PHASE_7G_RESULTS.md`. Phase 7F results: `docs/assessment/PHASE_7F_RESULTS.md`. Phase 7E decision: `docs/assessment/PHASE_7E_DECISION.md`. Phase 7D handoff remains `docs/assessment/PHASE_7D_HANDOFF.md`. Current Phase 7C results: `docs/assessment/PHASE_7C_RESULTS.md`. Start prompt: `docs/assessment/PHASE_7C_START_PROMPT.md`. Historical Phase 6S handoff: `docs/assessment/PHASE_6S_HANDOFF.md`. Phase 7B packet: `docs/assessment/phase-7b/fieldnote-blueprint/`. Phase 7B results: `docs/assessment/PHASE_7B_RESULTS.md`. Current Phase 7B review: `docs/assessment/PHASE_7B_COMMERCIAL_REVIEW.md`. Phase 7A results: `docs/assessment/PHASE_7A_RESULTS.md`. Phase 6U results: `docs/assessment/PHASE_6U_RESULTS.md`. Phase 6T.2 results: `docs/assessment/PHASE_6T2_RESULTS.md`.

## Current milestone

The reasoning pilot compares rules (B), the frozen hybrid (C), and a private free-form model arm (D) on eight fictional cases that an independent evaluator will write and judge blind. It is built and tested offline: 70 checks, 34 of 34 deliberate faults caught, $0 spent, no model called. It waits for the cases, the evaluator's criteria digest, an independent review, a check of official prices, and a hard provider limit. Then the owner must approve the exact plan. A one-page plan for five owner conversations can start independently.

Phase 7I R3 adds a release desk that needs a person's signed clearance, signed custody of the judgments, matching accounts, and a check of the smaller balance. The text risk check is unchanged and missed 14 of 16 new dangers. No model has run and spend is $0. Real people, keys, a witness, and a limit at the provider do not exist, so a live run is blocked. Next: independent offline review.

The Phase 7I correction makes judging, inputs, and spending fail closed, and a model can no longer write page text. The risk check passes its fixed set and found 0 of 20 new, indirectly worded dangers, so no arm may reach customers without a person checking for risk. No model has run and spend is $0. Next: independent offline review.

Phase 7I asks if a language model improves the first business decision over strong rules. The rules, the gated model arm, and the blinded evaluation tools are built and frozen. No model has run and spend is $0, so the question is open. The rules found the cause in 2 of 12 indirectly worded businesses and missed one safety risk. The Phase 7H review findings are closed. Next: owner approval of a model and a ceiling, an independent case author, and an independent reviewer.

Phase 7H compares possible causes before any product, and closes the price, seat, event, freshness, and isolation defects from the Phase 7G review. Spend was $0. Discovery changed the first step for both controls. Whether it is better is not known: the independent review, the unseen business, and the operator trial are blocked. Two of five businesses written after the freeze got a poor first step. The recommendation is to revise the method before extending it. Next: the owner prints the PDFs, then an independent reviewer uses `docs/assessment/PHASE_7H_REVIEWER_HANDOFF.md`.

Phase 7G was reviewed independently at Northline 84/100 and Redcedar 77/100. Redcedar failed the commercial floor.

Phase 7G corrected the four Phase 7F review findings and rebuilt both packets, with $0 of model spend. Both packets now recommend saved replies first and no purchase. No option is shown to meet Northline's EU residency requirement. Observed model behavior is blocked, the timing comparison was not run, and the packets are not scored. The `$49` price and the 85/100 gate are unchanged. Next: the owner prints the PDFs, then an independent reviewer uses `docs/assessment/PHASE_7G_REVIEWER_HANDOFF.md`.

Phase 7F was reviewed independently at Northline 85/100 and Redcedar 82/100. Commercial acceptance was withheld.

Phase 7F added quoted evidence on four AI assistants, qualified them for Northline and Redcedar, and rebuilt both packets with $0 of model spend. It is stopped for owner review. The packets are not scored and their PDFs are not printed. Fieldnote and Harbor are byte-identical. The `$49` price and the 85/100 gate are unchanged. Next: the owner prints the PDFs, then an independent reviewer uses `docs/assessment/PHASE_7F_REVIEWER_HANDOFF.md`.

Phase 7E ran one solution-architect experiment for Northline and one for Redcedar, then stopped for owner review. The designs are hypotheses. Combined model spend was `$0.1400` against a `$10` ceiling. Fieldnote and Harbor remain frozen. The `$49` price and the 85/100 gate are unchanged.

Phase 7D completed one bounded repair cycle and stopped for owner review. Northline and Redcedar packets are under `docs/assessment/phase-7d/`. Official retrieval did not qualify an AI drafting product for either company. Commercial acceptance is separate from the numeric gate and is not met. Fieldnote and Harbor remain frozen. The `$49` price and the 85/100 gate are unchanged. Do not deploy or enable billing.

The owner accepted Phase 7B as an internal quality milestone. The repaired Fieldnote complete blueprint scored 89/100, met every dimension floor, and passed the numeric 85/100 gate. This is the first passing complete blueprint. Commercial release is not approved. `node scripts/verify-assessment-release.js` still exits 1. The `$49` price and the 85/100 complete-assessment gate are unchanged.

Phase 7C is implemented and stopped for owner review. Independent complete-assessment scores: Harbor Ledger 88/100, Northline Goods 86/100, unseen Redcedar Freight 79/100. Harbor and Northline passed the numeric gate. Redcedar failed the commercial and technology floors because ShipStation help pages returned `http_403`. Northline was not judged worth `$49`. Fieldnote was repaired under `docs/assessment/phase-7c/fieldnote-blueprint/` without overwriting the accepted Phase 7B packet.

The owner accepted Phase 6U for engineering progression. Targeted preflight corrections are recorded in `docs/assessment/PHASE_7A_PREFLIGHT.md`. Phase 7A generated one Fieldnote complete blueprint at `docs/assessment/phase-7a/fieldnote-blueprint/`. Pass-1 independent review scored 78/100. The current 7A packet scored 80/100, met every dimension floor, and failed the 85/100 gate.

Phase 6U generated Northline Goods and Fieldnote playbooks from the existing synthetic profiles. Pass-3 independent reviews scored Northline 80/100 and Fieldnote 83/100. Both passed automatic-failure checks. Neither was judged fully comparable to the Harbor 84 benchmark. The Harbor automated packet remains 84/100. These are playbook scores and are not comparable to the 85/100 complete-assessment gate.

Phase 6T.2 recomposed the saved Harbor playbook from the Phase 6T.1 canonical record and research archive. Independent review scored the current packet 84/100. Earlier Phase 6T.2 passes scored 81/100 and 83/100. The previous automated packet remains 78/100. The rejected packet remains 67/100. The frozen reference remains 84/100.

Phase 6R Checkpoint D generated one improved Harbor Ledger assessment with the senior-advisor architecture. The new packet scored 73/100, failed the unchanged 85/100 gate, and was independently judged not worth $49. Previous Experiment D remains the preferred architecture at 80/100 and is still rejected. Northline Goods and Fieldnote were not regenerated. Commercial readiness is not declared. Phase 5A, Phase 5B, Phase 5C, Phase 6, and Phase 6R are in review, not done.

Catalog seed, deterministic assessment, and test-mode entitlement remain behind `COMMERCIAL_ASSESSMENTS`, default off. `LIVE_BILLING` is off. Nothing in this status authorizes a deploy.

## Current branch

- Reasoning pilot branch: `resume/reasoning-pilot`, local only, based on `f3ad7a93`
- Phase 7I R3 branch: `resume/phase-7i-r3`, local only, based on `c77ed7c9`
- Phase 7I correction branch: `resume/phase-7i-r2`, local only, based on `8d7cedd2`
- Phase 7I branch: `resume/phase-7i`, local only, based on `23206301`
- Phase 7H branch: `resume/phase-7h`, local only, based on `534dc068`
- Phase 7G branch: `resume/phase-7g`, local only, based on `656d1009`
- Phase 7F branch: `resume/phase-7f`, local only, based on `0a16e10f`
- Phase 7E experiment branch: `cursor/phase-7e-solution-architecture-75df`
- Phase 7D repair branch: `cursor/phase-7d-solution-completeness-75df`
- Phase 7C implementation branch: `cursor/phase-7c-generalization-75df`
- Phase 7C handoff branch: `cursor/phase-7c-handoff-2ae6`
- Accepted Phase 7B product branch: `cursor/phase-7b-blueprint-2ae6` at `9af328c8c62cd56afefd315b66b99b03511fc707`
- Phase 7A branch: `cursor/phase-7a-blueprint-2ae6`
- Phase 6U acceptance branch: `cursor/phase-6u-acceptance-2ae6`
- Phase 6U generalization branch: `cursor/phase-6u-generalization-2ae6`
- Phase 6T.2 deliverable-completeness branch: `cursor/phase-6t2-deliverable-completeness-2ae6`
- Phase 6T.1 commercial-reliability branch: `cursor/phase-6t1-commercial-reliability-2ae6`
- Phase 6T playbook branch: `cursor/phase-6t-playbooks-2ae6`
- Phase 6S playbook branch: `cursor/phase-6s-playbook-2ae6`
- Phase 6S handoff branch: `cursor/phase-6s-handoff-34b4`
- Phase 6R Checkpoint D branch: `cursor/phase-6r-senior-advisor-34b4` at `133f47962b613b73f1a12d25c1e8ad1976644cf2`
- Phase 6R branch: `cursor/phase-6r-quality-recovery-34b4`
- Phase 6 branch: `cursor/phase-6-assessment-intelligence-34b4`
- Phase 5C branch: `cursor/phase-5c-adaptive-intelligence-34b4`
- Phase 5B branch: `cursor/phase-5b-deep-intelligence-34b4`
- Phase 5A branch: `cursor/phase-5a-intelligence-34b4`
- `origin/main` on 20 Dec 2026: `74f51aa73e10b07f0313e0afa16fe7d9c28e81b2`. The Phase 5A merge-base remains `3e389a67e36e5c07dc2cf22a9d2037ccb5dd464a`. `main` contains the earlier assessment stack and does not contain the unmerged intelligence store, playbook generator, or blueprint composer.
- Start the next session from the Phase 7C handoff tip. Do not start from `main`, from Phase 6S, or from rejected PR #261.

## Last verified environment

Local Linux, Node v22.24.0, 20 Dec 2026, about 17:26 Europe/Rome. Tested commit `303e2d228cf07f7d23bcfa454d05e1647a455478`. Full command list: `docs/assessment/PHASE_7C_HANDOFF_VERIFICATION.md`.

- `bash scripts/verify-native.sh` exited 0.
- `node scripts/verify-assessment-harness.js` exited 0.
- Playbook, commercial, completeness, generalization, blueprint, engine, and intelligence checks exited 0.
- `node scripts/recompose-playbook.js --from docs/assessment/phase-6t2/harbor-ledger-supplier-bills --out /tmp/harbor-7c-handoff-regression-2` exited 0. Cost `$0`. Model calls `0`. The recomposed markdown matched the saved Phase 6T.2 markdown.
- `node scripts/verify-assessment-release.js` exited 1.
- Playbook and blueprint generation exited 2 when `ASSESSMENT_ALLOW_MODEL_SPEND` was unset. No model call was made.
- The Phase 7B sales-note generation cost `$0.372` and latency `231549` ms. Blueprint assembly cost `$0` and latency `34` ms.

`ASSESSMENT_MODEL_API_KEY` was present in the environment and was not printed. Production credentials were not read.

## Assessment scores

| Phase | Score | Record |
|---|---:|---|
| 3B | 69 | `docs/assessment/PHASE_3B_LIVE_BASELINE.md` |
| 3C | 72 | `docs/assessment/PHASE_3C_COMMERCIAL_INTELLIGENCE.md` |
| 3E | 69 | `docs/assessment/PHASE_3E_PIPELINE_RELIABILITY.md` |
| 4A | 67 | `docs/assessment/PHASE_4A_COMMERCIAL_ADVISORY.md` |
| 4B fixture run B | 77 | `docs/assessment/PHASE_4B_INTELLIGENCE_EXPERIMENT.md` |
| 4B fixture run C | 73 | same record |
| 6 Harbor Ledger | 66 | `docs/assessment/PHASE_6_RESULTS.md` |
| 6 Northline Goods | 65 | same record |
| 6 Fieldnote | 68 | same record |
| 6R C repaired pipeline | 66 | `docs/assessment/PHASE_6R_CHECKPOINT_C.md` |
| 6R D senior advisor | 80 | same record |
| 6R Checkpoint D Harbor | 73 | `docs/assessment/PHASE_6R_CHECKPOINT_D.md` |
| 7A Fieldnote complete blueprint | 80 | `docs/assessment/PHASE_7A_COMMERCIAL_REVIEW.md` |
| 7B Fieldnote complete blueprint | 89 | `docs/assessment/PHASE_7B_COMMERCIAL_REVIEW.md` |
| 7C Harbor Ledger complete blueprint | 88 | `docs/assessment/PHASE_7C_HARBOR_REVIEW.md` |
| 7C Northline Goods complete blueprint | 86 | `docs/assessment/PHASE_7C_NORTHLINE_REVIEW.md` |
| 7C Redcedar Freight unseen complete blueprint | 79 | `docs/assessment/PHASE_7C_REDCEDAR_REVIEW.md` |

The earlier complete assessments remain rejected internal QA. The Phase 7B 89/100 score passed the numeric gate and is not commercial release approval. Playbook scores are recorded separately in the Phase 7C handoff and are not comparable to the 85 gate. `independent` is false.

## Implemented

- Premium assessment pipeline, deterministic finance, workflow validation, canonical recommendations, and advisory review.
- Live research with SSRF checks, plus a seeded Harbor research fixture.
- Vendor help-center `/articles/` pages can count as capability evidence. Other `/articles/` paths remain roundups.
- Native verification, assessment harness, and fixture tests.

## Implemented in Phase 5A

- Versioned JSON intelligence store and deterministic enrichment.
- Submission enqueue that does not block acceptance.
- Bounded 25-listing catalog pilot and inspectable records.
- Business library, implementation patterns, and cross-business matching matrices.
- Live assessment research can read stored intelligence before external search.

## Implemented in Phase 5B

- Hardened JSON intelligence store with lock, atomic write, backup recovery, and idempotent persist.
- Tier 1 deterministic enrichment and Tier 2 model-assisted extraction with excerpt validation.
- Ten inspectable deep profiles, independent review records, and a Phase 5A versus 5B matching comparison.

## Implemented in Phase 5C

- Independent re-review of the repaired Phase 5B claims, followed by an author downgrade of remaining unsupported claims.
- Local-first processing, intelligence depth levels, on-demand jobs, demand ranking, incremental refresh, and budget ceilings.
- Feature-flagged sponsored enrichment design with live billing still off.
- Bounded 10-product benchmark of deep, deterministic, and local-first strategies.

## Implemented in Phase 6

- Assessment generation reads stored intelligence, matches required capabilities, discovers products beyond the deep cohort, and reuses fresh stack records.
- Harbor Ledger, Northline Goods, and Fieldnote were generated without profile edits and rejected below 85/100.
- Independent commercial review judged none of the three reports worth $49.

## Still not done

- Independent human review of the remaining deep claims.
- Unrestricted catalog backfill.
- A commercially released Harbor, Northline Goods, or Fieldnote assessment.
- Owner review of Phase 7C. Redcedar remains below 85/100. Northline is not yet judged worth `$49`. A controlled human-customer pilot is recommended and not started.
- Commercial release, deployment, live billing, and a public clarification questionnaire.

## Decisions

- `docs/decisions/0001-keep-the-stack.md` through `docs/decisions/0019-phase-7b-accepted-handoff.md`
- Assessment prices in the spec are hypotheses. One-time fees are not MRR.
- The golden Harbor pack is a quality reference. The generator must not import it.

## Risks and blockers

- `GATE-01` stays blocked for a real Stripe secret, a customer sample, and production sign-off.
- QuickBooks Online documentation retrieval is intermittent. Native capability and price stay unknown until an official page is retrieved.
- `npm run lint:js` is broken and is not a gate.
- Branch protection on `main` is an owner setting.
- Human review is required. Independent Phase 5C reviews rejected remaining timeout and budget gaps; later fixes are not independently accepted.

## Next task

Stop for owner review of `docs/assessment/PHASE_7C_RESULTS.md`. Do not deploy. Do not set `LIVE_BILLING`. Do not start an unrestricted backfill. Do not release customer reports. Do not merge without owner approval.

## Checks

`npm test` runs `scripts/verify.sh`, which runs `scripts/verify-native.sh`.
