/**
 * Influzer MCP Discovery — promotion copy, setup instructions, starter kits.
 */

const MCP_DISCOVERY_ENDPOINT = 'https://www.influzer.ai/mcp/discovery';
const MCP_DISCOVERY_PAGE = 'https://www.influzer.ai/mcp/influzer-mcp-discovery';
const MCP_DISCOVERY_SETUP = 'https://www.influzer.ai/mcp/discovery/setup';
const MCP_DISCOVERY_STARTERS = 'https://www.influzer.ai/mcp/discovery/starters';

const CURSOR_CONFIG = {
  mcpServers: {
    'influzer-discovery': {
      url: MCP_DISCOVERY_ENDPOINT,
    },
  },
};

const CLAUDE_CODE_COMMAND =
  'claude mcp add --transport http influzer-discovery \\\n  https://www.influzer.ai/mcp/discovery';

function resolveListedCount(explicit) {
  const n = Number(explicit);
  if (Number.isFinite(n) && n >= 0) return Math.trunc(n);
  if (explicit != null && explicit !== '') return null;
  try {
    const { getCatalogStats } = require('../services/mcpDirectoryService');
    const listed = getCatalogStats().serversListed;
    return Number.isFinite(listed) ? listed : null;
  } catch (err) {
    return null;
  }
}

function listedPhrase(explicit) {
  const { formatExactCount } = require('../services/mcpCatalogStats');
  const label = formatExactCount(resolveListedCount(explicit));
  return label ? `${label} servers listed` : null;
}

function getDiscoveryPromo(options = {}) {
  const countPhrase = listedPhrase(options.serverCount);
  const ref = options.ref ? `?ref=${encodeURIComponent(options.ref)}` : '';
  const setupUrl = `${MCP_DISCOVERY_SETUP}${ref}${ref ? '&' : '?'}client=claude`;
  return {
    slug: 'influzer-mcp-discovery',
    endpoint: MCP_DISCOVERY_ENDPOINT,
    pageUrl: MCP_DISCOVERY_PAGE,
    setupUrl,
    setupUrlBase: `${MCP_DISCOVERY_SETUP}${ref}`,
    startersUrl: `${MCP_DISCOVERY_STARTERS}${ref}`,
    provider: 'Influzer.ai',
    statusLine: 'Live in the Claude directory',
    eyebrow: 'Live in Claude directory · Read-only · No auth',
    headline: 'An MCP server for MCP servers',
    blurb: countPhrase
      ? `Now in the Claude directory. Search ${countPhrase} by capability, compare options, and copy install snippets from chat — not a SAFE badge.`
      : 'Now in the Claude directory. Search the Influzer catalog by capability, compare options, and copy install snippets from chat — not a SAFE badge.',
    cta: 'Connect in Claude',
    promoCta: 'Connect in Claude',
    secondaryCta: 'View listing',
    promoBlurb: countPhrase
      ? `An MCP server for MCP servers — live in the Claude directory. Search ${countPhrase} by capability without leaving chat. Read-only, no auth.`
      : 'An MCP server for MCP servers — live in the Claude directory. Search the Influzer catalog by capability without leaving chat. Read-only, no auth.',
    directoryHref: MCP_DISCOVERY_PAGE,
    featured: true,
    tools: [
      'search_mcp_servers',
      'get_mcp_server',
      'recommend_mcp_servers',
      'list_mcp_topics',
      'compare_mcp_servers',
      'generate_mcp_config',
      'build_mcp_stack',
      'check_mcp_server_health',
    ],
  };
}

function getDiscoverySetupGuide() {
  return {
    endpoint: MCP_DISCOVERY_ENDPOINT,
    pageUrl: MCP_DISCOVERY_PAGE,
    startersUrl: MCP_DISCOVERY_STARTERS,
    cursorConfigJson: JSON.stringify(CURSOR_CONFIG, null, 2),
    claudeCodeCommand: CLAUDE_CODE_COMMAND,
    clients: [
      {
        id: 'claude',
        tab: 'Claude',
        name: 'Claude (Desktop, web, mobile)',
        summary:
          'Live in the Claude directory. Search “Influzer MCP Discovery” under Connectors / Directory, or add the URL as a custom Web connector.',
        steps: [
          'In Claude, open Connectors / Directory and search “Influzer MCP Discovery” (fastest path).',
          'Or: Settings → Connectors → Add connector → Custom → Web (claude.ai/customize/connectors).',
          'Name it “Influzer MCP Discovery”.',
          'URL: https://www.influzer.ai/mcp/discovery',
          'Leave OAuth blank — this server is read-only and needs no auth.',
          'Save, start a new chat, and enable the connector for that conversation.',
        ],
        note: 'Directory listing is live. Remote connectors need a public HTTPS URL. Free plans can add one custom connector; Pro/Max/Team get more.',
        docsUrl: 'https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp',
        highlight: true,
      },
      {
        id: 'chatgpt',
        tab: 'ChatGPT',
        name: 'ChatGPT',
        summary:
          'OpenAI directory listing is in review. Until it ships, enable Developer Mode and add our /mcp/discovery URL as a custom connector.',
        steps: [
          'Settings → Apps & Connectors → Advanced → enable Developer mode (beta).',
          'Connectors → Create (custom connector).',
          'Name: Influzer MCP Discovery · Description: Search the Influzer MCP directory by capability.',
          'MCP server URL: https://www.influzer.ai/mcp/discovery (include /discovery).',
          'Authentication: None — our server is public read-only.',
          'Create, approve access, then enable it per chat via + → More → Developer mode.',
        ],
        note: 'ChatGPT directory submission is in review — not published yet. The public HTTPS endpoint already works via Developer Mode. Localhost will not work.',
        docsUrl: 'https://platform.openai.com/docs/mcp',
      },
      {
        id: 'cursor',
        tab: 'Cursor',
        name: 'Cursor',
        summary: 'Paste one URL into MCP settings — the fastest path for developers.',
        steps: [
          'Open Cursor → Settings → MCP (or edit .cursor/mcp.json in your project).',
          'Add a remote server entry with the discovery URL.',
          'Reload MCP / restart Cursor.',
          'In Agent mode, ask it to search Influzer for a server.',
        ],
        note: 'Project-level config lives in .cursor/mcp.json so you can share discovery with your team.',
        configLabel: 'Cursor / VS Code MCP config (.cursor/mcp.json)',
        codeKey: 'cursor',
        docsUrl: 'https://docs.cursor.com/context/mcp',
      },
      {
        id: 'claude-code',
        tab: 'Claude Code',
        name: 'Claude Code (CLI)',
        summary: 'Register the remote URL via the Claude Code MCP command.',
        steps: [
          'Add the server via the CLI (command below).',
          'Verify with: claude mcp list',
          'Use in session: ask Claude Code to search or recommend MCP servers from Influzer.',
        ],
        note: 'If the HTTP transport flag differs in your CLI version, use Settings → Connectors on claude.ai instead.',
        configLabel: 'Terminal',
        codeKey: 'claude-code',
      },
    ],
    examplePrompts: [
      'Search Influzer for MCP servers that can scrape URLs to markdown',
      'Recommend MCP servers for a coding agent stack with GitHub and docs lookup',
      'Get full setup details for the Playwright MCP from Influzer',
      'List Influzer topic guides for browser automation',
      'Compare github and playwright-mcp side by side',
      'Build an MCP stack for a support bot that reads Zendesk and writes to Linear',
      'Generate a Cursor mcp.json snippet for github',
    ],
    mcpApps: {
      extension: 'io.modelcontextprotocol/ui',
      workbench: 'ui://influzer-discovery/workbench.html',
      summary:
        'On Claude and ChatGPT (MCP Apps hosts), Discovery tools can open an interactive workbench: explore servers, open detail, compare, copy install configs, and build a stack. Text-only clients (including Cursor today) still get concise tool text — the UI is optional.',
      hosts: [
        'Claude custom connector (MCP Apps UI when the host supports it)',
        'ChatGPT developer mode custom connector',
        'Any host implementing MCP Apps (io.modelcontextprotocol/ui)',
      ],
      note: 'Fullscreen / picture-in-picture depend on the host. We declare inline, fullscreen, and pip; the host chooses what it actually offers.',
    },
  };
}

/**
 * Persona starter kits — Discovery + a few complementary servers for Cursor.
 * Secrets stay as ${env:VAR}; Discovery itself needs no auth.
 */
function getDiscoveryStarterKits() {
  return [
    {
      id: 'coding-agent',
      title: 'Coding agent stack',
      audience: 'Developers in Cursor / Claude Code',
      blurb:
        'Discover tools on demand, then keep GitHub + docs lookup in the repo. Discovery stays read-only; secrets stay in env.',
      prompt: 'Search Influzer for MCP servers for a coding agent with GitHub and docs lookup',
      cursorConfig: {
        mcpServers: {
          'influzer-discovery': { url: MCP_DISCOVERY_ENDPOINT },
          github: {
            command: 'npx',
            args: ['-y', '@modelcontextprotocol/server-github'],
            env: { GITHUB_PERSONAL_ACCESS_TOKEN: '${env:GITHUB_TOKEN}' },
          },
          context7: {
            command: 'npx',
            args: ['-y', '@upstash/context7-mcp'],
          },
        },
      },
    },
    {
      id: 'browser-automation',
      title: 'Browser & scrape stack',
      audience: 'Builders automating the web',
      blurb:
        'Find scrape/crawl MCPs via Discovery, then pin a primary browser or scrape server once you shortlist.',
      prompt: 'Search Influzer for MCP servers that can scrape URLs to markdown',
      cursorConfig: {
        mcpServers: {
          'influzer-discovery': { url: MCP_DISCOVERY_ENDPOINT },
          playwright: {
            command: 'npx',
            args: ['-y', '@playwright/mcp@latest'],
          },
        },
      },
    },
    {
      id: 'research-pm',
      title: 'Research & PM stack',
      audience: 'PMs and researchers in Claude / ChatGPT',
      blurb:
        'Start with Discovery in chat connectors (no local install). Ask for topic guides and compare servers before approving writes.',
      prompt: 'List Influzer topic guides for browser automation and recommend a shortlist',
      cursorConfig: {
        mcpServers: {
          'influzer-discovery': { url: MCP_DISCOVERY_ENDPOINT },
        },
      },
      note: 'For Claude Desktop / ChatGPT, use the Setup guide tabs instead of this JSON — same Discovery URL.',
    },
  ].map((kit) => ({
    ...kit,
    cursorConfigJson: JSON.stringify(kit.cursorConfig, null, 2),
  }));
}

module.exports = {
  MCP_DISCOVERY_ENDPOINT,
  MCP_DISCOVERY_PAGE,
  MCP_DISCOVERY_SETUP,
  MCP_DISCOVERY_STARTERS,
  getDiscoveryPromo,
  getDiscoverySetupGuide,
  getDiscoveryStarterKits,
};
