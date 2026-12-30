# The page of one WebMCP site

Brief: [PROMPT.md](PROMPT.md). Screens it was drawn from: `screenshots/`.

- `views/webmcp-site.ejs` lays the page out. `services/webmcpSitePageView.js` decides the words around the tools, and `services/webmcp/sitePage.js` describes the tools and findings.
- Layout, tabs, side column and click counting are shared with the MCP server page (`mcp-server-page.css` and `.js`). Only this page: `webmcp-site-page.css` and `webmcp-inspector.js`.
- Every tool is listed in the server's HTML. The details of one tool are too: the one in the address, or the first. The script fetches the page of another tool and puts its details in the list.
- `?tool=name#inspector` opens the Tools tab at that tool. `id="inspector"` is on the opened tool, so the browser finds it without a script.
- Without JavaScript all three tabs and all tools are visible.
- Lists of more than 8 tools have search and filters, and start with 5 tools of the first page.

## States

`scripts/fixtures/webmcp-site-states.js` has an invented site for each state. `scripts/test-webmcp-inspector.js` renders them all.

## What is counted

Google Analytics events, with `listing` (the host), `type: webmcp` and `layout: 2`: `listing_open_website` (`from`: header or tool), `listing_tool_open`, `listing_tool_search` (only the number of results, never the words), `listing_add_site_click`.

## Moved, and where to

Detected, Registration, API versions, SDK, Platforms, the last visit and the check at submission are under Technical details on the Quality tab. The box with the vendor's other listings is now "Also on MCP" on Overview, or "Same vendor" in the side column. Similar websites show only their name and number of tools. The website icon is gone (approved by the owner, 30 Dec 2026).

## The sponsor box

In the side column of WebMCP site pages and MCP server pages: `views/partials/sponsor-box.ejs`. It uses the same two $249 slots as the other placements. One sponsor is always shown, two take turns, and with none it is the open spot.

1. The form on `/mcp/promote` saves a request and starts the payment. The owner gets an email.
2. Nothing is shown yet. A slot is held from the moment somebody starts to pay (the checkout closes after 31 minutes) and stays held once it is paid. With a Stripe payment link or an invoice we cannot see who pays: then a slot is only taken at approval.
3. The owner approves or refuses it on `/admin/sponsors`. The page asks Stripe whether it was paid, and only reads there: refunds and cancellations are done by hand in Stripe. A refused sponsor who paid, also after the refusal, stays on the page under "refund these" until you say that it is done.
4. "Stop showing" ends it. A subscription that ends in Stripe does not end the ad by itself.

Requests are in `data/mcp-promote-requests.json` on the server (not in git, or set `MCP_PROMOTE_REQUESTS_PATH`). Counted: `listing_sponsor_view` (half of the box on the screen for a second), `listing_sponsor_click`, `listing_promote_click`, each with `sponsor`. `scripts/test-sponsor-spot.js` checks that no tool answer, ranking or score changes.
