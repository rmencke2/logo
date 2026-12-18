'use strict';

/**
 * Watch OpenAI MCP Extensions for WebMCP platform and docs changes.
 * The first observation is a baseline. Later runs alert only on a diff.
 */

const crypto = require('crypto');
const { PLATFORM_KEYS, V030_PLATFORM_SUPPORT } = require('./mcpApps');

const SPEC_URL = 'https://raw.githubusercontent.com/openai/mcp-extensions/main/docs/spec.md';
const CHANGELOG_URL = 'https://raw.githubusercontent.com/openai/mcp-extensions/main/CHANGELOG.md';
const PACKAGE_URL = 'https://raw.githubusercontent.com/openai/mcp-extensions/main/typescript/package.json';
const DOCS_URL = 'https://developers.openai.com/plugins/build/extensions/webmcp';
const EXTENSIONS_INDEX_URL = 'https://developers.openai.com/plugins/build/extensions';
const LLMS_TXT_URLS = Object.freeze([
  'https://developers.openai.com/llms.txt',
  'https://developers.openai.com/plugins/llms.txt',
]);
const WEBMCP_DOCS_PATH = '/plugins/build/extensions/webmcp';

function sha256(value) {
  return crypto.createHash('sha256').update(String(value || '')).digest('hex');
}

function stripCell(cell) {
  return String(cell || '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function supportValue(cell) {
  const text = stripCell(cell).toLowerCase();
  if (text.startsWith('not supported')) return 'unsupported';
  if (text.startsWith('supported')) return 'supported';
  if (!text) return 'unknown';
  return 'unknown';
}

function splitTableRow(line) {
  const trimmed = String(line || '').trim();
  if (!trimmed.startsWith('|')) return null;
  return trimmed.replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
}

function isSeparatorRow(cells) {
  return cells.every((cell) => /^:?-{3,}:?$/.test(cell.replace(/\s/g, '')));
}

/**
 * Read the Platform Support table and return the WebMCP row.
 * Cells marked Supported* count as supported.
 */
function parseWebmcpPlatformSupport(markdown) {
  const lines = String(markdown || '').split(/\r?\n/);
  let columns = null;
  for (const line of lines) {
    const cells = splitTableRow(line);
    if (!cells || cells.length < 5) continue;
    if (!columns) {
      const labels = cells.map((cell) => stripCell(cell).toLowerCase());
      const desktop = labels.indexOf('desktop');
      const web = labels.indexOf('web');
      const ios = labels.indexOf('ios');
      const android = labels.indexOf('android');
      if (desktop > 0 && web > desktop && ios > web && android > ios) {
        columns = { desktop, web, ios, android };
      }
      continue;
    }
    if (isSeparatorRow(cells)) continue;
    const feature = stripCell(cells[0]).toLowerCase();
    const anchor = String(cells[0] || '').toLowerCase();
    if (feature !== 'webmcp' && !anchor.includes('#webmcp')) continue;
    return {
      desktop: supportValue(cells[columns.desktop]),
      web: supportValue(cells[columns.web]),
      ios: supportValue(cells[columns.ios]),
      android: supportValue(cells[columns.android]),
    };
  }
  return null;
}

function extractHeadingSection(markdown, heading) {
  const text = String(markdown || '');
  const match = text.match(new RegExp(`^###\\s+${heading}\\s*$`, 'm'));
  if (!match) return '';
  const start = match.index + match[0].length;
  const rest = text.slice(start);
  const next = rest.search(/^#{1,3}\s+/m);
  return (next === -1 ? rest : rest.slice(0, next)).trim();
}

function extractChangelogWebmcp(markdown) {
  const section = extractHeadingSection(markdown, 'WebMCP');
  if (section) return section;
  const lines = String(markdown || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /webmcp/i.test(line));
  return lines.join('\n').trim();
}

function mentionsWebmcpDocs(body) {
  const text = String(body || '');
  return text.includes(WEBMCP_DOCS_PATH) || text.includes('extensions/webmcp');
}

function emptyObservation() {
  return {
    version: 1,
    spec_url: SPEC_URL,
    changelog_url: CHANGELOG_URL,
    docs_url: DOCS_URL,
    sdk_package: null,
    sdk_version: null,
    platform_support: { ...V030_PLATFORM_SUPPORT },
    platform_row_found: false,
    webmcp_section: '',
    webmcp_section_sha256: sha256(''),
    changelog_webmcp: '',
    changelog_webmcp_sha256: sha256(''),
    docs: { url: DOCS_URL, status: 0, live: false },
    extensions_index: { url: EXTENSIONS_INDEX_URL, status: 0, mentions_webmcp_path: false },
    llms_txt: LLMS_TXT_URLS.map((url) => ({ url, status: 0, mentions_webmcp_path: false })),
  };
}

function buildObservation({
  spec = '',
  changelog = '',
  packageJson = null,
  docs = {},
  extensionsIndex = {},
  llmsTxt = [],
} = {}) {
  const parsed = parseWebmcpPlatformSupport(spec);
  const section = extractHeadingSection(spec, 'WebMCP');
  const changelogWebmcp = extractChangelogWebmcp(changelog);
  const observation = emptyObservation();
  observation.platform_support = parsed || { desktop: 'unknown', web: 'unknown', ios: 'unknown', android: 'unknown' };
  observation.platform_row_found = Boolean(parsed);
  observation.webmcp_section = section;
  observation.webmcp_section_sha256 = sha256(section);
  observation.changelog_webmcp = changelogWebmcp;
  observation.changelog_webmcp_sha256 = sha256(changelogWebmcp);
  if (packageJson && packageJson.name) observation.sdk_package = String(packageJson.name);
  if (packageJson && packageJson.version) observation.sdk_version = String(packageJson.version);
  observation.docs = {
    url: DOCS_URL,
    status: Number(docs.status) || 0,
    live: Number(docs.status) === 200,
  };
  observation.extensions_index = {
    url: EXTENSIONS_INDEX_URL,
    status: Number(extensionsIndex.status) || 0,
    mentions_webmcp_path: Boolean(extensionsIndex.mentions_webmcp_path),
  };
  observation.llms_txt = LLMS_TXT_URLS.map((url) => {
    const hit = (llmsTxt || []).find((item) => item.url === url) || {};
    return {
      url,
      status: Number(hit.status) || 0,
      mentions_webmcp_path: Boolean(hit.mentions_webmcp_path),
    };
  });
  observation.content_sha256 = sha256(JSON.stringify({
    platform_support: observation.platform_support,
    webmcp_section_sha256: observation.webmcp_section_sha256,
    changelog_webmcp_sha256: observation.changelog_webmcp_sha256,
    docs: observation.docs,
    extensions_index: observation.extensions_index,
    llms_txt: observation.llms_txt,
    sdk_version: observation.sdk_version,
  }));
  return observation;
}

function diffObservations(previous, next) {
  if (!previous || !previous.content_sha256) return [];
  const alerts = [];
  const before = previous.platform_support || {};
  const after = next.platform_support || {};
  for (const platform of ['web', 'ios', 'android']) {
    if (before[platform] !== 'supported' && after[platform] === 'supported') {
      alerts.push({
        type: 'platform_support',
        platform,
        from: before[platform] || 'unsupported',
        to: 'supported',
      });
    }
  }
  if (previous.webmcp_section_sha256 !== next.webmcp_section_sha256 && next.webmcp_section) {
    alerts.push({
      type: 'webmcp_capabilities',
      source: 'spec',
      previous_sha256: previous.webmcp_section_sha256 || null,
      sha256: next.webmcp_section_sha256,
    });
  }
  if (previous.changelog_webmcp_sha256 !== next.changelog_webmcp_sha256 && next.changelog_webmcp) {
    alerts.push({
      type: 'webmcp_capabilities',
      source: 'changelog',
      previous_sha256: previous.changelog_webmcp_sha256 || null,
      sha256: next.changelog_webmcp_sha256,
    });
  }
  const docsWereLive = previous.docs && previous.docs.live === true;
  if (!docsWereLive && next.docs && next.docs.live) {
    alerts.push({
      type: 'docs_published',
      url: DOCS_URL,
      status: 200,
      via: 'docs_page',
    });
  }
  const indexLinkedBefore = previous.extensions_index && previous.extensions_index.mentions_webmcp_path === true;
  if (!indexLinkedBefore && next.extensions_index && next.extensions_index.mentions_webmcp_path) {
    alerts.push({
      type: 'docs_published',
      url: EXTENSIONS_INDEX_URL,
      status: next.extensions_index.status,
      via: 'extensions_index',
    });
  }
  const previousLlms = new Map((previous.llms_txt || []).map((item) => [item.url, item]));
  for (const item of next.llms_txt || []) {
    const prior = previousLlms.get(item.url);
    if (item.mentions_webmcp_path && !(prior && prior.mentions_webmcp_path)) {
      alerts.push({
        type: 'docs_published',
        url: item.url,
        status: item.status,
        via: 'llms_txt',
      });
    }
  }
  return alerts;
}

async function fetchText(url, fetchImpl, { accept = 'text/plain' } = {}) {
  const response = await fetchImpl(url, {
    redirect: 'follow',
    headers: {
      accept,
      'user-agent': 'influzer-webmcp-monitor',
    },
    signal: AbortSignal.timeout(20000),
  });
  const body = await response.text();
  return { status: response.status, body, url: response.url || url };
}

async function observeOpenAiWebmcp({ fetchImpl = globalThis.fetch } = {}) {
  const spec = await fetchText(SPEC_URL, fetchImpl, { accept: 'text/markdown' });
  if (spec.status !== 200 || !spec.body) {
    const error = new Error(`spec fetch failed (${spec.status})`);
    error.code = 'SPEC_FETCH_FAILED';
    throw error;
  }
  const changelog = await fetchText(CHANGELOG_URL, fetchImpl, { accept: 'text/markdown' });
  if (changelog.status !== 200) {
    const error = new Error(`changelog fetch failed (${changelog.status})`);
    error.code = 'CHANGELOG_FETCH_FAILED';
    throw error;
  }
  const pkg = await fetchText(PACKAGE_URL, fetchImpl, { accept: 'application/json' });
  let packageJson = null;
  if (pkg.status === 200) {
    try {
      packageJson = JSON.parse(pkg.body);
    } catch {
      packageJson = null;
    }
  }
  const docs = await fetchText(DOCS_URL, fetchImpl, { accept: 'text/html' });
  const extensionsIndex = await fetchText(EXTENSIONS_INDEX_URL, fetchImpl, { accept: 'text/html' });
  const llms = [];
  for (const url of LLMS_TXT_URLS) {
    const result = await fetchText(url, fetchImpl, { accept: 'text/plain' });
    llms.push({
      url,
      status: result.status,
      mentions_webmcp_path: result.status === 200 && mentionsWebmcpDocs(result.body),
    });
  }
  const observation = buildObservation({
    spec: spec.body,
    changelog: changelog.body,
    packageJson,
    docs: { status: docs.status },
    extensionsIndex: {
      status: extensionsIndex.status,
      mentions_webmcp_path: extensionsIndex.status === 200 && mentionsWebmcpDocs(extensionsIndex.body),
    },
    llmsTxt: llms,
  });
  if (!observation.platform_row_found) {
    const error = new Error('WebMCP row missing from the Platform Support table');
    error.code = 'PLATFORM_ROW_MISSING';
    throw error;
  }
  return observation;
}

function snapshotForDisk(observation, checkedAt = new Date().toISOString()) {
  return {
    version: 1,
    checked_at: checkedAt,
    spec_url: observation.spec_url,
    changelog_url: observation.changelog_url,
    docs_url: observation.docs_url,
    sdk_package: observation.sdk_package,
    sdk_version: observation.sdk_version,
    platform_support: observation.platform_support,
    platform_row_found: observation.platform_row_found,
    webmcp_section_excerpt: String(observation.webmcp_section || '').slice(0, 280),
    webmcp_section_sha256: observation.webmcp_section_sha256,
    changelog_webmcp_excerpt: String(observation.changelog_webmcp || '').slice(0, 280),
    changelog_webmcp_sha256: observation.changelog_webmcp_sha256,
    docs: observation.docs,
    extensions_index: observation.extensions_index,
    llms_txt: observation.llms_txt,
    content_sha256: observation.content_sha256,
  };
}

function snapshotToObservation(snapshot) {
  if (!snapshot) return null;
  return {
    ...snapshot,
    webmcp_section: snapshot.webmcp_section || snapshot.webmcp_section_excerpt || '',
    changelog_webmcp: snapshot.changelog_webmcp || snapshot.changelog_webmcp_excerpt || '',
  };
}

async function emitMonitorAlerts(alerts, observation, { webhookUrl = '', fetchImpl = globalThis.fetch, log = console.log } = {}) {
  const event = {
    source: 'influzer-openai-webmcp-monitor',
    checked_at: new Date().toISOString(),
    alerts,
    platform_support: observation.platform_support,
    docs: observation.docs,
    sdk_version: observation.sdk_version,
  };
  log(JSON.stringify(event));
  if (!webhookUrl || !alerts.length) return { delivered: false };
  const slack = /hooks\.slack\.com/i.test(webhookUrl);
  const payload = slack
    ? { text: alerts.map((alert) => `${alert.type}: ${JSON.stringify(alert)}`).join('\n') }
    : event;
  const response = await fetchImpl(webhookUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const error = new Error(`monitor webhook failed (${response.status})`);
    error.code = 'WEBHOOK_FAILED';
    throw error;
  }
  return { delivered: true, status: response.status };
}

module.exports = {
  SPEC_URL,
  CHANGELOG_URL,
  PACKAGE_URL,
  DOCS_URL,
  EXTENSIONS_INDEX_URL,
  LLMS_TXT_URLS,
  WEBMCP_DOCS_PATH,
  PLATFORM_KEYS,
  sha256,
  supportValue,
  parseWebmcpPlatformSupport,
  extractHeadingSection,
  extractChangelogWebmcp,
  mentionsWebmcpDocs,
  buildObservation,
  diffObservations,
  observeOpenAiWebmcp,
  snapshotForDisk,
  snapshotToObservation,
  emitMonitorAlerts,
};
