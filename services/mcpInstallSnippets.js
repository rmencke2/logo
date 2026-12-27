'use strict';

/**
 * Per-listing install snippets for Cursor, Claude, ChatGPT, Claude Code, and ACP.
 * Remote HTTPS is the org path. Stdio is labeled Cursor/CLI-only.
 */

const SITE_BASE = 'https://www.influzer.ai';
const net = require('net');
const { isPrivateIp } = require('./webmcp/ssrf');
const { badgeUrlForSlug, badgeHrefForSlug, badgeMarkdown } = require('./mcpHandshakeBadge');

function configKey(slug) {
  const raw = String(slug || 'mcp-server')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return raw.slice(0, 64) || 'mcp-server';
}

function looksLikeHttpsTemplate(url) {
  const value = String(url || '').trim();
  return /^https:\/\//i.test(value) && /[{}<>]/.test(value);
}

function looksLikeFixedHttps(url) {
  const value = String(url || '').trim();
  return /^https:\/\//i.test(value) && !/[{}<>]/.test(value);
}

/** Fixed public HTTPS MCP host — never a {shop}/{tenantId} template. */
function httpsRemoteUrl(server) {
  const candidates = [server.mcp_endpoint, server.deployment_url, server.connection_url];
  for (const candidate of candidates) {
    if (looksLikeFixedHttps(candidate)) return String(candidate).trim();
  }
  return null;
}

/** Pages about a server, not the server itself. */
const PACKAGE_PAGE_HOST = /^(www\.)?(github\.com|npmjs\.com|pypi\.org|smithery\.ai|hub\.docker\.com)$/i;

/** False for local and private addresses and for package pages. Reads only the text of the address. */
function isPublicServerUrl(value) {
  try {
    const { hostname, pathname } = new URL(value);
    const ip = hostname.replace(/^\[|\]$/g, '');
    if (net.isIP(ip)) return !isPrivateIp(ip);
    // GitLab hosts a real server under /api/. Its other addresses are repositories.
    if (hostname === 'gitlab.com' && !pathname.startsWith('/api/')) return false;
    return hostname.includes('.') && !/\.(local|localhost|internal|lan|home|corp)\.?$/i.test(hostname) && !PACKAGE_PAGE_HOST.test(hostname);
  } catch {
    return false;
  }
}

/** README badge for a listing. Null without a public HTTPS address: there is nothing to check. */
function listingBadge(server) {
  if (!server?.slug || !isPublicServerUrl(httpsRemoteUrl(server))) return null;
  const imageUrl = badgeUrlForSlug(server.slug);
  return {
    image_url: imageUrl,
    markdown: badgeMarkdown({ badgeUrl: imageUrl, href: badgeHrefForSlug(server.slug) }),
  };
}

/** Per-shop / per-tenant / per-instance HTTPS pattern — display only, not probeable. */
function httpsRemoteTemplate(server) {
  const candidates = [
    server.mcp_endpoint_template,
    server.mcp_endpoint,
    server.deployment_url,
    server.connection_url,
  ];
  for (const candidate of candidates) {
    if (looksLikeHttpsTemplate(candidate)) return String(candidate).trim();
  }
  return null;
}

/**
 * Scoreboard host cell.
 * fixed → probeable HTTPS; template → labeled pattern; local → stdio/self-host; unknown → no public HTTPS found.
 */
function remoteHostPresentation(server) {
  const fixed = httpsRemoteUrl(server);
  if (fixed) {
    return { kind: 'fixed', remote_url: fixed, template: null, label: fixed.replace(/^https:\/\//i, '') };
  }
  const template = httpsRemoteTemplate(server);
  if (template) {
    return {
      kind: 'template',
      remote_url: null,
      template,
      label: template.replace(/^https:\/\//i, ''),
    };
  }
  const transport = String(server?.transport || '').toLowerCase();
  if (transport === 'stdio' || transport === 'local') {
    return { kind: 'local', remote_url: null, template: null, label: 'stdio / local' };
  }
  return { kind: 'unknown', remote_url: null, template: null, label: 'no public HTTPS' };
}

function parseStdioFromInstall(installCommand) {
  const cmd = String(installCommand || '').trim();
  if (!cmd) return null;
  const npx = cmd.match(/\bnpx\s+(?:-y\s+)?(\S+)/);
  if (npx) {
    return { command: 'npx', args: ['-y', npx[1]] };
  }
  return null;
}

function cursorRemoteJson(key, url, headers = null) {
  const entry = { url };
  if (headers && typeof headers === 'object' && Object.keys(headers).length) {
    entry.headers = headers;
  }
  return JSON.stringify({ mcpServers: { [key]: entry } }, null, 2);
}

/**
 * Official GitHub remote MCP supports a /readonly suffix (and X-MCP-Readonly).
 * Use this for shared team mcp.json so create_issue / create_pull_request are not offered.
 * @param {string|null} remoteUrl
 * @returns {string|null}
 */
function githubReadonlyRemoteUrl(remoteUrl) {
  const raw = String(remoteUrl || '').trim().replace(/\/+$/, '');
  if (!/^https:\/\/api\.githubcopilot\.com\/mcp/i.test(raw)) return null;
  if (/\/readonly$/i.test(raw)) return raw;
  return `${raw}/readonly`;
}

/**
 * Cheap write-surface heuristic for listing warnings (not a full ACL).
 * @param {Array<{name?: string}>|null|undefined} tools
 */
function classifyWriteTools(tools) {
  const list = Array.isArray(tools) ? tools : [];
  const writeRe =
    /^(create|update|delete|edit|write|merge|close|reopen|push|upload|remove|set|put|post|patch)_|^create|^update|^delete|^merge_/;
  const writes = [];
  for (const tool of list) {
    const name = String(tool?.name || '').trim();
    if (!name) continue;
    if (writeRe.test(name.toLowerCase())) writes.push(name);
  }
  return {
    write_tool_count: writes.length,
    write_tools: writes.slice(0, 12),
    has_write_tools: writes.length > 0,
  };
}

function cursorStdioJson(key, stdio) {
  return JSON.stringify(
    { mcpServers: { [key]: { command: stdio.command, args: stdio.args } } },
    null,
    2,
  );
}

function acpHttpJson(key, url) {
  return JSON.stringify(
    [
      {
        type: 'http',
        name: key,
        url,
      },
    ],
    null,
    2,
  );
}

function acpStdioJson(key, stdio) {
  return JSON.stringify(
    [
      {
        type: 'stdio',
        name: key,
        command: stdio.command,
        args: stdio.args,
        env: [],
      },
    ],
    null,
    2,
  );
}

function claudeCodeHttp(key, url) {
  return `claude mcp add --transport http ${key} \\\n  ${url}`;
}

function markdownBlock(title, lang, code) {
  if (!code) return '';
  return `### ${title}\n\n\`\`\`${lang}\n${code}\n\`\`\`\n`;
}

/**
 * @param {object} server
 */
function buildInstallSnippets(server) {
  if (!server || !server.slug) return null;

  const key = configKey(server.slug);
  const remoteUrl = httpsRemoteUrl(server);
  const stdio = parseStdioFromInstall(server.install_command);
  const quality = server.quality || {};
  const pageUrl = `${SITE_BASE}/mcp/${server.slug}`;
  const probeUrl = remoteUrl
    ? `${SITE_BASE}/api/v1/probe?url=${encodeURIComponent(remoteUrl)}`
    : null;
  const badge = listingBadge(server);
  const badgeUrl = badge ? badge.image_url : null;
  const badgeMd = badge ? badge.markdown : null;
  const installApi = `${SITE_BASE}/api/v1/install/${server.slug}`;
  const markdownUrl = `${SITE_BASE}/embed/mcp/${server.slug}.md`;

  const chatUnavailable =
    'This listing has no public HTTPS MCP URL. Claude and ChatGPT connectors cannot reach localhost / stdio. Use Cursor or Claude Code, or ask the vendor for a remote endpoint.';

  const readonlyUrl = githubReadonlyRemoteUrl(remoteUrl);
  const writeSurface = classifyWriteTools(server.tools);

  const clients = {
    cursor: remoteUrl
      ? {
          available: true,
          label: 'Cursor',
          summary: 'Paste into Settings → MCP or .cursor/mcp.json.',
          language: 'json',
          code: cursorRemoteJson(key, remoteUrl),
        }
      : stdio
        ? {
            available: true,
            label: 'Cursor',
            summary: 'Local stdio — laptop only. Not an org-wide connector.',
            language: 'json',
            code: cursorStdioJson(key, stdio),
          }
        : {
            available: false,
            label: 'Cursor',
            summary: 'No remote URL or npx install command on this listing.',
            language: 'text',
            code: '',
          },
    claude: remoteUrl
      ? {
          available: true,
          label: 'Claude',
          summary: 'Settings → Connectors → Add → Custom → Web. Paste the URL. Enable in a new chat.',
          language: 'text',
          code: [
            'Claude → Settings → Connectors → Add → Custom → Web',
            `Name: ${server.name}`,
            `URL: ${remoteUrl}`,
            'OAuth only if this server requires it.',
            'Save, start a new chat, enable the connector.',
          ].join('\n'),
        }
      : {
          available: false,
          label: 'Claude',
          summary: chatUnavailable,
          language: 'text',
          code: chatUnavailable,
        },
    chatgpt: remoteUrl
      ? {
          available: true,
          label: 'ChatGPT',
          summary: 'Developer mode custom connector. ChatGPT cannot reach localhost.',
          language: 'text',
          code: [
            'Settings → Apps & Connectors → Advanced → Developer mode ON',
            'Create custom connector',
            `Name: ${server.name}`,
            `MCP server URL: ${remoteUrl}`,
            'Auth: none unless the server requires OAuth',
            'New chat → + → Developer mode → enable the connector',
          ].join('\n'),
        }
      : {
          available: false,
          label: 'ChatGPT',
          summary: chatUnavailable,
          language: 'text',
          code: chatUnavailable,
        },
    'claude-code': remoteUrl
      ? {
          available: true,
          label: 'Claude Code',
          summary: 'Register the HTTPS URL, then claude mcp list.',
          language: 'bash',
          code: claudeCodeHttp(key, remoteUrl),
        }
      : server.install_command
        ? {
            available: true,
            label: 'Claude Code',
            summary: 'CLI / stdio install from the listing. Restart the client after.',
            language: 'bash',
            code: server.install_command,
          }
        : {
            available: false,
            label: 'Claude Code',
            summary: 'No install command or remote URL on this listing.',
            language: 'text',
            code: '',
          },
    acp: remoteUrl
      ? {
          available: true,
          label: 'ACP',
          summary: 'Pass on session/new as mcpServers when the agent advertised HTTP MCP.',
          language: 'json',
          code: acpHttpJson(key, remoteUrl),
        }
      : stdio
        ? {
            available: true,
            label: 'ACP',
            summary: 'stdio MCP for ACP session/new. Agent must advertise session.mcp.stdio.',
            language: 'json',
            code: acpStdioJson(key, stdio),
          }
        : {
            available: false,
            label: 'ACP',
            summary: 'No HTTPS URL or parseable npx command to put in mcpServers.',
            language: 'text',
            code: '',
          },
  };

  /** Team-safe GitHub variant — write tools hidden by the official /readonly endpoint. */
  const readonly = readonlyUrl
    ? {
        available: true,
        remote_url: readonlyUrl,
        note:
          'Shared mcp.json should use the official GitHub /readonly URL so create_issue / create_pull_request are not offered to the model. Narrow tokens alone are not enough if write tools stay visible.',
        clients: {
          cursor: {
            available: true,
            label: 'Cursor (read-only)',
            summary: 'Preferred for shared team .cursor/mcp.json — write tools hidden.',
            language: 'json',
            code: cursorRemoteJson(key, readonlyUrl),
          },
          'cursor-headers': {
            available: true,
            label: 'Cursor (X-MCP-Readonly)',
            summary: 'Same full URL with X-MCP-Readonly header (official GitHub remote).',
            language: 'json',
            code: cursorRemoteJson(key, remoteUrl, { 'X-MCP-Readonly': 'true' }),
          },
          'claude-code': {
            available: true,
            label: 'Claude Code (read-only)',
            summary: 'Register the /readonly HTTPS URL.',
            language: 'bash',
            code: claudeCodeHttp(key, readonlyUrl),
          },
          claude: {
            available: true,
            label: 'Claude (read-only)',
            summary: 'Custom connector URL ending in /readonly.',
            language: 'text',
            code: [
              'Claude → Settings → Connectors → Add → Custom → Web',
              `Name: ${server.name} (read-only)`,
              `URL: ${readonlyUrl}`,
              'OAuth as required.',
              'Save, start a new chat, enable the connector.',
            ].join('\n'),
          },
        },
      }
    : null;

  clients.vscode = {
    available: clients.cursor.available,
    label: 'VS Code',
    summary: clients.cursor.available
      ? remoteUrl
        ? 'Paste into .vscode/mcp.json.'
        : 'Local stdio in .vscode/mcp.json. Laptop only.'
      : 'No remote URL or npx install command on this listing.',
    language: clients.cursor.language,
    code: clients.cursor.code,
  };

  const note =
    quality.note ||
    'Observable listing facts — not a safe-to-install badge. Handshake tools/list before you connect.';

  const markdown = [
    badgeMd,
    '',
    `## Connect ${server.name} (MCP)`,
    '',
    remoteUrl ? `Remote URL: \`${remoteUrl}\`` : 'No public HTTPS MCP URL on this listing (stdio / docs only).',
    '',
    `Quality: ${quality.demoware_tier_label || 'Unverified'} · Handshake: ${quality.live_status_label || 'Not probed'} · Auth: ${quality.auth_gate_label || 'Unknown'}`,
    '',
    note,
    '',
    markdownBlock('Cursor', 'json', clients.cursor.code).trim(),
    '',
    markdownBlock('VS Code', 'json', clients.vscode.code).trim(),
    '',
    markdownBlock('Claude Code', 'bash', clients['claude-code'].code).trim(),
    '',
    markdownBlock('ACP mcpServers', 'json', clients.acp.code).trim(),
    '',
    readonly
      ? [
          '## Team / shared config (read-only)',
          '',
          readonly.note,
          '',
          `Read-only URL: \`${readonly.remote_url}\``,
          '',
          markdownBlock('Cursor read-only', 'json', readonly.clients.cursor.code).trim(),
          '',
          markdownBlock('Cursor with X-MCP-Readonly', 'json', readonly.clients['cursor-headers'].code).trim(),
          '',
          markdownBlock('Claude Code read-only', 'bash', readonly.clients['claude-code'].code).trim(),
          '',
        ].join('\n')
      : '',
    `[${server.name} on Influzer](${pageUrl}) · [Install JSON](${installApi}) · Probe is not a SAFE badge.`,
    '',
  ]
    .filter((line) => line != null)
    .filter((line, i, arr) => !(line === '' && arr[i - 1] === ''))
    .join('\n');

  const embedHtml = `<div data-influzer-install="${server.slug}"></div>\n<script async src="${SITE_BASE}/embed/install.js"></script>`;

  return {
    ok: true,
    slug: server.slug,
    name: server.name,
    config_key: key,
    remote_url: remoteUrl,
    has_remote: Boolean(remoteUrl),
    stdio_only: !remoteUrl && Boolean(stdio || server.install_command),
    page_url: pageUrl,
    probe_url: probeUrl,
    probe_docs: `${SITE_BASE}/mcp/probe`,
    badge_url: badgeUrl,
    badge_markdown: badgeMd,
    install_api: installApi,
    markdown_url: markdownUrl,
    quality: {
      demoware_tier: quality.demoware_tier || null,
      demoware_tier_label: quality.demoware_tier_label || null,
      live_status: quality.live_status || null,
      live_status_label: quality.live_status_label || null,
      auth_gate: quality.auth_gate || null,
      safety_badge: null,
      note,
    },
    write_surface: writeSurface,
    readonly,
    clients,
    markdown,
    embed_html: embedHtml,
    safety_badge: null,
  };
}

/**
 * Compact payload for Discovery get_mcp_server (no markdown dump).
 */
function slimInstallForAgent(server) {
  const snippets = buildInstallSnippets(server);
  if (!snippets) return null;
  const clients = {};
  for (const id of ['cursor', 'vscode', 'claude', 'chatgpt', 'claude-code', 'acp']) {
    const client = snippets.clients[id];
    if (!client) continue;
    clients[id] = {
      available: client.available,
      label: client.label,
      summary: client.summary,
      language: client.language,
      code: client.code,
    };
  }
  return {
    safety_badge: null,
    has_remote: snippets.has_remote,
    stdio_only: snippets.stdio_only,
    remote_url: snippets.remote_url,
    probe_url: snippets.probe_url,
    badge_url: snippets.badge_url,
    badge_markdown: snippets.badge_markdown,
    install_api: snippets.install_api,
    markdown_url: snippets.markdown_url,
    skill_url: `${SITE_BASE}/skills/influzer-mcp/SKILL.md`,
    skill_page: `${SITE_BASE}/mcp/discovery/skill`,
    clients,
    write_surface: snippets.write_surface || null,
    readonly: snippets.readonly
      ? {
          available: true,
          remote_url: snippets.readonly.remote_url,
          note: snippets.readonly.note,
          cursor: snippets.readonly.clients.cursor.code,
        }
      : null,
    note: snippets.quality.note,
  };
}

module.exports = {
  buildInstallSnippets,
  listingBadge,
  isPublicServerUrl,
  slimInstallForAgent,
  configKey,
  httpsRemoteUrl,
  httpsRemoteTemplate,
  remoteHostPresentation,
  githubReadonlyRemoteUrl,
  classifyWriteTools,
  looksLikeFixedHttps,
  looksLikeHttpsTemplate,
  parseStdioFromInstall,
};
