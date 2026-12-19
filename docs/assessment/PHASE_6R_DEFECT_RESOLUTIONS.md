# Phase 6R defect resolutions

Date: 19 Dec 2026, Europe/Rome. Status: repairs landed for independent re-review. Independent acceptance is not claimed.

The first Phase 6R code review rejected commit `238688c`. These repairs address that rejection and the original Phase 6 blocking findings. Safeguards were not weakened. The 85/100 gate is unchanged.

## Blocking findings

1. Unverified mandatory capabilities no longer leave path `configure_existing`. `applyMatchConstraints()` stores `conditional_verify`, or a conditional specialist pilot when an official non-stack page supports a required capability. The customer action names the unresolved capabilities and says to verify them on an official page.
2. Verified capabilities require a usable official page, a host or product match, workflow text, and required-capability text. Unrelated hosts stay out. A specialist page that only mentions QuickBooks is not treated as QuickBooks evidence.
3. Discovered opportunities are labeled as hypotheses in the opportunity record and in the report. The quality gate fails a discovered title that is not near a hypothesis label, and it fails the old books-email and marketing-mail fact sentences.
4. Canonical next actions are written into the report. A gapped opportunity cannot keep “configure the current software” in its stored action or in the matching customer-action line. An opportunity with no product-capability gap may still keep current software.
5. Generic deep-extraction claims of the form “Documentation describes …” are stored as `unverified`.

## Regression tests

`scripts/test-assessment-intelligence.js` now fails if:

- an open Harbor gap leaves path `configure_existing`
- a WinRAR page or a QuickBooks sales-invoice overview becomes a verified capability
- a Dext page is treated as QuickBooks evidence only because the title mentions QuickBooks
- frozen AutoEntry pages do not produce a conditional AutoEntry pilot while mandatory gaps remain
- a Northline marketing-mail configure sentence fails the gate even though that opportunity has no product-capability gap

## What this does not claim

These repairs do not make a generated assessment commercially approved. Live Harbor experiments and independent commercial review remain separate. No assessment is released.
