/**
 * Influzer MCP Discovery — promotion copy, setup instructions, starter kits.
 */

const MCP_DISCOVERY_ENDPOINT = 'https://www.influzer.ai/mcp/discovery';
const MCP_DISCOVERY_PAGE = 'https://www.influzer.ai/mcp/influzer-mcp-discovery';
const MCP_DISCOVERY_SETUP = 'https://www.influzer.ai/mcp/discovery/setup';
const MCP_DISCOVERY_STARTERS = 'https://www.influzer.ai/mcp/discovery/starters';

/** Public directory listings. One click from here to a working connection. */
const CHATGPT_LISTING_URL =
  'https://chatgpt.com/plugins/plugin_asdk_app_6b1d8d0de6e081918352b2ac568f19a0';
const CLAUDE_LISTING_URL =
  'https://claude.ai/plugins/id/plugin_01UDJbMuGNwgNu8VeCmspC1R?via=directory';

const DIRECTORY_INSTALLS = [
  { id: 'chatgpt', label: 'Add to ChatGPT', url: CHATGPT_LISTING_URL },
  { id: 'claude', label: 'Add to Claude', url: CLAUDE_LISTING_URL },
];

const CURSOR_CONFIG = {
  mcpServers: {
    'influzer-discovery': {
      url: MCP_DISCOVERY_ENDPOINT,
    },
  },
};

const CLAUDE_CODE_COMMAND =
  'claude mcp add --transport http influzer-discovery \\\n  https://www.influzer.ai/mcp/discovery';

/** The same server for each client: a link that installs it where the client has one, and the text to paste. */
function getConnectClients() {
  const name = 'influzer-discovery';
  const url = MCP_DISCOVERY_ENDPOINT;
  const cursorConfig = Buffer.from(JSON.stringify({ url })).toString('base64');
  return [
    {
      id: 'cursor', label: 'Cursor',
      action: { label: 'Add to Cursor', href: `cursor://anysphere.cursor-deeplink/mcp/install?name=${name}&config=${encodeURIComponent(cursorConfig)}` },
      hint: 'Cursor opens and asks you to confirm. Or paste this into .cursor/mcp.json:',
      code: JSON.stringify(CURSOR_CONFIG, null, 2),
    },
    {
      id: 'claude-code', label: 'Claude Code',
      hint: 'Run this in your terminal:',
      code: `claude mcp add --transport http ${name} ${url}`,
    },
    {
      id: 'claude', label: 'Claude',
      action: { label: 'Add to Claude', href: CLAUDE_LISTING_URL },
      hint: 'For Claude Desktop, web and mobile. Or go to Settings, Connectors, add a custom connector and paste this address:',
      code: url,
    },
    {
      id: 'chatgpt', label: 'ChatGPT',
      action: { label: 'Add to ChatGPT', href: CHATGPT_LISTING_URL },
      hint: 'Or turn on Developer mode, create a custom connector without sign-in and paste this address:',
      code: url,
    },
    {
      id: 'vscode', label: 'VS Code',
      action: { label: 'Add to VS Code', href: `vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name, type: 'http', url }))}` },
      hint: 'VS Code opens and asks you to confirm. Or paste this into .mcp.json in your project:',
      code: JSON.stringify({ mcpServers: { [name]: { type: 'http', url } } }, null, 2),
    },
    {
      id: 'other', label: 'Other',
      hint: 'Any client that speaks Streamable HTTP. No sign-in and no key. Use this address:',
      code: url,
    },
  ];
}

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
  const setupUrl = `${MCP_DISCOVERY_SETUP}${ref}${ref ? '&' : '?'}client=cursor`;
  return {
    slug: 'influzer-mcp-discovery',
    endpoint: MCP_DISCOVERY_ENDPOINT,
    pageUrl: MCP_DISCOVERY_PAGE,
    installs: DIRECTORY_INSTALLS,
    setupUrl,
    setupUrlBase: `${MCP_DISCOVERY_SETUP}${ref}`,
    startersUrl: `${MCP_DISCOVERY_STARTERS}${ref}`,
    provider: 'Influzer.ai',
    statusLine: 'Now in ChatGPT and Claude',
    eyebrow: 'Now in ChatGPT and Claude · Read-only · No auth',
    headline: 'Find MCP servers from inside ChatGPT or Claude',
    blurb: countPhrase
      ? `Ask ChatGPT or Claude for the MCP server you need. Search ${countPhrase} by capability, compare options, and copy install snippets from chat — not a SAFE badge.`
      : 'Ask ChatGPT or Claude for the MCP server you need. Search the Influzer catalog by capability, compare options, and copy install snippets from chat — not a SAFE badge.',
    cta: 'Cursor and Claude Code setup',
    promoCta: 'Cursor and Claude Code setup',
    secondaryCta: 'View listing',
    promoBlurb: countPhrase
      ? `Ask ChatGPT or Claude for the MCP server you need. Search ${countPhrase} by capability without leaving chat. Read-only, no auth.`
      : 'Ask ChatGPT or Claude for the MCP server you need. Search the Influzer catalog by capability without leaving chat. Read-only, no auth.',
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
      'generate_mcp_stack_export',
      'resolve_agent_interface',
      'inspect_vendor_surfaces',
      'get_vetted_pack',
    ],
  };
}

function getDiscoverySetupGuide() {
  return {
    endpoint: MCP_DISCOVERY_ENDPOINT,
    pageUrl: MCP_DISCOVERY_PAGE,
    startersUrl: MCP_DISCOVERY_STARTERS,
    installs: DIRECTORY_INSTALLS,
    cursorConfigJson: JSON.stringify(CURSOR_CONFIG, null, 2),
    claudeCodeCommand: CLAUDE_CODE_COMMAND,
    clients: [
      {
        id: 'claude',
        tab: 'Claude',
        name: 'Claude (Desktop, web, mobile)',
        summary:
          'Live in the Claude directory. Open the listing and add it, or add the URL as a custom Web connector.',
        installUrl: CLAUDE_LISTING_URL,
        installLabel: 'Add to Claude',
        steps: [
          'Open the listing with the button above. Claude asks you to sign in first.',
          'Add Influzer MCP Discovery from the listing.',
          'Start a new chat and ask for the kind of server you need.',
        ],
        manualSteps: [
          'Settings → Connectors → Add connector → Custom → Web (claude.ai/customize/connectors).',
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
          'Live in the ChatGPT plugin directory as “Influzer Discovery”. No Developer mode needed.',
        installUrl: CHATGPT_LISTING_URL,
        installLabel: 'Add to ChatGPT',
        steps: [
          'Open the listing with the button above and choose Connect. ChatGPT asks you to sign in first.',
          'Start a new chat and ask for the kind of server you need.',
        ],
        manualSteps: [
          'Settings → Apps & Connectors → Advanced → enable Developer mode (beta).',
          'Connectors → Create (custom connector).',
          'Name: Influzer MCP Discovery · Description: Search the Influzer MCP directory by capability.',
          'MCP server URL: https://www.influzer.ai/mcp/discovery (include /discovery).',
          'Authentication: None — our server is public read-only.',
          'Create, approve access, then enable it per chat via + → More → Developer mode.',
        ],
        note: 'If the plugin directory is not available on your account, use the Developer mode steps. ChatGPT needs a public HTTPS URL. Localhost will not work.',
        docsUrl: 'https://platform.openai.com/docs/mcp',
        highlight: true,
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
  CHATGPT_LISTING_URL,
  CLAUDE_LISTING_URL,
  getDiscoveryPromo,
  getConnectClients,
  getDiscoverySetupGuide,
  getDiscoveryStarterKits,
};
