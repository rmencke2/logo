# 0002 — Assessment billing is not the promote checkout

Date: 16 Dec 2026 (Europe/Rome). Status: accepted. Live billing is not enabled.

## Context

`mcpPromoteService.js` can create a Stripe Checkout session for labeled sponsored placement. The repo has no webhook handler. `users.subscription_tier` only changes logo rate limits. The spec’s prices ($499 assessment, $499/mo business, $299/mo vendor, $1,499/mo agency) are hypotheses.

## Decision

- Reuse Stripe as the billing provider because it is already the one integration in the repo.
- Use a different price id from `STRIPE_PROMOTE_PRICE_ID`.
- Implement signature verification, idempotency, and cancellation before any entitlement is granted.
- `COMMERCIAL_ASSESSMENTS` and `LIVE_BILLING` default off (`services/commercialFlags.js`). A Stripe secret does not turn live billing on.
- Sponsored placement keeps working and is not behind those flags.
- One-off assessment fees are not MRR.

## Blocker

Sandbox keys, price ids, and a webhook secret were not provided. `PAY-01` stays blocked until the owner puts them in a secret manager. Do not invent keys or commit them.

## Alternatives

- Manual invoices only. Allowed later as an audited admin grant, not as the default path the spec’s acceptance tests describe.
- Store cards. Rejected. Hosted checkout only.
