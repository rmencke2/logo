'use strict';

/**
 * MCP allowlist / policy pack export.
 * Observable handshake facts for a filtered Top 100 subset — never a SAFE badge.
 * Handshake (live_ok / auth_required) stays separate from tool-description usability.
 */

const fs = require('fs');
const path = require('path');
const {
  getTop100McpServers,
  findMcpServerBySlug,
} = require('./mcpDirectoryService');
const {
  httpsRemoteUrl,
  remoteHostPresentation,
  configKey,
} = require('./mcpInstallSnippets');
const { badgeUrlForSlug, badgeHrefForSlug, badgeMarkdown } = require('./mcpHandshakeBadge');
const { LIVE_STATUS_LABELS } = require('../scripts/utils/mcp-quality');
const { LIST_ORDER } = require('./mcpListOrder');
const { trustSummary, trustAlert, isAvailable: trustAvailable } = require('./mcpTrustView');

const SITE_BASE = 'https://www.influzer.ai';
const PACKS_PATH = path.join(__dirname, '../data/mcp-allowlist-packs.json');
/** Default: live_ok only — auth_required is a separate, lower-confidence tier. */
const DEFAULT_STATUSES = ['live_ok'];
const ALLOWED_STATUSES = new Set([
  'live_ok',
  'auth_required',
  'unreachable',
  'not_probed',
  'local_unprobed',
]);
/** Department packs include unprobed remotes so curated slugs still export. */
const PACK_DEFAULT_STATUSES = [
  'live_ok',
  'auth_required',
  'not_probed',
  'local_unprobed',
  'unreachable',
];

let packsCache = null;

function loadAllowlistPacks() {
  if (packsCache) return packsCache;
  try {
    const raw = JSON.parse(fs.readFileSync(PACKS_PATH, 'utf8'));
    packsCache = Array.isArray(raw.packs) ? raw.packs : [];
  } catch {
    packsCache = [];
  }
  return packsCache;
}

function getAllowlistPackById(id) {
  const key = String(id || '')
    .trim()
    .toLowerCase();
  if (!key) return null;
  return loadAllowlistPacks().find((p) => p.id === key) || null;
}

function listAllowlistPacks() {
  return loadAllowlistPacks().map((p) => ({
    id: p.id,
    title: p.title,
    blurb: p.blurb || '',
    slug_count: Array.isArray(p.slugs) ? p.slugs.length : 0,
    site_count: Array.isArray(p.sites) ? p.sites.length : 0,
  }));
}

const DISCLAIMER =
  'Policy pack from Influzer handshake facts (initialize + tools/list). ' +
  'Answering ≠ usable tool descriptions. Auth-required remotes hide tools behind a gate. ' +
  'Not a safe-to-install badge. Review auth, tools, and blast radius before enabling.';

function parseStatusFilter(raw) {
  const parts = String(raw == null || raw === '' ? DEFAULT_STATUSES.join(',') : raw)
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const picked = parts.filter((s) => ALLOWED_STATUSES.has(s));
  return picked.length ? [...new Set(picked)] : DEFAULT_STATUSES.slice();
}

function parseHostFilter(raw) {
  const value = String(raw || 'fixed').trim().toLowerCase();
  if (value === 'any' || value === 'all') return 'any';
  if (value === 'template') return 'template';
  return 'fixed';
}

function parseTier(raw) {
  const parts = String(raw || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return parts.length ? [...new Set(parts)] : null;
}

function parseMaxTools(raw) {
  if (raw == null || raw === '' || String(raw).toLowerCase() === 'any') return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(100, Math.max(1, Math.floor(n)));
}

function parseUsableOnly(raw) {
  if (raw == null || raw === '') return false;
  const value = String(raw).trim().toLowerCase();
  return value === '1' || value === 'true' || value === 'yes' || value === 'usable';
}

function allowlistRow(server) {
  const quality = server.quality || {};
  const host = remoteHostPresentation(server);
  const remoteUrl = httpsRemoteUrl(server);
  const key = configKey(server.slug);
  const liveStatus = quality.live_status || 'not_probed';
  const pageUrl = `${SITE_BASE}/mcp/${encodeURIComponent(server.slug)}`;
  const installApi = `${SITE_BASE}/api/v1/install/${encodeURIComponent(server.slug)}`;
  const badgeUrl = badgeUrlForSlug(server.slug);
  const trust = trustSummary(server);

  return {
    slug: server.slug,
    name: server.name,
    category: server.category || '',
    config_key: key,
    remote_url: remoteUrl,
    host_kind: host.kind,
    host_label: host.label,
    live_status: liveStatus,
    live_status_label: quality.live_status_label || LIVE_STATUS_LABELS[liveStatus] || liveStatus,
    auth_gate: quality.auth_gate || 'unknown',
    demoware_tier: quality.demoware_tier || 'unverified',
    demoware_tier_label: quality.demoware_tier_label || '',
    verification_grade: quality.verification_grade ?? null,
    verification_grade_letter: quality.verification_grade_letter || null,
    tool_count: quality.tool_count || (server.tools || []).length || 0,
    tool_desc_score: quality.tool_desc_score ?? null,
    tool_desc_usable: Boolean(quality.tool_desc_usable),
    tool_desc_label: quality.tool_desc_label || '',
    tool_desc_flags: Array.isArray(quality.tool_desc_flags) ? quality.tool_desc_flags : [],
    empty_desc_count: quality.empty_desc_count ?? 0,
    probed_at: quality.probed_at || null,
    page_url: pageUrl,
    install_api: installApi,
    badge_url: badgeUrl,
    badge_markdown: badgeMarkdown({ badgeUrl, href: badgeHrefForSlug(server.slug) }),
    cursor_entry: remoteUrl ? { url: remoteUrl } : null,
    ...(trust ? { trust } : {}),
    safety_badge: null,
  };
}

/** The pack's websites for a browser session. The handshake filters are about MCP servers and do not apply. */
function packSites(packDef) {
  const { siteView } = require('./vendorPages'); // loaded here: it needs this module
  return (packDef?.sites || []).map(siteView).filter((site) => site && !site.flagged && site.open_url).map((site) => ({
    host: site.id,
    name: site.name,
    url: site.open_url,
    evidence_level: site.evidence_level,
    publisher: site.publisher,
    last_check: site.status,
    checked_at: site.checked_on || null,
    tool_count: site.tool_count,
    page_url: `${SITE_BASE}${site.href}`,
  }));
}

function buildAllowlistPack(options = {}) {
  const packDef = getAllowlistPackById(options.pack);
  const packActive = Boolean(packDef);
  const statusRaw =
    options.status == null || options.status === ''
      ? packActive
        ? PACK_DEFAULT_STATUSES.join(',')
        : undefined
      : options.status;
  const statuses = parseStatusFilter(statusRaw);
  const host = parseHostFilter(
    options.host == null || options.host === ''
      ? packActive
        ? 'any'
        : undefined
      : options.host,
  );
  const tiers = parseTier(options.tier);
  const maxTools = parseMaxTools(options.max_tools ?? options.maxTools);
  const usableOnly = parseUsableOnly(options.usable_only ?? options.usableOnly);
  const limit = Math.min(100, Math.max(1, Number(options.limit) || 100));

  let servers;
  let skippedSlugs = [];
  if (packDef) {
    servers = [];
    for (const slug of packDef.slugs || []) {
      const hit = findMcpServerBySlug(slug);
      if (hit) servers.push(hit);
      else skippedSlugs.push(String(slug));
    }
  } else {
    servers = getTop100McpServers();
  }

  const rows = [];
  for (const server of servers) {
    if (rows.length >= limit) break;
    const row = allowlistRow(server);
    if (!statuses.includes(row.live_status)) continue;
    if (host !== 'any' && row.host_kind !== host) continue;
    if (tiers && !tiers.includes(String(row.demoware_tier || '').toLowerCase())) continue;
    if (maxTools != null && row.tool_count > maxTools) continue;
    if (usableOnly && !row.tool_desc_usable) continue;
    // Cursor merge only makes sense for fixed HTTPS remotes by default.
    if (host === 'fixed' && !row.remote_url) continue;
    rows.push(row);
  }

  // Also for servers of the pack that a filter left out: someone may already use them.
  const inPack = packDef ? servers : servers.filter((server) => rows.some((row) => row.slug === server.slug));
  const trustAlerts = trustAvailable() ? inPack.map(trustAlert).filter(Boolean) : null;

  const mcpServers = {};
  for (const row of rows) {
    if (row.cursor_entry && row.config_key) {
      mcpServers[row.config_key] = row.cursor_entry;
    }
  }

  return {
    ok: true,
    generated_at: new Date().toISOString(),
    version: 2,
    kind: 'influzer_mcp_allowlist',
    filters: {
      scope: packDef ? `pack:${packDef.id}` : 'top100',
      pack: packDef ? packDef.id : null,
      pack_title: packDef ? packDef.title : null,
      status: statuses,
      host,
      tier: tiers,
      max_tools: maxTools,
      usable_only: usableOnly,
      limit,
      skipped_slugs: skippedSlugs.length ? skippedSlugs : undefined,
    },
    total: rows.length,
    note: packDef
      ? `${packDef.blurb || packDef.title} ${DISCLAIMER}`
      : DISCLAIMER,
    order_caption: packDef
      ? `Department pack: ${packDef.title} (curated slugs, missing skipped).`
      : LIST_ORDER.scoreboard,
    safety_badge: null,
    page_url: `${SITE_BASE}/mcp/allowlist`,
    api_url: `${SITE_BASE}/api/v1/mcp/allowlist`,
    methodology_url: `${SITE_BASE}/methodology`,
    ...(trustAlerts ? { trust_alerts: trustAlerts } : {}),
    servers: rows,
    browser_sites: packSites(packDef),
    cursor: { mcpServers },
    available_packs: listAllowlistPacks(),
  };
}

function formatAllowlistCsv(pack) {
  const header = [
    'slug',
    'name',
    'remote_url',
    'live_status',
    'auth_gate',
    'demoware_tier',
    'verification_grade_letter',
    'tool_count',
    'tool_desc_score',
    'tool_desc_usable',
    'tool_desc_flags',
    'page_url',
    'install_api',
    'badge_url',
    // At the end, so that the other columns keep their place.
    ...(pack.trust_alerts ? ['trust_tier', 'trust_risk_flags'] : []),
  ];
  const escape = (value) => {
    const text = value == null ? '' : String(value);
    if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
  };
  const lines = [header.join(',')];
  for (const row of pack.servers || []) {
    lines.push(
      [
        row.slug,
        row.name,
        row.remote_url || '',
        row.live_status,
        row.auth_gate,
        row.demoware_tier,
        row.verification_grade_letter || '',
        row.tool_count,
        row.tool_desc_score ?? '',
        row.tool_desc_usable ? 'true' : 'false',
        (row.tool_desc_flags || []).join('|'),
        row.page_url,
        row.install_api,
        row.badge_url,
        ...(pack.trust_alerts ? [row.trust?.tier || '', (row.trust?.risk_flags || []).map((flag) => flag.id).join('|')] : []),
      ]
        .map(escape)
        .join(','),
    );
  }
  return `${lines.join('\n')}\n`;
}

function formatAllowlistCursorJson(pack) {
  return `${JSON.stringify(pack.cursor || { mcpServers: {} }, null, 2)}\n`;
}

/** Names and reasons can hold text that a publisher wrote. */
const mdText = (value) => String(value).replace(/\s+/g, ' ').replace(/[\\`*_[\]<>|]/g, '\\$&');

function alertText(alert) {
  return [`${alert.tier_label}.`, alert.new_problem && `${alert.new_problem.text.replace(/\.$/, '')}.`, alert.problems.map((flag) => flag.text).join('; ')].filter(Boolean).join(' ');
}

function formatAllowlistMarkdown(pack) {
  const lines = [
    `# Influzer MCP allowlist`,
    '',
    `> ${DISCLAIMER}`,
    '',
    `- Generated: ${pack.generated_at}`,
    `- Filters: status=${(pack.filters.status || []).join(',')}; host=${pack.filters.host}` +
      `${pack.filters.max_tools != null ? `; max_tools=${pack.filters.max_tools}` : ''}` +
      `${pack.filters.usable_only ? '; usable_only=true' : ''}`,
    `- Servers: ${pack.total}`,
    `- Source: ${pack.page_url}`,
    '',
    ...(pack.trust_alerts?.length ? ['## Needs a look', '', ...pack.trust_alerts.map((alert) => `- ${mdText(alert.name)}: ${mdText(alertText(alert))}`), ''] : []),
    '| Server | Status | Grade | Tools | Desc score | Remote |',
    '| --- | --- | --- | ---: | ---: | --- |',
  ];
  for (const row of pack.servers || []) {
    const name = `[${row.name}](${row.page_url})`;
    const remote = row.remote_url ? `\`${row.remote_url}\`` : '—';
    lines.push(
      `| ${name} | ${row.live_status_label} | ${row.verification_grade_letter || '—'} | ${row.tool_count} | ${row.tool_desc_score ?? '—'} | ${remote} |`,
    );
  }
  if (pack.browser_sites?.length) {
    lines.push('', '## Websites for a browser session', '', 'Their WebMCP tools work on the open page, so they are not part of the config below.', '');
    for (const site of pack.browser_sites) lines.push(`- [${site.name}](${site.page_url}): ${site.url} (${site.publisher}; last check: ${site.last_check})`);
  }
  lines.push(
    '',
    '## Cursor merge',
    '',
    'Paste under `mcpServers` in `.cursor/mcp.json` (or merge carefully with your existing keys):',
    '',
    '```json',
    JSON.stringify(pack.cursor || { mcpServers: {} }, null, 2).trim(),
    '```',
    '',
  );
  return `${lines.join('\n')}\n`;
}

function allowlistAssetVersion() {
  try {
    const cssPath = path.join(__dirname, '..', 'public/css/mcp-allowlist.css');
    const scoreboardCss = path.join(__dirname, '..', 'public/css/mcp-scoreboard.css');
    const trustCss = path.join(__dirname, '..', 'public/css/mcp-trust.css');
    return String(
      Math.floor(
        Math.max(fs.statSync(cssPath).mtimeMs, fs.statSync(scoreboardCss).mtimeMs, fs.statSync(trustCss).mtimeMs),
      ),
    );
  } catch {
    return String(Date.now());
  }
}

function packQueryFromRequest(req) {
  return {
    pack: req.query.pack,
    status: req.query.status,
    host: req.query.host,
    tier: req.query.tier,
    max_tools: req.query.max_tools,
    usable_only: req.query.usable_only,
    limit: req.query.limit,
  };
}

function registerMcpAllowlistRoutes(app) {
  app.get('/mcp/allowlist', (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    const pack = buildAllowlistPack(packQueryFromRequest(req));
    const activePack = pack.filters.pack || '';
    res.render('mcp-allowlist', {
      pageTitle: activePack
        ? `MCP allowlist — ${pack.filters.pack_title || activePack}`
        : 'MCP allowlist / policy pack',
      metaDescription:
        'Export department or Top 100 MCP allowlists from Influzer handshake facts — Cursor mcpServers JSON, CSV, or Markdown. Live OK and auth-required stay separate. Not a safe-to-install badge.',
      canonicalUrl: `${SITE_BASE}/mcp/allowlist`,
      pack,
      alertText,
      packFilter: activePack,
      statusFilter: (pack.filters.status || []).join(','),
      hostFilter: pack.filters.host,
      maxToolsFilter:
        pack.filters.max_tools == null ? 'any' : String(pack.filters.max_tools),
      usableOnlyFilter: Boolean(pack.filters.usable_only),
      assetVersion: allowlistAssetVersion(),
      navPath: req.path,
    });
  });

  app.get('/api/v1/mcp/allowlist', (req, res) => {
    const pack = buildAllowlistPack(packQueryFromRequest(req));
    const format = String(req.query.format || 'json').trim().toLowerCase();
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="influzer-mcp-allowlist.csv"');
      return res.send(formatAllowlistCsv(pack));
    }
    if (format === 'cursor' || format === 'mcp.json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="mcp.allowlist.json"');
      return res.send(formatAllowlistCursorJson(pack));
    }
    if (format === 'md' || format === 'markdown') {
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="influzer-mcp-allowlist.md"');
      return res.send(formatAllowlistMarkdown(pack));
    }
    res.json(pack);
  });

  // Alias used in docs / home tools grid
  app.get('/api/mcp/v1/allowlist', (req, res) => {
    const q = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    res.redirect(302, `/api/v1/mcp/allowlist${q}`);
  });
}

module.exports = {
  buildAllowlistPack,
  formatAllowlistCsv,
  formatAllowlistCursorJson,
  formatAllowlistMarkdown,
  registerMcpAllowlistRoutes,
  loadAllowlistPacks,
  getAllowlistPackById,
  listAllowlistPacks,
  DISCLAIMER,
};
