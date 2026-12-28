# 0019 — Checking that listed WebMCP sites still have their tools

Date: 27 Dec 2026 (Europe/Rome). Status: accepted by the owner (Phase 2 of the runtime discovery plan).

## Context

Nearly every WebMCP listing comes from another directory and is marked `unverified`. An agent that is sent to a site needs to know whether we have seen the tools ourselves, and when.

## Decision

- A daily GitHub Actions job opens about 1,350 sites in Chrome, so each site gets a visit about once a week. Results are in `data/webmcp-verification.json`. The catalog files and `verification_status` do not change.
- **Statuses:** `verified_live` (at least half of the tools listed for the pages we opened were registered), `degraded` (tools, but fewer than half of those), `not_detected`, `unreachable`, `not_checked`. A result older than 30 days is shown as `not_checked`.
- **Bad news needs two runs.** `unreachable` always does. `not_detected` does when the tools were seen before. The two runs must agree.
- **Polite:** robots.txt first, for every address the page moves to. When robots.txt fails with a server error we stay out. We say who we are, open at most two pages, never two sites of one owner at a time, and load no images, video or fonts.
- **A tool is never run**, and we never click or type. `verified_live` means "the page registers it", not "it works" and not "it is safe".
- **Only reading requests are sent.** While a page is open, every request it makes other than GET, HEAD or OPTIONS is stopped, with one exception: the MCP messages `initialize`, `notifications/initialized` and `tools/list`. They only ask what exists, but MCP sends them as POST, and some pages need the answer to register their tools. So a visit does not run a tool, place an order, send a form or record a tracking event that way.
- **Pages are hostile until shown otherwise.** Chrome keeps its own sandbox, each site has its own context, and all traffic goes through a local proxy that looks each name up once, refuses private addresses and connects to the address it checked. The job that opens pages has a read-only token. A second job without a browser checks each field and commits. It refuses a run in which more than 60% of the sites failed or more than 5% of the rows are unusable.

## Trial

On 27 Dec 2026, 20 sites were checked from a laptop: 16 live, 2 moved to another domain, 2 without tools. We looked into the four. Three were right. The fourth had its tools on its listed address, `/editor`, while the listing puts them on `/`. The worker now opens the listed address too when a visit is left.

On 28 Dec 2026 the same 20 sites were checked again with only reading requests allowed: again 16 live. One site, `camarasa.net`, had lost all 11 tools, because its page asks its own MCP server for `tools/list` first. That led to the exception above.

## Limits

- Tools that appear only after a sign-in or a click show as `not_detected`.
- A page that needs any other POST request before it registers its tools shows as `not_detected` or `degraded`.
- Some sites block visits from data centers. They show as `not_checked`, with the reason `blocked`.
- Only the two pages with the most listed tools are opened, and the second only when the first does not settle it. A tool listed elsewhere is not checked.
- Results reach the website with the next deploy, like the other catalogs.

## Rollback

Disable the workflow and revert the commit. Without the data file every site shows `not_checked`.
