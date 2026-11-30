#!/usr/bin/env node
'use strict';

/**
 * Build the weekly Influzer traffic post and its replies.
 *
 * The server cron calls --send every hour on Monday. The script posts only
 * when it is 09:00 in Europe/Rome, X_POST_WEEKLY=1, and the X API keys are set.
 *
 *   node scripts/post-mcp-weekly-x.js
 *   node scripts/post-mcp-weekly-x.js --send --now
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { isWeeklyXSlot, publishWeeklyXPost } = require('../services/mcpWeeklyXPost');

function parseArgs(argv) {
  const options = { send: false, now: false, force: false, help: false };
  for (const arg of argv) {
    if (arg === '--send') options.send = true;
    else if (arg === '--now') options.now = true;
    else if (arg === '--force') options.force = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
  }
  return options;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(`Usage:
  node scripts/post-mcp-weekly-x.js
  node scripts/post-mcp-weekly-x.js --send
  node scripts/post-mcp-weekly-x.js --send --now
  --send posts when X_POST_WEEKLY=1 and the X API keys are set.
  Without --now, --send waits for Monday 09:00 Europe/Rome.`);
    process.exit(0);
  }

  if (options.send && !options.now && !isWeeklyXSlot()) {
    console.log('Not Monday 09:00 Europe/Rome. Nothing posted.');
    process.exit(0);
  }
  const enabled = process.env.X_POST_WEEKLY === '1';
  if (options.send && !enabled) {
    console.log('X_POST_WEEKLY is not 1. Printing the thread and not posting.');
  }

  const result = await publishWeeklyXPost({
    dryRun: !options.send || !enabled,
    force: options.force,
  });
  console.log(`Weekly X post ${result.week || ''} status=${result.status}`);
  if (result.rootPostId) console.log(`root ${result.rootPostId}`);
  for (const text of result.texts || []) {
    console.log('---');
    console.log(text);
  }
  if (result.status === 'skipped-unconfigured') {
    console.log('Set X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, and X_ACCESS_TOKEN_SECRET for the account that should post.');
  }
  process.exit(0);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
