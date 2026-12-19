#!/usr/bin/env node
'use strict';

/**
 * Scan existing MCP listings with the sanitiser and injection detector.
 * Default is a dry run. Pass --apply to write risk_flags and hold flagged rows.
 */

const { getAllMcpServers } = require('../services/mcpDirectoryService');
const { detectListingRisk } = require('../services/mcpInjectionDetector');
const { publicListingText } = require('../services/mcpListingSanitizer');
const {
  ensureListingSafetyReady,
  getCachedSafety,
  upsertSafety,
} = require('../services/mcpListingSafetyDb');

function parseArgs(argv) {
  return {
    apply: argv.includes('--apply'),
    json: argv.includes('--json'),
  };
}

function scanServer(server) {
  const safety = getCachedSafety(server.slug);
  const risk = detectListingRisk({
    name: server.name,
    description: server.description,
    tools: server.tools,
  });
  const presented = publicListingText(server, safety);
  return {
    slug: server.slug,
    name: presented.name,
    curated: Boolean(safety.approved_summary),
    missing_approved_summary: !safety.approved_summary,
    flagged: risk.flagged,
    risk_flags: risk.risk_flags,
    held_for_review: Boolean(safety.held_for_review),
    sanitised_description: presented.description,
  };
}

async function runBackfill({ apply = false, servers } = {}) {
  await ensureListingSafetyReady();
  const list = Array.isArray(servers) ? servers : getAllMcpServers();
  const rows = list.map(scanServer);
  const flagged = rows.filter((row) => row.flagged);
  const missingSummary = rows.filter((row) => row.missing_approved_summary);

  if (apply) {
    for (const row of flagged) {
      await upsertSafety(row.slug, {
        risk_flags: row.risk_flags,
        risk_cleared: false,
        held_for_review: true,
      });
    }
    for (const row of rows.filter((item) => !item.flagged)) {
      const current = getCachedSafety(row.slug);
      if ((current.risk_flags || []).length && !current.risk_cleared) {
        await upsertSafety(row.slug, {
          risk_flags: [],
          held_for_review: false,
        });
      }
    }
  }

  return {
    dry_run: !apply,
    scanned: rows.length,
    flagged: flagged.length,
    missing_approved_summary: missingSummary.length,
    flagged_slugs: flagged.map((row) => row.slug),
    missing_approved_summary_slugs: missingSummary.map((row) => row.slug),
    rows,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const report = await runBackfill({ apply: opts.apply });
  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    return;
  }
  console.log(`MCP listing safety backfill (${report.dry_run ? 'dry run' : 'applied'})`);
  console.log(`Scanned: ${report.scanned}`);
  console.log(`Flagged: ${report.flagged}`);
  console.log(`Missing approved_summary: ${report.missing_approved_summary}`);
  if (report.flagged_slugs.length) {
    console.log('Flagged slugs:');
    const flaggedRows = report.rows.filter((row) => row.flagged);
    for (const row of flaggedRows.slice(0, 50)) {
      const ids = [...new Set((row.risk_flags || []).map((flag) => flag.id))].join(', ');
      console.log(`- ${row.slug}  [${ids}]`);
    }
    if (flaggedRows.length > 50) {
      console.log(`… ${flaggedRows.length - 50} more`);
    }
  }
  if (report.dry_run) {
    console.log('No database writes. Re-run with --apply after reviewing this report.');
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = {
  runBackfill,
  scanServer,
};
