#!/usr/bin/env node
'use strict';

/**
 * node scripts/mcp-trust-env.js on|off <path of .env>
 * Changes only the two switches of the trust tiers. Every other byte, the owner and the mode stay. Prints nothing from the file.
 */

const fs = require('node:fs');

const SWITCH = /^\s*(?:export\s+)?(?:MCP_TRUST_LAYER|MCP_STRICT_OFFICIAL)\s*[=:]/;

/** latin1, because it maps every byte to one character and back. */
function setSwitches(text, on) {
  const kept = text.split('\n').filter((line) => !SWITCH.test(line)).join('\n').replace(/\n+$/, '');
  return `${kept}\n${on ? 'MCP_STRICT_OFFICIAL=1\nMCP_TRUST_LAYER=1\n' : ''}`;
}

function main([want, given]) {
  if (!['on', 'off'].includes(want) || !given) throw new Error('Usage: mcp-trust-env.js on|off <path>');
  const file = fs.realpathSync(given);
  const { mode, uid, gid } = fs.statSync(file);
  const next = Buffer.from(setSwitches(fs.readFileSync(file, 'latin1'), want === 'on'), 'latin1');
  const temporary = `${file}.local.new`;
  try {
    fs.writeFileSync(temporary, next, { mode: 0o600 });
    fs.chmodSync(temporary, mode & 0o777);
    const mine = fs.statSync(temporary);
    if (mine.uid !== uid || mine.gid !== gid) fs.chownSync(temporary, uid, gid);
    fs.renameSync(temporary, file); // one step: a full disk or a stop halfway leaves the old file
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (err) {
    console.error(`The settings did not change: ${err.message}`);
    process.exitCode = 1;
  }
}
module.exports = { setSwitches };
