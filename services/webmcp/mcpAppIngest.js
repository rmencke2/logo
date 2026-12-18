'use strict';

/**
 * Idempotent seed of ChatGPT plugin / MCP App WebMCP listings.
 * Official rows come from openai/mcp-extensions. Public repos are optional
 * and need GITHUB_TOKEN for code search.
 */

const fs = require('fs');
const path = require('path');
const { normalizeHost } = require('./normalize');
const { loadIndexedHosts } = require('./awesomeSeed');
const { parseWebmcpPlatformSupport, extractHeadingSection } = require('./openaiWebmcpMonitor');
const {
  extractRegisteredTools,
  surfacesFromSource,
  verificationFromInspection,
  normalizeMcpAppListing,
  listingHost,
} = require('./mcpApps');

const REPO = 'openai/mcp-extensions';
const REPO_API = `https://api.github.com/repos/${REPO}`;
const RAW_ROOT = `https://raw.githubusercontent.com/${REPO}/main`;
const PLATFORM_HOSTS = new Set([
  'github.com',
  'chatgpt.com',
  'developers.openai.com',
  'raw.githubusercontent.com',
]);
const SEARCH_QUERIES = Object.freeze([
  '"@openai/mcp-extensions" modelContext',
  '"@openai/mcp-extensions" toolManager',
  '"@openai/mcp-extensions" registerTool',
  '"@modelcontextprotocol/ext-apps" modelContext',
  '"@modelcontextprotocol/ext-apps" toolManager',
  '"@modelcontextprotocol/ext-apps" registerTool',
]);
const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.html', '.vue']);

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function pluginUrlFromReadme(readme) {
  const match = String(readme || '').match(/https:\/\/chatgpt\.com\/plugins\/[A-Za-z0-9_-]+/);
  return match ? match[0] : null;
}

function firstParagraph(markdown) {
  const lines = String(markdown || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('!['));
  let heading = '';
  const body = [];
  for (const line of lines) {
    if (line.startsWith('#') && !heading && !body.length) {
      heading = line.replace(/^#+\s*/, '');
      continue;
    }
    if (line.startsWith('#')) break;
    body.push(line);
    if (body.join(' ').length > 240) break;
  }
  return (body.join(' ') || heading)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`/g, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSourcePath(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (!SOURCE_EXTENSIONS.has(ext)) return false;
  if (/\.test\./.test(filePath) || /\.spec\./.test(filePath)) return false;
  if (filePath.includes('/assets/') || filePath.includes('/models/')) return false;
  return /\/src\//.test(filePath) || filePath.endsWith('README.md');
}

function collectTools(files) {
  const tools = [];
  const seen = new Set();
  for (const file of files) {
    if (!/\/src\//.test(file.path) || !SOURCE_EXTENSIONS.has(path.extname(file.path)) || /\.test\./.test(file.path)) continue;
    for (const tool of extractRegisteredTools(file.text)) {
      const key = `${tool.tool_surface}:${tool.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      tools.push(tool);
    }
  }
  return tools;
}

function buildOfficialListings({ readme = '', spec = '', packageJson = null, files = [], detectedAt = new Date().toISOString() } = {}) {
  const platform = parseWebmcpPlatformSupport(spec);
  if (!platform) {
    const error = new Error('WebMCP row missing from the Platform Support table');
    error.code = 'PLATFORM_ROW_MISSING';
    throw error;
  }
  const sdkVersion = packageJson && packageJson.version ? String(packageJson.version) : null;
  const pluginUrl = pluginUrlFromReadme(readme);
  const section = extractHeadingSection(spec, 'WebMCP');
  const listings = [];
  const specSource = `https://github.com/${REPO}/blob/main/docs/spec.md#webmcp`;
  listings.push(normalizeMcpAppListing({
    name: 'OpenAI MCP Extensions WebMCP',
    entity_type: 'mcp_app_webmcp',
    source_url: specSource,
    canonical_url: specSource,
    description: firstParagraph(section),
    site_type: 'live',
    verification_status: 'verified',
    platform_support: platform,
    platform_support_source: 'openai-mcp-extensions-spec',
    sdk_version: sdkVersion ? `@openai/mcp-extensions@${sdkVersion}` : '@openai/mcp-extensions',
    webmcp_api_versions: surfacesFromSource(section),
    tools: [],
    registration_mode: 'imperative',
    detection_method: 'source-inspection',
    detection_timestamp: detectedAt,
    provenance: { source_name: 'openai/mcp-extensions spec' },
  }, { detection_timestamp: detectedAt, platform_support: platform }));

  const groups = new Map();
  for (const file of files) {
    const match = String(file.path || '').match(/^plugins\/([^/]+)\//);
    if (!match) continue;
    if (!groups.has(match[1])) groups.set(match[1], []);
    groups.get(match[1]).push(file);
  }
  for (const [dir, pluginFiles] of groups) {
    const readmeFile = pluginFiles.find((file) => file.path.endsWith('README.md'));
    const sourceText = pluginFiles.map((file) => file.text || '').join('\n');
    const tools = collectTools(pluginFiles);
    const hasWebmcpCall = tools.some((tool) => tool.tool_surface === 'webmcp_ui_tools')
      || /modelContext|toolManager/.test(sourceText);
    const hasSdk = /@openai\/mcp-extensions|@modelcontextprotocol\/ext-apps/.test(sourceText)
      || pluginFiles.some((file) => file.path.endsWith('package.json') && /@openai\/mcp-extensions|@modelcontextprotocol\/ext-apps/.test(file.text || ''));
    const sourceUrl = `https://github.com/${REPO}/tree/main/plugins/${dir}`;
    const name = dir.split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
    const displayName = dir === 'bits-and-bolts' ? 'Bits & Bolts' : name;
    listings.push(normalizeMcpAppListing({
      name: displayName,
      entity_type: pluginUrl && dir === 'bits-and-bolts' ? 'chatgpt_plugin_webmcp' : 'mcp_app_webmcp',
      source_url: sourceUrl,
      canonical_url: dir === 'bits-and-bolts' && pluginUrl ? pluginUrl : sourceUrl,
      plugin_url: dir === 'bits-and-bolts' ? pluginUrl : null,
      description: firstParagraph(readmeFile && readmeFile.text),
      site_type: pluginUrl && dir === 'bits-and-bolts' ? 'live' : 'demo',
      verification_status: verificationFromInspection({ official: true, hasWebmcpCall, hasSdk }),
      platform_support: platform,
      platform_support_source: 'openai-mcp-extensions-spec',
      sdk_version: sdkVersion ? `@openai/mcp-extensions@${sdkVersion}` : '@openai/mcp-extensions',
      webmcp_api_versions: surfacesFromSource(sourceText),
      tools,
      registration_mode: tools.length ? 'imperative' : null,
      detection_method: 'source-inspection',
      detection_timestamp: detectedAt,
    }, { detection_timestamp: detectedAt, platform_support: platform }));
  }
  return listings.filter(Boolean);
}

function discoveryListing(repo, inspection, platform, detectedAt) {
  const tools = inspection.tools || [];
  const sourceUrl = `https://github.com/${repo.full_name}`;
  return normalizeMcpAppListing({
    name: repo.name || repo.full_name,
    entity_type: 'mcp_app_webmcp',
    source_url: sourceUrl,
    canonical_url: sourceUrl,
    description: inspection.description || '',
    site_type: 'demo',
    verification_status: verificationFromInspection({
      official: repo.full_name === REPO,
      hasWebmcpCall: inspection.hasWebmcpCall,
      hasSdk: inspection.hasSdk,
    }),
    platform_support: platform,
    platform_support_source: 'openai-mcp-extensions-spec',
    sdk_version: inspection.sdk_version || null,
    webmcp_api_versions: inspection.versions || [],
    tools,
    detection_method: 'source-inspection',
    detection_timestamp: detectedAt,
    provenance: { source_name: 'github-code-search' },
  }, { detection_timestamp: detectedAt, platform_support: platform });
}

function mergeListings(existing, incoming, indexedHosts = new Set()) {
  const bySource = new Map();
  for (const listing of existing || []) {
    if (listing && listing.source_url) bySource.set(listing.source_url, listing);
  }
  const report = { added: 0, updated: 0, skipped_indexed: 0, skipped_duplicate: 0 };
  for (const listing of incoming || []) {
    if (!listing || !listing.source_url) continue;
    const host = normalizeHost(listing.canonical_url || listing.source_url);
    if (host && !PLATFORM_HOSTS.has(host) && indexedHosts.has(host)) {
      report.skipped_indexed += 1;
      continue;
    }
    const previous = bySource.get(listing.source_url);
    if (!previous) {
      bySource.set(listing.source_url, listing);
      report.added += 1;
      continue;
    }
    const sameTools = JSON.stringify(previous.tools || []) === JSON.stringify(listing.tools || []);
    const sameStatus = previous.verification_status === listing.verification_status
      && previous.sdk_version === listing.sdk_version
      && previous.description === listing.description
      && previous.host === listing.host
      && previous.canonical_url === listing.canonical_url;
    if (sameTools && sameStatus) {
      report.skipped_duplicate += 1;
      continue;
    }
    bySource.set(listing.source_url, {
      ...listing,
      host: previous.host || listing.host,
      first_seen_at: previous.first_seen_at || listing.first_seen_at,
    });
    report.updated += 1;
  }
  const listings = [...bySource.values()].sort((a, b) => String(a.host).localeCompare(String(b.host)));
  return { listings, report };
}

async function fetchText(url, fetchImpl, headers) {
  const response = await fetchImpl(url, {
    headers,
    redirect: 'follow',
    signal: AbortSignal.timeout(20000),
  });
  const text = await response.text();
  return { status: response.status, text };
}

async function loadOfficialBundle(fetchImpl, headers) {
  const readme = await fetchText(`${RAW_ROOT}/README.md`, fetchImpl, headers);
  const spec = await fetchText(`${RAW_ROOT}/docs/spec.md`, fetchImpl, headers);
  const pkg = await fetchText(`${RAW_ROOT}/typescript/package.json`, fetchImpl, headers);
  if (readme.status !== 200 || spec.status !== 200 || pkg.status !== 200) {
    const error = new Error('openai/mcp-extensions fetch failed');
    error.code = 'REPO_FETCH_FAILED';
    throw error;
  }
  const treeResponse = await fetchText(`${REPO_API}/git/trees/main?recursive=1`, fetchImpl, {
    ...headers,
    accept: 'application/vnd.github+json',
  });
  if (treeResponse.status !== 200) {
    const error = new Error(`repo tree fetch failed (${treeResponse.status})`);
    error.code = 'REPO_TREE_FAILED';
    throw error;
  }
  const tree = JSON.parse(treeResponse.text);
  const wanted = (tree.tree || [])
    .filter((item) => item.type === 'blob' && /^plugins\/[^/]+\/(package\.json|README\.md|src\/)/.test(item.path))
    .filter((item) => isSourcePath(item.path) || item.path.endsWith('package.json') || item.path.endsWith('README.md'))
    .sort((a, b) => {
      const rank = (filePath) => (/controller\.|register\./.test(filePath) ? 0 : /\/src\/(app|server)\//.test(filePath) ? 1 : 2);
      return rank(a.path) - rank(b.path);
    })
    .slice(0, 60);
  const files = [];
  for (const item of wanted) {
    const file = await fetchText(`${RAW_ROOT}/${item.path}`, fetchImpl, headers);
    if (file.status === 200) files.push({ path: item.path, text: file.text });
  }
  let packageJson = null;
  try {
    packageJson = JSON.parse(pkg.text);
  } catch {
    packageJson = null;
  }
  return { readme: readme.text, spec: spec.text, packageJson, files };
}

async function discoverGithubRepos({ token, fetchImpl, platform, detectedAt }) {
  if (!token) {
    return { listings: [], skipped: true, reason: 'github_code_search_requires_token' };
  }
  const headers = {
    accept: 'application/vnd.github+json',
    authorization: `Bearer ${token}`,
    'user-agent': 'influzer-webmcp-ingest',
  };
  const repos = new Map();
  for (const query of SEARCH_QUERIES) {
    const url = `https://api.github.com/search/code?q=${encodeURIComponent(`${query} in:file`)}&per_page=5`;
    const response = await fetchText(url, fetchImpl, headers);
    if (response.status === 401 || response.status === 403) {
      return { listings: [], skipped: true, reason: `github_code_search_${response.status}`, listings_found: repos.size };
    }
    if (response.status !== 200) continue;
    let payload;
    try {
      payload = JSON.parse(response.text);
    } catch {
      continue;
    }
    for (const item of payload.items || []) {
      const fullName = item.repository && item.repository.full_name;
      if (!fullName || fullName === REPO || repos.has(fullName)) continue;
      repos.set(fullName, {
        full_name: fullName,
        name: item.repository.name,
        path: item.path,
      });
      if (repos.size >= 20) break;
    }
    if (repos.size >= 20) break;
  }
  const listings = [];
  for (const repo of repos.values()) {
    const rawUrl = `https://raw.githubusercontent.com/${repo.full_name}/HEAD/${repo.path}`;
    const file = await fetchText(rawUrl, fetchImpl, { 'user-agent': 'influzer-webmcp-ingest' });
    const text = file.status === 200 ? file.text : '';
    const tools = extractRegisteredTools(text);
    const hasSdk = /@openai\/mcp-extensions|@modelcontextprotocol\/ext-apps/.test(text);
    const hasWebmcpCall = tools.some((tool) => tool.tool_surface === 'webmcp_ui_tools')
      || /modelContext|toolManager|registerTool/.test(text);
    listings.push(discoveryListing(repo, {
      tools,
      hasSdk,
      hasWebmcpCall,
      versions: surfacesFromSource(text),
      description: '',
    }, platform, detectedAt));
  }
  return { listings: listings.filter(Boolean), skipped: false, searched: repos.size };
}

async function runMcpAppIngest({
  apply = false,
  fetchImpl = globalThis.fetch,
  token = process.env.GITHUB_TOKEN || '',
  appsPath,
  sitesPath,
  indexedHosts,
  now = new Date().toISOString(),
} = {}) {
  const headers = {
    accept: 'text/plain',
    'user-agent': 'influzer-webmcp-ingest',
  };
  if (token) headers.authorization = `Bearer ${token}`;
  const bundle = await loadOfficialBundle(fetchImpl, headers);
  const official = buildOfficialListings({ ...bundle, detectedAt: now });
  const platform = official[0] ? official[0].platform_support : null;
  const discovery = await discoverGithubRepos({
    token,
    fetchImpl,
    platform,
    detectedAt: now,
  });
  const hosts = indexedHosts || (sitesPath ? loadIndexedHosts(sitesPath) : new Set());
  const existingDoc = appsPath ? readJson(appsPath, { listings: [] }) : { listings: [] };
  const merged = mergeListings(existingDoc.listings || [], [...official, ...discovery.listings], hosts);
  const document = {
    version: 1,
    generated_at: now,
    source: 'openai/mcp-extensions',
    sdk_version: official[0] ? official[0].sdk_version : null,
    github_discovery: {
      skipped: discovery.skipped === true,
      reason: discovery.reason || null,
      searched: discovery.searched || 0,
    },
    report: merged.report,
    listings: merged.listings,
  };
  const changed = merged.report.added > 0 || merged.report.updated > 0 || (appsPath && !fs.existsSync(appsPath));
  if (apply && appsPath && changed) {
    fs.mkdirSync(path.dirname(appsPath), { recursive: true });
    fs.writeFileSync(appsPath, `${JSON.stringify(document, null, 2)}\n`);
  }
  document.wrote = Boolean(apply && appsPath && changed);
  return document;
}

module.exports = {
  REPO,
  SEARCH_QUERIES,
  PLATFORM_HOSTS,
  pluginUrlFromReadme,
  buildOfficialListings,
  mergeListings,
  discoverGithubRepos,
  runMcpAppIngest,
  listingHost,
};
