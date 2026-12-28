#!/usr/bin/env node
'use strict';

/**
 * Checks which listed sites really register WebMCP tools.
 *
 *   node scripts/verify-webmcp-sites.js scan --out results.json [--limit 1350] [--minutes 100] [--host example.com]
 *   node scripts/verify-webmcp-sites.js merge results.json     writes data/webmcp-verification.json
 *
 * Two steps, so the job that opens unknown pages has no right to change the repository.
 */

const fs = require('fs');
const { parseArgs } = require('util');
const { readSitesCatalog } = require('../services/webmcp/catalogStore');
const checks = require('../services/webmcp/liveChecks');
const { writeFile } = require('../services/vendorGraph/store');

const today = () => checks.dayOf(Date.now());

function count(rows) {
  const totals = {};
  for (const row of rows) {
    const key = row.reason ? `${row.status} (${row.reason})` : row.status;
    totals[key] = (totals[key] || 0) + 1;
  }
  return totals;
}

function positive(value, name) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw new Error(`--${name} must be a whole number above 0`);
  return n;
}

async function scan(options) {
  if (!options.out) throw new Error('Pass --out <file>');
  const { startVerifier, checkSites } = require('../services/webmcp/siteVerifier');
  const { sites } = readSitesCatalog();
  const due = options.host?.length
    ? sites.filter((site) => options.host.includes(site.host))
    : checks.sitesDue(sites, checks.readChecks(), today(), positive(options.limit, 'limit'));
  const deadline = Date.now() + positive(options.minutes, 'minutes') * 60000;
  const verifier = await startVerifier();
  let done = 0;
  try {
    const results = await checkSites(due, verifier.check, {
      concurrency: positive(options.concurrency, 'concurrency'),
      deadline,
      onResult: (row) => {
        done += 1;
        if (due.length <= 50) console.log(`${row.host}: ${row.status}${row.reason ? ` (${row.reason})` : ''}, ${row.matched} of ${row.expected} listed tools`);
        else if (done % 100 === 0) console.log(`${done} of ${due.length}`);
      },
    });
    if (due.length && !results.length) throw new Error('No site gave a result');
    fs.writeFileSync(options.out, `${JSON.stringify(results)}\n`);
    console.log(`Checked ${results.length} of ${due.length} sites.`, count(results));
  } finally {
    await verifier.close();
  }
}

function merge(file) {
  if (!file) throw new Error('Pass the scan result file');
  const hosts = new Set(readSitesCatalog().sites.map((site) => site.host));
  const next = checks.mergeResults(checks.readChecks(), JSON.parse(fs.readFileSync(file, 'utf8')), hosts, today());
  writeFile(checks.CHECKS_PATH, checks.serializeChecks(next));
  console.log(`${Object.keys(next).length} of ${hosts.size} sites have a record.`, count(Object.values(next)));
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: 'string' },
      limit: { type: 'string', default: '1350' },
      minutes: { type: 'string', default: '100' },
      concurrency: { type: 'string', default: '5' },
      host: { type: 'string', multiple: true },
    },
  });
  if (positionals[0] === 'scan') return scan(values);
  if (positionals[0] === 'merge') return merge(positionals[1]);
  throw new Error('Use: scan --out <file>, or merge <file>');
}

main().then(() => process.exit(0), (err) => {
  console.error(err.message);
  process.exit(1);
});
