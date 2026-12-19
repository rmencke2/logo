# Phase 6 independent code review

- Date: 19 Dec 2026, 14:19–14:40 Europe/Rome
- Reviewer: independent agent. This reviewer did not author the Phase 6 changes.
- Repository: `/agent/repos/logo`
- Branch: `cursor/phase-6-assessment-intelligence-34b4`
- Base: `cursor/phase-5c-adaptive-intelligence-34b4` at `8d1479d`
- Reviewed tree: `523b4da` (`Wire assessment generation to stored intelligence and record rejected Phase 6 reports.`)
- Scope note: the task asked for the uncommitted Phase 6 diff against that base. At review start the working tree held those uncommitted changes on `8d1479d`. During the review the same tree was committed as `523b4da`. The review covers that tree versus `8d1479d`. `node_modules` was ignored.
- Product files were not modified for this review. No commit, push, assessment regeneration, deploy, or billing change was made. Verification rewrote `docs/assessments/internal-qa/harbor-mock.*`; those three files were restored.
- Verdict: **reject**
- Independent acceptance claimed: **false**
- Owner acceptance claimed: **false**
- 85/100 gate: unchanged. No generated report reached it.

## Verdict

Reject. Assessment generation now reads stored intelligence, matches capabilities, discovers products beyond the 10-product deep cohort, reuses fresh stack records, and keeps labor math in `finance.js`. Tenant isolation, entitlements, public URL/MCP contracts, and `LIVE_BILLING` stayed in place. Rejected reports stayed unreleased.

The code still fails the Phase 6 integration bar in four places that the measured reports demonstrate:

1. Canonical recommendations still tell the customer to configure current software, or store path `mcp_agent`, while mandatory capabilities remain unverified.
2. Unrelated fetched pages are stored and rendered as verified capabilities.
3. The measured Northline report still presents unconfirmed workflows as customer facts. A later taxonomy and markdown label change was not applied to a scored report.
4. The new tests do not actually check payment-independent matching, reuse, enrichment, or recommendation-path constraints.

The 85/100 gate is unchanged. Latest scores are Harbor 66, Northline 65 with a critical finding, and Fieldnote 68. `node scripts/verify-assessment-release.js` exited 1. Independent acceptance cannot be claimed.

## Required fixes

1. Make `applyMatchConstraints()` change the canonical path and customer `next_action` when mandatory capability gaps remain. Today it only appends an unresolved note. Harbor supplier bills still say “configure the current software” while `extract_document_data` and `create_unpaid_supplier_bill` are gaps. Northline order status does the same for `retrieve_orders`. Confidence stays `agreed`.
2. Keep `mcp_agent` out of the stored path when the comparison stance is `not_selected` and the customer sentence says not to start with an agent connection. Fieldnote sales notes, support drafts, and the HubSpot-note pilot still store `path: "mcp_agent"` while the HTML says not to start with an agent connection.
3. Stop treating unrelated fetched pages as verified capability evidence. `pageStatus()` marks any non-thin page `fetched_page`, and `reconcileRecommendation()` copies those pages into `verified_capabilities`. The measured Harbor recommendations list `invoice-generator.com`, `win-rar.com`, `cnn.com`, and `search.yahoo.com`. Filter on host and required-capability text before a page can support a recommendation or appear as a verified capability.
4. Keep discovered workflows labeled as hypotheses in the customer report, and do not score a report that still states them as facts. Current `composeMarkdown()` and taxonomy text now label Harbor/Northline discovered work as unconfirmed. The measured Northline HTML still prints “Staff write similar status emails from the books.” and “The company already sends marketing mail.”
5. Replace the tautological checks in `scripts/test-assessment-intelligence.js`. The payment check re-reads the same candidate recommendation. The reuse check only asserts that `reused_slugs` is an array. One discovery assertion is `discovered.length >= 1 || outside_deep_cohort.length >= 0`, which is always true. Add tests that fail if payment changes a match, if a fresh depth-3 stack record is re-extracted, if `applyMatchConstraints()` leaves `configure_existing` in place with open gaps, or if `mcp_agent` remains the stored path while the next action rejects that path.
6. Stop writing generic on-demand claims as `documentation_supported`. Receipt Extraction v1 stores 12 such claims whose text is “Documentation mentions extract document data.” Those claims were added after the 166-claim independent review. The live store now has 204 latest documentation-supported claims. The availability guard correctly keeps Receipt Extraction out of public use; the verification status is still too strong.

## Focus answers

### Does assessment generation actually use stored intelligence, capability matching, discovery beyond the 10-product cohort, reuse, and deterministic finance?

Yes for the pipeline wiring. Incomplete for recommendation constraints.

- `runPremiumAssessment()` builds an intelligence packet, calls `enrichAssessmentIntelligence()`, looks up stored pages for stack plus discovered slugs, then applies match constraints after canonical reconciliation.
- Harbor matching keeps `extract_document_data` as a gap and reports `no_supported_candidate: true`.
- Harbor discovery returned Receipt Extraction and Receiptor MCP, both outside `DEEP_COHORT`.
- Latest measured enrichment reused QuickBooks, Gmail, and Google Drive for Harbor; Shopify, Klaviyo, and Gmail for Northline; HubSpot, Stripe, and Intercom for Fieldnote.
- `services/assessmentEngine/finance.js` is unchanged versus `8d1479d`. Harbor weekly labor remains `$270`. Cash savings stay unset. Unknown prices stay unknown.
- Match sort uses recommendation state, existing stack, then slug. It does not use payment, listing rank, or enrichment depth.
- `applyMatchConstraints()` does not change path or `next_action`. The reports therefore still recommend configuring current software after matching found no supported candidate.

### Are tenant isolation, entitlements, and public URL/MCP contracts preserved?

Yes, on the evidence available to this review.

- `server.js`, commercial assessment routes, billing routes, MCP contract files, and `finance.js` are unchanged versus `8d1479d`.
- `node scripts/test-commercial-assessment.js` printed `commercial assessment ok`, including the existing 403/404 tenant checks.
- `node scripts/test-mcp-tool-contract.js` printed `mcp tool contract ok`.
- `COMMERCIAL_ASSESSMENTS` and `LIVE_BILLING` were unset in this environment.

### Are fabricated facts, payment-based ranking, or live billing introduced?

- Live billing was not introduced. No billing files changed. `LIVE_BILLING` stayed off.
- Payment-based ranking was not introduced in the matcher. Discovery records `sponsored: false`. The new payment test does not prove this.
- Fabricated or unconfirmed customer facts remain in the measured reports. Northline still states the books-email and marketing-mail lines as opportunity copy. Harbor still prints the books-email line. Current code labels those discovered items as hypotheses, but the scored artifacts were not regenerated.
- New store claims for Receipt Extraction are generic phrase matches stored as `documentation_supported`. That is not a customer-facing invented price, and it is still an over-strong verification write.

### Do tests cover the new intelligence integration, workflow roles, and recommendation filters?

Partly.

- `scripts/verify-native.sh` now runs `scripts/test-assessment-intelligence.js`. That file checks Harbor mandatory capabilities, discovery beyond the deep cohort, unpaid-bill claim `9a55e776654d7e67` remaining `unverified`, opportunity-brief markdown, and the public-use warning.
- `scripts/test-workflow-semantics.js` now accepts a `process` role alias and a recorded-exception label.
- `scripts/test-recommendation-consistency.js` now rejects a Shopify legal order-issue page and checks the engineering staffing sentence for `mcp_agent`.
- Missing coverage: real payment-independence, `enrichAssessmentIntelligence()` reuse versus re-extract, `applyMatchConstraints()` path enforcement, `mcp_agent` path consistency, unrelated-host verified capabilities, and tenant/entitlement cases specific to the new packet. Existing commercial and MCP tests still cover the older contracts.

### Are rejected assessments kept unreleased?

Yes.

- Latest Harbor, Northline, and Fieldnote summaries have `publishable: false`.
- Latest JSON reports have `generation_state: "rejected"`, `customer_deliverable: false`, and `run.outcome: "rejected"`.
- Latest HTML banners say: “Internal QA. This live model output was rejected by the quality harness. Not publishable.”
- Artifacts live under `docs/assessments/internal-qa/live/phase-6/`.
- `node scripts/verify-assessment-release.js` exited 1 with `not_publishable` and `independent_review_missing`.

### Any security issue in research fetching, store writes, or report rendering?

No new SSRF, secret-leak, or HTML-injection defect was found in the Phase 6 fetch, store, or render path. Two integrity issues remain.

- Live page fetch still calls `assertSafePublicUrl()`. This review reproduced `https://127.0.0.1/docs` → `Private IP addresses are not allowed`.
- On-demand enrichment still uses `assertEnrichmentUrl()` / `fetchDocumentation()`. Store writes still go through `persistRecord()` claim checks and the existing lock.
- Premium HTML still escapes markdown lines with `escapeHtml()`. The list-wrapper change does not insert unescaped report text.
- `data/assessment-research-cache.json` was searched for key/token patterns. No secret values were found.
- Integrity issues: unrelated pages can still be fetched and stored as verified capabilities; on-demand extraction can persist generic `documentation_supported` claims; `googledrive` was stored as a second Drive identity beside `google-drive`.

## What worked

- Intelligence packet fields are real inputs to synthesis, roadmap, and report-author prompts, and to customer opportunity briefs.
- Discovery looks past the deep cohort and ignores sponsorship as a suitability flag.
- Fresh depth-3 stack records were reused in the measured run.
- Receipt Extraction is marked not available for public use and is not selected.
- QuickBooks unpaid-bill claim `9a55e776654d7e67` remains `unverified` after the earlier downgrade.
- Finance remains deterministic. Harbor `$270` weekly labor and `$5,616` base annual capacity match the profile.
- Workflow prompts now require exact roles. The validator aliases `process`/`step`/`task` to `action` and can relabel a stop-like action as `exception`. That is a compatibility repair. It is not a substitute for the recommendation-path fixes above.
- `bash scripts/verify-native.sh` exited 0 and printed `verify-native ok`.
- Store SHA-256 stayed `7ab0af8e4f5bdf40a62318fcbb49a5e52bc7ea6fdb9e1e5f0a2ec4e626ae988c` during this review.

## Scores and release gate

| Report | Score | Publishable | Critical finding |
|---|---:|---|---|
| Harbor Ledger | 66 | false | model evaluation recorded none; commercial review still found configure-current-software, unrelated sources, and unconfirmed work |
| Northline Goods | 65 | false | unconfirmed email and marketing work presented as customer facts |
| Fieldnote | 68 | false | model evaluation recorded none; stored `mcp_agent` path contradicts the customer next action |

`interpretEvaluation()` still fails any total below 85. Rubric weights are unchanged.

## Independent acceptance

Independent acceptance cannot be claimed.

This review is independent of the Phase 6 author. The code gate is not met: required fixes remain, no generated report reached 85/100, and `verify-assessment-release.js` still exits 1. Human review is required. Owner acceptance is not claimed. The earlier 166-claim documentation-supported review is not acceptance of Phase 6, and the store now holds additional documentation-supported claims that review did not cover.

## Commands run

```bash
git diff 8d1479d..HEAD --stat -- ':!node_modules'
node scripts/test-assessment-intelligence.js
node scripts/test-workflow-semantics.js
node scripts/test-recommendation-consistency.js
node scripts/test-intelligence-adaptive.js
node scripts/test-commercial-assessment.js
node scripts/test-mcp-tool-contract.js
node scripts/verify-assessment-release.js   # exit 1
bash scripts/verify-native.sh               # exit 0
node scripts/verify-assessment-harness.js   # exit 0
```

Logs: `/tmp/phase6-code-review/targeted-tests.log`, `/tmp/phase6-code-review/verify-native.log`, `/tmp/phase6-code-review/verify-assessment-harness.log`.
