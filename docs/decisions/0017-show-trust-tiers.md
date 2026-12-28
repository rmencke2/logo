# 0017 — Show trust tiers in the pages, the API and the MCP tools

Date: 27 Dec 2026 (Europe/Rome). Status: plan accepted by the owner; not deployed. Off by default (`MCP_TRUST_LAYER`).

## Decision

With `MCP_TRUST_LAYER=1` and a `data/mcp-trust-snapshot.json` of at most 7 days:

- A listing page shows the tier, its reasons, every risk flag, what is missing for the next tier, and a link to the record in the Official MCP Registry.
- The directory can be filtered by tier, publisher, login and "answered the last check", and sorted by tier. Transport had a filter already.
- `/api/mcp/server/:slug`, `/api/mcp/search`, the catalog and the MCP tools carry a `trust` field. `search_mcp_servers`, `recommend_mcp_servers` and `build_mcp_stack` take `min_trust_tier`, `provenance` and `works_now`. All are optional, and the nine tools keep their names.
- An allowlist pack lists its servers that need a look: those with an open problem of health or security. A problem that we first saw in the last 30 days is marked as new, with the tier before it. The CSV gets two columns at the end.
- `/methodology#trust` explains the tiers. The text comes from the rules file.

Without the flag, or without a recent file, pages and answers stay as they were. The only difference: an MCP call that uses one of the three filters gets an error, where the server ignored an unknown argument before.

## Choices

- Tiers never change the default order of a list. They are a filter, or a sort that the reader picks. The one exception is the advice of `compare_mcp_servers`, which does not lean towards a server in `caution`.
- In the MCP tools, a trust filter that cannot work, because of a wrong value or missing data, returns an error. The directory shows its list without that filter and says so (`trust_filter_ignored` in `/api/mcp/directory`).
- "Works" means that a server on the web answered our last check. It has three answers: yes, no and not known. Not known does not pass a filter. We run no packages, so for a local server it is not known, or no when none of its packages exists.
- *(Replaced by 0022: the panel now names the publisher, in the same words as the vendor pages.)* `official_vendor` is shown as "Run by the vendor" only where we know the vendor. Otherwise the page says that the publisher controls its domain.
- The site keeps an index in memory and reads one line of the file for each listing. Measured on 15,473 listings: 48 ms to load, about 3 MB of memory after loading and 17 MB more for a moment while it loads. The catalog for the browser grows from 36.9 to 37.5 MB before compression.
- A lower tier alone is not reported as a new problem. It can come from a check that we could not repeat, or from new rules. Only a problem that we found, and that is still open, counts. The text says "first seen", because it can be older than our first look. The same outage after a recovery is new again. Other problems, such as a deprecated package, are new only once.
- Publishers can write any sentence as their license. Only license names that we know are shown, others as "other, see its source", also because AI agents read these answers. `UNLICENSED` counts as no license.

## Limits

- Turn on `MCP_STRICT_OFFICIAL` together with this flag. Without it, the old "Official" mark can contradict the publisher shown here.
- Cached catalog answers can be one to two hours behind the file.
- The MCP Apps screens (`services/mcpDiscoveryApps/`) do not show tiers. The tool results that they get do.
- An alert is shown on the pack page and in its exports. Nobody gets a message.

## Rollback

Unset `MCP_TRUST_LAYER` and restart, or delete `data/mcp-trust-snapshot.json`.
