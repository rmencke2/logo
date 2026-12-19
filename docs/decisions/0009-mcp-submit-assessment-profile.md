# 0009 — Capture assessment profile on MCP submission

Date: 19 Dec 2026 (Europe/Rome). Status: accepted for the submit-profile slice.

## Context

The assessment tool needs documentation, the vendor or business, the use case, and pricing when a server is commercial. A GitHub repository can also supply observed stars, contributors, license, and last push. A live MCP server can supply protocol version, capabilities, and sanitised instructions from `initialize` and `tools/list`.

Submitted text stays untrusted. Prices must not be invented. Missing values stay unknown. Claimed prices are not pricing snapshots and do not become `pricing_status: known`.

## Decision

- `submit_mcp_server` and the web submit form accept docs URL, business URL, use case, a commercial flag, and claimed pricing.
- Pricing is stored as `claimed` when the submitter supplied it, otherwise `unknown`.
- GitHub facts are fetched from the public API and stored as observed. A failed lookup stays unknown. Stars on the approved listing prefer the observed GitHub count.
- The live probe stores server version, capability names, and sanitised instructions.
- Approval copies docs, website, use case, claimed pricing, and the observed GitHub profile onto the manual listing.
- Documentation URLs are stored for review and assessment evidence. They are not fetched during submission.
- No new third-party dependency.

## Consequences

Assessment seed can use the listing website and docs URL as claimed evidence, and the submitted use case as the use-case problem text. Organic ranking still does not depend on payment. A claimed price remains a claim until a pricing snapshot exists.
