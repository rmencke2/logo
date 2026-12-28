'use strict';

/**
 * Requests that arrive while the app is starting wait, instead of getting a 404 from routes that are not registered yet
 * or freezing the app by loading the directory data themselves. /healthz is registered before the gate and never waits.
 */
function createStartupGate() {
  let isOpen = false;
  let release;
  const opened = new Promise((resolve) => { release = resolve; });
  return {
    open() { isOpen = true; release(); },
    middleware(req, res, next) {
      if (isOpen) return next();
      return opened.then(() => { if (!res.destroyed) next(); });
    },
  };
}

/** Loads what the first visitor would otherwise wait for. A failure is logged and never stops the app. */
async function warmDirectoryData() {
  const steps = {
    'WebMCP directory': () => require('./webmcpDirectoryService').loadCatalog(),
    'MCP directory': () => require('./mcpTopicService').getTopicSummaries(),
    'vendor graph': () => require('./vendorGraphService').loadGraph(),
  };
  const started = Date.now();
  for (const [name, load] of Object.entries(steps)) {
    try { load(); } catch (err) { console.error(`Preloading the ${name} failed:`, err.message); }
    await new Promise((resolve) => { setImmediate(resolve); }); // lets a health check through between steps
  }
  console.log(`✅ Directory data preloaded in ${Date.now() - started} ms`);
}

module.exports = { createStartupGate, warmDirectoryData };
