'use strict';

/**
 * Headless WebMCP scanner using system Chrome + puppeteer-core.
 * evaluateOnNewDocument is puppeteer's addInitScript: the shim runs before
 * page scripts and records navigator.modelContext, document.modelContext,
 * and window.toolManager even when the browser has no native WebMCP.
 * Declarative forms are read from the DOM after load and idle.
 */

const fs = require('fs');
const puppeteer = require('puppeteer-core');
const { assertSafePublicUrl, isSameOrigin, isUnsafeFetchTarget } = require('./ssrf');
const { normalizeKind } = require('./normalize');
const {
  SURFACES,
  buildCaptureBootstrap,
  summarizeDetection,
  mergeDetections,
} = require('./apiGenerations');

const CANDIDATE_CHROMES = [
  process.env.WEBMCP_CHROME_PATH,
  '/usr/local/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/snap/bin/chromium',
].filter(Boolean);

function resolveChromePath() {
  for (const candidate of CANDIDATE_CHROMES) {
    try {
      if (candidate && fs.existsSync(candidate)) return candidate;
    } catch {
      /* ignore */
    }
  }
  return CANDIDATE_CHROMES[0] || '/usr/bin/chromium';
}

const CHROME_PATH = resolveChromePath();
const MAX_PAGES = Number(process.env.WEBMCP_SCAN_MAX_PAGES || 6);
const PAGE_TIMEOUT_MS = Number(process.env.WEBMCP_SCAN_PAGE_TIMEOUT_MS || 25000);
/** A stranger's site must not hold the only Chrome slot for long. No new page is opened after this. */
const GUARDED_SCAN_MS = 60000;
const SETTLE_MS = Number(process.env.WEBMCP_SCAN_SETTLE_MS || 1800);

function inferKind(name, description) {
  const hay = `${name} ${description}`.toLowerCase();
  if (/buy|checkout|pay|purchase|order|subscribe|transact/.test(hay)) return 'transact';
  if (/navigate|open|set|update|create|delete|submit|add|remove|write|send|filter|show/.test(hay)) {
    return 'act';
  }
  return 'answer';
}

function captureBootstrap() {
  return buildCaptureBootstrap();
}

/**
 * @param {{ host: string, address: string }} pin
 * @param {{ proxyPort: number }} [guard] for sites that strangers submit: every connection goes through our
 *   public-only proxy, and Chrome keeps its sandbox.
 */
async function launchBrowser(pin, guard) {
  const args = [
    ...(guard ? [
      `--proxy-server=http://127.0.0.1:${guard.proxyPort}`,
      '--proxy-bypass-list=<-loopback>', // by default Chrome would reach localhost without the proxy
      '--disable-quic',
      '--webrtc-ip-handling-policy=disable_non_proxied_udp',
      '--disable-background-networking',
      '--disable-component-update',
    ] : ['--no-sandbox', '--disable-setuid-sandbox']),
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
  ];
  // Pin the submitted host to the address that passed the SSRF check so a
  // later DNS answer cannot move that host onto a private or metadata IP.
  if (!guard && pin?.host && pin?.address && !/[\s,]/u.test(pin.host) && !/[\s,]/u.test(pin.address)) {
    const target = pin.address.includes(':') ? `[${pin.address}]` : pin.address;
    args.push(`--host-resolver-rules=MAP ${pin.host} ${target}`);
  }
  return puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args,
  });
}

function normalizePagePath(href, origin) {
  try {
    const u = new URL(href, origin);
    if (u.origin !== origin) return null;
    u.hash = '';
    if (/\.(css|js|mjs|map|png|jpe?g|gif|svg|webp|ico|pdf|zip|woff2?)$/i.test(u.pathname)) {
      return null;
    }
    if (u.pathname.startsWith('/api/')) return null;
    return `${u.pathname}${u.search}` || '/';
  } catch {
    return null;
  }
}

async function readFrameSnapshot(frame) {
  return frame.evaluate(async () => {
    const scan = window.__INFLUZER_WEBMCP_SCAN__ || {
      tools: [],
      calls: [],
      executions: [],
      native: {},
    };
    try {
      if (typeof scan.reinstall === 'function') scan.reinstall();
    } catch {
      /* wrappers are best-effort */
    }
    let declarative = [];
    try {
      if (typeof scan.extractDeclarative === 'function') {
        declarative = scan.extractDeclarative(document) || [];
      }
    } catch {
      declarative = [];
    }
    const fromApi = [];
    async function pull(owner, prop, surface) {
      try {
        const ctx = owner && owner[prop];
        if (ctx && typeof ctx.getTools === 'function') {
          const list = await ctx.getTools();
          if (Array.isArray(list)) {
            for (const tool of list) {
              fromApi.push({
                name: tool && tool.name,
                description: tool && tool.description,
                inputSchema: tool && (tool.inputSchema || tool.input_schema),
                outputSchema: tool && (tool.outputSchema || tool.output_schema),
                annotations: tool && tool.annotations,
                surface,
                frameUrl: location.href,
                method: 'getTools',
                discovery_method: 'getTools',
                execution_method: 'unknown',
              });
            }
          }
        }
      } catch {
        /* surface missing or getTools threw */
      }
    }
    await pull(document, 'modelContext', 'document.modelContext');
    await pull(navigator, 'modelContext', 'navigator.modelContext');
    await pull(window, 'toolManager', 'window.toolManager');
    const anchors = Array.from(document.querySelectorAll('a[href]'))
      .map((a) => a.getAttribute('href'))
      .filter(Boolean)
      .slice(0, 40);
    const interactive = Array.from(document.querySelectorAll('form, button, a[href], input, select, textarea, [role="button"], [toolname]'))
      .slice(0, 120)
      .map((el) => ({
        tag: el.tagName ? el.tagName.toLowerCase() : '',
        type: el.getAttribute('type') || '',
        name: el.getAttribute('name') || el.getAttribute('aria-label') || '',
        text: String(el.innerText || el.getAttribute('value') || '').trim().slice(0, 120),
        toolname: el.getAttribute('toolname') || (el.closest && el.closest('form') && el.closest('form').getAttribute('toolname')) || '',
        href: el.getAttribute('href') || '',
      }));
    return {
      tools: scan.tools || [],
      calls: scan.calls || [],
      executions: scan.executions || [],
      fromApi,
      declarative,
      native: scan.native || {},
      bootError: scan.bootError || null,
      bootInstalled: Boolean(window.__INFLUZER_WEBMCP_SCAN__),
      href: location.href,
      title: document.title || '',
      description:
        document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
      anchors,
      interactive,
    };
  });
}

async function collectFromPage(page) {
  const frames = page.frames();
  const snapshots = [];
  for (const frame of frames) {
    try {
      const snap = await readFrameSnapshot(frame);
      if (snap) snapshots.push(snap);
    } catch {
      /* detached or inaccessible frame */
    }
  }
  const main = snapshots[0] || {
    tools: [],
    calls: [],
    fromApi: [],
    declarative: [],
    native: {},
    bootError: null,
    bootInstalled: false,
    href: page.url(),
    title: '',
    description: '',
    anchors: [],
    interactive: [],
  };
  const detectedAt = new Date().toISOString();
  const parts = snapshots.map((snap) =>
    summarizeDetection(snap, { detectedAt, frameUrl: snap.href || main.href }),
  );
  const merged = mergeDetections(parts, { detectedAt });
  return {
    ...merged,
    title: main.title,
    description: main.description,
    anchors: main.anchors,
    native: main.native,
    bootError: main.bootError,
    bootInstalled: main.bootInstalled,
    frame_count: snapshots.length,
    interactive: snapshots.flatMap((snap) => (snap.interactive || []).map((element) => ({
      ...element,
      frameUrl: snap.href || '',
    }))).slice(0, 200),
    frames: snapshots.map((snap) => ({
      url: snap.href || '',
      tool_names: []
        .concat(snap.tools || [], snap.fromApi || [], snap.declarative || [])
        .map((tool) => tool && tool.name)
        .filter(Boolean),
    })),
  };
}

function toCatalogTool(tool, pagePath) {
  const surface = tool.registration_surface;
  return {
    name: tool.name,
    description: tool.description,
    kind: inferKind(tool.name, tool.description),
    implementation_type: surface === SURFACES.DECLARATIVE ? 'declarative' : 'imperative',
    page_url: pagePath,
    source_frame_url: tool.source_frame_url || null,
    registration_surface: surface,
    registration_method: tool.registration_method || null,
    registration_surfaces: tool.registration_surfaces || (surface ? [surface] : []),
    discovery_method: tool.discovery_method || tool.registration_method || null,
    discovery_methods: tool.discovery_methods || (tool.discovery_method ? [tool.discovery_method] : []),
    execution_method: tool.execution_method || 'unknown',
    execution_result_shape: tool.execution_result_shape || null,
    execution_error_shape: tool.execution_error_shape || null,
    input_schema: tool.inputSchema || { type: 'object' },
    output_schema: tool.outputSchema || null,
    annotations: tool.annotations || null,
    script_origin: tool.script_origin || null,
  };
}

function prioritizePaths(paths) {
  const preferred = [
    '/',
    '/webmcp',
    '/webmcp/demo',
    '/mcp',
    '/insights',
    '/about',
    '/docs',
    '/tools',
  ];
  const set = new Set(paths.filter(Boolean));
  const ordered = [];
  for (const p of paths) {
    if (!p || !set.has(p)) continue;
    if (ordered.includes(p)) continue;
    if (!preferred.includes(p)) {
      ordered.push(p);
      set.delete(p);
    }
  }
  for (const p of preferred) {
    if (set.has(p)) {
      ordered.push(p);
      set.delete(p);
    }
  }
  for (const p of set) ordered.push(p);
  return ordered;
}

/**
 * @param {object} opts
 * @param {string} opts.url
 * @param {(patch: object) => void} [opts.onProgress]
 * @param {{ proxyPort: number, allowRequest: (request: object) => boolean }} [opts.guard] see launchBrowser
 * @param {number} [opts.maxPages]
 * @param {string[]} [opts.paths] pages known to have tools, opened first after the start page
 */
async function scanWebsite({ url, onProgress = () => {}, guard, maxPages = MAX_PAGES, paths = [] } = {}) {
  const started = Date.now();
  const safe = await assertSafePublicUrl(url);
  const toolsByKey = new Map();
  const pageDetections = [];
  const pages = [];
  const interactive = [];
  const frames = [];
  let crashes = 0;
  let browser;

  onProgress({
    status: 'running',
    phase: 'launching',
    message: 'Launching scanner…',
    elapsed_ms: 0,
    pages_scanned: 0,
    pages_total: maxPages,
    tools_detected: 0,
    crashes: 0,
  });

  try {
    const pinHost = new URL(safe.href).hostname;
    browser = await launchBrowser({ host: pinHost, address: safe.address }, guard);
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on('request', async (request) => {
      try {
        if ((guard && !guard.allowRequest(request)) || await isUnsafeFetchTarget(request.url())) {
          await request.abort('blockedbyclient');
          return;
        }
        await request.continue();
      } catch {
        try {
          await request.abort('blockedbyclient');
        } catch {
          /* request already settled */
        }
      }
    });
    await page.setUserAgent(
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 InfluzerWebMcpScanner/1.2 (+https://www.influzer.ai/webmcp/about)',
    );
    await page.setViewport({ width: 1280, height: 800 });
    await page.evaluateOnNewDocument(captureBootstrap());

    const startPath =
      normalizePagePath(safe.href, safe.origin) ||
      (() => {
        try {
          const u = new URL(safe.href);
          return `${u.pathname}${u.search}` || '/';
        } catch {
          return '/';
        }
      })();
    const seed = [...new Set([startPath, '/', ...paths])];
    const queue = prioritizePaths(seed);
    const seen = new Set();

    while (queue.length && pages.length < maxPages && !(guard && Date.now() - started > GUARDED_SCAN_MS)) {
      const pagePath = queue.shift();
      if (seen.has(pagePath)) continue;
      seen.add(pagePath);
      const target = new URL(pagePath, safe.origin).toString();

      onProgress({
        status: 'running',
        phase: 'scanning',
        message: `Reading page ${pages.length + 1} of ${maxPages}…`,
        current_url: target,
        elapsed_ms: Date.now() - started,
        pages_scanned: pages.length,
        pages_total: maxPages,
        tools_detected: toolsByKey.size,
        crashes,
      });

      try {
        const response = await page.goto(target, {
          waitUntil: 'domcontentloaded',
          timeout: PAGE_TIMEOUT_MS,
        });
        await page.waitForNetworkIdle({ idleTime: 500, timeout: 4000 }).catch(() => {});
        await new Promise((r) => setTimeout(r, SETTLE_MS));

        let pageResult = await collectFromPage(page);
        if (!(pageResult.tools || []).length) {
          for (let i = 0; i < 3 && !(pageResult.tools || []).length; i += 1) {
            await new Promise((r) => setTimeout(r, 700));
            pageResult = await collectFromPage(page);
          }
        }

        const finalUrl = page.url();
        if (!isSameOrigin(finalUrl, safe.origin)) {
          pages.push({
            path: pagePath,
            url: target,
            ok: false,
            status: response?.status() || null,
            error: 'cross_origin_redirect',
            tool_count: 0,
          });
          continue;
        }

        pageDetections.push(pageResult);
        for (const element of pageResult.interactive || []) {
          if (interactive.length < 200) interactive.push({ ...element, page_url: pagePath });
        }
        for (const frame of pageResult.frames || []) frames.push(frame);
        for (const tool of pageResult.tools || []) {
          const key = `${tool.name}::${tool.source_frame_url || ''}`;
          if (!toolsByKey.has(key)) toolsByKey.set(key, toCatalogTool(tool, pagePath));
          else {
            const existing = toolsByKey.get(key);
            const methods = new Set([...(existing.discovery_methods || []), ...(tool.discovery_methods || [])]);
            existing.discovery_methods = [...methods];
            if ((!existing.execution_method || existing.execution_method === 'unknown') && tool.execution_method) {
              existing.execution_method = tool.execution_method;
            }
          }
        }

        for (const href of pageResult.anchors || []) {
          const p = normalizePagePath(href, safe.origin);
          if (p && !seen.has(p) && queue.length + seen.size < maxPages * 3) {
            if (/webmcp|theme|demo|tool|agent|mcp/i.test(p)) queue.unshift(p);
            else queue.push(p);
          }
        }

        if (pages.length === 0) {
          for (const extra of ['/webmcp', '/webmcp/demo', '/mcp', '/insights', '/about']) {
            if (!seen.has(extra) && !queue.includes(extra)) queue.push(extra);
          }
        }

        pages.push({
          path: pagePath,
          url: finalUrl,
          ok: true,
          status: response?.status() || null,
          title: pageResult.title,
          tool_count: (pageResult.tools || []).length,
          native_webmcp: Boolean(
            pageResult.native &&
              (pageResult.native[SURFACES.DOCUMENT] ||
                pageResult.native[SURFACES.NAVIGATOR] ||
                pageResult.native[SURFACES.TOOL_MANAGER]),
          ),
          webmcp_api_versions: pageResult.webmcp_api_versions || [],
          primary_api_version: pageResult.primary_api_version || null,
          registration_mode: pageResult.registration_mode || null,
          detection_method: pageResult.detection_method || null,
        });
      } catch (err) {
        crashes += 1;
        pages.push({
          path: pagePath,
          url: target,
          ok: false,
          status: null,
          error: String(err.message || err).slice(0, 240),
          tool_count: 0,
        });
      }

      onProgress({
        status: 'running',
        phase: 'scanning',
        message: `Scanned ${pages.length} / ${maxPages} pages`,
        current_url: target,
        elapsed_ms: Date.now() - started,
        pages_scanned: pages.length,
        pages_total: maxPages,
        tools_detected: toolsByKey.size,
        crashes,
      });
    }

    const detectedAt = new Date().toISOString();
    const detection = mergeDetections(pageDetections, { detectedAt });
    const tools = [...toolsByKey.values()].map((tool) => ({
      ...tool,
      kind: normalizeKind(tool.kind),
    }));

    const { scoreWebmcpSnapshot } = require('./webmcpScorer');
    const trust = scoreWebmcpSnapshot({
      host: safe.host,
      pageUrl: safe.canonical,
      tools,
      interactive,
      frames,
    }).site;

    const description =
      pages.find((p) => p.ok && p.title)?.title ||
      `WebMCP tools discovered on ${safe.host}`;

    return {
      ok: true,
      host: safe.host,
      canonical_url: safe.canonical,
      started_at: new Date(started).toISOString(),
      finished_at: detectedAt,
      elapsed_ms: Date.now() - started,
      pages_scanned: pages.length,
      crashes,
      tools,
      pages,
      webmcp_api_versions: detection.webmcp_api_versions,
      primary_api_version: detection.primary_api_version,
      registration_mode: detection.registration_mode,
      detection_method: detection.detection_method,
      detection_timestamp: detection.detection_timestamp,
      trust,
      site_guess: {
        name: safe.host,
        description: String(description).slice(0, 400),
        category: 'Uncategorized',
      },
    };
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}

module.exports = {
  scanWebsite,
  captureBootstrap,
  collectFromPage,
  launchBrowser,
  resolveChromePath,
  CHROME_PATH,
  MAX_PAGES,
};
