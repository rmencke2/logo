'use strict';

/**
 * Requests that arrive while the app is starting wait, instead of getting a 404 from routes that are not registered yet
 * or freezing the app by loading the directory data themselves. /healthz is registered before the gate and never waits.
 */
function createStartupGate() {
  let isOpen = false;
  let readyAt = 0;
  let release;
  const started = Date.now();
  const opened = new Promise((resolve) => { release = resolve; });
  return {
    open() { isOpen = true; release(); },
    /** Startup work is over: nothing holds pages up any more. */
    markReady() { readyAt = readyAt || Date.now(); },
    middleware(req, res, next) {
      if (isOpen) return next();
      return opened.then(() => { if (!res.destroyed) next(); });
    },
    /** For a deploy: do pages answer without delay yet? Not for the watchdog, which must not restart an app that is still loading. */
    ready(req, res) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(readyAt ? 200 : 503).json({ status: readyAt ? 'ready' : 'starting', waited_ms: (readyAt || Date.now()) - started });
    },
  };
}

const DIRECTORY_STEPS = {
  'WebMCP directory': () => require('./webmcpDirectoryService').loadCatalog(),
  'MCP directory': () => require('./mcpDirectoryService').getAllMcpServers(),
  'MCP topics': () => require('./mcpTopicService').getTopicSummaries(),
  'vendor graph': () => require('./vendorGraphService').loadGraph(),
};

/** Loads what the first visitor would otherwise wait for. A failure is logged and never stops the app. */
async function warmDirectoryData(steps = DIRECTORY_STEPS) {
  const started = Date.now();
  const took = [];
  for (const [name, load] of Object.entries(steps)) {
    const from = Date.now();
    try { load(); } catch (err) { console.error(`Preloading the ${name} failed:`, err.message); }
    took.push(`${name} ${Date.now() - from}`);
    await new Promise((resolve) => { setTimeout(resolve, 20); }); // lets a health check through between steps; setImmediate is too short for that
  }
  console.log(`✅ Directory data preloaded in ${Date.now() - started} ms (${took.join(', ')})`);
}

/**
 * The search index holds up every page while it is built, so the pages that waited for the gate go out first. Without this,
 * the first search builds it.
 */
async function warmSearch({ pauseMs = 1000, build = () => require('./mcpSearchService').getIndex() } = {}) {
  await new Promise((resolve) => { setTimeout(resolve, pauseMs); });
  try { build(); } catch (err) { console.error('Preloading the MCP search failed:', err.message); }
}

module.exports = { createStartupGate, warmDirectoryData, warmSearch };
