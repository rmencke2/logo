# The page of one WebMCP site

Brief: [PROMPT.md](PROMPT.md). Screens it was drawn from: `screenshots/`. The result, on 30 Dec 2026: `built/` (the sponsor in it is invented).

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

## Claiming a website

"Claim this listing" in the side column leads to `/webmcp/claim/<host>`. It needs an account with a verified email address.

1. The account gets one line, `influzer-claim <code>`. It goes in `/.well-known/influzer-claim.txt` on the site, or in a TXT record for `_influzer-claim.<host>`. Only the exact listed host counts, because sites on shared hosts have strangers as neighbours. An email address on the domain is not a proof here.
2. The owner can edit the description (300 characters, plain text, 10 changes a day). It is live at once, and Influzer's owner gets an email. An empty text brings back ours. Text with hidden characters is refused, and so is text that plainly gives orders to AI apps. That second check is a best effort: the email to the owner is the safety net.
3. The owner can ask for a new scan: one a day, or again after an hour when a scan changed nothing. It uses the same guarded browser as the submit flow. The score can go up or down.
4. A scan opens up to 6 pages, starting with those we know have tools. A listed tool only disappears when its page was really read (a 2xx answer, no redirect elsewhere) and the tool was not there. Tools whose page we do not know, or could not read, stay, and then the site does not become "Verified by Influzer". A scan without tools, or with more than 500, changes nothing.

`services/webmcp/siteOwners.js` keeps one file per claim, and one for its last scan, in `data/webmcp-claims/` on the server (not in git, or set `WEBMCP_CLAIMS_DIR`). The tracked catalog is never written: `loadCatalog()` lays the owners' texts and scans over it. A scan counts for 30 days, like our other checks, and gives way to a later scan that was published in the catalog. Each scan starts from the catalog's own record, never from an earlier scan. `/admin/claimed-sites` lists the owners and the history of their texts, and can take back a text or a claim. Counted: `listing_claim_click`. Tests: `scripts/test-webmcp-claims.js`.
