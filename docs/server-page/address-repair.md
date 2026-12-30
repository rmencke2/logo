# Server addresses of 14 listings: before and after

30 Dec 2026. Task `MCP-ADDRESS-REPAIR`. The owner approved the table. These listings had a web page or an npm page as server address, or none, so nobody could connect with what the page showed.

Each address comes from the vendor's own docs or repository. On 30 December each one got the MCP `initialize` request without a sign-in, and `tools/list` where it answered. No tool was called.

| Listing | Before | Now | Answer |
|---|---|---|---|
| `noodle-biomedical-literature-discovery-mcp` | web page | `https://api.helena.bio/noodle/v1/mcp` | Open, 7 tools |
| `folklore-clinical-variant-interpretation-mcp` | web page | `https://api.helena.bio/folklore/v1/mcp` | Open, 11 tools |
| `youtubeapi-mcp-server` | docs page | `https://mcp.videodataapi.com/v1/mcp` | Open, 10 tools |
| `mcp360-ai` | npm page | `https://connect.mcp360.ai/v1/mcp360/mcp` | Asks for sign-in |
| `truth-bear-gauge` | npm page | none; `claude mcp add gauge -- npx -y mcp-gauge-x402` | Runs on the user's computer; not run |
| `com-aguasto-research` | home page | `https://www.aguasto.com/mcp/gpu` | Open, 5 of the 11 listed tools |
| `videoupscaler-co-sharpen-video` | none | `https://videoupscaler.co/api/mcp` | Open, 5 tools |
| `transformer-gg` | home page | `https://transformer.gg/mcp` | Asks for sign-in |
| `valorbrain` | home page | `https://mcpbrain.valor.digital/mcp?profile=team` | Asks for sign-in |
| `xcrawl` | npm page | `https://mcp.xcrawl.com/mcp` | Asks for an API key |
| `www-speedpainter-org-en` | none | `https://api.speedpainter.org/mcp` | Asks for sign-in |
| `h3gen-io-ai-video-generator-with-audio`, `h3gen-io-image-to-video` | none | `https://h3gen.io/mcp` | Asks for an API key |
| `monipix-com-tools-4k-image-upscaler` | none | `https://image-upscaler.plugins.monipix.com/mcp` | Asks for sign-in |

## How it is applied

The first five are in git and changed in `data/mcp-servers-manual.json`. The other nine exist only on the live server. `data/mcp-address-repairs.json` holds their addresses, and a deploy puts each one in only while the listing still has the address that was looked at. An address or command that somebody entered since stays, also when it is the old address again. For the five in git the usual rule holds: a new address in git wins over one changed on the site before.

Check results from before the change are about the old address and no longer count, by the rule in `services/mcpAddressChange.js`.

## Choices

- Aguasto has three servers and a listing holds one address. The GPU server has the most tools; the description names the other two.
- ValorBrain: the address the vendor recommends. It shows fewer tools at once than the plain `/mcp`.
- YouTubeAPI.io is now VideoDataAPI. The two addresses in its description answer 410 (gone), so they are replaced by the two that work. The name and the registry ID in the text are unchanged.
- XCrawl and H3Gen: the page cannot show where the API key goes, so the description says it.
- ValorBrain's address has a `?`, which a Mac's shell does not accept without quotes. The Claude Code command now quotes such addresses, on every listing.
- Truth Bear: its paid tools need a wallet's private key. The page shows only the plain command, for the free tools.
- The five listings without an address were stored as "runs on your computer". They are remote.
- The stored links of `transformer-gg`, `valorbrain` and `youtubeapi-mcp-server` carried tracking codes that credit Influzer for visits. Those are gone; the docs links stay.

## Review

A separate agent reviewed the change on 30 December and found no blockers. It checked the addresses against the vendors' sources again. Its findings about restored addresses, renamed listings, the ValorBrain command and the API keys are fixed; the fixes were not reviewed again. It also found two other listings in git with a web page as address, CorpusIQ and Arcmira: see below.

## Live

Merged and deployed on 30 December 2026 (pull request 363, `cf80bc4e`). All 14 live pages show the new details: 5 Working, 8 Sign-in needed, 1 Runs on your computer.

## CorpusIQ and Arcmira

Approved by the owner on 30 December. Both are in git. Merged and deployed on 30 December 2026 (pull request 364, `a3559da1`). Both live pages show the new address, and `/mcp/io-corpusiq-multi-source-mcp` redirects to `/mcp/corpusiq`.

| Listing | Before | Now | Answer |
|---|---|---|---|
| `corpusiq` | home page | `https://mcp2.corpusiq.io/mcp` | Open, 121 tools |
| `arcmira` | docs page | `https://mcp.arcmira.com/mcp` | Asks for sign-in |

CorpusIQ was listed twice. The registry's copy, `io-corpusiq-multi-source-mcp`, had the right address and showed 50 tools (a limit of ours). `corpusiq` stays, with its own description and category, and gets the 121 tools its server lists. Its `previous_slugs` hides the registry's copy and redirects that page. Descriptions over 300 characters are cut, at a sentence where there is one, and a closing instruction to AI clients that many of them repeat (about an attribution footer) is left out.

A separate agent reviewed this change on 30 December and found no blockers. The registry's newest record of CorpusIQ names a repository, which would have brought the second page back after a refresh; `dropOldRegistryRows` now goes by the address when no repository was written down. That fix was not reviewed again. The description ended with "Read only" and that no customer data is stored, while 16 of the tools are not marked read-only, such as `canonical_facts_set`. The owner had that sentence removed.

## Rollback

For the five in git, revert the commit. A revert does not undo the nine on the server: change those in the admin form, or with another repair entry.
