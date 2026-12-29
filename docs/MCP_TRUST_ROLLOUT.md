# Turning on trust tiers

Written on 28 Dec 2026. The rules are in `docs/decisions/0016-trust-tiers-for-mcp-listings.md`, the display in `0017-show-trust-tiers.md`.

The checks run every night by themselves (`scripts/run-mcp-nightly.sh`, see the decision note). `scripts/mcp-trust.sh` on the server is the switch. Without a command it only reports.

## Why not at once

- A server on the web needs 14 days with a good answer for "Production verified" and 30 for "Business ready". Most listings have been checked daily since 26 Dec 2026, so most can reach the first from **9 Jan 2027** and the second from **25 Jan**. A missed day moves that. Listings that were checked earlier can be faster. A package without a hosted server can reach "Community active" at most, because nobody has seen it at work.
- With what we know on 28 Dec, 86 of the Top 100 would say "Unverified". Most of them lack GitHub data, which we have hardly read yet. Readers would take that for bad servers.

## 1. The nightly checks (visitors see no difference)

Every deploy installs them, at 02:20 UTC. The GitHub token is in `~/.mcp-intel.env` on the server. Problems are mailed.

- `ssh influzer 'cd logo && scripts/mcp-trust.sh status'` says whether they are on and what visitors would see.
- `ssh influzer 'tail -n 5 logo/logs/mcp-nightly/20*.log'` shows the last nights.

The daily check keeps the last 10 results for most listings, and the nightly job copies them to its own database. After 10 nights without the job, each further day loses one day of results.

## 2. Turn the tiers on (from 9 January)

`ssh influzer 'cd logo && scripts/mcp-trust.sh on'`

It refuses while the nightly checks are not scheduled, the last ones are older than 48 hours, more than half of the Top 100 would say "Unverified", or a deploy is running. It sets `MCP_TRUST_LAYER=1` and `MCP_STRICT_OFFICIAL=1`, restarts the app, and looks at a listing on the site. If the tiers are not there, it turns both off again.

What changes for visitors:

- Listing pages, the directory, the API and the MCP tools show the tier with its reasons.
- The "Official" mark goes from about 14,500 listings to about 235, because being in the registry no longer earns it.
- About 2,000 listings say "Caution": most of them have not answered in any recent check, about 675 are deleted or deprecated in the registry.
- The default order of the directory does not change. Agents are not sent to a server in "Caution", and packs leave it out. On 28 Dec that was Zoom.

## Back off

`ssh influzer 'cd logo && scripts/mcp-trust.sh off'` hides everything again after a restart. No data is deleted.
