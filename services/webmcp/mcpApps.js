'use strict';

/**
 * ChatGPT plugin / MCP App listings that register WebMCP tools.
 * These sit beside ordinary WebMCP websites. Existing website rows stay
 * valid when the new fields are absent.
 */

const crypto = require('crypto');
const { sanitizeText, normalizeTool } = require('./normalize');
const {
  normalizeApiVersionList,
  primaryApiVersion,
  normalizeRegistrationMode,
  normalizeDetectionMethod,
} = require('./apiGenerations');

const CATEGORY_SLUG = 'chatgpt-plugin-mcp-app';
const CATEGORY_NAME = 'ChatGPT Plugins & MCP Apps';
const ENTITY_TYPES = Object.freeze(['chatgpt_plugin_webmcp', 'mcp_app_webmcp']);
const HOST_PLATFORMS = Object.freeze([
  'chatgpt-desktop',
  'chatgpt-web',
  'chatgpt-ios',
  'chatgpt-android',
  'in-app-browser',
]);
const PLATFORM_KEYS = Object.freeze(['desktop', 'web', 'ios', 'android']);
const SUPPORT_VALUES = Object.freeze(['supported', 'unsupported', 'unknown']);
const TOOL_SURFACES = Object.freeze(['webmcp_ui_tools', 'server_mcp_tools']);
const VERIFICATION_STATUSES = Object.freeze(['verified', 'announced', 'unverified']);

/** OpenAI MCP Extensions v0.3.0 Platform Support row for WebMCP. */
const V030_PLATFORM_SUPPORT = Object.freeze({
  desktop: 'supported',
  web: 'unsupported',
  ios: 'unsupported',
  android: 'unsupported',
});

const PLATFORM_TO_HOST = Object.freeze({
  desktop: 'chatgpt-desktop',
  web: 'chatgpt-web',
  ios: 'chatgpt-ios',
  android: 'chatgpt-android',
});

function defaultPlatformSupport(overrides) {
  const support = { ...V030_PLATFORM_SUPPORT };
  if (!overrides || typeof overrides !== 'object') return support;
  for (const key of PLATFORM_KEYS) {
    const value = String(overrides[key] || '').trim().toLowerCase();
    if (SUPPORT_VALUES.includes(value)) support[key] = value;
  }
  return support;
}

function hostPlatformsFor(support, extra = []) {
  const list = [];
  for (const key of PLATFORM_KEYS) {
    if (support[key] === 'supported') list.push(PLATFORM_TO_HOST[key]);
  }
  for (const item of extra) {
    const platform = String(item || '').trim();
    if (HOST_PLATFORMS.includes(platform) && !list.includes(platform)) list.push(platform);
  }
  return list;
}

function normalizeStringList(value, allowed) {
  const list = Array.isArray(value) ? value : [];
  const found = [];
  for (const item of list) {
    const text = String(item || '').trim();
    if (allowed.includes(text) && !found.includes(text)) found.push(text);
  }
  return found;
}

function listingHost(sourceUrl) {
  let label = 'mcp-app';
  try {
    const url = new URL(sourceUrl);
    const host = url.hostname.replace(/^www\./, '').replace(/\./g, '-');
    let parts = url.pathname.split('/').filter(Boolean);
    if (host === 'github-com' && parts.length >= 4 && (parts[2] === 'blob' || parts[2] === 'tree')) {
      parts = [parts[0], parts[1], ...parts.slice(4)];
    }
    label = ['mcp-app', host === 'github-com' ? null : host, ...parts].filter(Boolean).join('-');
  } catch {
    label = `mcp-app-${sourceUrl}`;
  }
  label = label
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (!label.startsWith('mcp-app')) label = `mcp-app-${label}`;
  if (label.length <= 63) return label;
  const hash = crypto.createHash('sha256').update(String(sourceUrl)).digest('hex').slice(0, 8);
  return `${label.slice(0, 54).replace(/-$/, '')}-${hash}`;
}

function matchQuoted(slice, key) {
  const match = slice.match(new RegExp(`${key}\\s*:\\s*(["'\`])([\\s\\S]*?)\\1`));
  if (!match) return '';
  return match[2].replace(/\s+/g, ' ').trim();
}

function matchInputSchema(slice) {
  if (/inputSchema\s*:\s*z\./.test(slice)) {
    return { type: 'object', 'x-schema-source': 'zod' };
  }
  const literal = slice.match(/inputSchema\s*:\s*(\{[\s\S]*?\n\s*\})/);
  if (!literal) return { type: 'object' };
  try {
    const jsonish = literal[1]
      .replace(/([,{]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g, '$1"$2":')
      .replace(/'/g, '"')
      .replace(/,(\s*[}\]])/g, '$1');
    const parsed = JSON.parse(jsonish);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
  } catch {
    return { type: 'object' };
  }
  return { type: 'object' };
}

function matchAnnotations(slice) {
  const block = slice.match(/annotations\s*:\s*\{([\s\S]*?)\}/);
  if (!block) return null;
  const annotations = {};
  if (/readOnlyHint\s*:\s*true/.test(block[1])) annotations.readOnlyHint = true;
  if (/destructiveHint\s*:\s*true/.test(block[1])) annotations.destructiveHint = true;
  return Object.keys(annotations).length ? annotations : null;
}

/**
 * Pull registerTool calls out of source text.
 * A call on document.modelContext / toolManager, or an object-form call, is a
 * UI WebMCP tool. A string-form server.registerTool call is a remote MCP tool.
 */
function extractRegisteredTools(source) {
  const text = String(source || '');
  const tools = [];
  const re = /registerTool\s*\(/g;
  let match = re.exec(text);
  while (match) {
    const before = text.slice(Math.max(0, match.index - 100), match.index);
    const slice = text.slice(match.index + match[0].length, match.index + match[0].length + 1500);
    const uiCall = /modelContext|toolManager/.test(before);
    const stringName = slice.match(/^\s*(['"`])([^'"`]+)\1/);
    const name = stringName
      ? stringName[2]
      : (slice.match(/name\s*:\s*(['"`])([^'"`]+)\1/) || [])[2];
    if (name) {
      const annotations = matchAnnotations(slice);
      tools.push({
        name,
        description: matchQuoted(slice, 'description'),
        inputSchema: matchInputSchema(slice),
        annotations,
        tool_surface: uiCall || !stringName ? 'webmcp_ui_tools' : 'server_mcp_tools',
        kind: annotations && annotations.readOnlyHint ? 'answer' : 'act',
        impl: 'imperative',
      });
    }
    match = re.exec(text);
  }
  return tools;
}

function surfacesFromSource(source) {
  const text = String(source || '');
  const found = [];
  if (/navigator\s*\.\s*modelContext/.test(text)) found.push('navigator.modelContext');
  if (/document\s*\.\s*modelContext/.test(text)) found.push('document.modelContext');
  if (/window\s*\.\s*toolManager|\btoolManager\s*\.\s*registerTool/.test(text)) found.push('window.toolManager');
  if (/\btoolname\s*=/.test(text)) found.push('declarative-form');
  return normalizeApiVersionList(found);
}

function verificationFromInspection({ official = false, hasWebmcpCall = false, hasSdk = false } = {}) {
  if (hasWebmcpCall && (hasSdk || official)) return 'verified';
  if (official) return 'announced';
  return 'unverified';
}

function normalizeMcpAppListing(raw, options = {}) {
  const sourceUrl = String(raw?.source_url || raw?.sourceUrl || '').trim();
  if (!sourceUrl) return null;
  const entityType = ENTITY_TYPES.includes(raw?.entity_type) ? raw.entity_type : 'mcp_app_webmcp';
  const support = defaultPlatformSupport(raw?.platform_support || raw?.platformSupport || options.platform_support);
  const hostPlatforms = hostPlatformsFor(support, raw?.host_platforms || raw?.hostPlatforms);
  const verification = VERIFICATION_STATUSES.includes(raw?.verification_status)
    ? raw.verification_status
    : 'unverified';
  const host = raw?.host || listingHost(sourceUrl);
  const versions = normalizeApiVersionList(raw?.webmcp_api_versions || raw?.webmcpApiVersions);
  const extracted = Array.isArray(raw?.tools) ? raw.tools : [];
  const tools = extracted
    .map((tool) => {
      const normalized = normalizeTool({
        ...tool,
        inputSchema: tool.inputSchema || tool.input_schema,
        outputSchema: tool.outputSchema || tool.output_schema,
        registration_surface: tool.registration_surface
          || (tool.tool_surface === 'webmcp_ui_tools' ? (versions[0] || 'document.modelContext') : null),
      }, host);
      if (!normalized) return null;
      const surface = TOOL_SURFACES.includes(tool.tool_surface) ? tool.tool_surface : null;
      normalized.tool_surface = surface;
      return normalized;
    })
    .filter(Boolean);
  const toolSurfaces = normalizeStringList(
    raw?.tool_surfaces || tools.map((tool) => tool.tool_surface),
    TOOL_SURFACES,
  );

  return {
    host,
    slug: host,
    name: sanitizeText(raw?.name || host, 200),
    canonical_url: String(raw?.canonical_url || raw?.plugin_url || sourceUrl),
    description: sanitizeText(raw?.description || '', 2000),
    category: CATEGORY_NAME,
    category_slug: CATEGORY_SLUG,
    entity_type: entityType,
    site_type: raw?.site_type === 'live' ? 'live' : 'demo',
    verification_status: verification,
    availability_status: 'active',
    favicon_url: raw?.favicon_url || 'https://www.google.com/s2/favicons?domain=chatgpt.com&sz=64',
    tool_count: tools.length,
    answer_count: tools.filter((tool) => tool.kind === 'answer').length,
    act_count: tools.filter((tool) => tool.kind === 'act').length,
    transact_count: tools.filter((tool) => tool.kind === 'transact').length,
    implementation: 'imperative',
    api_surface: 'mcp-app',
    webmcp_api_versions: versions,
    primary_api_version: primaryApiVersion(versions),
    registration_mode: normalizeRegistrationMode(raw?.registration_mode) || (tools.length ? 'imperative' : null),
    detection_timestamp: raw?.detection_timestamp || options.detection_timestamp || null,
    detection_method: normalizeDetectionMethod(raw?.detection_method || 'source-inspection'),
    host_platforms: hostPlatforms,
    platform_support: support,
    tool_surfaces: toolSurfaces,
    source_url: sourceUrl,
    sdk_version: sanitizeText(raw?.sdk_version || raw?.sdkVersion || '', 80) || null,
    platform_support_source: sanitizeText(raw?.platform_support_source || '', 120) || null,
    score: null,
    grade: null,
    provenance: {
      source_name: raw?.provenance?.source_name || 'openai/mcp-extensions',
      source_url: sourceUrl,
      source_tag: 'chatgpt-plugin-mcp-app',
    },
    source_scraped_at: null,
    first_seen_at: raw?.first_seen_at || options.first_seen_at || new Date().toISOString(),
    last_seen_at: options.last_seen_at || new Date().toISOString(),
    last_verified_at: verification === 'verified' ? (options.last_seen_at || new Date().toISOString()) : null,
    published: raw?.published !== false,
    tools,
  };
}

function ensureMcpAppCategory(categories, sites) {
  const list = Array.isArray(categories) ? categories.slice() : [];
  const members = (sites || []).filter((site) => site && site.category_slug === CATEGORY_SLUG && site.published !== false);
  const toolCount = members.reduce((sum, site) => sum + (site.tool_count || (site.tools || []).length || 0), 0);
  const entry = {
    slug: CATEGORY_SLUG,
    name: CATEGORY_NAME,
    site_count: members.length,
    tool_count: toolCount,
  };
  const index = list.findIndex((category) => category.slug === CATEGORY_SLUG);
  if (index >= 0) list.splice(index, 1, { ...list[index], ...entry });
  else list.push(entry);
  return list;
}

function validateMcpAppSubmission(body = {}) {
  if (body.company_website) {
    const error = new Error('ignored');
    error.code = 'HONEYPOT';
    throw error;
  }
  const name = sanitizeText(body.name, 200);
  const sourceUrl = String(body.source_url || body.sourceUrl || '').trim();
  if (!name) {
    const error = new Error('name is required');
    error.code = 'INVALID_SUBMISSION';
    throw error;
  }
  let parsed;
  try {
    parsed = new URL(sourceUrl);
  } catch {
    const error = new Error('source_url must be an https URL');
    error.code = 'INVALID_SUBMISSION';
    throw error;
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    const error = new Error('source_url must be an https URL');
    error.code = 'INVALID_SUBMISSION';
    throw error;
  }
  const entityType = ENTITY_TYPES.includes(body.entity_type) ? body.entity_type : 'chatgpt_plugin_webmcp';
  return {
    id: crypto.randomBytes(8).toString('hex'),
    submitted_at: new Date().toISOString(),
    status: 'pending',
    published: false,
    name,
    entity_type: entityType,
    source_url: parsed.toString(),
    sdk_version: sanitizeText(body.sdk_version || body.sdkVersion || '', 80) || null,
    host_platforms: normalizeStringList(body.host_platforms, HOST_PLATFORMS),
    notes: sanitizeText(body.notes, 2000) || null,
    verification_status: 'unverified',
    category: CATEGORY_SLUG,
  };
}

module.exports = {
  CATEGORY_SLUG,
  CATEGORY_NAME,
  ENTITY_TYPES,
  HOST_PLATFORMS,
  PLATFORM_KEYS,
  SUPPORT_VALUES,
  TOOL_SURFACES,
  VERIFICATION_STATUSES,
  V030_PLATFORM_SUPPORT,
  defaultPlatformSupport,
  hostPlatformsFor,
  listingHost,
  extractRegisteredTools,
  surfacesFromSource,
  verificationFromInspection,
  normalizeMcpAppListing,
  ensureMcpAppCategory,
  validateMcpAppSubmission,
};
