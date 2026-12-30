'use strict';

/**
 * Orchestrate WebMCP scan → scorecard → newsletter → catalog publish.
 */

const { assertSafePublicUrl } = require('./ssrf');
const { scanWebsite } = require('./scanner');
const { buildScorecard, suggestJourneys } = require('./scorecard');
const { publishScannedSite } = require('./catalogPublisher');
const {
  createScan,
  updateScanProgress,
  finishScan,
  getScan,
  countRecentScansByIp,
  ensureScanTables,
} = require('./scanStore');
const { subscribeToNewsletter } = require('../newsletterService');
const { sendWebmcpScanReportEmail } = require('../../emailService');

// Verified accounts only. One Chrome at a time, and a small hourly cap.
const RATE_LIMIT_PER_HOUR = Number(process.env.WEBMCP_SCAN_RATE_LIMIT || 5);
const MAX_CONCURRENT_SCANS = Math.max(1, Number(process.env.WEBMCP_SCAN_CONCURRENCY || 1));
const running = new Set();
let activeScans = 0;

function publicScanView(scan) {
  if (!scan) return null;
  return {
    id: scan.id,
    host: scan.host,
    url: scan.url,
    status: scan.status,
    progress: scan.progress,
    scorecard: scan.scorecard,
    published: scan.published,
    newsletter_subscribed: scan.newsletter_subscribed,
    error: scan.error,
    created_at: scan.created_at,
    finished_at: scan.finished_at,
    result: scan.result
      ? {
          host: scan.result.host,
          canonical_url: scan.result.canonical_url,
          pages_scanned: scan.result.pages_scanned,
          crashes: scan.result.crashes,
          elapsed_ms: scan.result.elapsed_ms,
          tool_count: scan.result.tools?.length || 0,
          webmcp_api_versions: scan.result.webmcp_api_versions || [],
          primary_api_version: scan.result.primary_api_version || null,
          registration_mode: scan.result.registration_mode || null,
          detection_method: scan.result.detection_method || null,
          detection_timestamp: scan.result.detection_timestamp || null,
          tools: (scan.result.tools || []).map((t) => ({
            name: t.name,
            description: t.description,
            kind: t.kind,
            page_url: t.page_url,
            source_frame_url: t.source_frame_url || null,
            registration_surface: t.registration_surface || null,
            discovery_method: t.discovery_method || null,
            discovery_methods: t.discovery_methods || [],
            execution_method: t.execution_method || 'unknown',
            annotations: t.annotations || null,
            script_origin: t.script_origin || null,
            trust: t.trust || null,
          })),
          trust: scan.result.trust || null,
          journeys: scan.result.journeys || [],
          pages: (scan.result.pages || []).map((p) => ({
            path: p.path,
            ok: p.ok,
            tool_count: p.tool_count,
            error: p.error || null,
          })),
        }
      : null,
    directory_url: scan.host ? `https://www.influzer.ai/webmcp/sites/${scan.host}` : null,
    demo_hint: 'https://www.influzer.ai/webmcp/demo',
  };
}

async function startWebmcpScan({
  url,
  email,
  relationship = 'owner',
  ip = 'unknown',
  newsletterOptIn = true,
  clearCache,
}) {
  await ensureScanTables();

  const recent = await countRecentScansByIp(ip);
  if (recent >= RATE_LIMIT_PER_HOUR) {
    const err = new Error(
      `Too many scans from this network (${RATE_LIMIT_PER_HOUR}/hour). Please try again in a bit.`
    );
    err.code = 'RATE_LIMIT';
    err.retryAfterSec = 3600;
    throw err;
  }
  if (activeScans >= MAX_CONCURRENT_SCANS) {
    const err = new Error('A scan is already running. Please try again in a minute.');
    err.code = 'BUSY';
    err.retryAfterSec = 60;
    throw err;
  }

  const safe = await assertSafePublicUrl(url);
  activeScans += 1;
  let id;
  try {
    id = await createScan({
      url: safe.href,
      host: safe.host,
      email,
      relationship,
      ip,
    });
  } catch (err) {
    activeScans = Math.max(0, activeScans - 1);
    throw err;
  }

  // Fire-and-forget worker. The slot is held until Chrome finishes.
  setImmediate(() => {
    runScanJob(id, {
      url: safe.href,
      email,
      newsletterOptIn,
      clearCache,
    })
      .catch((err) => {
        console.error('WebMCP scan job failed:', id, err);
      })
      .finally(() => {
        activeScans = Math.max(0, activeScans - 1);
      });
  });

  return getScan(id);
}

/**
 * A scan for the new submit flow: no account, no email, no newsletter and nothing published. A person reviews it first.
 * It shares the one Chrome slot with the other scans. Owners of a listing use it too, with the pages we know and `onDone`.
 * @returns {Promise<string>} the scan's id
 */
async function startReviewScan({ url, ip, scan = scanForReview, paths, onDone = () => {} }) {
  await ensureScanTables();
  if (activeScans >= MAX_CONCURRENT_SCANS) throw Object.assign(new Error('A scan is already running.'), { code: 'BUSY' });
  activeScans += 1;
  try {
    const safe = await assertSafePublicUrl(url);
    const id = await createScan({ url: safe.href, host: safe.host, email: null, relationship: 'review', ip });
    setImmediate(async () => {
      try {
        const result = await scan(safe.href, (patch) => { updateScanProgress(id, patch).catch(() => {}); }, paths);
        const scorecard = buildScorecard({ tools: result.tools, pagesScanned: result.pages_scanned, crashes: result.crashes, host: result.host });
        result.journeys = suggestJourneys(result.tools, result.host);
        await finishScan(id, { status: 'completed', result: { ...result, scorecard, publish_reason: 'waits_for_review' }, scorecard, published: false, newsletter: false, error: null });
        onDone({ result, scorecard });
      } catch (err) {
        console.error('WebMCP review scan failed:', id, err.name);
        try { onDone({ result: null, scorecard: null }); } catch (failure) { console.error('WebMCP scan result not saved:', id, failure.message); }
        await finishScan(id, { status: 'failed', result: null, scorecard: null, published: false, newsletter: false, error: 'Scan failed' }).catch(() => {});
      } finally {
        activeScans = Math.max(0, activeScans - 1);
      }
    });
    return id;
  } catch (err) {
    activeScans = Math.max(0, activeScans - 1);
    throw err;
  }
}

async function scanForReview(url, onProgress, paths) {
  const { startPublicProxy } = require('./publicProxy');
  const { onlyReads } = require('./siteVerifier');
  const proxy = await startPublicProxy();
  try {
    return await scanWebsite({ url, onProgress, paths, maxPages: paths ? 6 : 4, guard: { proxyPort: proxy.port, allowRequest: onlyReads } });
  } finally {
    await proxy.close();
  }
}

async function runScanJob(id, { url, email, newsletterOptIn, clearCache }) {
  if (running.has(id)) return;
  running.add(id);
  let newsletter = false;

  try {
    await updateScanProgress(id, {
      status: 'running',
      phase: 'newsletter',
      message: newsletterOptIn ? 'Saving email & starting scan…' : 'Starting scan…',
    });

    if (newsletterOptIn && email) {
      try {
        const sub = await subscribeToNewsletter(email, 'webmcp-submit', 'scan');
        newsletter = Boolean(sub?.success);
      } catch (err) {
        console.warn('WebMCP newsletter subscribe failed:', err.message);
      }
    }

    const result = await scanWebsite({
      url,
      onProgress: (patch) => {
        updateScanProgress(id, patch).catch(() => {});
      },
    });

    const scorecard = buildScorecard({
      tools: result.tools,
      pagesScanned: result.pages_scanned,
      crashes: result.crashes,
      host: result.host,
    });
    result.journeys = suggestJourneys(result.tools, result.host);
    result.scorecard = scorecard;

    let published = false;
    let publishReason = 'not_eligible';
    if (result.tools.length > 0) {
      await updateScanProgress(id, {
        status: 'running',
        phase: 'publishing',
        message: 'Publishing to Influzer WebMCP Directory…',
        tools_detected: result.tools.length,
        pages_scanned: result.pages_scanned,
        crashes: result.crashes,
      });
      const pub = publishScannedSite({
        scanResult: result,
        scorecard,
        clearCache,
      });
      published = Boolean(pub.published);
      publishReason = pub.reason;
    } else {
      publishReason = 'no_tools';
    }

    await finishScan(id, {
      status: 'completed',
      result: { ...result, publish_reason: publishReason },
      scorecard,
      published,
      newsletter,
      error: null,
    });

    if (email) {
      try {
        await sendWebmcpScanReportEmail({
          to: email,
          host: result.host,
          url: result.canonical_url || url,
          scorecard,
          result,
          published,
          directoryUrl: result.host ? `https://www.influzer.ai/webmcp/sites/${result.host}` : null,
          scanUrl: `https://www.influzer.ai/webmcp/submit?scan=${id}`,
          demoUrl: 'https://www.influzer.ai/webmcp/demo',
        });
      } catch (err) {
        console.warn('WebMCP report email failed:', err.message);
      }
    }
  } catch (err) {
    await finishScan(id, {
      status: 'failed',
      result: null,
      scorecard: null,
      published: false,
      newsletter,
      error: String(err.message || err).slice(0, 500),
    });
  } finally {
    running.delete(id);
  }
}

module.exports = {
  startWebmcpScan,
  startReviewScan,
  getScan,
  publicScanView,
  RATE_LIMIT_PER_HOUR,
};
