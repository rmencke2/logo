# 0015 — Mirror the Official MCP Registry in its own database

Date: 27 Dec 2026 (Europe/Rome). Status: plan accepted by the owner; not deployed.

## Context

On 27 December 2026 the Official MCP Registry listed 107,726 servers, 1,648 of them deprecated. Our weekly import reads a limited number of pages in name order, so it never reached names from j to z, and it has no record of what the registry marks as deprecated or deleted.

The import also marked every registry row "Official". The registry is official; the servers in it are not. Anyone can publish there. 14,704 of our 15,473 listings carried the mark.

## Decision

- `scripts/sync-mcp-registry.js` copies the registry into its own SQLite file, `data/mcp_intel.db` (`MCP_INTEL_DB_PATH`). This is an exception to "Do not introduce a second database" in `docs/DATA_MODEL.md`: the copy is large, is written in long runs, can be rebuilt at any time, and holds no customer data. The accounts database stays out of it.
- The first run reads everything. Later runs ask for changes since the last completed run started, less 15 minutes. Rows and the next cursor are saved together, so a stopped run goes on from the last page. A changed row that cannot be read is asked for again for seven days, and after that by the next full backfill. The end of a listing is read twice, and a listing that is far too short fails the run.
- Nothing is hard-deleted. A server the registry deleted or deprecated keeps its row with that status. A server that two full listings in a row do not have is marked missing, because the registry did not say why.
- The sync writes to the mirror only. It changes no listing, pack, recipe or WebMCP entry.
- A registry server is linked to a listing by registry name, then address, package, or repository. Publishers write their own address and repository, so those count only when the publisher's namespace controls them. Other cases wait in `match_reviews` for a person.
- All servers are stored, and few may be listed. A new listing needs a proven publisher and a working address or package. Limits: 200 a day and 20,000 in total. Phase 1 publishes nothing.
- With `MCP_STRICT_OFFICIAL=1`, being in the registry no longer gives the "Official" mark. It stays on listings marked by a person here, on the reference servers from the README of `modelcontextprotocol/servers`, and on 14 rows from Smithery and awesome-mcp-servers, which this change does not touch. Off by default.

Proof of the publisher says who published a server. It is not a safety claim, and no listing gets a "safe" mark.

## Effect of the Official correction

Measured on the committed catalog: 14,704 listings with the mark become 235. The Top 100 is the same list in the same order. 15 listings move from "ready" to "indexed". Sorting by "Official first" and tie-breaks in search change for the others.

## Rollback

Unset `MCP_STRICT_OFFICIAL` and restart. Stop the sync and delete `data/mcp_intel.db`. The site does not read that file.
