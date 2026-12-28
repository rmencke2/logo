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
    '- [Discovery MCP setup](https://www.influzer.ai/mcp/discovery/setup)',
    '- [Live handshake scoreboard](https://www.influzer.ai/mcp/scoreboard)',
    '- [MCP allowlist / policy pack](https://www.influzer.ai/mcp/allowlist)',
    '- [Business Top 100 MCP servers](https://www.influzer.ai/mcp/business)',
    '- [Handshake changes](https://www.influzer.ai/mcp/changes)',
    '- [WebMCP directory](https://www.influzer.ai/webmcp)',
    '- [MCP recipes](https://www.influzer.ai/recipes)',
    '- [Insights](https://www.influzer.ai/insights)',
    '- [Get started with MCP servers](https://www.influzer.ai/insights/get-started-with-mcp-servers)',
    '- [All MCP listings](https://www.influzer.ai/mcp/browse)',
    '- [All WebMCP sites](https://www.influzer.ai/webmcp/browse)',
    '- [MCP sitemap](https://www.influzer.ai/sitemap-mcp.xml)',
    '- [WebMCP sitemap](https://www.influzer.ai/sitemap-webmcp.xml)',
    '- [Vendors with an MCP server and a WebMCP site](https://www.influzer.ai/sitemap-vendors.xml), one page each at `/vendors/{domain}`',
    '',
    '## Clients',
    '- [Discovery MCP endpoint](https://www.influzer.ai/mcp/discovery) — read-only, no auth',
    '- [Add Discovery to ChatGPT](https://www.influzer.ai/mcp/discovery/setup?client=chatgpt)',
    '- [Add Discovery to Claude](https://www.influzer.ai/mcp/discovery/setup?client=claude)',
    '- [Discovery setup guide](https://www.influzer.ai/mcp/discovery/setup)',
    '- [Server card](https://www.influzer.ai/.well-known/mcp/server-card.json)',
    '- [Agent resource catalog](https://www.influzer.ai/.well-known/ard.json)',
    '- [Allowlist guide](https://www.influzer.ai/mcp/allowlist)',
    '- [Allowlist API](https://www.influzer.ai/api/v1/mcp/allowlist)',
    '- [Probe a server](https://www.influzer.ai/mcp/probe)',
    '- [Status badge for a README](https://www.influzer.ai/mcp/badge)',
    '',
    'Ask for the home, about, contact, privacy, MCP, and WebMCP pages as text with `Accept: text/markdown`, or open the `.md` URL. [robots.txt](https://www.influzer.ai/robots.txt) disallows `/api/`. Prefer the HTML guides and Discovery MCP over API routes.',
    '',
    'HTML indexes at `/mcp/browse` and `/webmcp/browse` list every public MCP listing and every public WebMCP site. [Sitemap](https://www.influzer.ai/sitemap.xml) includes insights, news, and topic pages, plus listings with indexed tools, a manual entry, or a top placement, and the WebMCP sites with the most tools.',
    '',
  );
  return lines.join('\n');
}

module.exports = { buildLlmsTxt };
