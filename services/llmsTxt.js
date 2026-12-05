/**
 * /llms.txt body. Counts come from catalog copy. Missing counts are omitted.
 *
 * PageSpeed / Lighthouse Agentic Browsing requires:
 * - a Markdown H1 (`# Title`)
 * - at least one Markdown link `[text](url)`
 * - 50+ characters
 */

function buildLlmsTxt(copy = {}) {
  const lines = [
    '# Influzer.ai',
    '',
    '> MCP server directory and WebMCP catalog for AI agents. A handshake is a timed HTTPS initialize and tools/list. The verification grade is not a safety score.',
    '',
  ];
  if (copy.countSentence) {
    lines.push(String(copy.countSentence));
    lines.push('');
  }
  if (copy.updated) {
    lines.push(`Catalog updated: ${copy.updated}`);
    lines.push('');
  }
  lines.push(
    '## Pages',
    '- [Home](https://www.influzer.ai/)',
    '- [Home as Markdown](https://www.influzer.ai/index.md)',
    '- [About](https://www.influzer.ai/about)',
    '- [Privacy](https://www.influzer.ai/privacy)',
    '- [Contact](https://www.influzer.ai/support)',
    '- [MCP directory](https://www.influzer.ai/mcp)',
    '- [All MCP servers](https://www.influzer.ai/mcp/all)',
    '- [Handshake methodology](https://www.influzer.ai/methodology)',
    '- [Methodology as Markdown](https://www.influzer.ai/methodology.md)',
    '- [Discovery MCP setup](https://www.influzer.ai/mcp/discovery/setup)',
    '- [Live handshake scoreboard](https://www.influzer.ai/mcp/scoreboard)',
    '- [MCP allowlist / policy pack](https://www.influzer.ai/mcp/allowlist)',
    '- [Handshake changes](https://www.influzer.ai/mcp/changes)',
    '- [WebMCP directory](https://www.influzer.ai/webmcp)',
    '- [MCP recipes](https://www.influzer.ai/recipes)',
    '- [Recipes as Markdown](https://www.influzer.ai/recipes.md)',
    '- [Insights](https://www.influzer.ai/insights)',
    '- [Insights as Markdown](https://www.influzer.ai/insights.md)',
    '- [Briefs](https://www.influzer.ai/news)',
    '- [Briefs as Markdown](https://www.influzer.ai/news.md)',
    '- [Get started with MCP servers](https://www.influzer.ai/insights/get-started-with-mcp-servers)',
    '- [All MCP listings](https://www.influzer.ai/mcp/browse)',
    '- [All WebMCP sites](https://www.influzer.ai/webmcp/browse)',
    '- [MCP sitemap](https://www.influzer.ai/sitemap-mcp.xml)',
    '- [WebMCP sitemap](https://www.influzer.ai/sitemap-webmcp.xml)',
    '',
    '## Clients',
    '- [Discovery MCP endpoint](https://www.influzer.ai/mcp/discovery) — read-only, no auth',
    '- [Discovery setup guide](https://www.influzer.ai/mcp/discovery/setup)',
    '- [Server card](https://www.influzer.ai/.well-known/mcp/server-card.json)',
    '- [Agent resource catalog](https://www.influzer.ai/.well-known/ard.json)',
    '- [Allowlist guide](https://www.influzer.ai/mcp/allowlist)',
    '- [Probe a server](https://www.influzer.ai/mcp/probe)',
    '',
    'Ask for the home, about, contact, privacy, terms, cookies, MCP, WebMCP, methodology, insights, briefs, recipes, and Discovery setup pages as text with `Accept: text/markdown`, or open the `.md` URL. [robots.txt](https://www.influzer.ai/robots.txt) allows public HTML for search and AI crawlers and disallows `/api/`, accounts, and the Discovery JSON endpoint. Prefer the HTML guides and Discovery MCP over API routes.',
    '',
    'HTML indexes at `/mcp/browse` and `/webmcp/browse` list every public MCP listing and every public WebMCP site. [Sitemap](https://www.influzer.ai/sitemap.xml) includes insights, news, and topic pages, plus listings with indexed tools, a manual entry, or a top placement, and the WebMCP sites with the most tools.',
    '',
  );
  return lines.join('\n');
}

module.exports = { buildLlmsTxt };
