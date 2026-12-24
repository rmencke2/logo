#!/usr/bin/env node
'use strict';

/**
 * Score the indexed WebMCP catalog and write a distribution report.
 * Does not rewrite data/webmcp-sites.json.gz.
 *
 *   node scripts/report-webmcp-trust.js
 *   node scripts/report-webmcp-trust.js --out /tmp/webmcp-trust-report.json
 */

const fs = require('fs');
const path = require('path');
const { loadCatalog, clearWebmcpCache } = require('../services/webmcpDirectoryService');
const { normalizeHost } = require('../services/webmcp/normalize');
const { DEFAULT_QUEUE_PATH } = require('../services/webmcp/awesomeSeed');
const { SCORER_VERSION } = require('../services/webmcp/webmcpScorer');

function bucket(score) {
  if (score == null) return 'unscored';
  const start = Math.min(90, Math.floor(score / 10) * 10);
  return `${start}-${start + 9}`;
}

function bump(map, key) {
  map[key] = (map[key] || 0) + 1;
}

function sampleSite(site) {
  return {
    host: site.host,
    name: site.name,
    canonical_url: site.canonical_url || null,
    tool_count: site.tool_count || (site.tools || []).length || 0,
    trust: site.trust
      ? {
          overall_score: site.trust.overall_score,
          tier: site.trust.tier,
          subscores: site.trust.subscores,
          coverage: site.trust.coverage,
          finding_codes: [...new Set((site.trust.findings || []).map((item) => item.code))],
        }
      : null,
  };
}

function awesomeHosts() {
  if (!fs.existsSync(DEFAULT_QUEUE_PATH)) return [];
  const queue = JSON.parse(fs.readFileSync(DEFAULT_QUEUE_PATH, 'utf8'));
  const hosts = [];
  const seen = new Set();
  for (const entry of queue.entries || []) {
    if (entry.source !== 'awesome-webmcp' || !entry.url) continue;
    const host = normalizeHost(entry.url);
    if (!host || seen.has(host)) continue;
    seen.add(host);
    hosts.push({ host, url: entry.url, section: entry.section || null });
  }
  return hosts;
}

async function liveSample(url) {
  process.env.WEBMCP_SCAN_MAX_PAGES = process.env.WEBMCP_SCAN_MAX_PAGES || '1';
  process.env.WEBMCP_SCAN_PAGE_TIMEOUT_MS = process.env.WEBMCP_SCAN_PAGE_TIMEOUT_MS || '22000';
  const { scanWebsite } = require('../services/webmcp/scanner');
  try {
    const result = await scanWebsite({ url });
    return {
      url,
      ok: true,
      host: result.host,
      tool_count: (result.tools || []).length,
      tools: (result.tools || []).map((tool) => tool.name),
      webmcp_api_versions: result.webmcp_api_versions || [],
      trust: result.trust
        ? {
            overall_score: result.trust.overall_score,
            tier: result.trust.tier,
            subscores: result.trust.subscores,
            coverage: result.trust.coverage,
            finding_codes: [...new Set((result.trust.findings || []).map((item) => item.code))],
          }
        : null,
    };
  } catch (err) {
    return { url, ok: false, error: String(err.message || err).slice(0, 400) };
  }
}

async function main() {
  const outFlag = process.argv.indexOf('--out');
  const outPath = outFlag >= 0 ? process.argv[outFlag + 1] : path.join('/opt/cursor/artifacts', 'webmcp-trust-report.json');
  clearWebmcpCache();
  const catalog = loadCatalog();
  const tiers = {};
  const histogram = {};
  const findingCodes = {};
  let observedUi = 0;
  let observedOrigin = 0;
  for (const site of catalog.sites) {
    const trust = site.trust;
    bump(tiers, trust ? trust.tier : 'unscored');
    bump(histogram, bucket(trust && trust.overall_score));
    if (trust && trust.coverage) {
      if (trust.coverage.ui_parity === 'scored') observedUi += 1;
      if (trust.coverage.origin_permissions === 'scored') observedOrigin += 1;
    }
    for (const item of (trust && trust.findings) || []) bump(findingCodes, item.code);
  }
  const byHost = catalog.byHost;
  const econaturis = byHost.get('econaturis.es');
  const awesome = awesomeHosts();
  const awesomeIndexed = [];
  let awesomeMissing = 0;
  for (const entry of awesome) {
    const site = byHost.get(entry.host);
    if (!site) {
      awesomeMissing += 1;
      continue;
    }
    if (awesomeIndexed.length < 15) awesomeIndexed.push({ ...entry, ...sampleSite(site) });
  }
  const topFindings = Object.entries(findingCodes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([code, count]) => ({ code, count }));
  const report = {
    scorer_version: SCORER_VERSION,
    generated_at: new Date().toISOString(),
    site_count: catalog.sites.length,
    tiers,
    histogram,
    sites_with_ui_snapshot: observedUi,
    sites_with_script_origin: observedOrigin,
    top_findings: topFindings,
    note: 'Seeded catalog rows do not carry a rendered DOM or script-origin stack. UI parity stays unobserved and is left out of the total. Annotation and schema checks still run. Weights are prototype settings.',
    econaturis: econaturis ? sampleSite(econaturis) : { host: 'econaturis.es', found: false },
    awesome_webmcp: {
      queue_hosts: awesome.length,
      indexed: awesome.length - awesomeMissing,
      not_indexed: awesomeMissing,
      sample: awesomeIndexed,
    },
  };
  if (process.argv.includes('--live')) {
    const liveUrls = ['https://econaturis.es/'];
    const website = awesome.find((entry) => entry.section === 'websites');
    const demo = awesome.find((entry) => entry.section === 'demos');
    if (website) liveUrls.push(website.url);
    if (demo) liveUrls.push(demo.url);
    const live = [];
    for (const url of liveUrls) live.push(await liveSample(url));
    report.live_crawl = live;
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    out: outPath,
    site_count: report.site_count,
    tiers: report.tiers,
    top_findings: report.top_findings.slice(0, 6),
    econaturis: report.econaturis.trust || report.econaturis,
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
