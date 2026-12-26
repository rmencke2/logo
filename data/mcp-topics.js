/**
 * MCP topic hub definitions — capability-focused guides (browser automation, RAG, PDF, etc.)
 */

const MCP_TOPICS = [
  {
    slug: 'browser-automation-mcp',
    title: 'Browser Automation MCP Servers',
    shortTitle: 'Browser Automation',
    metaDescription:
      'Compare MCP servers for browser automation — Playwright, Puppeteer, Chrome DevTools, screenshots, navigation, and agent-driven web QA.',
    intro:
      'Give AI agents a real browser for QA, research, screenshots, and page inspection. Compare servers by engine, transport, and indexed tools.',
    keywords: [
      'browser', 'playwright', 'puppeteer', 'chrome', 'devtools', 'selenium',
      'screenshot', 'navigate', 'automation', 'skyvern', 'browserbase',
    ],
    toolPatterns: [
      /browser_/i, /screenshot/i, /navigate/i, /click/i, /playwright/i,
      /puppeteer/i, /devtools/i, /page_snapshot/i, /snapshot/i,
    ],
    categories: ['Search & Web', 'Dev Tools', 'Files & Docs'],
    checklist: [
      'Choose a browser automation server based on the actions and browser engine you need.',
      'Install the server package or follow the repository setup instructions.',
      'Add the command or remote endpoint to your MCP client configuration.',
      'Verify a small navigation, screenshot, and page-inspection task before relying on longer workflows.',
    ],
    chooseTips: [
      'Check support for screenshots, DOM or accessibility snapshots, console logs, and JavaScript execution.',
      'Prefer servers with clear sandboxing, browser session, and permission behavior.',
      'Use Playwright or Chrome DevTools specific servers when your workflow depends on those exact APIs.',
    ],
    faqs: [
      {
        q: 'What is Browser Automation MCP?',
        a: 'Browser Automation MCP connects an AI client to a browser automation layer so agents can navigate pages, inspect UI state, capture screenshots, and run browser tasks through MCP.',
        aPlain:
          'Browser Automation MCP connects an AI client to a browser layer so agents can navigate, inspect, and screenshot pages.',
      },
      {
        q: 'Is Browser Automation MCP only for testing?',
        a: 'No. Testing is common, but the same capability is useful for web research, scraping, visual QA, debugging, and workflows where an agent needs to interact with real websites.',
        aPlain:
          'Browser automation MCP is useful for testing, research, scraping, visual QA, and debugging — not just E2E tests.',
      },
      {
        q: 'Should I choose Playwright MCP or a general browser MCP server?',
        a: 'Use <a href="/mcp/playwright">Playwright MCP</a> when you specifically want Playwright actions and repeatable test-style flows. Use a broader browser MCP server when you need discovery, screenshots, or page inspection across a wider workflow.',
        aPlain:
          'Use Playwright MCP for Playwright-specific flows; use broader browser servers for general page inspection.',
      },
    ],
    preferredSlugs: ['playwright-mcp', 'playwright'],
    relatedSlugs: ['web-scraping-mcp', 'coding-agent-mcp'],
    searchQuery: 'browser playwright screenshot',
  },
  {
    slug: 'web-scraping-mcp',
    title: 'Web Scraping MCP Servers',
    shortTitle: 'Web Scraping',
    metaDescription:
      'Compare MCP servers for web scraping — page extraction, crawling, structured data, browser rendering, and agent workflows that need reliable web data.',
    intro:
      'Turn URLs into structured content for agents. Compare scraping, crawling, and search servers with indexed tool lists and setup steps.',
    keywords: [
      'scrape', 'crawl', 'firecrawl', 'extract', 'markdown', 'html', 'web',
      'fetch', 'spider', 'render', 'jina', 'exa',
    ],
    toolPatterns: [
      /scrape/i, /crawl/i, /extract/i, /fetch_url/i, /map_site/i,
      /read_page/i, /web_search/i, /search_web/i,
    ],
    categories: ['Search & Web'],
    checklist: [
      'Decide whether you need raw HTML, clean markdown, or structured JSON from pages.',
      'Check rate limits, auth requirements, and whether the server uses headless browsers.',
      'Add the MCP server to your client and test on a single URL before batch jobs.',
      'Treat scraped content as untrusted input — never pipe it straight into prod config.',
    ],
    chooseTips: [
      'Firecrawl-style servers excel at URL → markdown for LLM consumption.',
      'Search + scrape combos (Exa, Jina) work well for research agents.',
      'Browser-based scrapers handle JavaScript-heavy sites; HTTP-only servers are faster for static pages.',
    ],
    faqs: [
      {
        q: 'What is Web Scraping MCP?',
        a: 'Web Scraping MCP servers expose tools that fetch, parse, and structure web page content so AI agents can research, extract data, or ground responses in live pages.',
        aPlain:
          'Web Scraping MCP servers let agents fetch and structure web page content through standardized tools.',
      },
      {
        q: 'Scraping MCP vs browser automation MCP?',
        a: 'Scraping servers focus on <strong>content extraction</strong> (markdown, JSON, metadata). Browser automation servers focus on <strong>interaction</strong> (clicks, forms, multi-step flows). Many teams use both.',
        aPlain:
          'Scraping MCP focuses on content extraction; browser automation focuses on page interaction.',
      },
    ],
    preferredSlugs: ['firecrawl'],
    relatedSlugs: ['browser-automation-mcp', 'rag-mcp'],
    searchQuery: 'scrape crawl firecrawl',
  },
  {
    slug: 'rag-mcp',
    title: 'RAG MCP Servers',
    shortTitle: 'RAG & Memory',
    metaDescription:
      'Find MCP servers for retrieval-augmented generation — vector search, embeddings, knowledge bases, persistent memory, and source-grounded context.',
    intro:
      'Ground agent responses in your data. Compare memory layers, vector stores, and retrieval servers with searchable tool indexes.',
    keywords: [
      'memory', 'rag', 'vector', 'embedding', 'knowledge', 'retrieval',
      'semantic', 'search_nodes', 'chroma', 'pinecone', 'mem0', 'notebook',
    ],
    toolPatterns: [
      /memory/i, /search_nodes/i, /add_memory/i, /retrieve/i, /embed/i,
      /vector/i, /knowledge/i, /recall/i, /query_documents/i,
    ],
    categories: ['AI & Memory', 'Databases', 'Search & Web'],
    checklist: [
      'Decide between session memory (short-term) and persistent knowledge bases (long-term).',
      'Check whether embeddings run locally or require a cloud API key.',
      'Verify citation or source-return behavior before compliance-sensitive workflows.',
      'Pair RAG MCP with action-oriented servers when agents need to do more than retrieve.',
    ],
    chooseTips: [
      'Mem0 and Memory MCP are popular for cross-session agent recall.',
      'Vector DB MCP servers (Pinecone, Chroma) suit large document corpora.',
      'RAG retrieves information; MCP also enables actions — use both when building agents.',
    ],
    faqs: [
      {
        q: 'What is RAG MCP?',
        a: 'RAG MCP servers connect agents to retrieval systems — vector databases, document stores, or memory layers — so responses can be grounded in your authoritative data instead of model training alone.',
        aPlain:
          'RAG MCP servers connect agents to retrieval and memory systems for grounded responses.',
      },
      {
        q: 'MCP vs RAG — are they the same thing?',
        a: 'No. <a href="/insights/what-is-model-context-protocol">MCP</a> is a protocol for tools and actions; RAG is a technique for retrieving text to augment prompts. MCP servers can <em>implement</em> RAG workflows, but MCP also covers databases, browsers, ticketing, and more.',
        aPlain:
          'MCP is a tool protocol; RAG is a retrieval technique. MCP servers can implement RAG workflows.',
      },
    ],
    preferredSlugs: ['memory', 'chroma'],
    relatedSlugs: ['pdf-mcp', 'coding-agent-mcp'],
    searchQuery: 'memory vector knowledge rag',
  },
  {
    slug: 'openapi-mcp',
    title: 'OpenAPI MCP Servers',
    shortTitle: 'OpenAPI & APIs',
    metaDescription:
      'Compare MCP servers that turn OpenAPI specs, REST endpoints, and developer docs into agent-usable tools.',
    intro:
      'Expose existing REST APIs as MCP tools without hand-writing every integration. Compare OpenAPI bridges and API gateways in our catalog.',
    keywords: [
      'openapi', 'swagger', 'rest', 'api', 'graphql', 'endpoint', 'http',
      'postman', 'wayforth', 'gateway',
    ],
    toolPatterns: [
      /openapi/i, /swagger/i, /execute_api/i, /call_endpoint/i, /http_request/i,
      /rest_/i, /api_/i,
    ],
    categories: ['Dev Tools', 'Automation', 'Cloud & Infra'],
    checklist: [
      'Start from an OpenAPI spec or a well-documented REST surface you already operate.',
      'Scope tools narrowly — expose high-value actions, not every CRUD endpoint.',
      'Use read-only credentials while testing agent behavior.',
      'Read <a href="/insights/mcp-builders-api-to-mcp-in-one-afternoon">MCP Builders Chapter 1</a> for a producer walkthrough.',
    ],
    chooseTips: [
      'Generic OpenAPI-to-MCP bridges ship fast but need careful tool naming for agents.',
      'Vendor-first-party MCP servers usually have better tool descriptions than auto-generated wrappers.',
      'Pair with OAuth-aware servers when APIs require user-scoped tokens.',
    ],
    faqs: [
      {
        q: 'What is OpenAPI MCP?',
        a: 'OpenAPI MCP servers convert REST API specifications into discoverable MCP tools — letting agents call endpoints with structured inputs instead of bespoke integration code.',
        aPlain:
          'OpenAPI MCP servers convert REST API specs into discoverable MCP tools for agents.',
      },
      {
        q: 'OpenAPI MCP vs hand-built MCP servers?',
        a: 'Auto-generated OpenAPI bridges are fast to deploy; hand-built servers let you curate tool names, descriptions, and permission boundaries for safer agent behavior.',
        aPlain:
          'OpenAPI bridges are fast; hand-built servers offer better curation and safety boundaries.',
      },
    ],
    preferredSlugs: [],
    relatedSlugs: ['coding-agent-mcp', 'web-scraping-mcp'],
    searchQuery: 'openapi rest api',
  },
  {
    slug: 'pdf-mcp',
    title: 'PDF MCP Servers',
    shortTitle: 'PDF & Documents',
    metaDescription:
      'Find MCP servers for PDF parsing, document extraction, OCR, conversion, summarization, and agent workflows around files.',
    intro:
      'Let agents read, extract, and summarize documents. Compare PDF parsers, OCR tools, and file-system bridges with indexed capabilities.',
    keywords: [
      'pdf', 'document', 'ocr', 'extract', 'parse', 'docx', 'markdown',
      'file', 'reader', 'summarize',
    ],
    toolPatterns: [
      /pdf/i, /document/i, /ocr/i, /extract_text/i, /read_file/i,
      /parse_/i, /convert_/i,
    ],
    categories: ['Files & Docs', 'AI & Memory'],
    checklist: [
      'Confirm whether processing runs locally (privacy) or via a cloud API.',
      'Test on a representative PDF — scanned pages need OCR-capable servers.',
      'Check output format (plain text, markdown, structured JSON) matches your agent pipeline.',
      'Scope filesystem access narrowly when combining PDF tools with local file servers.',
    ],
    chooseTips: [
      'Local PDF RAG servers keep documents on-device — good for compliance-sensitive workflows.',
      'Cloud OCR APIs handle scanned documents better than basic text extractors.',
      'Combine PDF MCP with RAG memory servers for searchable document corpora.',
    ],
    faqs: [
      {
        q: 'What is PDF MCP?',
        a: 'PDF MCP servers expose document parsing, extraction, OCR, and summarization as callable tools — so agents can work with PDFs and office files without custom scripts.',
        aPlain:
          'PDF MCP servers expose document parsing and extraction as agent-callable tools.',
      },
    ],
    preferredSlugs: [],
    relatedSlugs: ['rag-mcp', 'coding-agent-mcp'],
    searchQuery: 'pdf document extract ocr',
  },
  {
    slug: 'coding-agent-mcp',
    title: 'Coding Agent MCP Servers',
    shortTitle: 'Coding Agents',
    metaDescription:
      'Build a practical MCP stack for coding agents — repository context, pull requests, documentation lookup, local files, and browser QA.',
    intro:
      'The default toolkit for AI coding assistants: repos, docs, filesystem, issues, and browser verification — with setup steps for Cursor and Claude.',
    keywords: [
      'github', 'gitlab', 'context7', 'filesystem', 'linear', 'jira',
      'repository', 'pull request', 'devtools', 'source control',
    ],
    toolPatterns: [
      /search_code/i, /create_issue/i, /get_file_contents/i, /get_file\b/i,
      /create_pull_request/i, /pull_request/i, /list_commits/i, /resolve.?library/i,
      /\brepository\b/i,
    ],
    categories: ['Dev Tools', 'Communication', 'Files & Docs'],
    checklist: [
      'Start with filesystem + GitHub + live docs (Context7) — covers most daily coding workflows.',
      'Add issue tracking (Linear, Jira) when agents should create tickets from findings.',
      'Use browser MCP for visual QA after UI changes.',
      'Audit permissions quarterly — see our <a href="/insights/mcp-server-audit-seven-questions-before-you-connect-another-tool">seven-question MCP audit</a>.',
    ],
    chooseTips: [
      'Official GitHub and Playwright servers are proven starting points.',
      'Context7 reduces hallucinated API usage for framework-heavy repos.',
      'Keep the stack to 5–8 servers to avoid overlapping tools confusing the model.',
    ],
    faqs: [
      {
        q: 'What MCP servers should coding agents use first?',
        a: 'A practical starter stack: <a href="/mcp/filesystem">Filesystem</a>, <a href="/mcp/github">GitHub</a>, <a href="/mcp/context7">Context7</a>, plus one web research tool. See our <a href="/insights/how-to-set-up-your-first-mcp-servers-in-cursor">Cursor setup guide</a>.',
        aPlain:
          'Start with Filesystem, GitHub, Context7, and one web research tool for coding agents.',
      },
    ],
    preferredSlugs: ['github', 'context7', 'playwright-mcp', 'linear', 'gitlab', 'jira'],
    relatedSlugs: ['browser-automation-mcp', 'openapi-mcp'],
    searchQuery: 'github context7 filesystem',
  },
  {
    slug: 'crm-sales-mcp',
    title: 'CRM & Sales MCP Servers',
    shortTitle: 'CRM & Sales',
    metaDescription:
      'Compare MCP servers for CRM and sales — HubSpot, Salesforce, Gmail, Slack, Zoom, and pipeline workflows with OAuth and handshake facts.',
    intro:
      'Connect agents to CRM and revenue tools. Prefer official remotes with clear auth gates over thin community wraps.',
    keywords: [
      'crm', 'sales', 'hubspot', 'salesforce', 'pipeline', 'leads', 'contacts',
      'outreach', 'deal', 'account',
    ],
    toolPatterns: [
      /hubspot/i, /salesforce/i, /create_contact/i, /list_deals/i, /crm_/i,
      /pipeline/i, /opportunity/i,
    ],
    categories: ['Communication', 'Payments & Commerce', 'Automation'],
    checklist: [
      'Start with HubSpot or Salesforce plus Gmail/Slack for context.',
      'Review OAuth scopes before enabling write tools on production CRM.',
      'Export a Sales department allowlist from /mcp/allowlist?pack=sales.',
    ],
    chooseTips: [
      'Official HubSpot and Salesforce remotes beat open-API dumps for agent usability.',
      'Pair CRM with Zoom or Slack for meeting and channel context.',
      'Keep enrichment tools (Apollo, ZoomInfo) out of the first pack until credit spend is clear.',
    ],
    faqs: [
      {
        q: 'Which MCP servers should sales teams install first?',
        a: 'A practical pack: <a href="/mcp/hubspot">HubSpot</a> or <a href="/mcp/salesforce">Salesforce</a>, <a href="/mcp/gmail">Gmail</a>, and <a href="/mcp/slack">Slack</a>. Export via the <a href="/mcp/allowlist?pack=sales">Sales allowlist pack</a>.',
        aPlain:
          'Start with HubSpot or Salesforce, Gmail, and Slack — then export the Sales allowlist pack.',
      },
    ],
    preferredSlugs: ['hubspot', 'salesforce', 'gmail', 'slack', 'zoom', 'notion', 'apollo', 'zoominfo'],
    relatedSlugs: ['customer-support-mcp', 'finance-payments-mcp'],
    searchQuery: 'hubspot salesforce crm sales',
  },
  {
    slug: 'customer-support-mcp',
    title: 'Customer Support MCP Servers',
    shortTitle: 'Customer Support',
    metaDescription:
      'Find MCP servers for support workflows — Slack, Gmail, Notion, Confluence, Linear, and helpdesk context with handshake facts.',
    intro:
      'Give support agents retrieval and ticket context without dumping every API. Prefer read-first scopes on customer data.',
    keywords: [
      'support', 'helpdesk', 'ticket', 'zendesk', 'intercom', 'customer',
      'conversation', 'sla',
    ],
    toolPatterns: [
      /ticket/i, /zendesk/i, /intercom/i, /create_issue/i, /list_conversations/i,
      /helpdesk/i,
    ],
    categories: ['Communication', 'Dev Tools'],
    checklist: [
      'Ground replies in Notion/Confluence before enabling send/post tools.',
      'Use Slack + Gmail for channel and inbox context.',
      'Export a Support pack from /mcp/allowlist?pack=support.',
    ],
    chooseTips: [
      'Many helpdesk vendors still lack ready first-party MCP — do not treat thin wraps as official.',
      'Linear/Jira work well when support creates engineering tickets.',
      'Sentry helps when tickets are error-driven.',
    ],
    faqs: [
      {
        q: 'Is there an official Zendesk or Intercom MCP?',
        a: 'Coverage varies — check the <a href="/mcp/business">business Top 100</a> for listed vs missing vendors, and prefer servers with clear OAuth docs over scrapers.',
        aPlain:
          'Coverage varies; prefer listed servers with clear OAuth over scrapers. See the business Top 100.',
      },
    ],
    preferredSlugs: ['zendesk', 'intercom', 'freshdesk', 'servicenow', 'slack', 'gmail', 'notion'],
    relatedSlugs: ['crm-sales-mcp', 'ops-workflow-mcp'],
    searchQuery: 'support zendesk intercom ticket',
  },
  {
    slug: 'finance-payments-mcp',
    title: 'Finance & Payments MCP Servers',
    shortTitle: 'Finance & Payments',
    metaDescription:
      'Compare MCP servers for finance and payments — Stripe, QuickBooks, Xero, Power BI, and analytics with read/write caveats.',
    intro:
      'Bookkeeping and payments tools for agents. Disable ledger writes until an accountant reviews the blast radius.',
    keywords: [
      'finance', 'accounting', 'stripe', 'quickbooks', 'xero', 'invoice',
      'payments', 'ledger', 'power bi', 'analytics',
    ],
    toolPatterns: [
      /invoice/i, /stripe/i, /quickbooks/i, /xero/i, /payment/i, /balance/i,
      /ledger/i, /dax/i,
    ],
    categories: ['Payments & Commerce', 'Data & Analytics'],
    checklist: [
      'Start Stripe + reporting (Power BI / GA4) before enabling QuickBooks writes.',
      'Use Intuit disable-write flags on QuickBooks Online MCP.',
      'Export Finance pack from /mcp/allowlist?pack=finance.',
    ],
    chooseTips: [
      'Stripe is the default payments surface for product teams.',
      'QuickBooks Online MCP is powerful — treat deletes as high risk.',
      'Power BI honors RLS on queries; authoring needs workspace roles.',
    ],
    faqs: [
      {
        q: 'Should agents write to the ledger?',
        a: 'Not by default. Use read-only scopes first, then enable create/update with human approval. See <a href="/mcp/quickbooks">QuickBooks</a> and <a href="/mcp/stripe">Stripe</a>.',
        aPlain:
          'Keep ledger tools read-only until reviewed; enable writes only with human approval.',
      },
    ],
    preferredSlugs: ['stripe', 'quickbooks', 'xero', 'power-bi', 'tableau', 'netsuite', 'google-analytics', 'mercado-pago', 'woocommerce'],
    relatedSlugs: ['crm-sales-mcp', 'ops-workflow-mcp'],
    searchQuery: 'stripe quickbooks finance payments',
  },
  {
    slug: 'ops-workflow-mcp',
    title: 'Ops & Workflow MCP Servers',
    shortTitle: 'Ops & Workflow',
    metaDescription:
      'MCP servers for engineering and ops workflows — GitHub, Linear, Jira, Sentry, Datadog, AWS, Cloudflare, and Slack.',
    intro:
      'The default ops stack for incident response, shipping, and infrastructure context — with department allowlist export.',
    keywords: [
      'ops', 'devops', 'github', 'linear', 'jira', 'sentry', 'datadog',
      'aws', 'cloudflare', 'incident', 'observability',
    ],
    toolPatterns: [
      /create_issue/i, /pull_request/i, /sentry/i, /datadog/i, /deploy/i,
      /incident/i, /cloudflare/i,
    ],
    categories: ['Dev Tools', 'Cloud & Infra', 'Security & Monitoring'],
    checklist: [
      'GitHub + Linear/Jira cover ship and triage.',
      'Add Sentry/Datadog for production signal.',
      'Export Ops pack from /mcp/allowlist?pack=ops.',
    ],
    chooseTips: [
      'Keep the first pack under 8 servers to avoid overlapping tools.',
      'AWS and Cloudflare remotes vary — prefer fixed HTTPS hosts when exporting Cursor JSON.',
      'Slack is the coordination layer for on-call.',
    ],
    faqs: [
      {
        q: 'Ops pack vs coding-agent topic?',
        a: 'Coding-agent hubs focus on builder tooling (repos, docs, browser). Ops packs add observability and infra for production teams. See <a href="/mcp/topics/coding-agent-mcp">Coding Agents</a> and <a href="/mcp/allowlist?pack=ops">Ops allowlist</a>.',
        aPlain:
          'Coding-agent hubs are for builders; Ops packs add observability and infra for production teams.',
      },
    ],
    preferredSlugs: ['github', 'linear', 'jira', 'sentry', 'datadog', 'aws', 'slack'],
    relatedSlugs: ['coding-agent-mcp', 'crm-sales-mcp'],
    searchQuery: 'github sentry datadog ops',
  },
];

function getAllMcpTopics() {
  return MCP_TOPICS;
}

function getMcpTopicBySlug(slug) {
  return MCP_TOPICS.find((t) => t.slug === slug) || null;
}

function getMcpTopicSeoContent(topic, matchCount) {
  return {
    introTitle: `Where ${topic.shortTitle} MCP fits`,
    introParagraphs: [topic.intro],
    faqs: topic.faqs,
    crossLinkGroups: [
      {
        title: 'MCP topic guides',
        links: MCP_TOPICS.filter((t) => t.slug !== topic.slug)
          .slice(0, 4)
          .map((t) => ({
            href: `/mcp/topics/${t.slug}`,
            label: t.shortTitle,
            desc: t.metaDescription.slice(0, 80) + '…',
          })),
      },
      {
        title: 'Directory',
        links: [
          { href: '/mcp', label: 'Top 100 MCP servers', desc: 'Curated leaders with indexed tools' },
          { href: `/mcp/all?q=${encodeURIComponent(topic.searchQuery)}`, label: 'Search this topic', desc: `${matchCount} matching servers in catalog` },
          { href: '/mcp/submit', label: 'Submit a server', desc: 'Suggest a listing we are missing' },
        ],
      },
      {
        title: 'Learn MCP',
        links: [
          { href: '/insights/get-started-with-mcp-servers', label: 'Get started with MCP servers', desc: 'One server, a tool list, and a first prompt' },
          { href: '/insights/what-is-model-context-protocol', label: 'What is MCP?', desc: 'Architecture, examples, MCP vs RAG' },
          { href: '/insights/how-to-set-up-your-first-mcp-servers-in-cursor', label: 'First MCP setup', desc: 'Practical Cursor starter guide' },
        ],
      },
    ],
  };
}

function getMcpTopicsIndexSeoContent() {
  return {
    introTitle: 'MCP topic guides',
    introParagraphs: [
      'Focused guides for high-intent MCP workflows — browser automation, web scraping, RAG, PDF, OpenAPI, coding-agent stacks, plus CRM, support, finance, and ops. Each hub matches servers from our catalog by capability and indexed tools.',
      'Business buyers: start with the <a href="/mcp/business">business Top 100</a> and department <a href="/mcp/allowlist">allowlist packs</a>. New to MCP? Read <a href="/insights/get-started-with-mcp-servers">Get started with MCP servers</a> and browse the <a href="/mcp">traffic Top 100</a>.',
    ],
    faqs: [
      {
        q: 'How are topic servers selected?',
        a: 'We match servers by name, description, category, and <strong>indexed tool names</strong> — the same capability search that powers our full directory. Counts update as the catalog refreshes.',
        aPlain:
          'Topic servers are matched by name, description, category, and indexed tool names from our catalog.',
      },
      {
        q: 'Topic guides vs the full directory?',
        a: 'Topic hubs curate servers for a specific workflow (e.g. browser QA). The <a href="/mcp/all">full directory</a> lists every registered server with filters and tool search.',
        aPlain:
          'Topic hubs curate by workflow; the full directory lists every registered server.',
      },
    ],
    crossLinkGroups: [
      {
        title: 'Topic guides',
        links: MCP_TOPICS.map((t) => ({
          href: `/mcp/topics/${t.slug}`,
          label: t.shortTitle,
          desc: t.intro.slice(0, 90) + '…',
        })),
      },
      {
        title: 'Directory',
        links: [
          { href: '/mcp', label: 'Top 100 MCP servers', desc: 'Curated ranking with tool lists' },
          { href: '/mcp/all', label: 'Full directory', desc: 'Search every server by tool or name' },
        ],
      },
    ],
  };
}

module.exports = {
  MCP_TOPICS,
  getAllMcpTopics,
  getMcpTopicBySlug,
  getMcpTopicSeoContent,
  getMcpTopicsIndexSeoContent,
};
