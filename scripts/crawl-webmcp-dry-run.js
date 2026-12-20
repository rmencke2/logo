#!/usr/bin/env node
'use strict';

/**
 * Crawl a few public URLs and print detected WebMCP API versions.
 * Does not publish into the catalog.
 *
 *   node scripts/crawl-webmcp-dry-run.js
 *   node scripts/crawl-webmcp-dry-run.js https://econaturis.es/ https://example.com/
 */

process.env.WEBMCP_SCAN_MAX_PAGES = process.env.WEBMCP_SCAN_MAX_PAGES || '1';
process.env.WEBMCP_SCAN_PAGE_TIMEOUT_MS = process.env.WEBMCP_SCAN_PAGE_TIMEOUT_MS || '22000';
process.env.WEBMCP_SCAN_SETTLE_MS = process.env.WEBMCP_SCAN_SETTLE_MS || '1500';

const fs = require('fs');
const path = require('path');
const { scanWebsite } = require('../services/webmcp/scanner');
const { DEFAULT_QUEUE_PATH } = require('../services/webmcp/awesomeSeed');

const DEFAULT_URLS = [
  'https://econaturis.es/',
  'https://deveserisso.com.br/',
  'https://simpletoolstack.com/',
  'https://qrcodecrafter.com/ai-qr-code-generator',
];

function sampleFromQueue(limit) {
  if (!fs.existsSync(DEFAULT_QUEUE_PATH)) return [];
  const queue = JSON.parse(fs.readFileSync(DEFAULT_QUEUE_PATH, 'utf8'));
  const urls = [];
  for (const entry of queue.entries || []) {
    if (entry.source !== 'awesome-webmcp') continue;
    if (entry.section !== 'websites' && entry.section !== 'demos') continue;
    if (!entry.url) continue;
    urls.push(entry.url);
    if (urls.length >= limit) break;
  }
  return urls;
}

function urlsToCrawl() {
  const args = process.argv.slice(2).filter((arg) => arg.startsWith('http'));
  if (args.length) return args;
  const queued = sampleFromQueue(3);
  const merged = [];
  const seen = new Set();
  for (const url of [...DEFAULT_URLS, ...queued]) {
    if (seen.has(url)) continue;
    seen.add(url);
    merged.push(url);
    if (merged.length >= 4) break;
  }
  return merged;
}

function summarize(url, result, error) {
  if (error) {
    return {
      url,
      ok: false,
      error: String(error.message || error).slice(0, 400),
      webmcp_api_versions: [],
      tool_count: 0,
    };
  }
  return {
    url,
    ok: true,
    host: result.host,
    pages_scanned: result.pages_scanned,
    crashes: result.crashes,
    tool_count: (result.tools || []).length,
    tools: (result.tools || []).map((tool) => ({
      name: tool.name,
      registration_surface: tool.registration_surface,
      source_frame_url: tool.source_frame_url,
      discovery_method: tool.discovery_method || null,
      discovery_methods: tool.discovery_methods || [],
      execution_method: tool.execution_method || 'unknown',
    })),
    discovery_methods: [...new Set((result.tools || []).flatMap((tool) => tool.discovery_methods || (tool.discovery_method ? [tool.discovery_method] : [])))],
    execution_methods: [...new Set((result.tools || []).map((tool) => tool.execution_method || 'unknown'))],
    webmcp_api_versions: result.webmcp_api_versions || [],
    primary_api_version: result.primary_api_version,
    registration_mode: result.registration_mode,
    detection_method: result.detection_method,
    detection_timestamp: result.detection_timestamp,
    pages: (result.pages || []).map((page) => ({
      url: page.url,
      ok: page.ok,
      status: page.status,
      tool_count: page.tool_count,
      error: page.error || null,
    })),
    page_errors: (result.pages || [])
      .filter((page) => !page.ok || (page.status && page.status >= 400))
      .map((page) => ({
        url: page.url,
        status: page.status,
        error: page.error || (page.status >= 400 ? `HTTP ${page.status}` : null),
      })),
  };
}

async function main() {
  const urls = urlsToCrawl();
  const results = [];
  for (const url of urls) {
    process.stdout.write(`crawling ${url}\n`);
    try {
      const result = await scanWebsite({ url });
      results.push(summarize(url, result, null));
    } catch (err) {
      results.push(summarize(url, null, err));
    }
  }
  const report = {
    generated_at: new Date().toISOString(),
    dry_run: true,
    published: false,
    results,
  };
  const outDir = process.env.WEBMCP_DRY_RUN_OUT || '/opt/cursor/artifacts';
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'webmcp-dry-run.json');
  fs.writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  console.log(`wrote ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
