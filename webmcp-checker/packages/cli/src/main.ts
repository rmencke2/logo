#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { check, CSV_HEADER, loadRuleset, parseTarget, runBatch, toCsvRow, toMarkdown, type CheckOptions, type CheckResult } from '@webmcp-checker/core';
import { parseList } from './list.ts';

const HELP = `Usage:
  webmcp-check <url> [options]
  webmcp-check --batch <file.csv|file.json> [options]

Options:
  --json                   Print JSON (same as --format json)
  --format <type>          markdown (default), json or csv
  --out <file>             Write the report to a file
  --mode <mode>            chrome162, spec or both (default both)
  --chrome-version <v>     Full version, stable or canary
  --ruleset <file>         Use another ruleset file
  --static-only            Read the code without opening Chrome
  --settle <ms>            Extra wait after the page goes quiet (default 2500)
  --timeout <ms>           Limit for each page load (default 60000)
  --no-interact            Do not scroll or move the pointer
  --route-change           Click one same-site link to look for stale tools
  --ignore-robots          Check pages that robots.txt disallows
  --allow-private          Allow localhost and private addresses (local fixtures)

Batch options:
  --concurrency <n>        Sites checked at once (default 3)
  --host-delay <ms>        Pause between pages on one host (default 5000)

Exit codes: 0 finished, 1 bad arguments, 2 at least one check failed to run`;

type Row = CheckResult | { url: string; error: string };

async function main(): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true, allowNegative: true,
      options: {
        json: { type: 'boolean' }, format: { type: 'string' }, out: { type: 'string' }, mode: { type: 'string', default: 'both' },
        'chrome-version': { type: 'string' }, ruleset: { type: 'string' }, 'static-only': { type: 'boolean' },
        settle: { type: 'string', default: '2500' }, timeout: { type: 'string', default: '60000' }, interact: { type: 'boolean', default: true },
        'route-change': { type: 'boolean' }, 'ignore-robots': { type: 'boolean' }, 'allow-private': { type: 'boolean' },
        batch: { type: 'string' }, concurrency: { type: 'string', default: '3' }, 'host-delay': { type: 'string', default: '5000' }, help: { type: 'boolean', short: 'h' },
      },
    });
  } catch (e) { console.error(`${(e as Error).message}\n\n${HELP}`); return 1; }
  const { values: v, positionals } = parsed;
  if (v.help) { console.log(HELP); return 0; }
  const format = v.json ? 'json' : (v.format ?? 'markdown');
  const numbers = [v.settle, v.timeout, v.concurrency, v['host-delay']].map(Number);
  if ((!v.batch && positionals.length !== 1) || (v.batch && positionals.length) || !['chrome162', 'spec', 'both'].includes(v.mode) || !['json', 'markdown', 'csv'].includes(format) || numbers.some((n) => !Number.isFinite(n) || n < 0)) {
    console.error(HELP);
    return 1;
  }
  const options: CheckOptions = {
    mode: v.mode as 'both', staticOnly: v['static-only'] ?? false, settleMs: numbers[0]!, timeoutMs: numbers[1]!, interact: v.interact,
    routeChange: v['route-change'] ?? false, ignoreRobots: v['ignore-robots'] ?? false, allowPrivate: v['allow-private'] ?? false, ruleset: loadRuleset(v.ruleset),
    ...(v['chrome-version'] ? { chromeVersion: v['chrome-version'] } : {}),
  };
  const urls = v.batch ? parseList(readFileSync(v.batch, 'utf8'), v.batch) : positionals;
  if (!urls.length) { console.error('The list has no URLs.'); return 1; }

  let done = 0;
  const rows = await runBatch<string, Row>(urls, (u) => { try { return parseTarget(u).hostname; } catch { return u; } }, async (url) => {
    let row: Row;
    try { row = await check(url, options); } catch (e) { row = { url, error: (e as Error).message }; }
    if (v.batch) console.error(`[${++done}/${urls.length}] ${url}: ${'error' in row ? row.error : (Object.values(row.modes)[0]?.verdictLabel ?? '')}`);
    return row;
  }, { concurrency: numbers[2]!, perHostDelayMs: numbers[3]! });

  const text = format === 'json' ? JSON.stringify(v.batch ? rows : rows[0], null, 2)
    : format === 'csv' ? [CSV_HEADER, ...rows.map(toCsvRow)].join('\n')
    : rows.map((r) => ('error' in r ? `# WebMCP check: ${r.url}\n\nCould not check this page: ${r.error}\n` : toMarkdown(r))).join('\n');
  if (v.out) { mkdirSync(dirname(v.out), { recursive: true }); writeFileSync(v.out, text + '\n'); } else console.log(text);
  return rows.some((r) => 'error' in r) ? 2 : 0;
}

process.exitCode = await main();
