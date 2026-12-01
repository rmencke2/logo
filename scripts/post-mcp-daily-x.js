#!/usr/bin/env node
'use strict';

/**
 * Post one manually added MCP listing each day at 15:00 Europe/Rome.
 * The comment is not posted. It is emailed so it can be pasted by hand.
 *
 *   node scripts/post-mcp-daily-x.js
 *   node scripts/post-mcp-daily-x.js --send --now
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { isDailyXSlot, publishDailyXPost } = require('../services/mcpDailyXPost');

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
  node scripts/post-mcp-daily-x.js
  node scripts/post-mcp-daily-x.js --send
  node scripts/post-mcp-daily-x.js --send --now
  --send posts when X_POST_WEEKLY=1 and the X API keys are set.
  Without --now, --send waits for 15:00 Europe/Rome.`);
    process.exit(0);
  }

  if (options.send && !options.now && !isDailyXSlot()) {
    console.log('Not 15:00 Europe/Rome. Nothing posted.');
    process.exit(0);
  }
  const enabled = process.env.X_POST_WEEKLY === '1';
  if (options.send && !enabled) {
    console.log('X_POST_WEEKLY is not 1. Printing the post and not publishing.');
  }

  const result = await publishDailyXPost({
    dryRun: !options.send || !enabled,
    force: options.force,
  });
  console.log(`Daily X post ${result.dayKey || ''} status=${result.status} slug=${result.slug || ''}`);
  if (result.postUrl) console.log(result.postUrl);
  if (result.text) {
    console.log('---');
    console.log(result.text);
  }
  if (result.commentText) {
    console.log('--- comment');
    console.log(result.commentText);
  }
  process.exit(0);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
