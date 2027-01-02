# Project status

Updated: 19 Dec 2026 (Europe/Rome). Phase 5A results: `docs/assessment/PHASE_5A_RESULTS.md`.

## Current milestone

Phase 5A built a bounded intelligence foundation: a versioned claim store, a deterministic enrichment pipeline, a 25-listing catalog pilot, and capability matching for Harbor Ledger, Northline Goods, and Fieldnote. No generated Harbor report has passed the 85/100 gate. The best rejected score remains 77/100. Phase 5A is in review, not done.

Catalog seed, deterministic assessment, and test-mode entitlement remain behind `COMMERCIAL_ASSESSMENTS`, default off. `LIVE_BILLING` is off. Nothing in this status authorizes a deploy.

## MCP directory

28 Dec 2026: the Official MCP Registry mirror (`MCP-REGISTRY-SYNC`, `docs/decisions/0015-mirror-the-official-mcp-registry.md`), the trust checks (`MCP-TRUST-CHECKS`, `docs/decisions/0016-trust-tiers-for-mcp-listings.md`) and their display (`MCP-TRUST-DISPLAY`, `docs/decisions/0017-show-trust-tiers.md`) are merged (pull request 336, `6509832`) and deployed. The site looks the same, because `MCP_TRUST_LAYER` and `MCP_STRICT_OFFICIAL` are off. On the server the registry copy is complete (112,249 servers, 0 failed) and the first checks ran. The tiers now need 14 and 30 days of checks (pull request 340, deployed). The first full run made 4,900 checks with 0 faults: 42 `business_ready`, 367 `production_verified`, 8,400 `community_active`, 4,751 `unverified`, 2,080 `caution`. A nightly job for both is deployed (pull request 346) and first runs on 29 December. `scripts/mcp-trust.sh` (pull request 347) turns the tiers on and off, and relies on that job (`docs/MCP_TRUST_ROLLOUT.md`). The first night ended without problems. A package without a hosted server can be `community_active` at most (pull request 348 for `business_ready`; `fix/production-verified-hosted` for `production_verified`, waits for review). Next, after the owner's approval: deploy that, and look at the numbers around 7 January 2027 before turning on both flags.

## Submit flow test

29 Dec 2026: built on `feat/submit-flow-ab` (`SUBMIT-FLOW-TEST`, `docs/decisions/0024-submit-flow-test.md`), not merged or deployed. The test is off. The owner approved the policy texts and they are on the branch. Next, each after the owner's approval: merge and deploy (this also publishes the texts), try a website scan on the server, switch it on at `/admin/submit-test`, then look every week for at least six weeks.

## Server page

29 Dec 2026: part 1 (`SERVER-PAGE-BUGS`) and the repaired tool lists of 71 listings (`MCP-TOOL-LIST-REPAIR`, `MCP-TOOL-LIST-REPAIR-SERVER`, pull request 359) are merged and deployed; the live pages match the approved lists. Part 2, the new layout (`SERVER-PAGE-LAYOUT`, `docs/server-page/new-layout.md`), is merged and deployed too (pull request 360, `b81a179c`); 114 live pages were checked without problems. The owner chose to go live before the old page had 7 days of click counts, so there is less than a day of numbers to compare with.

30 Dec 2026: the server addresses of 14 listings are corrected (`MCP-ADDRESS-REPAIR`, `docs/server-page/address-repair.md`), merged and deployed (pull request 363, `cf80bc4e`); all 14 live pages were checked without problems. CorpusIQ and Arcmira (`MCP-ADDRESS-REPAIR-CORPUSIQ`) are corrected, merged and deployed too (pull request 364, `a3559da1`); both live pages show the new address and the second CorpusIQ page redirects.

30 Dec 2026: the 448 listings whose Smithery hosting ended (`MCP-SMITHERY-LISTINGS`, `docs/server-page/smithery-changes.md`) are redirected, moved, given install steps or unlisted, merged and deployed (pull request 370, `c5d3a655`); all of their live pages were checked without problems. The last three, which waited for a test from our server, went live the same day (`06afb9b9`), and both addresses answer from the live site.

## Package advisories

1 Jan 2027: six packages with public security advisories are updated (`PACKAGE-ADVISORIES-JAN`), merged and deployed (pull request 382, `b06fec28`). The site was down for about two minutes, because the deploy installs packages. The deploy's second install try, which could never start, is repaired, merged and deployed too (pull request 383, `8be73d3e`).

## Memory restarts

30 Dec 2026: the live app restarted six times because it passed its limit of 800 MB, during bursts of page views and in normal use. The limit is now 1000 MB, and probe samples are saved at most once a minute instead of on every page view (`MEMORY-RESTARTS`). Merged and deployed at 13:10 UTC (pull request 375, `a8fcc08c`); the pages checked afterwards answer normally. Confirmed on 1 Jan 2027: two days of normal traffic without a memory restart; the four restarts since then were deploys.

## Current branch

- Phase 5A branch: `cursor/phase-5a-intelligence-34b4`
- Base: `origin/main` at `3e389a6`, which already contains the merged assessment stack
- The 19 Dec handoff still named `cursor/intelligence-experiment-aee2`. That branch was later merged to `main`.

## Last verified environment

Local Linux, Node v22.24.0, 19 Dec 2026.

- `bash scripts/verify-native.sh` exited 0.
- `node scripts/verify-assessment-harness.js` exited 0.
- `node scripts/verify-assessment-release.js` exited 1.
- `scripts/run-live-assessment.js` exited 2 when live model settings were unset. No model call was made.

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

All of these reports are rejected internal QA. `independent` is false.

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

## Still not done

- Independent human review of the pilot claims.
- Unrestricted catalog backfill.
- A publishable Harbor report, and later Northline Goods and Fieldnote assessments.

## Decisions

- `docs/decisions/0001-keep-the-stack.md` through `docs/decisions/0012-premium-model-pipeline.md`
- Assessment prices in the spec are hypotheses. One-time fees are not MRR.
- The golden Harbor pack is a quality reference. The generator must not import it.

## Risks and blockers

- `GATE-01` stays blocked for a real Stripe secret, a customer sample, and production sign-off.
- QuickBooks Online documentation retrieval is intermittent. Native capability and price stay unknown until an official page is retrieved.
- `npm run lint:js` is broken and is not a gate.
- Branch protection on `main` is an owner setting.
- Human review is required. Independent review was unavailable.

## Next task

Owner review of `docs/assessment/PHASE_5A_RESULTS.md`. Do not deploy. Do not set `LIVE_BILLING`. Do not start an unrestricted backfill.

## Checks

`npm test` runs `scripts/verify.sh`, which runs `scripts/verify-native.sh`.
