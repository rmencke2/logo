# Homepage test

- `PROMPT.md`: the brief. `screenshots/`: the design. `built/`: what was built, desktop and phone, light and dark.
- Decision and limits: `../decisions/0027-homepage-test.md`.
- `links.json`: links of A that B leaves out. The test fails when another one goes missing.

## Speed, measured on one computer without a network

| | A | B |
| --- | --- | --- |
| Largest paint, median of 8 | 400 ms | 216 ms |
| Layout shift | 0 | 0 |
| HTML, compressed | 13.8 KB | 7.3 KB |
| Own CSS and JS, compressed | 31.7 KB in 16 files | 13.8 KB in 7 files |
| Server time, median of 20 | 37 ms | 34 ms |

The answer time to a press (INP) can only be measured with real visitors. The admin page shows it for each version.

## Every internal link of homepage A, and where it is in B

From the pages as rendered on 30 December 2026. Listings and articles change with the data.

| Link in A | Text | In B |
| --- | --- | --- |
| `#main` | Skip to main content | page |
| `/` | influzer .ai | page |
| `/mcp` | MCP Servers | page |
| `/mcp/check` | Check server | footer |
| `/webmcp` | WebMCP | page |
| `/recipes` | Recipes | footer |
| `/mcp/discovery/setup` | Our MCP | footer |
| `/insights` | Insights | page |
| `/news` | Briefs | footer |
| `/login` | Log in | footer |
| `/mcp/business` | Business Top 100 | page |
| `/mcp/allowlist` | Allowlist packs | footer |
| `/mcp/submit` | Submit an MCP server | page |
| `/mcp/my-listings` | My MCP listings | footer |
| `/recipes/mine` | My recipes | footer |
| `/admin` | Admin dashboard | footer |
| `#newsletter` | Subscribe | not linked: The newsletter line is in the footer of B |
| `/business-assessment` | Start my assessment | page |
| `/business-assessment/examples` | See filled-in examples | footer |
| `/mcp/discovery/setup?ref=home&client=cursor` | Cursor and Claude Code setup | page |
| `/mcp/influzer-mcp-discovery` | View listing | footer |
| `/api/v1/install/influzer-mcp-discovery` | Install JSON | footer |
| `/mcp/discovery/skill` | Agent skill | footer |
| `/webmcp/sites/reloadium.com` | reloadium.com reloadium.com · 204 tools WebMCP | page |
| `/webmcp/sites/morphus.myles4miles.chatgpt.site` | morphus.myles4miles.chatgpt.site morphus.myles4miles.chatgpt | page |
| `/webmcp/sites/econsor.de` | econsor.de econsor.de · 143 tools WebMCP | page |
| `/webmcp/sites/wfsim.app` | wfsim.app wfsim.app · 101 tools WebMCP | page |
| `/webmcp/sites/pocketgull.app` | pocketgull.app pocketgull.app · 98 tools WebMCP | page |
| `/webmcp/sites/api.lmm.best` | api.lmm.best api.lmm.best · 93 tools WebMCP | page |
| `/webmcp/demo` | Try Influzer’s WebMCP | footer |
| `/insights/webmcp-vs-mcp-which-do-you-need` | WebMCP vs MCP → | footer |
| `/mcp/topics` | Topic guides → | page |
| `/mcp/github` | G GitHub Repos & issues The default coding-agent surface for | page |
| `/mcp/gmail` | G Gmail Email Official Google Gmail remote MCP for inbox tri | page |
| `/mcp/slack` | S Slack Team chat Official Slack-hosted MCP for channels, se | page |
| `/mcp/hubspot` | H HubSpot CRM / pipeline Sales and marketing CRM tools with  | page |
| `/mcp/salesforce` | S Salesforce Enterprise CRM Hosted Salesforce MCP for Sales/ | page |
| `/mcp/notion` | N Notion Notes & wikis Read and write knowledge bases agents | page |
| `/mcp/stripe` | S Stripe Payments Official payment operations with documente | not linked: Search, Top 100 and Full MCP directory |
| `/methodology` | methodology | footer |
| `/mcp/allowlist?pack=sales` | Sales | footer |
| `/mcp/allowlist?pack=support` | Support | footer |
| `/mcp/allowlist?pack=finance` | Finance | footer |
| `/mcp/allowlist?pack=ops` | Ops | footer |
| `/mcp/macaly-cloud` | M Macaly Cloud Remote MCP so Claude, ChatGPT, or Codex write | not linked: Search, Top 100 and Full MCP directory |
| `/mcp/firecrawl` | F Firecrawl Official Firecrawl remote MCP (v2) for scrape, c | not linked: Search, Top 100 and Full MCP directory |
| `/mcp/filesystem` | F Filesystem Official MCP reference server for secure local  | not linked: Search, Top 100 and Full MCP directory |
| `/mcp/brave-search` | B Brave Search Official MCP reference server for Brave Searc | not linked: Search, Top 100 and Full MCP directory |
| `/mcp/all` | Full directory → | page |
| `/mcp?q=databases` | Databases | page |
| `/mcp?q=search%20%26%20web` | Search & Web | page |
| `/mcp?q=files%20%26%20docs` | Files & Docs | page |
| `/mcp?q=ai%20%26%20memory` | AI & Memory | page |
| `/mcp?q=browser%20automation` | Browser automation | page |
| `/recipes/new` | Share a recipe | not linked: Recipes |
| `/insights/happy-holidays-2026` | Happy Holidays from Influzer: Our 2026 in Numbers December 2 | not linked: Read: the two newest, and All insights |
| `/insights/three-prompts-mcp-server-stays` | Three Prompts That Decide If an MCP Server Stays December 7  | not linked: Read: the two newest, and All insights |
| `/modelspend` | Use ModelSpend | footer |
| `/mcp/promote` | 2 slots open · $249/mo | page |
| `/mcp/scoreboard` | 11 live | footer |
| `/mcp/changes` | what changed | footer |
| `/mcp/influzer-mcp-discovery#install` | Snippets Install JSON Cursor, Claude, ChatGPT, Claude Code,  | footer |
| `/mcp/probe` | API Handshake probe Live tools/list for an HTTPS URL. CI on  | footer |
| `/mcp/browse` | All MCP listings | footer |
| `/webmcp/browse` | All WebMCP sites | footer |
| `/mcp/badge` | README badge | footer |
| `/about` | About | footer |
| `/privacy` | Privacy | footer |
| `/terms` | Terms | footer |
| `/support` | Support | footer |
| `/insights/rss.xml` | RSS | footer |
| `/favicon-generator` | Favicon | footer |
| `/video-to-gif` | Video to GIF | footer |
| `/video-converter` | AVI to MP4 | footer |
| `/meme-generator` | Meme generator | footer |
| `/logo-generator` | Logo | footer |
