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
const { qualityRankBoost, summarizeQuality } = require('../scripts/utils/mcp-quality');
const { slimInstallForAgent, buildInstallSnippets } = require('./mcpInstallSnippets');
const { workbenchToolMeta, READ_ONLY_ANNOTATIONS } = require('./mcpDiscoveryApps');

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
      'Search the Influzer.ai MCP server directory by name, category, or tool capability (e.g. "postgres", "scrape", "create_issue"). Returns ranked summaries with honest quality signals (tools indexed, live handshake, auth gate) — never a safe-to-install badge. Opens the Discovery workbench UI in MCP Apps hosts.',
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
      'Recommend a small stack of MCP servers for a stated goal (e.g. "support bot that reads Zendesk and writes to Linear"). Returns ranked servers plus a short recommendation line for the workbench stack builder.',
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
      },
      required: ['goal'],
    },
  },
  {
    name: 'check_mcp_server_health',
    description:
      'Catalog health snapshot for one server: live handshake status, auth gate, tool count, transport, remote URL, last probed time. Last-commit is not in the catalog. Does not mint a SAFE badge.',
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
];

function clampLimit(limit) {
  const n = Number(limit);
  if (!Number.isFinite(n) || n < 1) return DEFAULT_LIMIT;
  return Math.min(Math.floor(n), MAX_LIMIT);
}

function haystack(server) {
  const toolText = (server.tools || [])
    .map((t) => `${t.name} ${t.description || ''}`)
    .join(' ');
  return `${server.name} ${server.description || ''} ${server.category || ''} ${toolText}`.toLowerCase();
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

  const ranked = all
    .map((s) => ({ server: s, score: scoreSearch(s, q) }))
    .filter((row) => row.score >= 20)
    .sort((a, b) => b.score - a.score);

  return ranked[0]?.server || null;
}

function scoreSearch(server, query) {
  const q = String(query || '')
    .toLowerCase()
    .trim();
  if (!q) return 0;

  const text = haystack(server);
  let score = 0;

  if (server.slug === q || server.name.toLowerCase() === q) score += 100;
  if (server.slug.split('-').includes(q)) score += 40;
  if (text.includes(q)) score += 20;

  const words = q.split(/\s+/).filter(Boolean);
  for (const word of words) {
    if (text.includes(word)) score += 4;
    for (const tool of server.tools || []) {
      if (tool.name.toLowerCase().includes(word)) score += 10;
    }
  }

  if (server.official) score += 8;
  score += Math.min(server.stars || 0, 5000) / 500;
  score += Math.min((server.tools?.length || 0), 20) * 0.5;
  if (isInTop100(server.slug)) score += 6;
  score += qualityRankBoost(server.quality);

  return score;
}

function summarizeServer(server, { includeTools = true } = {}) {
  const tools = server.tools || [];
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
  };
}

function searchMcpServers({ query, category, limit }) {
  const q = String(query || '').trim();
  if (!q) {
    return { error: 'query is required', servers: [] };
  }

  const max = clampLimit(limit);
  const ranked = getAllMcpServers()
    .filter((s) => !category || s.category === category)
    .map((s) => ({ server: s, score: scoreSearch(s, q) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || (b.server.stars || 0) - (a.server.stars || 0));

  return {
    view: 'explorer',
    query: q,
    category: category || null,
    total_matches: ranked.length,
    servers: ranked.slice(0, max).map((r) => summarizeServer(r.server)),
    more: ranked.length > max ? `${SITE_BASE}/mcp/all?q=${encodeURIComponent(q)}` : null,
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

function recommendMcpServers({ use_case, topic_slug, limit }) {
  const max = clampLimit(limit);
  const resolvedSlug = resolveTopicSlug({ use_case, topic_slug });

  if (resolvedSlug) {
    const { topic, servers, total } = getServersForTopic(resolvedSlug, { limit: max });
    return {
      view: 'explorer',
      use_case: use_case || null,
      topic_slug: resolvedSlug,
      topic_title: topic.title,
      topic_url: `${SITE_BASE}/mcp/topics/${resolvedSlug}`,
      total_matches: total,
      servers: servers.map((s) => summarizeServer(s)),
      more: total > max ? `${SITE_BASE}/mcp/topics/${resolvedSlug}` : null,
    };
  }

  const q = String(use_case || '').trim();
  if (!q) {
    return {
      error: 'Provide use_case or topic_slug (e.g. "browser automation", "coding-agent-mcp")',
      topics_url: `${SITE_BASE}/mcp/topics`,
      servers: [],
    };
  }

  const top100Slugs = new Set(getTop100McpServers().map((s) => s.slug));
  const ranked = getAllMcpServers()
    .map((s) => {
      let score = scoreSearch(s, q);
      if (top100Slugs.has(s.slug)) score += 12;
      return { server: s, score };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score);

  return {
    view: 'explorer',
    use_case: q,
    topic_slug: null,
    topic_url: `${SITE_BASE}/mcp/topics`,
    total_matches: ranked.length,
    servers: ranked.slice(0, max).map((r) => summarizeServer(r.server)),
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

function compareMcpServers({ slugs }) {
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

  const servers = [];
  const missing = [];
  for (const slug of normalized.slugs) {
    const server = findServerFlexible(slug);
    if (!server) {
      missing.push(slug);
      continue;
    }
    servers.push({
      ...summarizeServer(server),
      stars: server.stars || 0,
      license: 'not_in_catalog',
      last_commit: 'not_in_catalog',
    });
  }

  let recommendation = null;
  if (servers.length >= 2) {
    const ranked = [...servers].sort((a, b) => {
      const liveScore = (s) =>
        s.quality?.live_status === 'live_ok' ? 3 : s.quality?.live_status === 'auth_required' ? 2 : 0;
      return (
        liveScore(b) - liveScore(a) ||
        Number(b.official) - Number(a.official) ||
        (b.stars || 0) - (a.stars || 0) ||
        (b.tool_count || 0) - (a.tool_count || 0)
      );
    });
    const top = ranked[0];
    recommendation = `Lean ${top.name} (${top.slug}) first among this set — stronger live/auth/popularity signals in the catalog. Re-check tools/list yourself; not a SAFE badge. License/last-commit not compared (missing from catalog).`;
  }

  return {
    view: 'compare',
    compare: true,
    servers,
    missing_slugs: missing,
    recommendation,
    missing_fields: ['license', 'last_commit'],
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

function buildMcpStack({ goal, constraints, limit }) {
  const g = String(goal || '').trim();
  if (!g) {
    return { view: 'stack', error: 'goal is required', servers: [] };
  }

  const max = Math.min(Math.max(Number(limit) || 4, 1), MAX_STACK);
  const constraintText = String(constraints || '').toLowerCase();
  let ranked = getAllMcpServers()
    .map((s) => ({ server: s, score: scoreSearch(s, `${g} ${constraints || ''}`) }))
    .filter((row) => row.score > 0);

  if (constraintText.includes('remote') || constraintText.includes('https')) {
    ranked = ranked.filter((row) => {
      const t = String(row.server.transport || '').toLowerCase();
      return t === 'http' || t === 'sse' || row.server.mcp_endpoint;
    });
  }
  if (constraintText.includes('top 100') || constraintText.includes('top100')) {
    ranked = ranked.filter((row) => isInTop100(row.server.slug));
  }
  if (constraintText.includes('no auth')) {
    ranked = ranked.filter((row) => row.server.quality?.auth_gate === 'none_detected');
  }

  ranked.sort((a, b) => b.score - a.score || (b.server.stars || 0) - (a.server.stars || 0));
  const servers = ranked.slice(0, max).map((r) => summarizeServer(r.server));
  const names = servers.map((s) => s.name).join(', ') || 'none matched';

  return {
    view: 'stack',
    goal: g,
    constraints: constraints || null,
    servers,
    recommendation: servers.length
      ? `Suggested stack for “${g}”: ${names}. Add/remove in the workbench, then export a combined config. Not a SAFE badge.`
      : `No catalog matches for “${g}”. Try recommend_mcp_servers or search_mcp_servers.`,
    missing_fields: ['license', 'last_commit'],
  };
}

function checkMcpServerHealth({ slug }) {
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

  return {
    view: 'health',
    slug: server.slug,
    name: server.name,
    transport: server.transport,
    transport_label: transportLabel(server.transport),
    remote_url: remote,
    tool_count: (server.tools || []).length,
    live_status: quality?.live_status || null,
    live_status_label: quality?.live_status_label || null,
    auth_gate: quality?.auth_gate || null,
    tools_source: quality?.tools_source || null,
    demoware_tier: quality?.demoware_tier || null,
    probed_at: quality?.probed_at || null,
    last_commit: 'not_in_catalog',
    probe_url: remote
      ? `${SITE_BASE}/mcp/probe?url=${encodeURIComponent(remote)}`
      : `${SITE_BASE}/mcp/probe`,
    note: 'Catalog / daily probe cache — not a live tools/list in this call, and not a SAFE badge.',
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
    lines.push(`- ${server.name} (\`${server.slug}\`) — ${SITE_BASE}/mcp/${server.slug}`);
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
    return `${s.name} (${s.slug}) — ${s.transport_label || s.transport || 'transport?'}, ${s.tool_count || 0} tools, auth=${s.quality?.auth_gate || '?'}. ${s.page_url || ''}`;
  }
  if (data.view === 'compare' || data.compare) {
    const names = (data.servers || []).map((s) => s.slug).join(', ');
    return `Compare [${names}]. ${data.recommendation || ''}`.trim();
  }
  if (data.view === 'config' || data.clients) {
    return `Config for ${data.slug} (${data.selected_client || 'cursor'}). ${data.note || ''}`.trim();
  }
  if (data.view === 'health') {
    return `Health ${data.slug}: live=${data.live_status || '?'}, auth=${data.auth_gate || '?'}, tools=${data.tool_count ?? '?'}. ${data.note || ''}`.trim();
  }
  if (data.view === 'export') {
    return `Stack export (${data.client}): ${(data.slugs || []).join(', ') || 'empty'}`;
  }
  if (data.view === 'stack' || data.goal) {
    return data.recommendation || `Stack for “${data.goal}”: ${(data.servers || []).map((s) => s.slug).join(', ')}`;
  }
  if (Array.isArray(data.servers)) {
    const q = data.query || data.use_case || 'results';
    const names = data.servers.map((s) => s.slug).slice(0, 8).join(', ');
    return `Found ${data.total_matches ?? data.servers.length} for “${q}”. Top: ${names || 'none'}.`;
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

async function handleToolCall(name, args) {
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
      return toolResult(compareMcpServers(args || {}));
    case 'generate_mcp_config':
      return toolResult(generateMcpConfig(args || {}));
    case 'build_mcp_stack':
      return toolResult(buildMcpStack(args || {}));
    case 'check_mcp_server_health':
      return toolResult(checkMcpServerHealth(args || {}));
    case 'generate_mcp_stack_export':
      return toolResult(generateMcpStackExport(args || {}));
    default:
      return toolResult({ error: `Unknown tool: ${name}` }, true);
  }
}

module.exports = {
  TOOL_DEFINITIONS,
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
  toolResult,
  SITE_BASE,
};
