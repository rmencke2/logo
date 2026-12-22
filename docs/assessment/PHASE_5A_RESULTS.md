# Phase 5A results — intelligence foundation

Date: 19 Dec 2026, Europe/Rome. Status: implemented for owner review. Not marked done. Human review is required. Independent review was unavailable.

This phase did not generate a new Harbor, Northline, or Fieldnote report. It did not deploy, enable billing, or start a catalog-wide backfill.

## What was built

- Versioned JSON intelligence store: `data/intelligence/store.json`
- Deterministic enrichment pipeline: `services/intelligence/`
- Submission enqueue that cannot fail a saved submission
- Business library for accounting, e-commerce, and professional services
- Six implementation patterns with human approval retained
- Capability-first matching for the three synthetic profiles
- Assessment live research reads stored intelligence before external search

## Pilot measurements

Population: 25 published catalog rows. Command: `node scripts/run-intelligence-pilot.js`.

| Measure | Result |
|---|---|
| Listings enriched | 25/25 |
| Documentation retrieval success | 21/25 (84%) |
| Documentation-supported claims | 29 |
| Vendor-declared claims | 136 |
| Pricing claims | 1 |
| Model cost | $0 |
| Wall time | 23,674 ms |
| Extraction | deterministic, no model call |

Retrieval failures: Salesforce 403, NetSuite 403, Zapier redirect loop, cassette had no URL. Xero official docs were empty; GitHub README pages were retrieved and did not yield the tightened capability phrases.

The one price is Intercom `$19 Per Seat/Mo` from `https://www.intercom.com/`. Geography, plan name, tax, and contract status stay unknown.

## Reviewed accuracy

`data/intelligence/manual-review.json` reviews all 29 documentation-supported claims against stored excerpts. Author review: 29/29 excerpts support the stored claim text. One Gmail claim treats draft-without-send as an approval signal. That is limited evidence, not a posting approval. This review is not independent. The 95% independent-accuracy target is **not claimed**.

No capability or price was filled in from the golden Harbor pack.

## Matching demonstration

`node scripts/run-capability-matching.js` wrote matrices for Harbor Ledger, Northline Goods, and Fieldnote. No candidate received a supported recommendation for a mandatory capability that lacked documentation support.

Observed outcomes:

- Harbor supplier bills: QuickBooks has documentation for `create_bill`. Document extraction and posting approval stay unknown. The candidate stays conditional. Gmail draft-without-send does not create a supplier bill.
- Harbor filing: Drive listing tools stay vendor-declared, so the match is conditional.
- Northline order status: Shopify `get_order` stays vendor-declared unless documentation names it. The match stays conditional. Manual process remains available.
- Fieldnote support drafts: Intercom conversation listing stays vendor-declared. Price applicability is unknown.

Unknown, unsupported, and conditional are stored separately. MCP was not preferred over the current stack or the manual process.

## Acceptance deviations

- Live submission inbox was unavailable. The sample is published catalog rows.
- Independent 95% extraction accuracy is not established.
- Pricing completeness is low: 1 published price in 25 listings.
- WebMCP pages were retrieved, but the tightened extractor stored no documentation-supported business capabilities for those four sites.
- Xero capabilities remain vendor-declared.
- Assessment lookup runs on the live research path. The default offline assessment path is unchanged.
- Human review is still required.

## Safety

Enrichment fetches HTTPS only, reuses SSRF checks, rejects sign-in redirects, and does not execute MCP tools. Submission credentials and emails are not copied into the intelligence queue.

## Commands

```bash
node scripts/audit-catalog-intelligence.js
node scripts/test-intelligence-foundation.js
node scripts/run-intelligence-pilot.js
node scripts/run-capability-matching.js
bash scripts/verify-native.sh
```

## Recommended next step

Owner review of the 25 records, the claim review, and the three matrices. Do not start an unrestricted backfill, production rollout, or a new full assessment generation until that review is accepted.
