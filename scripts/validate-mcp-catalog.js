#!/usr/bin/env node
/**
 * Daily MCP catalog validator — probes live MCP servers (tools/list) for real tool data.
 *
 * Usage:
 *   npm run validate-mcp-catalog              # report only
 *   npm run validate-mcp-catalog -- --apply    # update catalog + top 100
 *   npm run validate-mcp-catalog -- --no-registry-fallback
 *   npm run validate-mcp-catalog -- --limit 20
 */

const fs = require('fs');
const path = require('path');
const { attachSetupInfo } = require('./utils/setup-info');
const { buildTop100FromCatalog } = require('./build-top100');
const {
  validateServer,
  sleep,
  getHttpMcpEndpoint,
} = require('./utils/mcp-validator');
const { fetchLiveMcpTools } = require('./utils/mcp-live-client');
const { catalogJson, restoreEndpoints, runPoolByHost } = require('./utils/catalog-endpoints');
const { httpsRemoteUrl } = require('../services/mcpInstallSnippets');
const { assertSafePublicUrl } = require('../services/webmcp/ssrf');
const { appendProbeSamples } = require('../services/mcpProbeHistory');
const {
  diffValidationEntry,
  appendHandshakeEvents,
} = require('../services/mcpHandshakeDiffService');

const ROOT = path.join(__dirname, '..');
const GENERATED_PATH = path.join(ROOT, 'data', 'servers-generated.json');
const TOP100_PATH = path.join(ROOT, 'data', 'servers-top100.json');
const MANUAL_PATH = path.join(ROOT, 'data', 'mcp-servers-manual.json');
const DISCOVERED_PATH = path.join(ROOT, 'data', 'mcp-servers-discovered.json');
const STATE_PATH = path.join(ROOT, 'data', 'mcp-validation-state.json');
const REPORT_PATH = path.join(ROOT, 'data', 'mcp-validation-report.json');
const LAST_UPDATED_PATH = path.join(ROOT, 'data', 'last-updated.json');

const DELAY_MS = Number(process.env.MCP_VALIDATE_DELAY_MS) || 300;
const CONCURRENCY = Number(process.env.MCP_VALIDATE_CONCURRENCY) || 3;
const LOG_EVERY = Number(process.env.MCP_VALIDATE_LOG_EVERY) || 250;
const RETRY_DELAY_MS = 5000;
const MAX_REDIRECTS = 3;
/** Samples kept per listing that is not in the manual file. The file covers thousands of servers. */
const REGISTRY_SAMPLES = 10;
/** An older result is too old to report as "changed since the last check". */
const STALE_RESULT_MS = 14 * 24 * 60 * 60 * 1000;
/** More first results than this is a new batch of servers, not news. */
const MAX_FIRST_RESULTS = 50;

function parseArgs(argv) {
  const args = {
    apply: false,
    registryFallback: true,
    limit: 0,
    liveOnly: false,
  };
  for (let i = 2; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--apply') args.apply = true;
    else if (a === '--no-registry-fallback') args.registryFallback = false;
    else if (a === '--live-only') args.liveOnly = true;
    else if (a === '--limit') args.limit = Number(argv[++i]) || 0;
  }
  return args;
}

function loadState() {
  if (!fs.existsSync(STATE_PATH)) return { servers: {} };
  try {
    return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  } catch {
    return { servers: {} };
  }
}

function buildSummary(results) {
  const summary = {
    checked: 0,
    skipped_manual: 0,
    skipped_no_endpoint: 0,
    skipped_stdio: 0,
    skipped_other: 0,
    unchanged: 0,
    tools_changed: 0,
    newly_indexed: 0,
    tools_lost: 0,
    auth_required_kept: 0,
    live_failed: 0,
    live_ok: 0,
    smithery_fallback: 0,
    errors: 0,
    tools_added_total: 0,
    tools_removed_total: 0,
  };

  for (const r of results) {
    if (r.status === 'skipped_manual') summary.skipped_manual += 1;
    else if (r.status === 'skipped_no_endpoint') summary.skipped_no_endpoint += 1;
    else if (r.status === 'skipped_stdio') summary.skipped_stdio += 1;
    else if (r.status?.startsWith('skipped')) summary.skipped_other += 1;
    else summary.checked += 1;

    if (r.status === 'unchanged') summary.unchanged += 1;
    if (r.status === 'tools_changed') summary.tools_changed += 1;
    if (r.status === 'newly_indexed') summary.newly_indexed += 1;
    if (r.status === 'tools_lost') summary.tools_lost += 1;
    if (r.status === 'auth_required_kept' || r.status === 'auth_required_no_tools') {
      summary.auth_required_kept += 1;
    }
    if (r.status === 'live_failed' || r.status === 'live_failed_kept') summary.live_failed += 1;
    if (r.liveProbe?.status === 'ok' || r.liveProbe?.status === 'ok_empty') summary.live_ok += 1;
    if (r.validationMethod?.includes('smithery')) summary.smithery_fallback += 1;
    if (r.status === 'error') summary.errors += 1;

    if (r.diff) {
      summary.tools_added_total += r.diff.added.length;
      summary.tools_removed_total += r.diff.removed.length;
    }
  }

  return summary;
}

function loadManualServers() {
  if (!fs.existsSync(MANUAL_PATH)) return [];
  return JSON.parse(fs.readFileSync(MANUAL_PATH, 'utf8')).servers || [];
}

function loadDiscoveredServers() {
  if (!fs.existsSync(DISCOVERED_PATH)) return [];
  return JSON.parse(fs.readFileSync(DISCOVERED_PATH, 'utf8')).servers || [];
}

function isTransient(live) {
  if (live.status !== 'unreachable' && live.status !== 'error') return false;
  const http = Number(live.httpStatus) || 0;
  // serverInfo without an HTTP status: it said hello, then the tool list failed or timed out.
  if (http === 0) return live.status === 'unreachable' || Boolean(live.serverInfo);
  return http === 429 || http >= 500;
}

/** Call only public addresses, and try once more before a server counts as down. */
async function checkEndpoint(url, opts = {}, deps = {}) {
  const fetchLive = deps.fetchLive || fetchLiveMcpTools;
  const assertSafe = deps.assertSafe || ((u) => assertSafePublicUrl(u, { allowHttp: false }));
  const attempt = async () => {
    let target = url;
    let live = null;
    // Redirects are followed here, not by fetch, so every hop is checked.
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      try {
        await assertSafe(target);
      } catch (err) {
        return { status: 'unreachable', reason: err.message || 'Address not allowed', tools: [] };
      }
      live = await fetchLive(target, { ...opts, redirect: 'manual' });
      const http = Number(live.httpStatus) || 0;
      if (http < 300 || http >= 400 || !live.location) return live;
      try {
        target = new URL(live.location, target).href;
      } catch {
        return live;
      }
    }
    return live;
  };
  const first = await attempt();
  if (!isTransient(first)) return first;
  await sleep(deps.retryDelayMs ?? RETRY_DELAY_MS);
  return attempt();
}

/**
 * True when almost nothing answered. That means the checker had no network, so
 * its results must not be published as thousands of dead servers.
 */
function looksLikeOutage(results) {
  const called = results.filter((r) => r.liveProbe);
  if (called.length < 100) return false;
  const answered = called.filter((r) => ['ok', 'ok_empty', 'auth_required'].includes(r.liveProbe.status));
  return answered.length < called.length * 0.1;
}

/** Events worth showing: not a restart after weeks of silence, not a first bulk check. */
function newsworthyEvents(rows, now = Date.now()) {
  // Before 26 Dec 2026 descriptions were stored too, so those tool names cannot be compared.
  const comparable = rows.filter(({ event, prev }) => event.kind !== 'tools'
    || !String(prev?.tool_fingerprint || '').includes(':'));
  const recent = comparable.filter(({ prev }) => !prev
    || (prev.endpoint_status && now - Date.parse(prev.validated_at || '') <= STALE_RESULT_MS));
  const first = recent.filter(({ prev }) => !prev).length;
  return recent.filter(({ prev }) => prev || first <= MAX_FIRST_RESULTS).map(({ event }) => event);
}

/** Only tool names are compared between runs, so only names are stored. */
function toolNamesFingerprint(tools) {
  return (tools || []).map((t) => String(t.name).replace(/[|:]/g, ' ')).sort().join('|');
}

/**
 * The generated catalog drops mcp_endpoint from manual listings, so they were
 * never probed. Take the URL from the manual file. Returns copies: the catalog
 * that --apply writes is unchanged.
 */
function withManualEndpoints(servers, manualServers) {
  const urlBySlug = new Map();
  for (const manual of manualServers) {
    const url = manual.hidden ? null : httpsRemoteUrl(manual);
    if (url) urlBySlug.set(manual.slug, url);
  }
  return servers.map((server) => {
    if (server.source !== 'manual' || getHttpMcpEndpoint(server)) return server;
    const url = urlBySlug.get(server.slug);
    return url ? { ...server, mcp_endpoint: url } : server;
  });
}

function selectTargets(servers, args) {
  let targets = servers.filter((s) => s.source !== 'manual' || Boolean(getHttpMcpEndpoint(s)));
  if (args.liveOnly) {
    targets = targets.filter((s) => Boolean(getHttpMcpEndpoint(s)));
  }
  if (args.limit > 0) targets = targets.slice(0, args.limit);
  return targets;
}

async function main() {
  const args = parseArgs(process.argv);
  if (!fs.existsSync(GENERATED_PATH)) {
    console.error('Missing', GENERATED_PATH, '— run npm run refresh-data first');
    process.exit(1);
  }

  const catalog = JSON.parse(fs.readFileSync(GENERATED_PATH, 'utf8'));
  const servers = catalog.servers || [];
  const beforeWithTools = servers.filter((s) => s.tools?.length).length;
  const restored = restoreEndpoints(servers, loadDiscoveredServers());
  const probeServers = withManualEndpoints(servers, loadManualServers());
  const httpEndpoints = probeServers.filter((s) => getHttpMcpEndpoint(s)).length;
  const validateTargets = selectTargets(probeServers, args);

  console.log(`\n🔍 MCP catalog validation (live tools/list)`);
  console.log(`   Catalog: ${servers.length} servers (${beforeWithTools} with tools)`);
  console.log(`   HTTP MCP endpoints: ${httpEndpoints}`);
  console.log(`   Addresses restored: ${restored}`);
  console.log(`   Checking: ${validateTargets.length} servers`);
  console.log(`   Mode: ${args.apply ? 'apply changes' : 'report only'}`);
  console.log(`   Smithery fallback: ${args.registryFallback ? 'on (auth-only servers)' : 'off'}`);

  const results = [];
  const changes = [];
  const errors = [];
  let processed = 0;

  await runPoolByHost(
    validateTargets,
    (server) => getHttpMcpEndpoint(server) || `https://no-address.invalid/`,
    async (server) => {
      const result = await validateServer(server, {
        mutate: args.apply,
        registryFallback: args.registryFallback,
        fetchLiveMcpTools: checkEndpoint,
      });
      results.push(result);

      if (
        result.status === 'tools_changed' ||
        result.status === 'newly_indexed' ||
        result.status === 'tools_lost'
      ) {
        changes.push({
          slug: result.slug,
          name: result.name,
          source: result.source,
          validationMethod: result.validationMethod,
          status: result.status,
          beforeToolCount: result.beforeToolCount,
          afterToolCount: result.afterToolCount,
          added: result.diff?.added || [],
          removed: result.diff?.removed || [],
          changed: result.diff?.changed || [],
        });
      }
      if (
        result.status === 'live_failed' ||
        result.status === 'live_failed_kept' ||
        result.status === 'error'
      ) {
        errors.push({
          slug: result.slug,
          source: result.source,
          status: result.status,
          validationMethod: result.validationMethod,
          error: result.error,
          liveProbe: result.liveProbe,
        });
      }

      processed += 1;
      if (processed % LOG_EVERY === 0) {
        console.log(`   … ${processed}/${validateTargets.length}`);
      }
      if (result.liveProbe) await sleep(DELAY_MS);
    },
    { concurrency: CONCURRENCY },
  );

  if (looksLikeOutage(results)) {
    throw new Error('Almost no server answered. Treating this as a network fault: nothing was saved.');
  }

  const probed = new Set(results.map((r) => r.slug));
  for (const server of servers) {
    if (server.source === 'manual' && !probed.has(server.slug)) {
      results.push({ slug: server.slug, source: server.source, status: 'skipped_manual' });
    }
  }

  const summary = buildSummary(results);
  const afterWithTools = servers.filter((s) => s.tools?.length).length;

  const report = {
    generated_at: new Date().toISOString(),
    mode: args.apply ? 'apply' : 'report',
    validation: 'live_mcp_tools_list',
    catalog_generated_at: catalog.generated_at || null,
    summary: {
      ...summary,
      catalog_total: servers.length,
      http_endpoints: httpEndpoints,
      with_tools_before: beforeWithTools,
      with_tools_after: afterWithTools,
    },
    changes: changes.slice(0, 200),
    errors: errors.slice(0, 200),
  };

  const state = loadState();
  state.last_run = report.generated_at;
  state.validation = 'live_mcp_tools_list';
  state.servers = state.servers || {};
  const eventRows = [];
  const serverBySlug = new Map(servers.map((s) => [s.slug, s]));
  const probeSamples = [];
  for (const r of results) {
    if (!r.slug || r.status?.startsWith('skipped')) continue;
    const server = serverBySlug.get(r.slug);
    const nextEntry = {
      validated_at: server?.tools_validated_at || report.generated_at,
      tool_count: r.afterToolCount ?? server?.tools?.length ?? 0,
      tool_fingerprint: toolNamesFingerprint(server?.tools),
      status: r.status,
      validation_method: r.validationMethod,
      endpoint_status: r.endpointStatus || r.liveProbe?.status || null,
    };
    const change = diffValidationEntry(state.servers[r.slug], nextEntry, {
      slug: r.slug,
      at: report.generated_at,
      source: 'validation',
    });
    if (change) eventRows.push({ event: change, prev: state.servers[r.slug] });
    state.servers[r.slug] = nextEntry;
    // An unclear reply is not a failed sample: three failures remove a server from the Top 100.
    if (nextEntry.endpoint_status && nextEntry.endpoint_status !== 'inconclusive') {
      probeSamples.push({
        slug: r.slug,
        at: nextEntry.validated_at || report.generated_at,
        status: nextEntry.endpoint_status,
        latency_ms: r.liveProbe?.latency_ms,
        keep: r.source === 'manual' ? undefined : REGISTRY_SAMPLES,
      });
    }
  }
  try {
    const recordedSamples = appendProbeSamples(probeSamples);
    if (recordedSamples) console.log(`   Probe history: ${recordedSamples} sample(s)`);
  } catch (err) {
    console.warn('   Probe history append failed:', err.message || err);
  }
  const handshakeEvents = newsworthyEvents(eventRows);
  if (handshakeEvents.length) {
    const recorded = appendHandshakeEvents(handshakeEvents);
    console.log(`   Handshake diff: ${recorded} change(s) recorded`);
  }

  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + '\n');

  if (args.apply) {
    for (let i = 0; i < servers.length; i += 1) {
      servers[i] = attachSetupInfo(servers[i]);
    }
    const top100Payload = buildTop100FromCatalog({ ...catalog, servers });
    catalog.servers = servers;
    catalog.top100_slugs = top100Payload.top100_slugs;
    catalog.generated_at = new Date().toISOString();

    fs.writeFileSync(GENERATED_PATH, catalogJson(catalog));
    fs.writeFileSync(TOP100_PATH, JSON.stringify(top100Payload, null, 2) + '\n');
    fs.writeFileSync(
      LAST_UPDATED_PATH,
      JSON.stringify(
        {
          iso: catalog.generated_at,
          display: new Date(catalog.generated_at).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          }),
        },
        null,
        2,
      ) + '\n',
    );
    console.log(`\n✅ Applied updates → ${afterWithTools}/${servers.length} servers with tools`);
    console.log(`   Top 100 rebuilt: ${top100Payload.count} servers`);
  }

  console.log('\n📊 Validation summary');
  console.log(`   Checked: ${summary.checked}`);
  console.log(`   Live MCP OK: ${summary.live_ok}`);
  console.log(`   Smithery fallback: ${summary.smithery_fallback}`);
  console.log(`   Auth required (kept cached): ${summary.auth_required_kept}`);
  console.log(`   Unchanged: ${summary.unchanged}`);
  console.log(`   Tools changed: ${summary.tools_changed}`);
  console.log(`   Skipped (no HTTP endpoint): ${summary.skipped_no_endpoint}`);
  console.log(`   With tools: ${beforeWithTools} → ${afterWithTools}`);
  console.log(`   Report: ${path.relative(ROOT, REPORT_PATH)}`);

  // A warning, not a failure: failing here would stop the workflow from saving every other result.
  if (summary.tools_lost > 0) console.log(`::warning::${summary.tools_lost} server(s) no longer list any tools`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = {
  withManualEndpoints,
  selectTargets,
  checkEndpoint,
  looksLikeOutage,
  newsworthyEvents,
  toolNamesFingerprint,
};
