# Task: simplify the WebMCP site page (`/webmcp/sites/[domain]`) and add a small sponsor spot

Example: https://www.influzer.ai/webmcp/sites/reloadium.com

## Before writing code
1. Look at every image in `docs/webmcp-page/screenshots/`.
2. Explore the repository. Report how this page, its scoring, the tool search and the `/mcp/promote` checkout work. If the new server page is built, reuse its layout and components.
3. Give me a short plan and your questions, and wait for my approval.

Work on a branch. Do not deploy, change production data, change payment settings or run migrations without my approval. Deliver each part as a separate pull request.

## Part 1: header
Highlight the current section: "WebMCP" on WebMCP pages, "MCP Servers" on server pages (`aria-current="page"`). Check that it works on mobile too. Keep the current menu items; the shorter menu in the screenshots is a separate change that needs my approval.

## Part 2: page layout
Order: breadcrumb, domain, one-line description, one status line (rating, score, last seen, verification), **Open website** button, then tabs: Overview, Tools (count), Quality. Side column on desktop, below the content on mobile.

| Current element | New home |
|---|---|
| Score pill in header | Small status label; detail on the Quality tab |
| Two-pane tool inspector | One list on the Tools tab; a tool opens in place |
| Search, filters, grouping by page | Keep on the Tools tab |
| Tool actions, inputs, quality, raw definition | Inside the opened tool |
| Note that tools run on the website | "How to use it" on Overview, and keep it in the opened tool |
| Trust and quality, improvements | Quality tab |
| Listing details | Side column (keep last seen and implementation) |
| "Connect your agent" box | "Find sites from your AI" in the side column |
| Recipes | Bottom of Overview when there are any; keep the "Share a recipe" link |
| Similar websites | Compact list below the tabs |
| Related guides ("Related on Influzer") | Keep, below Similar websites |
| Newsletter | One line above the footer |

Do not drop anything else without asking. Existing tool links (`?tool=name#inspector`) must still open the right tool.

## Part 3: sponsor spot ($249 a month)
A small box in the side column, on WebMCP and server pages: "Sponsored spot. Your site, product or service here. Promote · $249/mo".
- When sold, show the sponsor's name, one line and a link, always labelled "Sponsored". External links use `rel="sponsored noopener"`.
- It never changes rankings, scores or verification.
- Never show it in the MCP server, plugin or any tool response.
- The current checkout is for MCP servers only. Extend it so a website, product or service can be submitted: company, work email, name, one line, HTTPS link. I approve every sponsor before it goes live.
- Proposal to confirm with me: the same two $249 slots, now also shown on these pages. Show me the updated Sponsored Placement Terms wording before release.

## Part 4: claim a website (new)
"Claim this listing" for WebMCP sites. Prove domain ownership (DNS record or a file on the site). Owners can edit the description and ask for a new scan, rate limited. Claiming never changes the score.

## States to handle
No score yet, 0 or 1 tool, hundreds of tools, long names, no description, site no longer responding, already claimed, sponsor slot sold or open, an MCP server for the same domain (show "Also on MCP").

## Design and SEO
Screenshots use real data from 28–30 Dec 2026; wording is an example. Text `#17181D`, muted `#5C5E66`, action `#2456D6`, page `#FAFAF7`, lines `#E4E3DD`. One solid blue button per screen. Support dark mode, keyboard use and WCAG AA. No sideways scrolling from 320px.

Keep URL, title, meta description, canonical and structured data. Render tool names and tab content in the server HTML.

## Measure
Track open-website clicks, tool opens, searches, claim clicks, and sponsor views and clicks.

## Done when
Every state above has a test or example page, old tool links work, and you give me desktop and mobile screenshots in light and dark mode, plus a list of anything skipped or assumed.
