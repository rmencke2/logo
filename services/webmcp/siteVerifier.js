'use strict';

/**
 * Opens a listed site in Chrome and reports which WebMCP tools its pages register. It never runs a tool, clicks or
 * types, and lets only reading requests through. It asks robots.txt first, says who it is, opens at most two pages, and skips images, video and fonts.
 */

const puppeteer = require('puppeteer-core');
const { captureBootstrap, collectFromPage, CHROME_PATH } = require('./scanner');
const { startPublicProxy } = require('./publicProxy');
const { parseRobots, isAllowed } = require('./robots');
const { pagesToOpen, judge } = require('./liveChecks');
const { vendorDomain, hostOf } = require('../vendorGraph/domain');

const AGENT = 'InfluzerWebMcpScanner';
const AGENT_INFO = `${AGENT}/1.3 (+https://www.influzer.ai/webmcp/about)`;
const LOAD_MS = 20000;
const TOOLS_MS = 6000;
const READ_MS = 3000;
const SITE_MS = 60000;
const MAX_OWN_FAILURES = 10;
const SKIPPED = new Set(['image', 'media', 'font']);
const READS = new Set(['GET', 'HEAD', 'OPTIONS']);
/** What an MCP client sends to learn which tools exist. MCP sends these as POST, although they only read. */
const MCP_LISTING = new Set(['initialize', 'notifications/initialized', 'tools/list']);
const BLOCKED_STATUS = new Set([401, 403, 407, 429]);
const CHALLENGE = /^(just a moment|attention required|access denied|checking your browser|verifying you are human|security checkpoint|vercel security checkpoint)/i;

const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });

/** @param {{ method: () => string, postData: () => string | undefined }} request */
function onlyReads(request) {
  if (READS.has(request.method())) return true;
  if (request.method() !== 'POST') return false;
  try {
    const sent = [JSON.parse(request.postData())].flat();
    return sent.length > 0 && sent.every((message) => message.jsonrpc === '2.0' && MCP_LISTING.has(message.method));
  } catch {
    return false; // no body, a form, or something else
  }
}

function withLimit(promise, ms) {
  let timer;
  const limit = new Promise((_, fail) => { timer = setTimeout(() => fail(new Error('Timeout')), ms); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

function problemOf(error) {
  const text = String(error?.message || error);
  if (/ERR_NAME_NOT_RESOLVED/.test(text)) return 'dns';
  if (/timeout|timed out|TIMED_OUT/i.test(text)) return 'timeout';
  return 'network';
}

/** Our proxy's lookup errors reach the browser as a failed tunnel, so the reason is asked again here. */
async function explain(problem, url, resolve) {
  if (problem !== 'network') return problem;
  try {
    await resolve(new URL(url).hostname);
    return problem;
  } catch (err) {
    return err.code === 'ENOTFOUND' ? 'dns' : problem;
  }
}

/** Chrome fetches robots.txt itself, so it goes through the same guarded network path as the page. */
function robotsReader(context, agentString) {
  const known = new Map();
  async function load(origin) {
    const page = await context.newPage();
    try {
      await page.setUserAgent({ userAgent: agentString });
      await page.setJavaScriptEnabled(false);
      const response = await page.goto(`${origin}/robots.txt`, { timeout: 10000, waitUntil: 'domcontentloaded' });
      const status = response.status();
      // No file means no rules. A server error means we do not know, and then the standard says stay out.
      if (status >= 500 || status === 429) return null;
      return status >= 400 ? [] : parseRobots(await withLimit(response.text(), 5000));
    } catch (err) {
      // Some servers offer the file as a download, which Chrome does not open.
      if (/ERR_ABORTED/.test(err.message)) return null;
      throw err;
    } finally {
      await page.close().catch(() => {});
    }
  }
  return async (rawUrl) => {
    const url = new URL(rawUrl);
    if (!known.has(url.origin)) known.set(url.origin, load(url.origin));
    const groups = await known.get(url.origin);
    return Boolean(groups) && isAllowed(groups, AGENT, url.pathname + url.search);
  };
}

/**
 * Names of the tools registered so far. A page can make the full reading hang, for example with a getTools() that
 * never answers. Then the calls our script saw in the main frame still count.
 * @returns {Promise<string[] | null>} null when the page does not answer at all
 */
async function toolNames(page) {
  try {
    return [...new Set((await withLimit(collectFromPage(page), READ_MS)).tools.map((tool) => String(tool.name)))];
  } catch {
    const read = () => (window.__INFLUZER_WEBMCP_SCAN__?.tools || []).map((tool) => String(tool.name));
    return withLimit(page.evaluate(read), READ_MS).then((names) => [...new Set(names)], () => null);
  }
}

async function openPage(context, { url, expected }, { robots, agentString, resolve, toolsMs }) {
  const page = await context.newPage();
  const visit = (rest) => ({ url, expected, ...rest });
  let refusedByRobots = false;
  let robotsError = null;
  try {
    await page.setUserAgent({ userAgent: agentString });
    await page.setViewport({ width: 1280, height: 800 });
    await page.evaluateOnNewDocument(captureBootstrap());
    page.on('dialog', (dialog) => dialog.dismiss().catch(() => {}));
    page.on('popup', (popup) => popup?.close().catch(() => {}));
    await page.setRequestInterception(true);
    page.on('request', async (request) => {
      try {
        // A visit must not change anything on the site, so forms, orders, tracking calls and tool calls are not sent.
        if (SKIPPED.has(request.resourceType()) || !onlyReads(request)) return await request.abort();
        // Every address the main page goes to, redirects included.
        if (request.isNavigationRequest() && request.frame() === page.mainFrame() && !(await robots(request.url()))) {
          refusedByRobots = true;
          return await request.abort('blockedbyclient');
        }
        return await request.continue();
      } catch (err) {
        robotsError ||= err;
        return request.abort().catch(() => {});
      }
    });

    let response;
    try {
      response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: LOAD_MS });
    } catch (err) {
      if (refusedByRobots) return visit({ problem: 'robots' });
      return visit({ problem: await explain(problemOf(robotsError || err), url, resolve) });
    }
    const status = response?.status() || 0;
    if (BLOCKED_STATUS.has(status) || response?.headers()['cf-mitigated']) return visit({ problem: 'blocked' });
    if (status >= 400) return visit({ problem: 'http_error' });

    // Pages register tools after their scripts ran, at their own pace.
    let observed = null;
    const until = Date.now() + toolsMs;
    do {
      await sleep(500);
      observed = (await toolNames(page)) || observed;
    } while (Date.now() < until && !(expected.length && expected.every((name) => observed?.includes(name))));

    if (refusedByRobots) return visit({ problem: 'robots' });
    const home = vendorDomain(url) || hostOf(url);
    if ((vendorDomain(page.url()) || hostOf(page.url())) !== home) return visit({ problem: 'moved' });
    if (!observed) return visit({ problem: 'timeout' });
    if (!observed.length && CHALLENGE.test(await withLimit(page.title(), READ_MS))) return visit({ problem: 'blocked' });
    return visit({ observed });
  } catch (err) {
    return visit({ problem: problemOf(err) });
  } finally {
    await page.close().catch(() => {});
  }
}

/** One Chrome for many sites. Each site gets its own context, so nothing is shared between them. */
async function startVerifier({ resolve, ports, sandbox = true, toolsMs = TOOLS_MS, args = [] } = {}) {
  const { publicResolver } = require('./publicProxy');
  const lookup = resolve || publicResolver();
  const proxy = await startPublicProxy({ resolve: lookup, ports });
  let browser;
  const launch = () => puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    // Puppeteer lets pages open popups. A popup's first request would not ask robots.txt.
    ignoreDefaultArgs: ['--disable-popup-blocking'],
    args: [
      `--proxy-server=http://127.0.0.1:${proxy.port}`,
      '--proxy-bypass-list=<-loopback>', // by default Chrome would reach localhost without the proxy
      '--disable-quic',
      '--webrtc-ip-handling-policy=disable_non_proxied_udp',
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-dev-shm-usage',
      '--no-first-run',
      ...(sandbox ? [] : ['--no-sandbox']),
      ...args,
    ],
  });
  let starting = null;
  async function chrome() {
    if (browser?.connected) return browser;
    starting ||= launch().finally(() => { starting = null; });
    browser = await starting;
    return browser;
  }
  try {
    await chrome();
  } catch (err) {
    await proxy.close();
    throw err;
  }
  const agentString = `${(await browser.userAgent()).replace('HeadlessChrome', 'Chrome')} ${AGENT_INFO}`;

  async function visitSite(context, site, visits) {
    const robots = robotsReader(context, agentString);
    for (const target of pagesToOpen(site)) {
      visits.push(await openPage(context, target, { robots, agentString, resolve: lookup, toolsMs }));
      if (judge(visits).status === 'verified_live') break; // no need to bother the site again
    }
  }

  return {
    /** Throws when Chrome itself failed: that says nothing about the site. */
    async check(site) {
      const chromeNow = await chrome();
      const context = await withLimit(chromeNow.createBrowserContext({ downloadBehavior: { policy: 'deny' } }), 15000);
      const visits = [];
      try {
        await withLimit(visitSite(context, site, visits), SITE_MS).catch((err) => {
          if (!visits.length) visits.push({ expected: pagesToOpen(site)[0]?.expected || [], problem: problemOf(err) });
        });
        if (!chromeNow.connected) throw new Error('Chrome stopped');
        return { host: site.host, ...judge(visits) };
      } finally {
        await withLimit(context.close(), 5000).catch(() => {});
      }
    },
    async close() {
      await browser.close().catch(() => {});
      await proxy.close();
    },
  };
}

/**
 * Runs `check` over the sites, never two of one owner at a time, and starts none after the deadline.
 * When `check` throws, that site has no result this time. After ten throws in a row it stops.
 */
async function checkSites(sites, check, { concurrency = 5, deadline = Infinity, onResult = () => {} } = {}) {
  const waiting = [...sites];
  const busy = new Set();
  const results = [];
  let ownFailures = 0;
  const ownerOf = (site) => vendorDomain(site.canonical_url || site.host) || site.host;
  async function worker() {
    while (waiting.length && Date.now() < deadline && ownFailures < MAX_OWN_FAILURES) {
      const at = waiting.findIndex((site) => !busy.has(ownerOf(site)));
      if (at < 0) {
        await sleep(200);
        continue;
      }
      const [site] = waiting.splice(at, 1);
      const owner = ownerOf(site);
      busy.add(owner);
      try {
        const result = await check(site);
        ownFailures = 0;
        results.push(result);
        onResult(result);
      } catch (err) {
        ownFailures += 1;
        console.error(`${site.host}: no result, ${err.message}`);
      } finally {
        busy.delete(owner);
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}

module.exports = { startVerifier, checkSites, problemOf, onlyReads, AGENT };
