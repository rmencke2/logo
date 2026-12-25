# 0013 — Blueprints are delivered automatically, without a person

Date: 25 Dec 2026 (Europe/Rome). Status: accepted by the owner. Off until `BUSINESS_BLUEPRINT_AUTO=1` is set on the server.

## Why

The owner's decision: people buy the Blueprint to save time, so they should not wait for a person, and the owner should not be the bottleneck. This replaces "the founder reviews every Blueprint" for orders sold after the switch is on.

## Decision

- After a verified payment: engine draft, AI draft, a second AI check that corrects lines, then the code checks. Only a draft with nothing left to fix is published on the order page and emailed as PDF and toolkit.
- A draft that fails is written again, up to five times over about 45 minutes. After that the customer's page says it is taking longer, and the owner gets one alert, and can start up to three more tries. Refunds stay manual.
- Every page says that AI wrote it and that no person reviewed it: the offer, checkout, privacy page, terms, cover email and the document itself.
- An order sold while the page promised a personal review keeps that review. The notice stored with the order (`ai_notice`) decides.
- Places no longer limit sales. If as many paid orders as there are places have waited over an hour, new orders stop.

## What is lost

- Nobody catches advice that is well written but wrong. The checks cover prices, percentages, links, invented hours and tools, missing tasks and leftover notes. The second AI call also looks for anything on the customer's "never" list, wrong calculations and unsupported claims, but it can miss them.
- No product is looked up. The document tells the customer to check products, prices and data handling.

## Not changed

- `scripts/verify-assessment-release.js` still refuses a premium release. That gate belongs to the premium assessment, not to this offer. The Blueprint is not presented as a premium or human-reviewed report.
- Stored versions of an automatic Blueprint have the provenance `founder`, because the table allows only two values. The author, `Influzer automatic delivery`, tells them apart.

## Rollback

Remove `BUSINESS_BLUEPRINT_AUTO` and restart. The pages promise a personal review again. Automatic orders not yet delivered wait on `/admin/assessments`, the owner gets one alert for each, and their customers see that it is taking longer.
