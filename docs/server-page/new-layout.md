# The page of one MCP server: new layout

29 Dec 2026. Task `SERVER-PAGE-LAYOUT`. The words and the data of the page are in `services/mcpServerPageView.js`; `views/mcp-server.ejs` only lays them out.

## Where things went

| Before | Now |
|---|---|
| Header tags, "At a glance", "Listing quality", "Verification summary", probe history | One status line, the side list, and the Status tab. Each fact once |
| Copy endpoint, client tabs | "Connect" jumps to the Connect section: Claude, ChatGPT, Cursor, VS Code, then "More" (Claude Code, ACP, Embed) |
| Ways to reach | "Also on WebMCP" on Overview, with the link to all listings of the vendor. Without a WebMCP site that link is in the side list |
| The level of the listing there (Verified, Live, Listed) | Status tab, "Evidence" |
| The vendor's other MCP servers there (up to 3 links) | Not shown one by one. "Same vendor: All N listings" in the side list leads to them (2,516 listings) |
| Tools | First 4 on Overview, all on the Tools tab, with the code-mode download below |
| Handshake this URL | "Check again" on the Status tab |
| Claim, README badge, Promote | "Is this yours?" in the side column |
| Pricing | Side list |
| Trust panel, submission check | Status tab. The panel no longer repeats the publisher and the uptime |
| Newsletter box | One line above the footer |
| Add to ChatGPT and Claude, setup link | "Find servers from your AI" in the side column |
| Recipes | Overview, only when there are any |

Removed with the owner's approval: logo, "Top 100" tag, promotion banner, "Submit a server" and "Full directory" above the title, "Official" (the publisher is shown instead).

## Choices made while building

- A listing without tools has no Tools tab. The Status tab says "None yet".
- 2,930 listings have no address and no install command. They showed seven client tabs without anything to copy. Now one line leads to the GitHub repository or the docs.
- A server that says nothing about where it runs has no "Runs" line. It used to say "Local (stdio)".
- The status line follows the README badge: the newest check with a clear answer, and "Not checked recently" when that is older than 48 hours. The sign-in fact follows the same check.
- A server without a working answer shows no response time. A local server shows no "Connection": it used to say "stdio, HTTPS", taken from its web page.
- The category links to the directory with that filter. The old page had no category link.
- Without JavaScript all three tabs are visible.

## Review

A separate agent reviewed the change (29 Dec 2026): all 15,302 listings built and 3,826 rendered without errors. Its findings about old checks, response times, "Connection", and lost facts are fixed; the fixes were not reviewed again. The caution label shows in the trust panel once the trust tiers are on.

## Clicks

`listing_connect_open` (new: the Connect button), `listing_connect_copy`, `listing_badge_copy`, `listing_claim_click`, `listing_promote_click`, `listing_github_click`, `listing_docs_click`. `layout` is `2` on this page and `1` on the page before it. The old Connect button copied the address at once, so compare all copies, not the button.

## Live since 29 December 2026

Pull request 360, deployed as `b81a179c`. The plan was to wait until 5 January 2027, so the old page had 7 days of counts; the owner chose to go live at once. Counting began on 29 December, so there is less than a day of numbers for the old page.

Before the merge, `scripts/test-mcp-server-page-browser.js` passed in Chrome. After the deploy, 114 live pages of every kind had no problems; on the live Reactive Resume page the tabs work and all 14 counted controls send their event with layout 2. Dark mode was not checked again on the live site.

No data changes, so rollback is a revert of pull request 360.
