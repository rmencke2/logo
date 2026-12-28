/**
 * Influzer MCP Discovery — tool handlers (read-only catalog search + MCP Apps UI).
 * Always returns useful text `content` for non-UI hosts; UI hosts also get
 * `structuredContent` + `_meta.ui.resourceUri` workbench templates.
 */

const SITE_BASE = 'https://www.influzer.ai';

const {
  getAllMcpServers,
  getTop100McpServers,
  findMcpServerBySlug,
  isInTop100,
  transportLabel,
} = require('./mcpDirectoryService');
const { getServersForTopic } = require('./mcpTopicService');
const { getAllMcpTopics, getMcpTopicBySlug } = require('../data/mcp-topics');
const { summarizeQuality } = require('../scripts/utils/mcp-quality');
const { slimInstallForAgent, buildInstallSnippets } = require('./mcpInstallSnippets');
const { workbenchToolMeta, READ_ONLY_ANNOTATIONS } = require('./mcpDiscoveryApps');
const {
  textRelevance,
  rankByRelevance,
  extractGoalSlots,
  buildProbePresentation,
  isGeneratedOrLowQuality,
} = require('./mcpDiscoveryRelevance');
const { lookupGithubMeta, enrichServersGithubMeta } = require('./mcpGithubMetaCache');
const trustView = require('./mcpTrustView');

const { DEFINITIONS: ROUTER_DEFINITIONS, isRouterTool, callRouterTool } = require('./agentRouter');
const { demandOfOlderTool } = require('./discoveryDemand');

const DEFAULT_LIMIT = 8;
const MAX_LIMIT = 15;
const MAX_COMPARE = 4;
const MAX_STACK = 8;
const CONFIG_CLIENTS = ['cursor', 'vscode', 'claude', 'chatgpt', 'claude-code', 'acp'];

const USE_CASE_ALIASES = {
  browser: 'browser-automation-mcp',
  'browser automation': 'browser-automation-mcp',
  automation: 'browser-automation-mcp',
  scraping: 'web-scraping-mcp',
  scrape: 'web-scraping-mcp',
  crawl: 'web-scraping-mcp',
  rag: 'rag-mcp',
  memory: 'rag-mcp',
  retrieval: 'rag-mcp',
  vector: 'rag-mcp',
  openapi: 'openapi-mcp',
  api: 'openapi-mcp',
  rest: 'openapi-mcp',
  pdf: 'pdf-mcp',
  document: 'pdf-mcp',
  coding: 'coding-agent-mcp',
  'coding agent': 'coding-agent-mcp',
  github: 'coding-agent-mcp',
  developer: 'coding-agent-mcp',
};

const TOOL_DEFINITIONS = [
  {
    name: 'search_mcp_servers',
    description:
      'Search the Influzer.ai MCP server directory by name, category, or tool capability (e.g. "postgres", "scrape", "create_issue"). Ranks exact/prefix/name matches first; quality signals are tie-breakers only. Generated/low-quality stubs (e.g. ai-getvda-*) are hidden unless include_generated=true. Returns accurate match counts — never a safe-to-install badge.',
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: workbenchToolMeta(),
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search text — server name, category, or tool capability',
        },
        category: {
          type: 'string',
          description: 'Optional category filter (e.g. "Dev Tools", "Search & Web")',
        },
        limit: {
          type: 'number',
          description: `Max results (default ${DEFAULT_LIMIT}, max ${MAX_LIMIT})`,
        },
        include_generated: {
          type: 'boolean',
          description:
            'Include generated/low-quality registry stubs (ai-getvda-*, zero-tool official-registry shells). Default false.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_mcp_server',
    description:
      'Get full details for one MCP server by slug: tools, transport, remote URL, and install.clients (Cursor JSON, Claude/ChatGPT steps, Claude Code, ACP mcpServers). install.safety_badge is always null — copy-paste config, not a safe-to-install badge. MCP is not WebMCP, MCP Apps, or ACP.',
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: workbenchToolMeta(),
    inputSchema: {
      type: 'object',
      properties: {
        slug: {
          type: 'string',
          description: 'Server slug from Influzer directory (e.g. "github", "playwright")',
        },
      },
      required: ['slug'],
    },
  },
  {
    name: 'recommend_mcp_servers',
    description:
      'Recommend MCP servers for a workflow or topic (e.g. "browser automation", "coding agent", "rag"). Uses curated topic guides and Top 100 signals.',
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: workbenchToolMeta(),
    inputSchema: {
      type: 'object',
      properties: {
        use_case: {
          type: 'string',
          description: 'Workflow description or topic name (browser automation, rag, coding agent, pdf, openapi, scraping)',
        },
        topic_slug: {
          type: 'string',
          description: 'Optional topic hub slug (browser-automation-mcp, rag-mcp, coding-agent-mcp, etc.)',
        },
        limit: {
          type: 'number',
          description: `Max results (default ${DEFAULT_LIMIT}, max ${MAX_LIMIT})`,
        },
      },
    },
  },
  {
    name: 'list_mcp_topics',
    description:
      'List Influzer MCP topic guides (browser automation, web scraping, RAG, PDF, OpenAPI, coding agents) with match counts and hub URLs.',
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: workbenchToolMeta(),
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'compare_mcp_servers',
    description:
      'Compare 2–4 MCP servers side-by-side (transport, auth gate, live handshake, tool count, stars, official). License and last-commit are not in the catalog yet — those fields return not_in_catalog. Never a SAFE badge.',
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: workbenchToolMeta(),
    inputSchema: {
      type: 'object',
      properties: {
        slugs: {
          type: 'array',
          items: { type: 'string' },
          description: '2–4 directory slugs to compare',
          minItems: 2,
          maxItems: MAX_COMPARE,
        },
      },
      required: ['slugs'],
    },
  },
  {
    name: 'generate_mcp_config',
    description:
      'Generate a ready-to-paste MCP install snippet for one server and client (cursor, vscode, claude, chatgpt, claude-code, acp). Uses placeholders only — never real tokens. Not a SAFE badge.',
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: workbenchToolMeta(),
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Server slug (e.g. "github")' },
        client: {
          type: 'string',
          description: `Target client: ${CONFIG_CLIENTS.join(', ')} (default cursor)`,
          enum: CONFIG_CLIENTS,
        },
      },
      required: ['slug'],
    },
  },
  {
    name: 'build_mcp_stack',
    description:
      'Recommend a small stack of MCP servers for a stated goal. Extracts named products (e.g. Zendesk, Linear), finds a matching server per product with a stated role, and reports explicit gaps when a product has no catalog match — never fills gaps with unrelated servers.',
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: workbenchToolMeta(),
    inputSchema: {
      type: 'object',
      properties: {
        goal: {
          type: 'string',
          description: 'What the developer is building (workflow / product goal)',
        },
        constraints: {
          type: 'string',
          description: 'Optional constraints (e.g. "remote HTTPS only", "no auth", "Top 100")',
        },
        limit: {
          type: 'number',
          description: `Max servers in the stack (default 4, max ${MAX_STACK})`,
        },
        include_generated: {
          type: 'boolean',
          description: 'Include generated/low-quality stubs. Default false.',
        },
      },
      required: ['goal'],
    },
  },
  {
    name: 'check_mcp_server_health',
    description:
      'Catalog health snapshot for one server: probe_state (probed_ok / probed_failing / not_probed) with probe_reason (local_stdio_only, not_yet_scheduled, auth_required, …), auth gate, tools, transport. License/last-commit from GitHub cache when github_url exists. Not a SAFE badge.',
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: workbenchToolMeta(),
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Server slug' },
      },
      required: ['slug'],
    },
  },
  {
    name: 'generate_mcp_stack_export',
    description:
      'Export a combined MCP config + short README for a list of server slugs and a client. Placeholders only. Primarily used by the workbench stack builder; also callable by the model.',
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: workbenchToolMeta({ visibility: ['model', 'app'] }),
    inputSchema: {
      type: 'object',
      properties: {
        slugs: {
          type: 'array',
          items: { type: 'string' },
          description: `1–${MAX_STACK} server slugs`,
          minItems: 1,
          maxItems: MAX_STACK,
        },
        client: {
          type: 'string',
          enum: CONFIG_CLIENTS,
          description: 'Target client (default cursor)',
        },
        goal: { type: 'string', description: 'Optional goal line for the README' },
      },
      required: ['slugs'],
    },
  },
  // New tools go at the end: names and order of the others are a public contract.
  ...ROUTER_DEFINITIONS,
];

/** Filters that these tools take while the trust layer is on. */
const TRUST_FILTER_TOOLS = new Set(['search_mcp_servers', 'recommend_mcp_servers', 'build_mcp_stack']);
const TRUST_FILTERS = {
  min_trust_tier: {
    type: 'string',
    enum: trustView.MIN_TIERS,
    description: 'Only servers with this trust tier or a better one. A tier lists checks that passed. It is not a safety promise.',
  },
  provenance: {
    type: 'string',
    enum: Object.keys(trustView.PROVENANCE_LABELS),
    description: 'Only this kind of publisher. official_vendor: run by the vendor, or the publisher proved its own domain, which does not mean a well-known brand. verified_community: proved its GitHub account.',
  },
  works_now: { type: 'boolean', description: 'true: only servers on the web that answered the last check. Leaves out local packages, because we do not run them.' },
};

/** The same tools and names. With the trust layer on, some take filters too. */
function toolDefinitions() {
  if (!trustView.isEnabled()) return TOOL_DEFINITIONS;
  return TOOL_DEFINITIONS.map((tool) => (TRUST_FILTER_TOOLS.has(tool.name)
    ? { ...tool, inputSchema: { ...tool.inputSchema, properties: { ...tool.inputSchema.properties, ...TRUST_FILTERS } } }
    : tool));
}

/**
 * Leaves out servers that do not pass the trust filters. An unknown value or missing trust data is an error:
 * a list that was not filtered must not look like one that was.
 * @returns {{ error?: string, keep: (server: object) => boolean, filters: object|null }}
 */
function trustFilter({ min_trust_tier: minTier, provenance, works_now: worksOnly }) {
  const filters = {
    ...(minTier != null ? { min_trust_tier: minTier } : {}),
    ...(provenance != null ? { provenance } : {}),
    ...(worksOnly != null && worksOnly !== false ? { works_now: worksOnly } : {}),
  };
  const keep = (server) => trustView.passesTrust(trustView.trustBrief(server), { minTier, provenance, worksOnly });
  if (!Object.keys(filters).length) return { keep: () => true, filters: null };
  let error;
  for (const [name, value] of Object.entries(filters)) {
    const allowed = TRUST_FILTERS[name].enum;
    if (allowed && !allowed.includes(value)) error = `${name} takes ${allowed.join(', ')}`;
  }
  if ('works_now' in filters && worksOnly !== true) error = 'works_now takes true or false';
  if (!error && !trustView.isAvailable()) error = 'There is no trust data right now, so the trust filters do not work. Try again without them.';
  return { error, keep, filters };
}

function clampLimit(limit) {
  const n = Number(limit);
  if (!Number.isFinite(n) || n < 1) return DEFAULT_LIMIT;
  return Math.min(Math.floor(n), MAX_LIMIT);
}

function findServerFlexible(id) {
  const q = String(id || '').trim().toLowerCase();
  if (!q) return null;

  const direct = findMcpServerBySlug(q);
  if (direct) return direct;

  const all = getAllMcpServers();
  const byName = all.filter((s) => s.name.toLowerCase() === q);
  if (byName.length) {
    return byName.sort(
      (a, b) => (Number(b.official) - Number(a.official)) || (b.stars || 0) - (a.stars || 0),
    )[0];
  }

  const bySlugContains = all.filter((s) => s.slug === q || s.slug.startsWith(`${q}-`) || s.slug.endsWith(`-${q}`));
  if (bySlugContains.length === 1) return bySlugContains[0];

  const top100Slugs = new Set(getTop100McpServers().map((s) => s.slug));
  const { ranked } = rankByRelevance(all, q, { top100Slugs, minTier: 2, limit: 1, includeGenerated: true });
  return ranked[0]?.server || null;
}

/** @deprecated kept for callers/tests that still import scoreSearch — text relevance only */
function scoreSearch(server, query) {
  const rel = textRelevance(server, query);
  if (rel.tier <= 0) return 0;
  return rel.score + (isInTop100(server.slug) ? 8 : 0);
}

function summarizeServer(server, { includeTools = true } = {}) {
  const tools = server.tools || [];
  const trust = trustView.trustSummary(server);
  const summary = {
    slug: server.slug,
    name: server.name,
    description: String(server.description || '').slice(0, 280),
    category: server.category,
    official: Boolean(server.official),
    transport: server.transport,
    transport_label: transportLabel(server.transport),
    tool_count: tools.length,
    in_top_100: isInTop100(server.slug),
    quality: summarizeQuality(server.quality),
    page_url: `${SITE_BASE}/mcp/${server.slug}`,
    directory: 'https://www.influzer.ai/mcp',
    ...(trust ? { trust } : {}),
  };

  if (includeTools && tools.length) {
    summary.top_tools = tools.slice(0, 8).map((t) => ({
      name: t.name,
      description: String(t.description || '').slice(0, 160),
    }));
  }

  return summary;
}

function detailServer(server) {
  const tools = server.tools || [];
  const trust = trustView.trustDetail(server);
  return {
    ...summarizeServer(server, { includeTools: false }),
    description: server.description,
    stars: server.stars || 0,
    github_url: server.github_url || null,
    docs_url: server.docs_url || null,
    install_command: server.install_command || server.setup_steps?.[0]?.command || null,
    mcp_endpoint: server.mcp_endpoint || server.primary_url || server.deployment_url || null,
    setup_steps: (server.setup_steps || []).slice(0, 4),
    tools: tools.slice(0, 20).map((t) => ({
      name: t.name,
      description: t.description || '',
    })),
    quality: summarizeQuality(server.quality),
    quality_note: server.quality?.note || null,
    submit_url: 'https://www.influzer.ai/mcp/submit',
    topics_url: 'https://www.influzer.ai/mcp/topics',
    install_api: `https://www.influzer.ai/api/v1/install/${server.slug}`,
    markdown_url: `https://www.influzer.ai/embed/mcp/${server.slug}.md`,
    install: slimInstallForAgent(server),
    ...(trust ? { trust } : {}),
  };
}

function searchMcpServers({ query, category, limit, include_generated, ...rest }) {
  const q = String(query || '').trim();
  if (!q) {
    return { error: 'query is required', servers: [], total_matches: 0, shown: 0 };
  }
  const trust = trustFilter(rest);
  if (trust.error) return { error: trust.error, servers: [], total_matches: 0, shown: 0 };

  const max = clampLimit(limit);
  const includeGenerated = Boolean(include_generated);
  const pool = getAllMcpServers().filter((s) => (!category || s.category === category) && trust.keep(s));
  const top100Slugs = new Set(getTop100McpServers().map((s) => s.slug));
  const result = rankByRelevance(pool, q, {
    includeGenerated,
    top100Slugs,
    minTier: 1,
    limit: max,
  });

  const servers = result.ranked.map((r) => ({
    ...summarizeServer(r.server),
    match_reason: r.reason,
    match_tier: r.tier,
  }));

  return {
    view: 'explorer',
    query: q,
    category: category || null,
    ...(trust.filters ? { trust_filters: trust.filters } : {}),
    total_matches: result.total_matches,
    shown: result.shown,
    hidden_generated: result.hidden_generated,
    include_generated: includeGenerated,
    no_good_match: result.no_good_match,
    message: result.no_good_match
      ? `No good catalog match for “${q}”. Try a more specific name or set include_generated=true.`
      : null,
    servers,
    more: result.total_matches > max && !trust.filters ? `${SITE_BASE}/mcp/all?q=${encodeURIComponent(q)}` : null,
  };
}

function getMcpServer({ slug }) {
  const id = String(slug || '').trim().toLowerCase();
  if (!id) return { error: 'slug is required', server: null };

  const server = findServerFlexible(id);
  if (!server) {
    return {
      error: `No server found for slug "${id}"`,
      server: null,
      search_url: `${SITE_BASE}/mcp/all?q=${encodeURIComponent(id)}`,
      submit_url: `${SITE_BASE}/mcp/submit`,
    };
  }

  return { view: 'detail', server: detailServer(server) };
}

function resolveTopicSlug({ use_case, topic_slug }) {
  if (topic_slug) {
    const slug = String(topic_slug).trim().toLowerCase();
    return getMcpTopicBySlug(slug) ? slug : null;
  }
  const text = String(use_case || '')
    .toLowerCase()
    .trim();
  if (!text) return null;

  const direct = getMcpTopicBySlug(text);
  if (direct) return direct.slug;

  for (const topic of getAllMcpTopics()) {
    if (topic.slug.includes(text) || topic.shortTitle.toLowerCase().includes(text)) {
      return topic.slug;
    }
  }

  for (const [alias, slug] of Object.entries(USE_CASE_ALIASES)) {
    if (text.includes(alias)) return slug;
  }

  return null;
}

function recommendMcpServers({ use_case, topic_slug, limit, include_generated, ...rest }) {
  const trust = trustFilter(rest);
  if (trust.error) return { error: trust.error, servers: [], total_matches: 0, shown: 0 };
  const max = clampLimit(limit);
  const includeGenerated = Boolean(include_generated);
  const resolvedSlug = resolveTopicSlug({ use_case, topic_slug });

  if (resolvedSlug) {
    const { topic, servers, total, preferred_count } = getServersForTopic(resolvedSlug, {
      limit: max,
      includeGenerated,
      keep: trust.keep,
    });
    return {
      view: 'explorer',
      use_case: use_case || null,
      ...(trust.filters ? { trust_filters: trust.filters } : {}),
      topic_slug: resolvedSlug,
      topic_title: topic.title,
      topic_url: `${SITE_BASE}/mcp/topics/${resolvedSlug}`,
      total_matches: total,
      shown: servers.length,
      preferred_count: preferred_count || 0,
      servers: servers.map((s) => summarizeServer(s)),
      // The page does not have these filters.
      more: total > max && !trust.filters ? `${SITE_BASE}/mcp/topics/${resolvedSlug}` : null,
    };
  }

  const q = String(use_case || '').trim();
  if (!q) {
    return {
      error: 'Provide use_case or topic_slug (e.g. "browser automation", "coding-agent-mcp")',
      topics_url: `${SITE_BASE}/mcp/topics`,
      servers: [],
      total_matches: 0,
      shown: 0,
    };
  }

  const top100Slugs = new Set(getTop100McpServers().map((s) => s.slug));
  const result = rankByRelevance(getAllMcpServers().filter(trust.keep), q, {
    includeGenerated,
    top100Slugs,
    minTier: 1,
    limit: max,
  });

  return {
    view: 'explorer',
    use_case: q,
    ...(trust.filters ? { trust_filters: trust.filters } : {}),
    topic_slug: null,
    topic_url: `${SITE_BASE}/mcp/topics`,
    total_matches: result.total_matches,
    shown: result.shown,
    no_good_match: result.no_good_match,
    servers: result.ranked.map((r) => summarizeServer(r.server)),
    hint: 'For curated guides, call list_mcp_topics then recommend with topic_slug',
  };
}

function listMcpTopics() {
  const topics = getAllMcpTopics().map((topic) => {
    const { total } = getServersForTopic(topic.slug, { limit: 0 });
    return {
      slug: topic.slug,
      title: topic.title,
      short_title: topic.shortTitle,
      description: topic.metaDescription,
      match_count: total,
      hub_url: `${SITE_BASE}/mcp/topics/${topic.slug}`,
    };
  });

  return {
    view: 'topics',
    topics,
    index_url: `${SITE_BASE}/mcp/topics`,
    directory_url: `${SITE_BASE}/mcp`,
  };
}

function normalizeSlugList(raw, { min = 1, max = MAX_COMPARE } = {}) {
  const list = Array.isArray(raw) ? raw : String(raw || '').split(/[\s,]+/);
  const slugs = [];
  const seen = new Set();
  for (const item of list) {
    const slug = String(item || '')
      .trim()
      .toLowerCase();
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    slugs.push(slug);
    if (slugs.length >= max) break;
  }
  if (slugs.length < min) {
    return { error: `Provide ${min}–${max} distinct slugs`, slugs: [] };
  }
  return { slugs };
}

async function compareMcpServers({ slugs }) {
  const normalized = normalizeSlugList(slugs, { min: 2, max: MAX_COMPARE });
  if (normalized.error) {
    return {
      view: 'compare',
      compare: true,
      error: normalized.error,
      servers: [],
      missing_fields: ['license', 'last_commit'],
    };
  }

  const rawServers = [];
  const missing = [];
  for (const slug of normalized.slugs) {
    const server = findServerFlexible(slug);
    if (!server) {
      missing.push(slug);
      continue;
    }
    rawServers.push(server);
  }

  const metas = await enrichServersGithubMeta(rawServers, { refresh: true, maxRefresh: 4 });
  const servers = rawServers.map((server, i) => ({
    ...summarizeServer(server),
    stars: server.stars || 0,
    github_url: server.github_url || null,
    license: metas[i].license,
    last_commit: metas[i].last_commit,
  }));

  const missingFields = [];
  if (servers.some((s) => s.license === 'not_in_catalog')) missingFields.push('license');
  if (servers.some((s) => s.last_commit === 'not_in_catalog')) missingFields.push('last_commit');

  let recommendation = null;
  if (servers.length >= 2) {
    const caution = (s) => Number(s.trust?.tier === 'caution');
    const bySignals = (a, b) => {
      const liveScore = (s) =>
        s.quality?.live_status === 'live_ok' ? 3 : s.quality?.live_status === 'auth_required' ? 2 : 0;
      return (
        liveScore(b) - liveScore(a) ||
        Number(b.official) - Number(a.official) ||
        (b.stars || 0) - (a.stars || 0) ||
        (b.tool_count || 0) - (a.tool_count || 0)
      );
    };
    const strongest = [...servers].sort(bySignals)[0];
    const top = [...servers].sort((a, b) => caution(a) - caution(b) || bySignals(a, b))[0];
    if (caution(top)) recommendation = 'Every server in this set has the trust tier Caution. Read the risk flags before you choose one.';
    else if (top !== strongest) recommendation = `Lean ${top.name} (${top.slug}) first among this set. ${strongest.name} has stronger live/auth/popularity signals, but its trust tier is Caution: read its risk flags. Re-check tools/list yourself; not a SAFE badge.`;
    else recommendation = `Lean ${top.name} (${top.slug}) first among this set — stronger live/auth/popularity signals in the catalog. Re-check tools/list yourself; not a SAFE badge.`;
  }

  return {
    view: 'compare',
    compare: true,
    servers,
    missing_slugs: missing,
    recommendation,
    missing_fields: missingFields,
  };
}

function generateMcpConfig({ slug, client }) {
  const id = String(slug || '')
    .trim()
    .toLowerCase();
  if (!id) return { view: 'config', error: 'slug is required' };

  const server = findServerFlexible(id);
  if (!server) {
    return {
      view: 'config',
      error: `No server found for slug "${id}"`,
      search_url: `${SITE_BASE}/mcp/all?q=${encodeURIComponent(id)}`,
    };
  }

  const snippets = buildInstallSnippets(server);
  const selected = CONFIG_CLIENTS.includes(client) ? client : 'cursor';
  const clients = {};
  for (const key of CONFIG_CLIENTS) {
    const c = snippets.clients[key];
    if (!c) continue;
    clients[key] = {
      label: c.label,
      summary: c.summary,
      language: c.language,
      available: c.available,
      code: c.code || '',
    };
  }

  return {
    view: 'config',
    slug: server.slug,
    name: server.name,
    selected_client: selected,
    clients,
    code: clients[selected]?.code || '',
    note: 'Placeholders only — no secrets. Observable listing facts, not a safe-to-install badge.',
    page_url: `${SITE_BASE}/mcp/${server.slug}`,
    readonly: snippets.readonly
      ? { remote_url: snippets.readonly.remote_url, note: snippets.readonly.note }
      : null,
  };
}

function passesConstraints(server, constraintText) {
  if (!constraintText) return true;
  if (constraintText.includes('remote') || constraintText.includes('https')) {
    const t = String(server.transport || '').toLowerCase();
    const ok = t === 'http' || t === 'sse' || Boolean(server.mcp_endpoint);
    if (!ok) return false;
  }
  if (constraintText.includes('top 100') || constraintText.includes('top100')) {
    if (!isInTop100(server.slug)) return false;
  }
  if (constraintText.includes('no auth')) {
    if (server.quality?.auth_gate !== 'none_detected') return false;
  }
  return true;
}

function buildMcpStack({ goal, constraints, limit, include_generated, ...rest }) {
  const g = String(goal || '').trim();
  if (!g) {
    return { view: 'stack', error: 'goal is required', servers: [], gaps: [] };
  }

  const trust = trustFilter(rest);
  if (trust.error) return { view: 'stack', error: trust.error, servers: [], gaps: [] };

  const max = Math.min(Math.max(Number(limit) || 4, 1), MAX_STACK);
  const constraintText = String(constraints || '').toLowerCase();
  const includeGenerated = Boolean(include_generated);
  const all = getAllMcpServers().filter((s) => passesConstraints(s, constraintText) && trust.keep(s));
  const top100Slugs = new Set(getTop100McpServers().map((s) => s.slug));
  const { products, residual } = extractGoalSlots(g);

  const slots = [];
  const gaps = [];
  const used = new Set();

  const productQueries = products.length ? products : residual.slice(0, 4).map((w) => w);

  for (const product of productQueries) {
    if (slots.length >= max) break;
    const result = rankByRelevance(all, product, {
      includeGenerated,
      top100Slugs,
      minTier: 2,
      limit: 5,
    });
    const pick = result.ranked.find((r) => !used.has(r.server.slug));
    if (!pick) {
      gaps.push({
        product,
        message: `No ${product} server found in the directory${trust.filters ? ' that passes the trust filters' : ''}`,
      });
      continue;
    }
    used.add(pick.server.slug);
    slots.push({
      ...summarizeServer(pick.server),
      role: product,
      reason: `Matches “${product}” (${pick.reason}).`,
    });
  }

  // Optional capability fill only when we still have room and no product slots were requested
  if (!products.length && slots.length < max) {
    const result = rankByRelevance(all, g, {
      includeGenerated,
      top100Slugs,
      minTier: 2,
      limit: max,
    });
    for (const row of result.ranked) {
      if (slots.length >= max) break;
      if (used.has(row.server.slug)) continue;
      used.add(row.server.slug);
      slots.push({
        ...summarizeServer(row.server),
        role: 'capability',
        reason: `Relevant to goal (${row.reason}).`,
      });
    }
  }

  const gapText = gaps.map((x) => x.message).join('; ');
  const names = slots.map((s) => `${s.name}←${s.role}${s.trust?.tier === 'caution' ? ' (trust tier: Caution)' : ''}`).join(', ') || 'none';

  return {
    view: 'stack',
    goal: g,
    constraints: constraints || null,
    ...(trust.filters ? { trust_filters: trust.filters } : {}),
    servers: slots,
    gaps,
    total_matches: slots.length,
    shown: slots.length,
    recommendation: slots.length || gaps.length
      ? `Stack for “${g}”: ${names}.${gapText ? ` Gaps: ${gapText}.` : ''} Not a SAFE badge.`
      : `No catalog matches for “${g}”. Try recommend_mcp_servers or search_mcp_servers.`,
    missing_fields: ['license', 'last_commit'],
  };
}

async function checkMcpServerHealth({ slug }) {
  const id = String(slug || '')
    .trim()
    .toLowerCase();
  if (!id) return { view: 'health', error: 'slug is required' };

  const server = findServerFlexible(id);
  if (!server) {
    return { view: 'health', error: `No server found for slug "${id}"` };
  }

  const quality = summarizeQuality(server.quality);
  const remote =
    server.mcp_endpoint || server.deployment_url || server.connection_url || null;
  const probe = buildProbePresentation(server, server.quality || quality);
  const metas = await enrichServersGithubMeta([server], { refresh: true, maxRefresh: 1 });
  const meta = metas[0] || lookupGithubMeta(server.github_url);
  const trust = trustView.trustDetail(server);

  return {
    view: 'health',
    slug: server.slug,
    name: server.name,
    transport: server.transport,
    transport_label: transportLabel(server.transport),
    remote_url: remote,
    tool_count: (server.tools || []).length,
    live_status: probe.live_status,
    live_status_label: probe.probe_label,
    probe_state: probe.probe_state,
    probe_reason: probe.probe_reason,
    probe_label: probe.probe_label,
    auth_gate: quality?.auth_gate || null,
    auth_gate_label: server.quality?.auth_gate_label || null,
    tools_source: quality?.tools_source || null,
    demoware_tier: quality?.demoware_tier || null,
    probed_at: quality?.probed_at || null,
    license: meta.license,
    last_commit: meta.last_commit,
    github_url: server.github_url || null,
    ...(trust ? { trust } : {}),
    probe_url: remote
      ? `${SITE_BASE}/mcp/probe?url=${encodeURIComponent(remote)}`
      : `${SITE_BASE}/mcp/probe`,
    note:
      probe.probe_reason === 'local_stdio_only'
        ? 'STDIO/local listing — Influzer cannot probe it remotely. Auth unknown until you run tools/list locally. Not a SAFE badge.'
        : 'Catalog / daily probe cache — not a live tools/list in this call, and not a SAFE badge.',
  };
}

function generateMcpStackExport({ slugs, client, goal }) {
  const normalized = normalizeSlugList(slugs, { min: 1, max: MAX_STACK });
  if (normalized.error) {
    return { view: 'export', error: normalized.error };
  }

  const selected = CONFIG_CLIENTS.includes(client) ? client : 'cursor';
  const merged = { mcpServers: {} };
  const lines = [];
  const found = [];
  const missing = [];

  for (const slug of normalized.slugs) {
    const server = findServerFlexible(slug);
    if (!server) {
      missing.push(slug);
      continue;
    }
    found.push(server);
    const snippets = buildInstallSnippets(server);
    const entry = snippets.clients[selected];
    lines.push(`- ${server.name} (\`${server.slug}\`) — ${SITE_BASE}/mcp/${server.slug}${entry?.code ? '' : ' (not in the config: follow its own setup guide)'}`);
    // Prefer parsing cursor/vscode JSON into a merged map when possible
    if ((selected === 'cursor' || selected === 'vscode') && entry?.code) {
      try {
        const parsed = JSON.parse(entry.code);
        Object.assign(merged.mcpServers, parsed.mcpServers || {});
      } catch {
        merged.mcpServers[snippets.config_key] = {
          note: 'See per-server install — could not merge snippet',
          page: `${SITE_BASE}/mcp/${server.slug}`,
        };
      }
    }
  }

  let config;
  if (selected === 'cursor' || selected === 'vscode') {
    config = JSON.stringify(merged, null, 2);
  } else {
    config = found
      .map((server) => {
        const snippets = buildInstallSnippets(server);
        const c = snippets.clients[selected];
        return `### ${server.name}\n\n${c?.code || '(unavailable)'}\n`;
      })
      .join('\n');
  }

  const readme = [
    `# MCP stack`,
    goal ? `Goal: ${goal}` : null,
    '',
    'Servers:',
    ...lines,
    '',
    'Notes:',
    '- Config uses placeholders only — fill auth yourself.',
    '- Handshake each remote with tools/list before production use.',
    '- Not a safe-to-install badge.',
    missing.length ? `- Missing slugs: ${missing.join(', ')}` : null,
    '',
  ]
    .filter((line) => line != null)
    .join('\n');

  return {
    view: 'export',
    client: selected,
    goal: goal || null,
    slugs: found.map((s) => s.slug),
    missing_slugs: missing,
    config,
    readme,
    note: 'Placeholders only — no secrets. Not a SAFE badge.',
  };
}

/** For hosts that show only the text. */
function trustText(trust) {
  if (!trust) return '';
  const flags = trust.risk_flags.filter((flag) => flag.level !== 'info').map((flag) => flag.id);
  return ` Trust tier: ${trust.tier_label}, publisher: ${trust.provenance}${flags.length ? `, risk flags: ${flags.join(', ')}` : ''}. Not a safety promise.`;
}

function textSummary(data) {
  if (!data || typeof data !== 'object') return String(data ?? '');
  if (data.error && !(data.servers && data.servers.length) && !data.server) {
    return `Error: ${data.error}`;
  }
  if (data.view === 'topics' || data.topics) {
    return `Topics: ${(data.topics || []).map((t) => t.slug).slice(0, 8).join(', ')}`;
  }
  if (data.server) {
    const s = data.server;
    return `${s.name} (${s.slug}) — ${s.transport_label || s.transport || 'transport?'}, ${s.tool_count || 0} tools, auth=${s.quality?.auth_gate || '?'}. ${s.page_url || ''}${trustText(s.trust)}`;
  }
  if (data.view === 'compare' || data.compare) {
    const names = (data.servers || []).map((s) => (s.trust ? `${s.slug}: ${s.trust.tier_label}` : s.slug)).join(', ');
    return `Compare [${names}]. ${data.recommendation || ''}`.trim();
  }
  if (data.view === 'config' || data.clients) {
    return `Config for ${data.slug} (${data.selected_client || 'cursor'}). ${data.note || ''}`.trim();
  }
  if (data.view === 'health') {
    return `Health ${data.slug}: probe=${data.probe_state || data.live_status || '?'} (${data.probe_reason || 'n/a'}), auth=${data.auth_gate || '?'}, tools=${data.tool_count ?? '?'}. ${data.note || ''}`.trim() + trustText(data.trust);
  }
  if (data.view === 'export') {
    return `Stack export (${data.client}): ${(data.slugs || []).join(', ') || 'empty'}`;
  }
  if (data.view === 'stack' || data.goal) {
    return data.recommendation || `Stack for “${data.goal}”: ${(data.servers || []).map((s) => s.slug).join(', ')}`;
  }
  if (Array.isArray(data.servers)) {
    const q = data.query || data.use_case || 'results';
    const names = data.servers.map((s) => (s.trust ? `${s.slug} [${s.trust.tier_label}]` : s.slug)).slice(0, 8).join(', ');
    if (data.no_good_match) {
      return `No good match for “${q}”. ${data.message || ''}`.trim();
    }
    const shown = data.shown ?? data.servers.length;
    return `Found ${data.total_matches ?? shown} for “${q}” (showing ${shown}). Top: ${names || 'none'}.`;
  }
  return JSON.stringify(data).slice(0, 1200);
}

/**
 * Dual payload: concise text for every host + structuredContent for MCP Apps UI.
 */
function toolResult(data, isError = false) {
  const payload = data && typeof data === 'object' ? data : { value: data };
  return {
    content: [{ type: 'text', text: textSummary(payload) }],
    structuredContent: payload,
    isError: Boolean(isError),
  };
}

/** @param {(demand: object) => void} [onDemand] told what the call looked for, to count it */
async function handleToolCall(name, args, onDemand = () => {}) {
  if (isRouterTool(name)) {
    const { result, demand } = await callRouterTool(name, args || {});
    if (demand) onDemand(demand);
    return result;
  }
  const result = await callOlderTool(name, args);
  const demand = result.isError ? null : demandOfOlderTool(name, args, result.structuredContent);
  if (demand) onDemand(demand);
  return result;
}

async function callOlderTool(name, args) {
  switch (name) {
    case 'search_mcp_servers':
      return toolResult(searchMcpServers(args || {}));
    case 'get_mcp_server':
      return toolResult(getMcpServer(args || {}));
    case 'recommend_mcp_servers':
      return toolResult(recommendMcpServers(args || {}));
    case 'list_mcp_topics':
      return toolResult(listMcpTopics());
    case 'compare_mcp_servers':
      return toolResult(await compareMcpServers(args || {}));
    case 'generate_mcp_config':
      return toolResult(generateMcpConfig(args || {}));
    case 'build_mcp_stack':
      return toolResult(buildMcpStack(args || {}));
    case 'check_mcp_server_health':
      return toolResult(await checkMcpServerHealth(args || {}));
    case 'generate_mcp_stack_export':
      return toolResult(generateMcpStackExport(args || {}));
    default:
      return toolResult({ error: `Unknown tool: ${name}` }, true);
  }
}

module.exports = {
  TOOL_DEFINITIONS,
  toolDefinitions,
  handleToolCall,
  searchMcpServers,
  getMcpServer,
  recommendMcpServers,
  listMcpTopics,
  compareMcpServers,
  generateMcpConfig,
  buildMcpStack,
  checkMcpServerHealth,
  generateMcpStackExport,
  textSummary,
  scoreSearch,
  isGeneratedOrLowQuality,
  toolResult,
  SITE_BASE,
};
