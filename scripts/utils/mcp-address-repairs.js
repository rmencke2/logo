'use strict';

/**
 * Server addresses that were looked up again, for listings that exist only on the server.
 * data/mcp-address-repairs.json: { slug: { from: stored address or '', to: address, add_to_description? } }
 *
 * A deploy puts the address in only while the server still has the one that was looked at (`from`).
 * When somebody changed it since, theirs stays, also when they put the old address back: then the
 * row has an `address_change`. So an entry works once and can stay in the file.
 * A hidden row is skipped: it can be what a rename left under the old slug.
 */

const { nextAddressChange } = require('../../services/mcpAddressChange');

const text = (value) => String(value || '').trim();

/** Changes `row`. Returns 'repaired', 'done' (already in), 'changed' (it has another address or a command now) or null. */
function repairAddress(row, repairs, now = new Date()) {
  if (row.hidden || !Object.hasOwn(repairs, row.slug)) return null;
  const { from, to, add_to_description: extra } = repairs[row.slug];
  const stored = text(row.mcp_endpoint) || text(row.deployment_url);
  if (stored === to) return 'done';
  if (stored !== from || row.address_change || text(row.install_command)) return 'changed';
  row.mcp_endpoint = to;
  delete row.deployment_url;
  row.transport = 'http';
  // Earlier check results were about the old address
  row.address_change = nextAddressChange(null, stored, to, now);
  if (extra && !text(row.description).includes(extra)) row.description = `${text(row.description)} ${extra}`.trim();
  return 'repaired';
}

module.exports = { repairAddress };
