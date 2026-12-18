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

async function openFixture(browser, origin, name) {
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(captureBootstrap());
  await page.goto(`${origin}/${name}.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForSelector('html[data-webmcp-ready="1"]', { timeout: 5000 });
  const detected = await collectFromPage(page);
  await page.close();
  return detected;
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
    const legacy = await openFixture(browser, origin, 'navigator');
    assert.deepStrictEqual(legacy.webmcp_api_versions, [SURFACES.NAVIGATOR]);
    assert.strictEqual(legacy.registration_mode, 'imperative');
    assert.strictEqual(legacy.detection_method, 'runtime-shim');
    assert.ok(legacy.tools.some((tool) => tool.name === 'legacy_register_tool'));
    assert.ok(legacy.tools.some((tool) => tool.name === 'legacy_context_tool' && tool.annotations.readOnlyHint === true));

    const current = await openFixture(browser, origin, 'document');
    assert.deepStrictEqual(current.webmcp_api_versions, [SURFACES.DOCUMENT]);
    assert.ok(current.tools.some((tool) => tool.name === 'current_tool'));
    assert.strictEqual(current.detection_method, 'runtime-shim');

    const next = await openFixture(browser, origin, 'tool-manager');
    assert.deepStrictEqual(next.webmcp_api_versions, [SURFACES.TOOL_MANAGER]);
    assert.strictEqual(next.primary_api_version, SURFACES.TOOL_MANAGER);
    const nextTool = next.tools.find((tool) => tool.name === 'next_tool');
    assert.ok(nextTool);
    assert.strictEqual(nextTool.description, 'Registered on window.toolManager');
    assert.strictEqual(nextTool.annotations.readOnlyHint, true);
    assert.ok(String(nextTool.source_frame_url).includes('/tool-manager.html'));

    const forms = await openFixture(browser, origin, 'declarative');
    assert.deepStrictEqual(forms.webmcp_api_versions, [SURFACES.DECLARATIVE]);
    assert.strictEqual(forms.registration_mode, 'declarative');
    assert.strictEqual(forms.detection_method, 'dom-scan');
    assert.strictEqual(forms.tools.length, 1);
    assert.strictEqual(forms.tools[0].name, 'search_catalog');
    assert.strictEqual(forms.tools[0].annotations.toolautosubmit, true);
    assert.ok(forms.tools[0].inputSchema.required.includes('q'));
    assert.deepStrictEqual(forms.tools[0].inputSchema.properties.sort.enum, ['relevance', 'newest']);

    const poly = await openFixture(browser, origin, 'polyfill');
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

    const empty = await openFixture(browser, origin, 'empty');
    assert.deepStrictEqual(empty.webmcp_api_versions, []);
    assert.strictEqual(empty.tools.length, 0);
    assert.strictEqual(empty.registration_mode, null);
    assert.strictEqual(empty.detection_method, null);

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
