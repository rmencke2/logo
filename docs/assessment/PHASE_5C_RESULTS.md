# Phase 5C results — adaptive intelligence and enrichment economics

Date: 19 Dec 2026, Europe/Rome. Status: implemented for owner review. Not marked done. Human review is required.

This phase did not deploy, enable live billing, start a catalog-wide deep enrichment, or regenerate Harbor, Northline, or Fieldnote assessments.

An independent code review approved the adaptive implementation after earlier rejects. That approval is not owner acceptance. The remaining Phase 5B deep-claim set is still not independently accepted.

## Phase 5B re-review

An independent agent that did not write the extractor re-reviewed the repaired Phase 5B dataset.

| Measure | Result |
|---|---:|
| Documentation-supported claims checked | 186 |
| Excerpt present in the stored page | 186 |
| Excerpt supports the specific claim | 176 |
| Accuracy | 176/186 (94.6%) |
| Pricing claims checked | 31 |
| Pricing applicable | 28 |
| Previously downgraded claims confirmed | 15 |
| Incorrect downgrades | 0 |
| Verdict | reject |

Independent acceptance is **not claimed**. The stored round-2 record did not list the 16 earlier failure IDs, so downgrade confirmation used current unverified status and counts.

Gmail and Google Drive official approval excerpts do describe human-in-the-loop form elicitation.

After that review, the author downgraded the 10 flagged claims and one additional Klaviyo `$1` first-month promotional price. Documentation-supported claims are now 175. That later repair was not independently re-reviewed.

Full record: `data/intelligence/adaptive/phase-5b-repair-independent-review.json`.

## Local-first architecture

Retrieval, parsing, schema extraction, excerpt validation, fingerprints, deduplication, and finance stay deterministic. Local search uses TF-IDF and hashed embeddings. Hosted extraction remains available only for unresolved required capabilities when spend is explicitly allowed.

Hardware on this run: 4 CPUs, 15.6 GiB RAM, no GPU, no cached local model. Local open-weight extraction was not benchmarked as a replacement. The hosted model was not replaced.

See `docs/assessment/PHASE_5C_ARCHITECTURE.md` and `docs/decisions/0015-adaptive-intelligence-local-first.md`.

## Depth, on-demand enrichment, refresh, and budgets

Depth levels 1–4 are implemented and kept separate from verification status. Stored depth is the depth actually produced. Listing views and omitted request reasons return cached or basic metadata and do not start billable work. Concurrent requests for the same product share one job. Timeouts return pending or conditional results and do not persist a late worker write. Incremental refresh reuses claims whose excerpts remain on the new pages. Default ceilings are $0.50 per job, $0.50 per product, $1.50 per assessment, and $5 aggregate. Per-product and per-assessment ceilings are enforced on the charge itself. Hosted extraction is skipped when remaining product, assessment, or aggregate budget cannot cover a job slot.

## Demand signals

Local `page_views` contained 0 rows. Listing-view demand was recorded as unavailable, not invented. Vendor submission files were absent. Assessment usage used the Harbor, Northline, and Fieldnote matching matrices. The business Top 100 supplied 97 catalog listings for the strategic segment. Long-tail listings stay at depth 2 until demand justifies more.

Sponsored priority weight is 0.

## Benchmark

Bounded cohort: the same 10 Phase 5B products. Stored pages were reused. No unrestricted catalog run.

| Strategy | Documentation-supported claims | Hosted model cost |
|---|---:|---:|
| A. Deep enrichment of every cohort product | 175 after the round-3 author downgrade | $0.7545 measured Phase 5B final pilot |
| B. Deterministic base on the same pages | 27 | $0 |
| C. Local-first deterministic plus local search | 41 | $0 in this benchmark; hosted analysis remains demand-driven |

Strategy A still has higher coverage because Phase 5B used hosted extraction. Strategies B and C are cheaper and leave more unknowns. They are not a quality replacement for hosted deep extraction. Local-first depth is 3 only when hosted extraction ran or a pricing, security, or API page produced a documentation-supported claim. Xero local-first depth is 2 with 0 documentation-supported claims.

Demonstrated on the cohort fixtures:

- Repeated QuickBooks request: second call was a cache hit
- Concurrent Xero requests shared one job
- Incremental QuickBooks refresh reused 46 claims after one page changed
- Missing documentation returned a conditional result with `create_unpaid_supplier_bill` unknown
- Listing view was not billed

No mandatory Harbor capability received a supported recommendation without documentation support.

## Cost projections

These projections use the measured Phase 5B final average of $0.0755 per deeply enriched product. They are not catalog runs.

| Products | Projected hosted model cost |
|---:|---:|
| 100 | $7.55 |
| 500 | $37.75 |
| 1,000 | $75.50 |
| 10,000 | $755 |

The repair-inclusive Phase 5B average remains $0.202 per product. Local-first processing can avoid hosted spend when stored evidence is already sufficient.

## Sponsored enrichment

Designed and feature-flagged. `SPONSORED_ENRICHMENT` and `LIVE_BILLING` stay off. Payment cannot buy ranking, verification, or assessment inclusion. See `docs/assessment/PHASE_5C_SPONSORED_ENRICHMENT.md`.

## Commands

```bash
node scripts/test-intelligence-adaptive.js
node scripts/benchmark-adaptive-intelligence.js
bash scripts/verify-native.sh
```

## Recommended next step

Owner review of the independent round-3 record, the remaining 175 documentation-supported claims, and the adaptive benchmark. Do not deploy, enable live billing, regenerate full assessments, or start an unrestricted backfill.
