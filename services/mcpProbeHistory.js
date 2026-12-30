/**
 * Stored probe samples: timestamp, status, latency.
 * Uptime is shown only after samples exist on two different UTC days.
 */

const fs = require('fs');
const path = require('path');

const HISTORY_PATH = process.env.MCP_PROBE_HISTORY_PATH
  || path.join(__dirname, '..', 'data', 'mcp-probe-history.json');
const MAX_SAMPLES = 30;
const WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const RESPONDED = new Set(['live_ok', 'auth_required', 'ok', 'ok_empty']);

function emptyHistory() {
  return { samples: {} };
}

function readHistory() {
  try {
    if (!fs.existsSync(HISTORY_PATH)) return emptyHistory();
    const data = JSON.parse(fs.readFileSync(HISTORY_PATH, 'utf8'));
    if (!data || typeof data.samples !== 'object' || data.samples == null) return emptyHistory();
    return data;
  } catch {
    return emptyHistory();
  }
}

/** One line per listing: small enough for thousands of servers, and readable in a diff. */
function writeHistory(data) {
  fs.mkdirSync(path.dirname(HISTORY_PATH), { recursive: true });
  const lines = Object.entries(data.samples || {})
    .map(([slug, list]) => `${JSON.stringify(slug)}:${JSON.stringify(list)}`);
  fs.writeFileSync(HISTORY_PATH, `{"samples":{\n${lines.join(',\n')}\n}}\n`);
}

let readCache = { key: '', data: null };

/** Read-only copy for page views. The file is parsed again only when it changes. */
function cachedHistory() {
  try {
    const st = fs.statSync(HISTORY_PATH);
    const key = `${st.mtimeMs}:${st.size}`;
    if (readCache.key !== key) readCache = { key, data: readHistory() };
    return readCache.data;
  } catch {
    return emptyHistory();
  }
}

function normalizeSample(sample) {
  const slug = String(sample?.slug || '').trim().toLowerCase();
  const at = sample?.at ? new Date(sample.at).toISOString() : '';
  if (!slug || !at || Number.isNaN(Date.parse(at))) return null;
  const status = String(sample.status || '').trim().toLowerCase();
  if (!status) return null;
  const latency = Number(sample.latency_ms);
  return {
    slug,
    at,
    status,
    latency_ms: Number.isFinite(latency) && latency >= 0 ? Math.round(latency) : null,
    keep: Math.min(MAX_SAMPLES, Math.max(1, Number(sample.keep) || MAX_SAMPLES)),
  };
}

function appendProbeSamples(samples) {
  const incoming = (Array.isArray(samples) ? samples : []).map(normalizeSample).filter(Boolean);
  if (!incoming.length) return 0;
  const data = readHistory();
  data.samples = data.samples || {};
  for (const sample of incoming) {
    const list = Array.isArray(data.samples[sample.slug]) ? data.samples[sample.slug] : [];
    list.push({ at: sample.at, status: sample.status, latency_ms: sample.latency_ms });
    list.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    data.samples[sample.slug] = list.slice(-sample.keep);
  }
  writeHistory(data);
  return incoming.length;
}

let queued = [];
let queueTimer = null;

function flushProbeSamples() {
  clearTimeout(queueTimer);
  queueTimer = null;
  if (!queued.length) return 0;
  const batch = queued;
  queued = [];
  try {
    return appendProbeSamples(batch);
  } catch (err) {
    console.warn('Probe history append failed:', err.message || err);
    return 0;
  }
}

/**
 * For the running site. An append reads and rewrites the whole file, and the next page view parses it again, so samples
 * are saved together, at most once per waitMs. A stop or restart by PM2 loses the ones still waiting.
 */
function queueProbeSamples(samples, { waitMs = 60 * 1000 } = {}) {
  const incoming = (Array.isArray(samples) ? samples : []).map(normalizeSample).filter(Boolean);
  if (!incoming.length) return;
  queued.push(...incoming);
  if (queueTimer) return;
  queueTimer = setTimeout(flushProbeSamples, waitMs);
  queueTimer.unref(); // a script that probes must still be able to end
}
process.on('exit', flushProbeSamples);

function samplesForSlug(slug) {
  const key = String(slug || '').trim().toLowerCase();
  if (!key) return [];
  const list = cachedHistory().samples[key];
  const saved = Array.isArray(list) ? list : [];
  const waiting = queued.filter((sample) => sample.slug === key);
  if (!waiting.length) return saved;
  // A page or badge shows a check at once, also before it is saved
  return [...saved, ...waiting.map(({ at, status, latency_ms }) => ({ at, status, latency_ms }))]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .slice(-MAX_SAMPLES);
}

/** Consecutive failed probes before a server leaves the Top 100. */
const UNREACHABLE_AFTER = 3;

function isFailedSample(sample, server) {
  const status = String(sample?.status || '').toLowerCase();
  if (RESPONDED.has(status)) return false;
  // The validator writes "unreachable" for a manual listing. Other failures under
  // a manual slug came from a registry row that used the same slug.
  return server.source === 'manual' ? status === 'unreachable' : true;
}

/**
 * Slugs whose last UNREACHABLE_AFTER probes all failed. A server that was never
 * probed, or has fewer probes, is not counted: unknown is not unreachable.
 */
function unreachableSlugs(servers, { samplesBySlug = readHistory().samples } = {}) {
  const slugs = new Set();
  for (const server of servers || []) {
    const list = samplesBySlug[String(server?.slug || '').toLowerCase()];
    if (!Array.isArray(list) || list.length < UNREACHABLE_AFTER) continue;
    if (list.slice(-UNREACHABLE_AFTER).every((sample) => isFailedSample(sample, server))) {
      slugs.add(server.slug);
    }
  }
  return slugs;
}

/**
 * Share of samples in the last 30 days whose status shows the server responded.
 * Null until those samples fall on at least two different UTC days.
 */
function uptimeFromSamples(samples, now = new Date()) {
  const nowMs = now instanceof Date ? now.getTime() : Date.parse(now);
  if (!Number.isFinite(nowMs)) return null;
  const recent = (Array.isArray(samples) ? samples : []).filter((sample) => {
    const at = Date.parse(sample?.at || '');
    return Number.isFinite(at) && nowMs - at >= 0 && nowMs - at <= WINDOW_MS;
  });
  const days = new Set(recent.map((sample) => String(sample.at).slice(0, 10)));
  if (days.size < 2) return null;
  const responded = recent.filter((sample) => RESPONDED.has(String(sample.status || '').toLowerCase())).length;
  return {
    days: days.size,
    samples: recent.length,
    responded,
    ratio: recent.length ? responded / recent.length : 0,
  };
}

function buildVerificationSummary(server, now = new Date()) {
  const quality = server?.quality || {};
  const samples = samplesForSlug(server?.slug);
  const uptime = uptimeFromSamples(samples, now);
  const latency = latestLatencyMs(samples);
  const endpoint = String(
    server?.mcp_endpoint || server?.deployment_url || server?.connection_url || server?.primary_url || '',
  );
  const https = /^https:\/\//i.test(endpoint);
  const transportBits = [server?.transport || 'unknown'];
  if (https) transportBits.push('HTTPS');
  else if (/^http:\/\//i.test(endpoint)) transportBits.push('HTTP');
  let probedLabel = null;
  if (quality.probed_at && !Number.isNaN(Date.parse(quality.probed_at))) {
    probedLabel = `${new Date(quality.probed_at).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  }
  const toolCount = Number.isFinite(Number(quality.tool_count))
    ? Number(quality.tool_count)
    : (Array.isArray(server?.tools) ? server.tools.length : 0);
  return {
    grade: quality.verification_grade,
    grade_letter: quality.verification_grade_letter || null,
    probed_at: quality.probed_at || null,
    probed_at_label: probedLabel,
    status: quality.live_status_label || '',
    latency_ms: latency,
    auth: quality.auth_gate_label || '',
    sign_in: quality.sign_in_value || 'Not known',
    transport: transportBits.join(', '),
    tool_count: toolCount,
    uptime_label: uptime
      ? `${Math.round(uptime.ratio * 100)}% of ${uptime.samples} samples over ${uptime.days} days`
      : null,
    history: recentProbeSamples(samples),
  };
}

function recentProbeSamples(samples, limit = 5) {
  return (Array.isArray(samples) ? samples : [])
    .slice()
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, limit)
    .map((sample) => ({
      at: sample.at,
      status: sample.status,
      latency_ms: Number.isFinite(Number(sample.latency_ms)) ? Math.round(Number(sample.latency_ms)) : null,
    }));
}

function latestLatencyMs(samples) {
  const withLatency = (Array.isArray(samples) ? samples : []).filter(
    (sample) => Number.isFinite(Number(sample?.latency_ms)),
  );
  if (!withLatency.length) return null;
  withLatency.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return Math.round(Number(withLatency[0].latency_ms));
}

let latencyCache = { mtime: -1, map: {} };

/** Latest stored latency per slug. Empty object when history has no latencies. */
function latencyBySlug() {
  try {
    const st = fs.statSync(HISTORY_PATH);
    if (latencyCache.map && latencyCache.mtime === st.mtimeMs) return latencyCache.map;
    const map = {};
    const samples = readHistory().samples || {};
    for (const [slug, rows] of Object.entries(samples)) {
      const ms = latestLatencyMs(rows);
      if (ms != null) map[slug] = ms;
    }
    latencyCache = { mtime: st.mtimeMs, map };
    return map;
  } catch {
    return {};
  }
}

module.exports = {
  UNREACHABLE_AFTER,
  unreachableSlugs,
  HISTORY_PATH,
  appendProbeSamples,
  queueProbeSamples,
  flushProbeSamples,
  samplesForSlug,
  uptimeFromSamples,
  latestLatencyMs,
  latencyBySlug,
  buildVerificationSummary,
  readHistory,
};
