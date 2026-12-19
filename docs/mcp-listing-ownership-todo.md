# TODO — verify MCP listing ownership

`claimed_by` is stored as a nullable SQLite column on `mcp_listing_safety`. This slice does not verify ownership.

Planned later, not built here:

1. Ask the claimant to publish a `/.well-known/influzer-mcp.json` file on the server's domain.
2. Fetch that file with the same SSRF pin, timeout, and size cap as `submit_mcp_server`.
3. Require a matching listing slug or endpoint URL and a one-time token issued by Influzer.
4. Set `claimed_by` only after that proof succeeds. A claim must not change organic ranking or publish raw listing text.

Until then, treat `claimed_by` as unused metadata.
