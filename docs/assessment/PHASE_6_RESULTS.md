# Phase 6 results — assessment intelligence and commercial validation

Date: 19 Dec 2026, Europe/Rome. Status: measured, not released. Human review is required.

Phase 6 stopped infrastructure expansion and tested whether the Phase 5 intelligence layer produces commercially useful assessments. No report reached the 85/100 gate. Rejected reports stay unreleased. Live billing stayed off. No catalog backfill, deploy, or profile edits.

## Readiness

Phase 5A, 5B, and 5C remain open pull requests with successful Verify checks and no owner review decision:

| Phase | PR | Base | Verify |
|---|---|---|---|
| 5A | [#258](https://github.com/rmencke2/logo/pull/258) | `main` | success |
| 5B | [#259](https://github.com/rmencke2/logo/pull/259) | Phase 5A | success |
| 5C | [#260](https://github.com/rmencke2/logo/pull/260) | Phase 5B | success |

Owner acceptance of those phases is missing.

Independent re-review of the then-current 175 documentation-supported claims scored 167/175 and rejected the set. The author downgraded the eight failures. A later live refresh briefly restored unsupported QuickBooks claims; that refresh was superseded. After the Essentials claim was also downgraded, an independent reviewer checked the stable 166-claim set and approved it: 166/166 excerpts present and supportive, counts reconciled across store, deep exports, nested ledgers, and profiles. That claim-set approval is not owner acceptance and is not independent acceptance of Phase 5 or Phase 6.

Records: `docs/assessment/PHASE_5B_PHASE6_INDEPENDENT_REREVIEW.md`, `docs/assessment/PHASE_5B_STABLE_INDEPENDENT_REREVIEW.md`.

## What the pipeline now uses

The live assessment path builds an intelligence packet before model authorship. Each priority opportunity carries customer facts, required capabilities, a business-library process, an implementation pattern, capability match results, and discovered candidates. Matching ignores payment, listing rank, and enrichment depth. Human approval is treated as a process safeguard. Fresh depth-3 stack records are reused instead of re-extracted. Unavailable products stay out of mandatory-capability coverage.

This is more than appending intelligence records to an unchanged prompt. Canonical recommendations still receive match constraints, and the customer report includes opportunity briefs.

## Generation

Budget declared before generation: $3 per assessment, $9 for the run. Profiles were not modified. Order was Harbor Ledger, Northline Goods, Fieldnote.

Earlier attempts failed workflow validation or carried critical recommendation defects. Those attempts are retained under `docs/assessments/internal-qa/live/phase-6/attempt-*`. The measured set is the latest run in `docs/assessments/internal-qa/live/phase-6/`.

| Assessment | Previous comparable | New score | Cost | Latency | Release |
|---|---:|---:|---:|---:|---|
| Harbor Ledger | 77/100 fixture run B | 66 | $0.5954 | 306778 ms | rejected |
| Northline Goods | no previous live score | 65 | $0.4647 | 203784 ms | rejected, critical finding |
| Fieldnote | no previous live score | 68 | $0.6286 | 193310 ms | rejected |

Latest-run model cost: $1.6887. Phase 6 live model cost across attempts: $5.7239, under the $9 ceiling. Every measured report missed the three-minute latency target. Retrieval cost is not separately metered; research fetches were unbilled. Harbor research fetched 171 pages in 184817 ms, with 8000 ms of on-demand enrichment. Northline fetched 122 pages in 77688 ms, with 4134 ms of enrichment. Fieldnote fetched 204 pages in 58965 ms, with 6244 ms of enrichment.

### Harbor Ledger dimensions

business 12/15, commercial 8/15, financial 10/15, workflow 12/15, technology 7/10, roadmap 7/10, evidence 4/10, presentation 2/5, risk 4/5. The model evaluation recorded no critical finding. Failures: commercial, financial, evidence, presentation, total. An independent commercial review still found critical issues: configure-current-software while mandatory capabilities remain unverified, unrelated source pages, and unconfirmed email and filing work presented as established problems.

Reused QuickBooks, Gmail, and Google Drive. Researched Receipt Extraction, Receiptor MCP, Anjal, and Slack. Mandatory gaps remain `extract_document_data` and `create_unpaid_supplier_bill`. Receipt Extraction documents extraction and also says it is not available for public use. The report does not select it. QuickBooks unpaid-bill creation is unverified after the claim downgrade, so the report correctly keeps posting manual. The score did not beat the previous 77.

### Northline Goods dimensions

business 11/15, commercial 7/15, financial 12/15, workflow 13/15, technology 6/10, roadmap 6/10, evidence 4/10, presentation 2/5, risk 4/5. Critical finding: discovered client-email and marketing-mail hypotheses were presented as established customer facts. The profile confirms only the order-status workload. `retrieve_orders` remains unverified. A later code change labels discovered opportunities as hypotheses; that change was not regenerated into a new scored report.

Reused Shopify, Klaviyo, and Gmail. Researched a second Shopify listing, Anjal, and Ask AI. None was selected.

### Fieldnote dimensions

business 13/15, commercial 8/15, financial 12/15, workflow 11/15, technology 7/10, roadmap 6/10, evidence 5/10, presentation 2/5, risk 4/5. The model evaluation recorded no critical finding on the latest run. An earlier run contradicted the profile by saying the team has no engineer. The latest recommendation asks an owner to review scopes instead. The independent commercial review still found a path contradiction: customer-facing text says not to start with an agent connection, while recommendations JSON records `mcp_agent` for the confirmed workflows.

Reused HubSpot, Stripe, and Intercom. Researched Slack, GitHub, and Notion because those products are on the Fieldnote stack and were not in the deep cohort.

## Presentation inspection

The latest PDFs were rendered and inspected.

- Executive summaries state a first action and keep posting, sending, and refunds with a person.
- Opportunity briefs include the problem, suitability, gaps, steps, safeguards, unknown costs, pilot criteria, and a next action.
- Workflow diagrams are readable. Harbor’s exception boxes are visually detached from the approval path.
- Financial figures are deterministic capacity math, shown as lists rather than compact tables. Unknown prices stay unknown. Realizable cash savings are not established.
- Reports are 30 to 35 pages. Repeated recommendation sentences and evidence dumps make them longer than a buying decision needs.
- Pagination and headers work. The rejected-report banner is present.

## Commercial review

An independent reviewer, who did not generate the reports, judged each deliverable from a small-business-owner perspective. None is worth $49. The model scores were not treated as willingness to pay. Owner acceptance is not claimed.

| Report | Worth $49? |
|---|---|
| Harbor Ledger | No |
| Northline Goods | No |
| Fieldnote | No |

Each report names a plausible first workflow and keeps posting, sending, refunds, or payment data with a person. None selects a suitable product, prices a real option, or gives an implementation path beyond work the team already does by hand. Full record: `docs/assessment/PHASE_6_COMMERCIAL_REVIEW.md`.

## Independent code review

An independent reviewer checked commit `523b4da` against Phase 5C and rejected the change. Independent acceptance is not claimed. The pipeline wiring, reuse, discovery, deterministic finance, tenant checks, and unreleased rejected reports held. The required fixes match the measured report defects: recommendation paths still ignore open mandatory gaps, unrelated pages are stored as verified capabilities, the scored Northline report still states unconfirmed workflows as facts, the new intelligence tests are too weak, and on-demand extraction stored generic `documentation_supported` claims after the 166-claim review. Full record: `docs/assessment/PHASE_6_INDEPENDENT_CODE_REVIEW.md`.

## Decision

The intelligence architecture is now inside the assessment path, and reuse across the three profiles is demonstrated. It does not yet deliver sufficient commercial value for release. Scores are below 85, presentation is weak, several mandatory capabilities remain unverified, and Northline still has a critical fact/hypothesis failure in the measured report. A model score is not evidence that a buyer would pay $49.

No assessment qualifies for a real customer validation pilot.

Smallest next improvements, tied to demonstrated report defects:

1. Keep discovered workflows labeled as hypotheses in the customer report.
2. Shorten the report: one prioritized opportunity, a compact finance table, and less repeated recommendation text.
3. Do not treat a fetched page as workflow evidence unless its host and text describe the required capability. Unrelated hosts such as WinRAR, CNN, and Yahoo must not appear as verified sources.
4. Leave mandatory capability gaps visible until documentation supports them. Do not recommend configuring current software as if those gaps were closed.
5. Keep the customer-facing path consistent with the recommendations record. If an agent connection is unselected, do not store `mcp_agent` as the chosen path.

Do not start another infrastructure sprint for these defects. Do not release the rejected assessments.
