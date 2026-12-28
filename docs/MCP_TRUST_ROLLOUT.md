# Turning on trust tiers

Written on 28 Dec 2026. The rules are in `docs/decisions/0016-trust-tiers-for-mcp-listings.md`, the display in `0017-show-trust-tiers.md`.

Everything is done by `scripts/mcp-trust.sh`, on the server. Run without a command it only reports.

## Why not at once

- Nothing on the server repeats the checks yet. The site ignores results older than 7 days, so the switch alone would do nothing after a week.
- A server on the web needs 14 days with a good answer for "Production verified" and 30 for "Business ready". Most listings have been checked daily since 26 Dec 2026, so most can reach the first from **9 Jan 2027** and the second from **25 Jan**. A missed day moves that. Listings that were checked earlier, or that only have a package, can be faster.
- With what we know on 28 Dec, 86 of the Top 100 would say "Unverified". Most of them lack GitHub data, which we have hardly read yet. Readers would take that for bad servers.

## 1. Start the daily checks (visitors see no difference)

1. Create a GitHub token without any permissions and put it in `.env` on the server as `MCP_INTEL_GITHUB_TOKEN=...`. Without it GitHub allows 60 calls an hour, and most listings stay without that data.
2. `ssh influzer 'cd logo && scripts/mcp-trust.sh run'`. Copies the changes in the registry and runs the checks, within the limits per run in `config/mcp-trust-rules.js`.
3. `ssh influzer 'cd logo && scripts/mcp-trust.sh start'`. Every day at 07:00 server time, after the 06:15 UTC update of the catalog.
4. `ssh influzer 'cd logo && scripts/mcp-trust.sh status'`

Start before 4 Jan 2027. The daily check keeps the last 10 results for most listings, and our job copies them to its own database. After that date each day of delay loses one day of results.

Each of the two steps used 500 to 620 MB of memory for a short time on a laptop. The job has a low priority, but look at `free -m` on the server first and at the site during the first run.

## 2. Turn the tiers on (from 9 January)

`ssh influzer 'cd logo && scripts/mcp-trust.sh on'`

It refuses while the daily checks are not scheduled, the last ones are older than 48 hours, more than half of the Top 100 would say "Unverified", or a deploy is running. It sets `MCP_TRUST_LAYER=1` and `MCP_STRICT_OFFICIAL=1`, restarts the app, and looks at a listing on the site. If the tiers are not there, it turns both off again.

What changes for visitors:

- Listing pages, the directory, the API and the MCP tools show the tier with its reasons.
- The "Official" mark goes from about 14,500 listings to about 235, because being in the registry no longer earns it.
- About 2,000 listings say "Caution": most of them have not answered in any recent check, about 675 are deleted or deprecated in the registry.
- The default order of the directory does not change. Agents are not sent to a server in "Caution", and packs leave it out. On 28 Dec that was Zoom.

## Back off

`ssh influzer 'cd logo && scripts/mcp-trust.sh off'` hides everything again after a restart. `stop` ends the daily checks. No data is deleted.
