# Phase 5C local-first intelligence architecture

Date: 19 Dec 2026, Europe/Rome.

## Depth levels

| Level | Name | Typical source |
|---|---|---|
| 1 | Basic discovery metadata | Catalog identity, URLs, protocol |
| 2 | Standard structured intelligence | Deterministic enrichment |
| 3 | Deep commercial, technical, and implementation intelligence | Documentation discovery plus validated extraction |
| 4 | Deep intelligence with independent or functional verification | Level 3 plus independent review or a functional test |

Depth is not verification. A Level 3 record can still contain unverified or unknown claims. Level 4 is not claimed for the Phase 5B repair set.

## Processing classes

Deterministic local: URL safety, retrieval, HTML parsing, sitemap and `llms.txt` discovery, tool schema extraction, excerpt validation, fingerprints, deduplication, persist, finance.

Local semantic search: TF-IDF plus hashed embeddings over stored page text. No hosted model.

Optional local model: interface exists and defaults off. No runtime is installed.

Hosted LLM: `gpt-6.2-sol` structured extraction, only after local methods leave required capabilities unknown, and only when spend is explicitly allowed.

## On-demand path

1. Check stored intelligence.
2. Evaluate freshness. Commercial claims expire sooner than technical claims.
3. Compare required capabilities with documentation-supported claims.
4. Retrieve only if needed.
5. Extract locally first, then hosted only if authorized.
6. Persist a reusable version.
7. Return ready, conditional, or pending.

Listing views return cached or basic metadata and never start hosted enrichment. An omitted request reason is treated as catalog browse, not as billable research. Concurrent requests for the same product share one job. Timeouts return pending or conditional results. Stored depth is the depth actually produced, not the depth requested. Assessment lookup keeps the Phase 5A gap contract by default. Callers that want missing mandatory capabilities to trigger more research pass `adaptiveGaps: true`.

## Refresh

Page content hashes detect change. Claims whose excerpts remain in the new pages are reused. Changed pages can be reprocessed without discarding unrelated verified claims. Historical versions stay in the JSON store.

## Budgets

Default ceilings: $0.50 per job, $0.50 per product, $1.50 per assessment, $5 aggregate. These are list-price controls, not invoices.
