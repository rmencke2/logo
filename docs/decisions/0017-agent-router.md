# 0017 — Tools that route an agent, and counts of what agents look for

Date: 27 Dec 2026 (Europe/Rome). Status: accepted by the owner (Phase 3 of the runtime discovery plan).

## Context

The nine Discovery tools help a person choose a server. An agent in the middle of a task needs one answer it can connect to, for MCP servers and WebMCP sites alike, small enough to read. We also had no way to see what agents ask for and do not find.

## Decision

- **Three tools at the end of the list:** `resolve_agent_interface`, `inspect_vendor_surfaces`, `get_vetted_pack`. The other nine do not change, and neither does their ranking (decision 0005).
- **Order in the router:** how well a listing fits the request (named, tool and text, one of the two, words only), then trust tier, then text score. Payment is not an input.
- **Trust tiers:** `verified` is a live check of the last 30 days plus evidence that the vendor publishes it. `live` is the check alone. `listed` is neither. An MCP server that asks for a sign-in did answer, so it counts as live. No tier says a tool is safe.
- **Left out:** listings that did not answer the last check, whose page had no tools then, that have no usable connection details, or whose WebMCP definitions have a critical finding. No match is an empty list.
- **Other people's text:** names are cut and stripped of control characters, and descriptions are not passed on, because an agent reads the answer. An address must be public and plain, a local command must be a plain npm package name, and a tool name we would have to change is left out.
- **"Vetted" pack** means an Influzer pack, or a recipe a reviewer verified. The last check is applied each time, and what was left out is listed. Packs hold MCP servers only until Phase 4.
- **Demand counts:** table `discovery_demand_daily`. A request becomes one of our capability ids or `other` before anything is written. A domain is stored only when we list that vendor, otherwise `other`. The client is one of five families. The router and the three older tools that take free text are counted.

- **One request holds at most 20 messages**, for all Discovery tools. The rate limit counts requests, and a review showed that one large batch could keep the whole site busy.
- **The table is capped** at about 5,000 rows a day. After that a vendor's domain is counted as `other`.

## Limits

- An unusual request shows only as `other`.
- The existing call log has an IP address and a time per tool call. On a quiet day, someone with access to the database could match a count to a call. The counts are for admins only.
- A product name that is also a common word ("linear", "monday") puts that product first.
- An agent still reads names other people chose. Plain letters can also carry a message.
- `needs_setup` is set when the install command has more than a package name. Environment variables that a server needs are not known to us.
- Few WebMCP sites have been checked so far, so with `any` MCP servers usually come first. A hint then says that websites fit too.

## Rollback

Revert the commit. The table can stay, unused.
