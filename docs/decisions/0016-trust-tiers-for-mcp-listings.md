# 0016 — Trust tiers that show their reasons

Date: 27 Dec 2026 (Europe/Rome). Status: deployed on 28 Dec 2026, not shown on the site. How the site shows tiers: `0017-show-trust-tiers.md`.

## Context

A business wants to know whether to use an MCP server. The registry says who published it, and the daily check says whether it answers. Nobody combined these with the state of the package, its known vulnerabilities, its repository and its login.

## Decision

- `scripts/enrich-mcp-trust.js` checks what a listing depends on and gives it a tier: `business_ready`, `production_verified`, `community_active`, `unverified` or `caution`. Every tier comes with `trust_reasons`, `risk_flags`, and the checks that are still missing for a better tier.
- All rules are in `config/mcp-trust-rules.js`. Change a rule, raise `version`, and the next run works out every tier again without new checks. `trust_events` records whether a change came from new rules.
- Something we do not know never counts as passed, and is never presented as a finding. A result that is too old is unknown. A fault on our side, or a refusal by a service, keeps the old result.
- `caution` wins over everything: deleted or deprecated in the registry, a deprecated package, an archived repository that the server depends on, a serious known vulnerability in the package itself, or checks that keep failing.
- No tier is a safety promise. `safety_badge` stays null.

| Source | What we read | Repeated |
|---|---|---|
| The server's own address | an `initialize` call without credentials, certificate end date, OAuth metadata | 14 days, or each day while it fails |
| npm, PyPI, Docker Hub, ghcr.io | version, latest version, deprecation, attestation, license | 7 days |
| deps.dev and OSV | dependencies, known vulnerabilities and their rating | 3 days |
| GitHub | archived, last commit and release, license, published advisories, number of recent contributors (no names) | 7 days |
| `data/mcp-probe-history.json` | the daily check that already runs in GitHub Actions, which stays as it is | read only |

The exact numbers are in the rules file.

## How many days of checks

Changed on 28 Dec 2026, by the owner's decision: a hosted server must have worked on 14 of the last 30 days for `production_verified` (was 3 days with a check) and on 30 of the last 45 for `business_ready` (was 7). The daily check covered most listings from 26 Dec 2026 on, so on 28 Dec 8,683 of 15,640 listings reached `production_verified` after three days. On the committed catalog with a local database, the new rule gives 126.

- The daily check keeps 10 results for most listings, so 14 days could never be seen. Keeping more there would make a file that the site loads grow to about 28 MB. The trust run copies the results to `daily_checks` in its own database and keeps them for 45 days. It must run at least every 10 days, or results are lost.
- The share of good answers is taken over the last 30 days. Only days with a good answer count, and a day without a check does not undo them.
- A result belongs to the address the listing had when it was copied. A listing that moves to another address starts again. The file does not name the address, so after a move only the newest result counts for the new one. The results that were in the file before the first copy count for the address the listing had then.
- The "often down" warning still needs 3 days only.

## Who counts as the vendor

`official_vendor` means that the publisher proved the domain the server or its site runs on, and does not use the name of another vendor we know. It does not mean a well-known company. A vendor's exact server address (`vendorHosts`) counts only for listings the team chose, or for a publisher that proved the same vendor's domain. The name, text and package of a listing come from whoever published it, so an address alone proves nothing. Domains that rent out names to customers do not count.

`business_ready` also needs 30 days in the registry, unless a person put the vendor in the rules.

By the owner's decision, `business_ready` (since 28 Dec 2026) and `production_verified` (since 29 Dec) also need a hosted server. A package on its own has no days on which it worked, so it skipped the wait: on 29 Dec, 1,426 of the 1,427 `production_verified` listings on the server were such packages, and each run added more. A package can be `community_active`. Its page still says what was checked.

## Connections

The endpoint check looks up the name once, refuses private addresses, and connects to that same address, also after a redirect. Other checks can only reach a fixed list of services.

While testing this we found that `services/webmcp/ssrf.js` looked up `example.com` for an address on `www.example.com`. It now looks up the exact name. The site and the daily check use the same function.

Servers that did not answer are asked again at the end of a batch. A few servers that worked before are called as well: if fewer than half answer, our own network is at fault and the batch is not saved. A check that ran out of our own time, for example because of slow DNS, says nothing about the server.

## Limits

- Many servers answer the first call for everyone and ask for a login when a tool is used. We call no tools, so the login of such a server stays unknown unless it announces OAuth. A server that really needs no login therefore stops at `production_verified`.
- A domain with 10 or more publishers below it that publishes nothing itself counts as shared, which can be wrong for one owner with many names. A person can add such a listing to `confirmedOfficial`.
- The check for borrowed vendor names knows the vendors in the rules only, and flags honest tools that name one, such as a connector for Shopify. It keeps them out of `business_ready` and says why.
- Not checked: NuGet, Cargo and MCPB packages, and images on other registries. They show as unknown.
- `scripts/validate-mcp-catalog.js` still checks an address and then lets `fetch` look it up again. Only the new check pins the address.
- The result goes to `data/mcp-trust-snapshot.json` (about 16 MB for 15,473 listings). The site reads one listing at a time from it.
- The full volume needs a GitHub token without any permissions (`MCP_INTEL_GITHUB_TOKEN`). Without one, GitHub allows 60 calls an hour.

## Every night

`scripts/run-mcp-nightly.sh` runs on the server at 02:20 UTC: first the changes in the registry (on Sundays all of it, because only a full copy shows which servers disappeared), then the trust checks. A deploy installs the cron (`scripts/install-mcp-nightly-cron.sh`).

- It has a memory cap and a low priority, stops a step that hangs, and does not start with less than 600 MB available. It restarts nothing and changes no file of the site.
- It reads the results of the daily check from `origin/main`, because the files on the server are only as new as the last deploy or catalog sync.
- A problem is mailed to the address of the health watchdog. A kind of check that mostly did not work counts as a problem, for example after the GitHub token has expired. A night with a problem is not a good night, and `host-health.sh` warns once a day when there was no good night for 3 days.
- Logs of 30 nights are in `logs/mcp-nightly/`. The GitHub token is in `~/.mcp-intel.env`, outside the project.

Remove the cron: `crontab -l | grep -v influzer-mcp-nightly | crontab -`. The next deploy installs it again, unless this change is reverted.

## Rollback

Stop the script and delete `data/mcp-trust-snapshot.json`. The tables `signals`, `trust_verdicts` and `trust_events` are in `data/mcp_intel.db` and can be dropped.
