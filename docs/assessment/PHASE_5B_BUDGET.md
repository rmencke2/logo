# Phase 5B pilot budget

Date: 19 Dec 2026, Europe/Rome. This budget was set before any Phase 5B model call.

## Sample

Ten published catalog products from the Phase 5A pilot: QuickBooks, Xero, Shopify, Klaviyo, Gmail, Google Drive, HubSpot, Stripe, Intercom, and Zapier. The sample covers accounting, e-commerce, professional services, communication, and automation. Xero and Zapier are included because Phase 5A retrieval was weak.

## Limits

| Limit | Value |
|---|---|
| Products | 10 |
| Pages per product | 8 |
| Retrieval time per product | 90 seconds |
| Redirects | 4, still rejecting sign-in |
| Model | `gpt-6.2-sol` |
| Model calls per product | 2 |
| Cost ceiling per product | $0.50 |
| Total model-spend ceiling | $5.00 |

The $5 ceiling is a list-price bound using $2 input and $10 output per million tokens. It is not an invoice. Retrieval stays HTTPS-only, reuses SSRF checks, and does not bypass authentication, paywalls, or rate limits.

## Expected spend

A typical extraction call is estimated at about 12,000 input tokens and 2,500 output tokens, or about $0.05 on `gpt-6.2-sol`. Ten products with one retry each stay under $1.50 if pages stay within the token budget. The $5 ceiling leaves room for longer documentation without authorizing a catalog run.

## Out of scope

No unrestricted backfill. No full Harbor, Northline, or Fieldnote assessment regeneration. No production deploy. No live billing.
