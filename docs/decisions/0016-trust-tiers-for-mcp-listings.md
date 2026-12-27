# 0016 — Trust tiers that show their reasons

Date: 27 Dec 2026 (Europe/Rome). Status: plan accepted by the owner; not deployed, and not shown on the site.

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

## Who counts as the vendor

`official_vendor` means that the publisher proved the domain the server or its site runs on, and does not use the name of another vendor we know. It does not mean a well-known company. A vendor's exact server address (`vendorHosts`) counts only for listings the team chose, or for a publisher that proved the same vendor's domain. The name, text and package of a listing come from whoever published it, so an address alone proves nothing. Domains that rent out names to customers do not count.

`business_ready` also needs 30 days in the registry, unless a person put the vendor in the rules.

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
- The result goes to `data/mcp-trust-snapshot.json` (about 16 MB for 15,473 listings). The site does not read it yet. Its size matters for the memory of the site.
- The full volume needs a GitHub token without any permissions (`MCP_INTEL_GITHUB_TOKEN`). Without one, GitHub allows 60 calls an hour.

## Rollback

Stop the script and delete `data/mcp-trust-snapshot.json`. The tables `signals`, `trust_verdicts` and `trust_events` are in `data/mcp_intel.db` and can be dropped.
