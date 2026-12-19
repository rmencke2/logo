# Phase 6R defect resolutions

Date: 19 Dec 2026, Europe/Rome. Status: repairs landed for independent re-review. Independent acceptance is not claimed.

The first Phase 6R code review rejected commit `238688c`. Later reviews rejected `87589d6`, `e889ac4`, and `a90479c`. These repairs address those rejections and the original Phase 6 blocking findings. Safeguards were not weakened. The 85/100 gate is unchanged.

## Blocking findings

1. Unverified mandatory capabilities no longer leave path `configure_existing`. `applyMatchConstraints()` stores `conditional_verify`, or a conditional specialist pilot when an official named-product page supports a required capability. The customer action names the unresolved capabilities and says to verify them on an official page. A missing intelligence row still applies those constraints from the design's mandatory capabilities. Premium generation re-applies those constraints after advisory review.
2. Verified capabilities and specialist selection require an official host for the named product or the retained stack. A registrable label that merely contains a product token is not enough. Pages on `files.example-archive.test`, `invoicetools.example`, `quickbooks-tips.example`, `receipt-tips.example`, and `zapier-tips.example` stay out. Official AutoEntry, Dext, and Spark pages remain eligible when those products are named.
3. Discovered opportunities are labeled as hypotheses in the opportunity record, the markdown report, and the rendered commercial-figures table. Every occurrence of a discovered title must sit near a hypothesis label. Opportunity briefs do not print the hypothesis prefix twice.
4. Canonical next actions are written into the report. A gapped opportunity cannot keep “configure the current software” in its stored action or in the matching customer-action line. An opportunity with no product-capability gap may still keep current software. Premium generation tests fail if Harbor supplier bills store `configure_existing` or print that configure sentence.
5. Generic claims of the form “Documentation mentions …” or “Documentation describes …” stay `unverified`. Matching no longer treats those stored claims as capability support. Receipt Extraction remains visible as a discovered candidate and is labeled not available for public use.

## Regression tests

`scripts/test-assessment-intelligence.js` now fails if:

- an open Harbor gap leaves path `configure_existing`
- a WinRAR page, a QuickBooks sales-invoice overview, an unnamed archive page, an `invoicetools.example` page, a `quickbooks-tips.example` page, a `receipt-tips.example` page, or a `zapier-tips.example` page becomes a verified capability or a selected specialist
- a Dext page is treated as QuickBooks evidence only because the title mentions QuickBooks
- frozen AutoEntry pages do not produce a conditional AutoEntry pilot while mandatory gaps remain
- a discovered title appears without a nearby hypothesis label, including a later unlabeled repeat
- `deterministicDeepClaims()` writes a generic “Documentation describes …” claim as `documentation_supported`
- Receipt Extraction generic claims still count as `extract_document_data` support
- advisory withdrawal leaves a gapped Harbor opportunity on `configure_existing` after match constraints are reapplied

`scripts/test-assessment-premium.js` now fails if Harbor mock generation stores supplier-bills path `configure_existing`, drops the `extract_document_data` gap, prints “configure the current software” for supplier bills, leaves a discovered title unlabeled in the rendered HTML, or if the post-advisory `applyMatchConstraints()` call is removed.

## What this does not claim

These repairs do not make a generated assessment commercially approved. Live Harbor experiments and independent commercial review remain separate. No assessment is released.
