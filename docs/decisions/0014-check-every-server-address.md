# 0014 — Check every server address, and stop importing from Glama

Date: 26 Dec 2026 (Europe/Rome). Status: accepted by the owner.

## Context

The weekly refresh dropped `mcp_endpoint` when it saved the catalog, so the daily check had almost nothing to call. The run of 22 December called one server. The refresh also erased tools the check had found, because registries do not list tools.

Glama's API terms (section 15.6) forbid using its data to build a product that competes with its directory. No listing in the catalog came from Glama, but the refresh still asked for its data.

## Decision

- The refresh keeps each address, and keeps checked tools while the address is unchanged.
- The daily check recovers addresses for rows saved before this change, and calls every public HTTPS address: at most two calls at once per domain, and one retry before a server counts as down.
- "Unreachable" needs proof: no connection, 404 or 410, or a 5xx reply. Other replies are stored as `inconclusive` and shown as not checked.
- Redirects are followed one hop at a time, and each address must be public.
- If fewer than 10% of servers answer, the run saves nothing. That is a fault in the checker, not in thousands of servers.
- A first bulk check, or a result older than 14 days, is not reported as a change.
- Smithery is asked only about Smithery listings. It used to be asked for every row by slug, which could match another server.
- The Glama import is removed.
- The catalog and the probe history are written with one server per line to limit file size.

A successful check means the server answered. It is not a safety claim. Ranking rules are unchanged.

## Rollback

Revert the commit. The data files stay valid JSON for the old code.
