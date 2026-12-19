# Phase 5B results — deep vendor and capability intelligence

Date: 19 Dec 2026, Europe/Rome. Status: implemented for owner review. Not marked done. Human review is required.

This phase did not generate a new Harbor, Northline, or Fieldnote report. It did not deploy, enable billing, or start a catalog-wide backfill.

## Phase 5A preserved

PR #258 remains the Phase 5A foundation: deterministic enrichment, versioned claims, submission enqueue, and capability matching. Phase 5B extends that store and pipeline. It does not replace catalog identity.

## Store measurement

The Phase 5A JSON store was not atomic, locked, or recoverable. Phase 5B added a file lock, temp-file rename, backup recovery, and content-hash idempotency. Measured synthetic writes: 100 records in 55 ms, 1,000 records in 2,292 ms. The live store after versioned deep records is 3.6 MB. SQLite migration is not justified. See `docs/decisions/0014-keep-json-intelligence-store.md`.

## Two-tier enrichment

- Tier 1 remains the fast deterministic path used by submissions.
- Tier 2 reuses Tier 1 identity and claims, discovers additional public documentation, and runs bounded model extraction.
- Retrieved pages are untrusted. A claim stays `documentation_supported` only when the excerpt is in the stored page and supports the claim.

## Pilot

Budget, set before model calls: 10 products, 8 pages, 90 seconds retrieval, `gpt-6.2-sol`, $5 ceiling. See `docs/assessment/PHASE_5B_BUDGET.md`.

Sample: QuickBooks, Xero, Shopify, Klaviyo, Gmail, Google Drive, HubSpot, Stripe, Intercom, Zapier.

Final pilot command: `node scripts/run-deep-pilot.js`.

| Measure | Phase 5A 25-listing pilot | Phase 5B 10-product deep pilot |
|---|---:|---:|
| Documentation retrieval | 21/25 | 10/10 |
| Documentation-supported claims | 29 | 186 after validation and review repair |
| Pricing claims with a named plan | 0 fully applicable | 31 documentation-supported plan prices |
| Model cost | $0 | $0.7545 final run; $2.0235 across repair runs |

The $2.0235 total is list-price usage, not an invoice. It stayed under the $5 ceiling.

Profiles: `data/intelligence/deep/profiles/`.

## Independent review

An independent agent that did not write the extractor reviewed the claims.

- Round 1: 124/187 accurate (66.3%), reject.
- Round 2 after fuller page storage and excerpt validation: 183/199 accurate (92.0%), reject. Remaining failures were excerpts that did not support the specific claim.

The author then downgraded those 16 claims and added official Gmail and Drive approval excerpts. That repair was not independently re-reviewed. Independent acceptance is **not claimed**. See `data/intelligence/deep/independent-review.json`.

## Matching comparison

`node scripts/compare-capability-matching.js` compared Phase 5A version-1 records with current deep records. No candidate received a supported recommendation for a mandatory capability that lacked documentation support.

Observed improvements:

- Harbor filing: Google Drive `read_files` is now documentation-supported. `list_files` remains unknown, so the candidate stays conditional.
- Harbor supplier bills: QuickBooks `create_bill` remains documented. Document extraction and posting approval stay unknown. Gmail and Drive now have official human-in-the-loop approval evidence, but they still cannot create supplier bills.
- Fieldnote sales notes: Intercom `search_contacts` is documentation-supported.
- Northline order status: Shopify `get_order` remains vendor-declared. The match stays conditional.

Klaviyo appears as a conditional candidate where Composer marketing says nothing goes live without human approval. That is not evidence that Klaviyo can perform the other mandatory steps.

## Commercial intelligence

Named plan prices were extracted where the excerpt included both the plan and the amount, including QuickBooks Simple Start, Essentials, Plus, and Advanced promotional prices, and Intercom Essential, Advanced, and Expert annual seat prices. `$1/mo` promotional fragments stay unverified. Shopify Basic, Grow, Advanced, and Plus amounts are on the retrieved pricing page; several remain unverified where the stored excerpt did not carry the plan name. Unknown applicability is preserved.

## Cost to enrich more products

Using the final pilot average of $0.0755 per product:

- 100 products: about $7.55
- 1,000 products: about $75.50
- 10,000 products: about $755

These are estimates only. No full-catalog run was started.

## Acceptance deviations

- Independent review did not accept the repaired claim set.
- Some catalog MCP tool names remain vendor-declared because retrieved docs use different operation names.
- Shopify order retrieval is still not documentation-supported as a named MCP tool.
- Human owner review is required.

## Commands

```bash
node scripts/test-intelligence-store.js
node scripts/test-intelligence-deep.js
node scripts/measure-intelligence-store.js
ASSESSMENT_MODEL_PROVIDER=openai ASSESSMENT_ALLOW_MODEL_SPEND=1 ASSESSMENT_MODEL_REASONING=gpt-6.2-sol node scripts/run-deep-pilot.js
node scripts/validate-deep-claims.js
node scripts/compare-capability-matching.js
bash scripts/verify-native.sh
```

## Recommended next step

Owner review of the ten profiles, the independent review record, and the matching comparison. Do not regenerate full assessments, deploy, or start an unrestricted backfill until that review is accepted.
