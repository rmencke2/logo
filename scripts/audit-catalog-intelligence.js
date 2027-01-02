'use strict';

const fs = require('fs');
const path = require('path');

function read(rel) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '..', rel), 'utf8'));
}

function pct(n, d) {
  return d ? Number(((n / d) * 100).toFixed(1)) : 0;
}

function main() {
  const curated = read('data/mcp-servers.json').servers;
  const manual = read('data/mcp-servers-manual.json').servers;
  const generated = read('data/servers-generated.json').servers;
  const top = read('data/mcp-business-top100.json').items;
  const web = read('data/webmcp-sites.json').sites;
  const apps = read('data/webmcp-mcp-apps.json').listings;
  const submissionsDir = path.join(__dirname, '..', 'data', 'mcp-submissions');
  const submissionFiles = fs.existsSync(submissionsDir)
    ? fs.readdirSync(submissionsDir).filter((name) => name.endsWith('.json'))
    : [];

  const report = {
    audited_at: new Date().toISOString(),
    production_submission_inbox: {
      available: submissionFiles.length > 0,
      local_file_count: submissionFiles.length,
      note: 'Submission payloads are gitignored and may contain emails or test credentials. This environment had no authorized production export.',
    },
    catalogs: {
      curated_mcp: {
        count: curated.length,
        with_docs_url: curated.filter((row) => row.docs_url).length,
        docs_pct: pct(curated.filter((row) => row.docs_url).length, curated.length),
        with_tools: curated.filter((row) => (row.tools || []).length).length,
        official: curated.filter((row) => row.official).length,
      },
      manual_mcp: {
        count: manual.length,
        with_docs_url: manual.filter((row) => row.docs_url).length,
        docs_pct: pct(manual.filter((row) => row.docs_url).length, manual.length),
        with_tools: manual.filter((row) => (row.tools || []).length).length,
        official: manual.filter((row) => row.official).length,
        with_pricing_object: manual.filter((row) => row.pricing).length,
      },
      generated_mcp: {
        count: generated.length,
        with_docs_url: generated.filter((row) => row.docs_url).length,
        docs_pct: pct(generated.filter((row) => row.docs_url).length, generated.length),
        with_tools: generated.filter((row) => (row.tools || []).length).length,
        tools_pct: pct(generated.filter((row) => (row.tools || []).length).length, generated.length),
        official: generated.filter((row) => row.official).length,
      },
      business_top100: {
        count: top.length,
        with_docs_url: top.filter((row) => row.docs_url).length,
        docs_pct: pct(top.filter((row) => row.docs_url).length, top.length),
      },
      webmcp_sites: {
        count: web.length,
        with_canonical_url: web.filter((row) => row.canonical_url).length,
        with_tools: web.filter((row) => (row.tool_count || 0) > 0).length,
        verified: web.filter((row) => row.verification_status === 'verified').length,
      },
      mcp_apps: { count: apps.length },
    },
  };
  console.log(JSON.stringify(report, null, 2));
}

main();
