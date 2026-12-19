# Phase 6R defect resolutions

Date: 19 Dec 2026, Europe/Rome. Status: repairs landed for independent re-review. Independent acceptance is not claimed.

The first Phase 6R code review rejected commit `238688c`. The second review rejected commit `87589d6`. These repairs address both rejections and the original Phase 6 blocking findings. Safeguards were not weakened. The 85/100 gate is unchanged.

## Blocking findings

1. Unverified mandatory capabilities no longer leave path `configure_existing`. `applyMatchConstraints()` stores `conditional_verify`, or a conditional specialist pilot when an official non-stack page supports a required capability. The customer action names the unresolved capabilities and says to verify them on an official page. A missing intelligence row still applies those constraints from the design's mandatory capabilities.
2. Verified capabilities and specialist selection require an official page for the named product or the retained stack. A denylist is not enough. A page on `files.example-archive.test` is not a verified capability or a selected specialist, even if a proposal names `Files`. A specialist page that only mentions QuickBooks is not treated as QuickBooks evidence. Official AutoEntry and Dext pages remain eligible for a conditional pilot.
3. Discovered opportunities are labeled as hypotheses in the opportunity record and in the report. Opportunity briefs do not print the hypothesis prefix twice. The quality gate fails a discovered title that is not near a hypothesis label, and it fails the old books-email and marketing-mail fact sentences.
4. Canonical next actions are written into the report. A gapped opportunity cannot keep “configure the current software” in its stored action or in the matching customer-action line. An opportunity with no product-capability gap may still keep current software. Premium generation tests fail if Harbor supplier bills store `configure_existing` or print that configure sentence.
5. Generic claims of the form “Documentation mentions …” or “Documentation describes …” stay `unverified`. Matching no longer treats those stored claims as capability support. Receipt Extraction remains visible as a discovered candidate and is labeled not available for public use.

## Regression tests

`scripts/test-assessment-intelligence.js` now fails if:

- an open Harbor gap leaves path `configure_existing`
- a WinRAR page, a QuickBooks sales-invoice overview, or an unnamed `files.example-archive.test` page becomes a verified capability or a selected specialist
- a Dext page is treated as QuickBooks evidence only because the title mentions QuickBooks
- frozen AutoEntry pages do not produce a conditional AutoEntry pilot while mandatory gaps remain
- a Northline marketing-mail configure sentence fails the gate even though that opportunity has no product-capability gap
- a discovered title appears without a nearby hypothesis label
- `deterministicDeepClaims()` writes a generic “Documentation describes …” claim as `documentation_supported`
- Receipt Extraction generic claims still count as `extract_document_data` support

`scripts/test-assessment-premium.js` now fails if Harbor mock generation stores supplier-bills path `configure_existing`, drops the `extract_document_data` gap, or prints “configure the current software” for supplier bills.

## What this does not claim

These repairs do not make a generated assessment commercially approved. Live Harbor experiments and independent commercial review remain separate. No assessment is released.
