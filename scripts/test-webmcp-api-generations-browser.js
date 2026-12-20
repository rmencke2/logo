#!/usr/bin/env node
'use strict';

/**
 * Loads fixture pages in system Chrome with the same preload shim the crawler uses.
 */

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { SURFACES } = require('../services/webmcp/apiGenerations');
const { captureBootstrap, collectFromPage, launchBrowser, resolveChromePath } = require('../services/webmcp/scanner');

const FIXTURES = path.join(__dirname, '..', 'services', 'webmcp', 'fixtures', 'generations');

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server.address()));
  });
}

async function openFixture(browser, origin, name, options = {}) {
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(captureBootstrap());
  await page.goto(`${origin}/${name}.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForSelector('html[data-webmcp-ready="1"]', { timeout: 5000 });
  if (options.waitFor) {
    await page.waitForSelector(options.waitFor, { timeout: 5000 });
  }
  if (options.settleMs) {
    await new Promise((resolve) => setTimeout(resolve, options.settleMs));
  }
  const detected = await collectFromPage(page);
  const extras = await page.evaluate(() => ({
    executed: window.__toolExecuted === true,
    registerReturn: document.documentElement.dataset.registerReturn || null,
    executeResult: document.documentElement.dataset.executeResult || null,
    executeType: document.documentElement.dataset.executeType || null,
    legacyResult: document.documentElement.dataset.legacyResult || null,
    registerKept: document.documentElement.dataset.registerKept || null,
    executeCaught: document.documentElement.dataset.executeCaught || null,
    errorName: document.documentElement.dataset.errorName || null,
    toolManagerType: typeof window.toolManager,
  }));
  await page.close();
  return { detected, extras, pageUrl: `${origin}/${name}.html` };
}

async function main() {
  const chrome = resolveChromePath();
  if (!chrome || !fs.existsSync(chrome)) {
    throw new Error(`Chrome not found for WebMCP browser fixtures (looked for ${chrome})`);
  }

  const server = http.createServer((req, res) => {
    const name = path.basename(String(req.url || '').split('?')[0]);
    const file = path.join(FIXTURES, name);
    if (!file.startsWith(FIXTURES) || !fs.existsSync(file)) {
      res.writeHead(404);
      res.end('missing');
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(file));
  });
  const address = await listen(server);
  const origin = `http://127.0.0.1:${address.port}`;
  const browser = await launchBrowser();
  try {
    const legacy = (await openFixture(browser, origin, 'navigator')).detected;
    assert.deepStrictEqual(legacy.webmcp_api_versions, [SURFACES.NAVIGATOR]);
    assert.strictEqual(legacy.registration_mode, 'imperative');
    assert.strictEqual(legacy.detection_method, 'runtime-shim');
    assert.ok(legacy.tools.some((tool) => tool.name === 'legacy_register_tool'));
    assert.ok(legacy.tools.some((tool) => tool.name === 'legacy_context_tool' && tool.annotations.readOnlyHint === true));

    const current = (await openFixture(browser, origin, 'document')).detected;
    assert.deepStrictEqual(current.webmcp_api_versions, [SURFACES.DOCUMENT]);
    assert.ok(current.tools.some((tool) => tool.name === 'current_tool'));
    assert.strictEqual(current.detection_method, 'runtime-shim');

    const next = (await openFixture(browser, origin, 'tool-manager')).detected;
    assert.deepStrictEqual(next.webmcp_api_versions, [SURFACES.TOOL_MANAGER]);
    assert.strictEqual(next.primary_api_version, SURFACES.TOOL_MANAGER);
    const nextTool = next.tools.find((tool) => tool.name === 'next_tool');
    assert.ok(nextTool);
    assert.strictEqual(nextTool.description, 'Registered on window.toolManager');
    assert.strictEqual(nextTool.annotations.readOnlyHint, true);
    assert.ok(String(nextTool.source_frame_url).includes('/tool-manager.html'));

    const forms = (await openFixture(browser, origin, 'declarative')).detected;
    assert.deepStrictEqual(forms.webmcp_api_versions, [SURFACES.DECLARATIVE]);
    assert.strictEqual(forms.registration_mode, 'declarative');
    assert.strictEqual(forms.detection_method, 'dom-scan');
    assert.strictEqual(forms.tools.length, 1);
    assert.strictEqual(forms.tools[0].name, 'search_catalog');
    assert.strictEqual(forms.tools[0].annotations.toolautosubmit, true);
    assert.ok(forms.tools[0].inputSchema.required.includes('q'));
    assert.deepStrictEqual(forms.tools[0].inputSchema.properties.sort.enum, ['relevance', 'newest']);
    assert.strictEqual(forms.tools[0].discovery_method, 'declarative DOM attributes');

    const poly = (await openFixture(browser, origin, 'polyfill')).detected;
    assert.deepStrictEqual(poly.webmcp_api_versions, [
      SURFACES.NAVIGATOR,
      SURFACES.DOCUMENT,
      SURFACES.TOOL_MANAGER,
      SURFACES.DECLARATIVE,
    ]);
    assert.strictEqual(poly.primary_api_version, SURFACES.TOOL_MANAGER);
    assert.strictEqual(poly.registration_mode, 'both');
    assert.strictEqual(poly.detection_method, 'runtime-shim+dom-scan');
    assert.strictEqual(poly.tools.length, 4);

    const empty = (await openFixture(browser, origin, 'empty')).detected;
    assert.deepStrictEqual(empty.webmcp_api_versions, []);
    assert.strictEqual(empty.tools.length, 0);
    assert.strictEqual(empty.registration_mode, null);
    assert.strictEqual(empty.detection_method, null);

    const discovered = await openFixture(browser, origin, 'tool-manager-gettools');
    assert.strictEqual(discovered.extras.registerReturn, 'lookup_item');
    assert.strictEqual(discovered.detected.tools.length, 1);
    assert.ok(discovered.detected.tools[0].discovery_methods.includes('registerTool'));
    assert.ok(discovered.detected.tools[0].discovery_methods.includes('getTools'));
    assert.strictEqual(discovered.detected.tools[0].execution_method, 'unknown');
    assert.strictEqual(discovered.extras.executed, false);

    const execString = await openFixture(browser, origin, 'tool-manager-execute-string');
    assert.strictEqual(execString.extras.executeResult, '{"echoed":"hello"}');
    assert.strictEqual(execString.detected.tools[0].execution_method, 'Tool.execute');
    assert.strictEqual(execString.detected.tools[0].execution_result_shape.type, 'string');

    const execJson = await openFixture(browser, origin, 'tool-manager-execute-json');
    assert.strictEqual(execJson.extras.executeType, 'object');
    assert.strictEqual(execJson.detected.tools[0].execution_method, 'Tool.execute');
    assert.strictEqual(execJson.detected.tools[0].execution_result_shape.type, 'object');

    const legacyExec = await openFixture(browser, origin, 'legacy-execute');
    assert.strictEqual(legacyExec.extras.legacyResult, 'legacy-nav');
    assert.ok(legacyExec.detected.webmcp_api_versions.includes(SURFACES.NAVIGATOR));
    assert.ok(legacyExec.detected.webmcp_api_versions.includes(SURFACES.DOCUMENT));
    const legacyTool = legacyExec.detected.tools.find((tool) => tool.name === 'legacy_exec');
    assert.ok(legacyTool);
    assert.strictEqual(legacyTool.execution_method, 'executeTool');

    const late = await openFixture(browser, origin, 'tool-manager-late');
    assert.ok(late.detected.tools.some((tool) => tool.name === 'late_tool'));
    assert.strictEqual(late.detected.primary_api_version, SURFACES.TOOL_MANAGER);

    const delayed = await openFixture(browser, origin, 'tool-manager-delayed', {
      waitFor: 'html[data-late-registered="1"]',
    });
    assert.ok(delayed.detected.tools.some((tool) => tool.name === 'early_tool'));
    assert.ok(delayed.detected.tools.some((tool) => tool.name === 'after_load_tool'));

    const multi = (await openFixture(browser, origin, 'multi-surface')).detected;
    assert.strictEqual(multi.tools.length, 1);
    assert.strictEqual(multi.tools[0].name, 'shared_search');
    assert.ok(multi.webmcp_api_versions.includes(SURFACES.NAVIGATOR));
    assert.ok(multi.webmcp_api_versions.includes(SURFACES.DOCUMENT));
    assert.ok(multi.webmcp_api_versions.includes(SURFACES.TOOL_MANAGER));
    assert.ok(multi.tools[0].discovery_methods.includes('registerTool'));
    assert.ok(multi.tools[0].discovery_methods.includes('getTools'));

    const frames = (await openFixture(browser, origin, 'frames')).detected;
    const sharedFrames = frames.tools.filter((tool) => tool.name === 'shared_name');
    assert.strictEqual(sharedFrames.length, 2);
    assert.ok(sharedFrames.some((tool) => String(tool.source_frame_url).includes('/frames.html')));
    assert.ok(sharedFrames.some((tool) => String(tool.source_frame_url).includes('/frames-child.html')));

    const pass = await openFixture(browser, origin, 'passthrough');
    assert.strictEqual(pass.extras.registerKept, '1');
    assert.strictEqual(pass.extras.executeCaught, '1');
    assert.strictEqual(pass.extras.errorName, 'CustomToolFailure');
    assert.strictEqual(pass.detected.tools[0].execution_error_shape.name, 'CustomToolFailure');

    const noExecute = await openFixture(browser, origin, 'no-execute');
    assert.strictEqual(noExecute.extras.executed, false);
    assert.strictEqual(noExecute.detected.tools[0].name, 'buy_item');
    assert.strictEqual(noExecute.detected.tools[0].execution_method, 'unknown');

    console.log('webmcp api generation browser fixtures OK');
  } finally {
    await browser.close().catch(() => {});
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
