import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { check, runBatch } from '../packages/core/src/index.ts';
import { compare, parseListings, reportMarkdown, toRecord, type State } from './reverify-lib.ts';

const HELP = `Usage: pnpm reverify --listings <file.json> [options]

  --listings <file>   JSON array of { domain, url }
  --state <file>      Results of the last run (default .data/reverify-state.json)
  --out <folder>      Where to write the report (default .data/reports)
  --concurrency <n>   Sites checked at once (default 3)
  --host-delay <ms>   Pause between pages on one host (default 5000)
  --allow-private     Allow local addresses (fixtures)`;

async function main(): Promise<number> {
  const { values: v } = parseArgs({ options: {
    listings: { type: 'string' }, state: { type: 'string', default: '.data/reverify-state.json' }, out: { type: 'string', default: '.data/reports' },
    concurrency: { type: 'string', default: '3' }, 'host-delay': { type: 'string', default: '5000' }, 'allow-private': { type: 'boolean', default: false }, help: { type: 'boolean' },
  } });
  if (v.help || !v.listings) { console.error(HELP); return v.help ? 0 : 1; }
  const listings = parseListings(readFileSync(v.listings, 'utf8'));
  const previous: State = existsSync(v.state) ? (JSON.parse(readFileSync(v.state, 'utf8')) as State) : { ranAt: null, sites: {} };
  const ranAt = new Date().toISOString();
  let done = 0;
  const records = await runBatch(listings, (l) => l.domain, async (l) => {
    const record = await check(l.url, { allowPrivate: v['allow-private'] }).then(toRecord, (e: Error) => ({ error: e.message, checkedAt: new Date().toISOString() }));
    console.error(`[${++done}/${listings.length}] ${l.domain}: ${'error' in record ? record.error : record.verdict}`);
    return record;
  }, { concurrency: Number(v.concurrency), perHostDelayMs: Number(v['host-delay']) });

  const { report, state } = compare(previous, listings, records, ranAt);
  mkdirSync(v.out, { recursive: true });
  mkdirSync(dirname(v.state), { recursive: true });
  const name = join(v.out, `reverify-${ranAt.replace(/[:.]/g, '-')}`);
  writeFileSync(`${name}.json`, JSON.stringify(report, null, 2) + '\n');
  writeFileSync(`${name}.md`, reportMarkdown(report));
  // Rename last, so an interrupted run leaves the old state in place.
  writeFileSync(`${v.state}.tmp`, JSON.stringify(state, null, 2) + '\n');
  renameSync(`${v.state}.tmp`, v.state);
  console.log(`${report.changed.length} changed, ${report.failed.length} could not be checked. Report: ${name}.md`);
  return 0;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main();
