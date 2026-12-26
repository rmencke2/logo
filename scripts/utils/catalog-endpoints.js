/**
 * Server addresses for the daily check.
 *
 * The weekly refresh used to drop mcp_endpoint, so the check had nothing to
 * call. New refreshes keep it. These helpers also recover it for rows written
 * before that, and carry checked tools across a refresh.
 */

const { httpsRemoteUrl } = require('../../services/mcpInstallSnippets');

const REGISTRY_PAGE_RE = /^https:\/\/registry\.modelcontextprotocol\.io\//i;

/** The address to save on a refreshed row: fixed HTTPS only, not a {tenant} template or plain http. */
function catalogEndpoint(server) {
  const url = server.source === 'manual' ? null : httpsRemoteUrl(server);
  return url ? { mcp_endpoint: url } : {};
}

/** The registry importer stores the remote URL as docs_url when there is one. */
function endpointFromRegistryRow(server) {
  if (server.source !== 'official-registry') return null;
  if (REGISTRY_PAGE_RE.test(String(server.docs_url || ''))) return null;
  return httpsRemoteUrl({ mcp_endpoint: server.docs_url });
}

/**
 * Fill mcp_endpoint on catalog rows that lost it. Changes the rows in place so
 * --apply also restores the address on the public listing. Manual rows are left
 * to the manual file.
 * @returns {number} rows filled
 */
function restoreEndpoints(servers, discoveredServers = []) {
  const bySlug = new Map();
  for (const row of discoveredServers) {
    const url = httpsRemoteUrl(row);
    if (url && !row.hidden) bySlug.set(row.slug, url);
  }
  let restored = 0;
  for (const server of servers) {
    if (server.source === 'manual' || httpsRemoteUrl(server)) continue;
    const url = endpointFromRegistryRow(server)
      || (server.source === 'discovered' ? bySlug.get(server.slug) : null);
    if (!url) continue;
    server.mcp_endpoint = url;
    restored += 1;
  }
  return restored;
}

/**
 * A registry lists no tools, so a refresh would erase what the check found.
 * Keep it while the listing still points at the same address.
 * @returns {number} rows that kept their tools
 */
function carryCheckedTools(servers, previousServers = []) {
  const previous = new Map(previousServers.map((s) => [s.slug, s]));
  let kept = 0;
  for (const server of servers) {
    if (server.source === 'manual' || server.tools?.length) continue;
    const before = previous.get(server.slug);
    const url = httpsRemoteUrl(server);
    if (!before?.tools?.length || !url || httpsRemoteUrl(before) !== url) continue;
    server.tools = before.tools;
    server.tools_validated_at = before.tools_validated_at;
    server.tools_validation_method = before.tools_validation_method;
    if (before.mcp_live_name) server.mcp_live_name = before.mcp_live_name;
    kept += 1;
  }
  return kept;
}

/** One server per line. With tools for thousands of servers, indenting adds many megabytes. */
function catalogJson(catalog) {
  const { servers = [], ...rest } = catalog;
  const lines = servers.map((server) => JSON.stringify(server));
  return `${JSON.stringify({ ...rest, servers: [] }).replace(/\[\]\}$/, '')}[\n${lines.join(',\n')}\n]}\n`;
}

function hostKey(url) {
  try {
    return new URL(url).hostname.toLowerCase().split('.').slice(-2).join('.');
  } catch {
    return '';
  }
}

/**
 * Run fn over items, at most `concurrency` at once and `perHost` for one
 * domain. Some domains hold over a hundred listings; none should get a burst.
 */
async function runPoolByHost(items, urlOf, fn, { concurrency = 20, perHost = 2 } = {}) {
  const queues = new Map();
  for (const item of items) {
    const key = hostKey(urlOf(item));
    if (!queues.has(key)) queues.set(key, []);
    queues.get(key).push(item);
  }
  // Longest queue first, so one big domain does not run alone at the end.
  const lanes = [...queues.values()].sort((a, b) => b.length - a.length)
    .flatMap((queue) => Array.from({ length: Math.min(perHost, queue.length) }, () => queue));
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, lanes.length) }, async () => {
    while (next < lanes.length) {
      const queue = lanes[next++];
      while (queue.length) await fn(queue.shift());
    }
  }));
}

module.exports = { catalogEndpoint, catalogJson, restoreEndpoints, carryCheckedTools, runPoolByHost, endpointFromRegistryRow };
