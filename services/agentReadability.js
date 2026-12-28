'use strict';

/**
 * Pages and discovery files an agent can read without executing the HTML app.
 * Listing pages stay HTML. The directory itself is searched through Discovery MCP.
 */

const { CHATGPT_LISTING_URL, CLAUDE_LISTING_URL } = require('../data/mcp-discovery-promo');

const SITE = 'https://www.influzer.ai';

const HOME_SENTENCE = 'Find websites agents can actually use';
const HOME_DESCRIPTION =
  'Find websites agents can actually use. Influzer.ai lists WebMCP sites and MCP servers, with the tool list and the setup on each page.';

const DISCOVERY_TOOLS = [
  {
    name: 'search_mcp_servers',
    description:
      'Search the Influzer MCP directory by name, category, or tool capability. Returns summaries with tools indexed, live handshake, and auth gate. Never a safe-to-install badge.',
  },
  {
    name: 'get_mcp_server',
    description:
      'Get one MCP server by slug: tools, transport, remote URL, and install steps for Cursor, Claude, ChatGPT, and ACP.',
  },
  {
    name: 'recommend_mcp_servers',
    description: 'Recommend MCP servers for a workflow or topic, using the topic guides.',
  },
  {
    name: 'list_mcp_topics',
    description: 'List the MCP topic guides and their hub URLs.',
  },
  {
    name: 'resolve_agent_interface',
    description: 'Find the MCP servers or WebMCP sites that fit a task, with connection details, for use with or without a browser.',
  },
  {
    name: 'inspect_vendor_surfaces',
    description: 'All MCP servers and WebMCP sites listed for one vendor.',
  },
  {
    name: 'get_vetted_pack',
    description: 'A curated pack of MCP servers as a ready config.',
  },
];

const MARKDOWN_ALIASES = {
  '/': '/index.md',
  '/index.md': '/index.md',
  '/about': '/about.md',
  '/about.md': '/about.md',
  '/support': '/support.md',
  '/support.md': '/support.md',
  '/privacy': '/privacy.md',
  '/privacy.md': '/privacy.md',
  '/terms': '/terms.md',
  '/terms.md': '/terms.md',
  '/cookie': '/cookie.md',
  '/cookie.md': '/cookie.md',
  '/mcp': '/mcp.md',
  '/mcp.md': '/mcp.md',
  '/webmcp': '/webmcp.md',
  '/webmcp.md': '/webmcp.md',
};

function wantsMarkdown(req) {
  const path = String(req.path || '');
  if (path.endsWith('.md')) return true;
  const accept = String(req.headers?.accept || '');
  let markdown = 0;
  let html = 0;
  for (const part of accept.split(',')) {
    const [rawType, ...params] = part.trim().split(';');
    const type = rawType.trim().toLowerCase();
    const qParam = params.map((item) => item.trim()).find((item) => item.startsWith('q='));
    const q = qParam ? Number(qParam.slice(2)) : 1;
    if (!Number.isFinite(q)) continue;
    if (type === 'text/markdown') markdown = Math.max(markdown, q);
    if (type === 'text/html') html = Math.max(html, q);
  }
  return markdown > 0 && markdown >= html;
}

function serverCard() {
  return {
    serverInfo: {
      name: 'influzer-mcp-discovery',
      version: '1.0.0',
      description:
        'Read-only search of the Influzer MCP directory. No API key. A handshake result is not a safety score.',
      url: `${SITE}/mcp/discovery`,
    },
    transport: {
      type: 'streamable-http',
      url: `${SITE}/mcp/discovery`,
    },
    remotes: [
      {
        type: 'streamable-http',
        url: `${SITE}/mcp/discovery`,
      },
    ],
    authentication: { required: false },
    tools: DISCOVERY_TOOLS,
    documentation: `${SITE}/mcp/discovery/setup`,
  };
}

function ardCatalog() {
  return {
    entries: [
      {
        id: 'influzer-mcp-discovery',
        name: 'Influzer Discovery MCP',
        type: 'mcp',
        url: `${SITE}/.well-known/mcp/server-card.json`,
        representativeQueries: [
          'Find an MCP server for browser automation',
          'What tools does a listed MCP server expose?',
          'How do I connect the Influzer directory from Cursor?',
        ],
      },
      {
        id: 'influzer-agent-skills',
        name: 'Influzer agent skills',
        type: 'skill',
        url: `${SITE}/.well-known/agent-skills/index.json`,
        representativeQueries: ['How should an agent search the Influzer MCP directory?'],
      },
      {
        id: 'influzer-llms-txt',
        name: 'Influzer site index',
        type: 'documentation',
        url: `${SITE}/llms.txt`,
        representativeQueries: ['What pages should an agent read on Influzer?'],
      },
    ],
  };
}

function linkHeaderFor(path) {
  const links = [
    `<${SITE}/llms.txt>; rel="llms-txt"; type="text/plain"`,
    `<${SITE}/.well-known/ard.json>; rel="ard"; type="application/json"`,
    `<${SITE}/.well-known/mcp/server-card.json>; rel="mcp-server-card"; type="application/json"`,
  ];
  const markdownPath = MARKDOWN_ALIASES[path];
  if (markdownPath && path !== markdownPath) {
    links.push(`<${SITE}${markdownPath}>; rel="alternate"; type="text/markdown"`);
  }
  return links.join(', ');
}

function markdownDocument(pathname) {
  const key = pathname === '/index.md' ? '/' : pathname.replace(/\.md$/, '') || '/';
  return PAGES[key] || null;
}

const PAGES = {
  '/': `# ${HOME_SENTENCE}

${HOME_DESCRIPTION}

A handshake is a timed HTTPS initialize and tools/list. It is not a safety score.

## How an agent should read this site

- Search the directory with the Discovery MCP server at ${SITE}/mcp/discovery. It is read-only and needs no key.
- To get one thing done, start with resolve_agent_interface. It returns MCP servers and WebMCP sites with connection details.
- Other tools: search_mcp_servers, get_mcp_server, recommend_mcp_servers, list_mcp_topics, inspect_vendor_surfaces, get_vetted_pack.
- Each listing page has the tool list, the connection URL, and the setup.
- Ask for these pages as text with \`Accept: text/markdown\`, or open the \`.md\` URL.

## Pages

- [About](${SITE}/about.md)
- [MCP directory](${SITE}/mcp.md)
- [WebMCP directory](${SITE}/webmcp.md)
- [Discovery setup](${SITE}/mcp/discovery/setup)
- [Add Discovery to ChatGPT](${CHATGPT_LISTING_URL})
- [Add Discovery to Claude](${CLAUDE_LISTING_URL})
- [Agent skill](${SITE}/skills/influzer-mcp/SKILL.md)
- [Privacy](${SITE}/privacy.md)
- [Contact](${SITE}/support.md)
- [Site index](${SITE}/llms.txt)
`,
  '/about': `# About Influzer.ai

${HOME_DESCRIPTION}

Influzer.ai is operated by Rasmus Mencke. Email [hello@influzer.ai](mailto:hello@influzer.ai) for a listing, Discovery MCP, the newsletter, a privacy request, or a sponsored placement.

- [Contact](${SITE}/support)
- [Privacy](${SITE}/privacy)
- [Terms](${SITE}/terms)
- [Discovery MCP](${SITE}/mcp/discovery)
`,
  '/support': `# Contact Influzer

Email [hello@influzer.ai](mailto:hello@influzer.ai). Include the page URL. For a bug, say what you clicked and what you expected.

- MCP directory: submit or correct a listing at ${SITE}/mcp/submit
- Discovery MCP: connect ${SITE}/mcp/discovery using ${SITE}/mcp/discovery/setup
- Newsletter: use the unsubscribe link in any issue
- Privacy: ask for a copy or deletion at ${SITE}/privacy
- Sponsored placement: ${SITE}/mcp/promote
- Account: sign-in and password reset go through ${SITE}/login
`,
  '/privacy': `# Privacy

Influzer.ai is an MCP directory, a WebMCP catalog, recipes, insights, a read-only Discovery MCP server, and free creative tools.

Influzer operates https://www.influzer.ai. Privacy questions go to hello@influzer.ai or ${SITE}/support.

We store account email and name, newsletter address, listing submissions, WebMCP scan URLs, insight comments, and sponsored-placement contact details. A test credential on a submission is stored with that submission and is not published in the catalog. Card numbers are handled by Stripe and are not stored here.

The full policy, including cookies and deletion requests, is the HTML page at ${SITE}/privacy.
`,
  '/terms': `# Terms

These terms cover the Influzer.ai MCP directory, Discovery MCP, newsletter, accounts, free tools, and the AI Business Blueprint. The full terms are the HTML page at ${SITE}/terms.

Discovery MCP is read-only. A listing's handshake result is not a safety score, and paying for a placement does not change rank.

The AI Business Blueprint is made for one customer. Once it has been sent, the sale is final. If it cannot be delivered, the payment is refunded.
`,
  '/cookie': `# Cookies

Influzer.ai uses a session cookie for accounts, Google Analytics, and AdSense on the logo generator. The full cookie policy is ${SITE}/cookie.
`,
  '/mcp': `# MCP directory

Search MCP servers at ${SITE}/mcp. Every public listing is linked from ${SITE}/mcp/browse.

Each listing has the tool list, the connection URL, and the setup. For a machine, use the Discovery MCP server at ${SITE}/mcp/discovery instead of crawling every listing.
`,
  '/webmcp': `# WebMCP directory

Browse websites that declare tools for agents at ${SITE}/webmcp. Every public site is linked from ${SITE}/webmcp/browse.

WebMCP is a site declaring tools in the browser. It is not an MCP server.
`,
};

function tryMarkdown(req, res) {
  if (!wantsMarkdown(req)) return false;
  const body = markdownDocument(req.path);
  if (!body) return false;
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.setHeader('Vary', 'Accept');
  res.type('text/markdown; charset=utf-8');
  res.send(body);
  return true;
}

function notFoundMarkdown() {
  return `# Page not found

This URL is not a page on Influzer.ai.

- [Home](${SITE}/)
- [Site index](${SITE}/llms.txt)
- [Discovery MCP](${SITE}/mcp/discovery)
`;
}

module.exports = {
  HOME_SENTENCE,
  HOME_DESCRIPTION,
  DISCOVERY_TOOLS,
  wantsMarkdown,
  serverCard,
  ardCatalog,
  linkHeaderFor,
  markdownDocument,
  tryMarkdown,
  notFoundMarkdown,
};
