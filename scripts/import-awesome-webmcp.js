#!/usr/bin/env node
'use strict';

/**
 * Pull Website, Demo, and Tool URLs from the canonical Awesome WebMCP README,
 * skip hosts already in the Influzer domain index, and enqueue the rest.
 *
 * Idempotent. Re-run on a schedule; existing queue rows keep their crawl status.
 *
 *   node scripts/import-awesome-webmcp.js
 *   node scripts/import-awesome-webmcp.js --dry-run
 *   node scripts/import-awesome-webmcp.js --readme ./fixture.md
 */

const fs = require('fs');
const {
  RAW_README_URL,
  parseAwesomeReadme,
  loadIndexedHosts,
  enqueueAwesomeEntries,
} = require('../services/webmcp/awesomeSeed');

function parseArgs(argv) {
  const opts = { dryRun: false, readme: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--readme') opts.readme = argv[++i];
    else if (arg === '--help' || arg === '-h') opts.help = true;
  }
  return opts;
}

async function loadMarkdown(opts) {
  if (opts.readme) return fs.readFileSync(opts.readme, 'utf8');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch(RAW_README_URL, {
      signal: controller.signal,
      headers: {
        Accept: 'text/plain, text/markdown, */*',
        'User-Agent': 'InfluzerWebMcpDirectoryBot/1.0 (+https://www.influzer.ai/webmcp/about)',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${RAW_README_URL}`);
    return res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log('Usage: node scripts/import-awesome-webmcp.js [--dry-run] [--readme file.md]');
    process.exit(0);
  }
  const markdown = await loadMarkdown(opts);
  const parsed = parseAwesomeReadme(markdown);
  const indexedHosts = loadIndexedHosts();
  const result = enqueueAwesomeEntries(parsed, {
    dryRun: opts.dryRun,
    indexedHosts,
  });
  console.log(JSON.stringify({ source: 'awesome-webmcp', ...result }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
