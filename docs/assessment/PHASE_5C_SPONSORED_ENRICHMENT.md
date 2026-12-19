# Sponsored enrichment and paid research design

Date: 19 Dec 2026, Europe/Rome. Status: designed and feature-flagged. Live billing is off. `SPONSORED_ENRICHMENT` defaults off.

## Request types

| Type | Paid | Deliverable |
|---|---|---|
| `vendor_submission_standard` | No | Level 2 deterministic enrichment of a valid submission |
| `vendor_funded_deep` | Yes, later | Level 3 documentation research with evidence and unknowns |
| `customer_requested_research` | Yes, later | On-demand research for named capabilities |
| `vendor_refresh_recurring` | Yes, later | Scheduled documentation refresh for one product |
| `vendor_intelligence_dashboard` | Yes, later | Read-only stored intelligence, gaps, and refresh status |

Internal entitlements live in `services/intelligence/sponsored.js`. They are not sold in this phase.

## What payment never buys

- A positive recommendation
- Higher organic ranking
- Verified status
- Fabricated capabilities or prices
- Inclusion in a business assessment

Organic ranking never depends on payment. Non-paying products remain eligible for organic recommendations. Sponsorship weight in the priority policy is 0.

## Incomplete research

If documentation cannot be retrieved, or a claim cannot be evidenced, the deliverable reports unknowns and a pending or conditional result. It does not invent a recommendation.

## Refund or remediation

If a later paid research job cannot produce the purchased evidence pack, remediate with a retry or refund under an owner-approved billing policy. This phase does not charge, refund, or open checkout.

## Disclosure

Paid research, if later enabled, must say that payment does not buy a recommendation, ranking, verified status, or assessment inclusion.

## Flags

- `SPONSORED_ENRICHMENT` default off
- `LIVE_BILLING` default off
- A Stripe key on its own does not enable either flag
