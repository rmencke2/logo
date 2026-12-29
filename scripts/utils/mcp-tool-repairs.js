'use strict';

/**
 * Tool lists that were read again from their source, for listings that exist only on the server.
 * data/mcp-tool-repairs.json: { slug: { from: [stored tool names], tools: [{ name, description }] } }
 *
 * A deploy puts the list in only while the server still has the tools that were read (`from`).
 * When somebody changed them since, their list stays. So an entry works once and can stay in the file.
 */

const clean = (name) => String(name || '').replace(/\s+/g, ' ').trim();
const namesOf = (tools) => (Array.isArray(tools) ? tools : []).map((tool) => clean(tool?.name));

/** Changes `row`. Returns 'repaired', 'done' (already in), 'changed' (the tools are others now) or null. */
function repairTools(row, repairs) {
  if (!Object.hasOwn(repairs, row.slug)) return null;
  const { from, tools } = repairs[row.slug];
  const now = JSON.stringify(namesOf(row.tools));
  if (now === JSON.stringify(namesOf(tools))) return 'done';
  if (now !== JSON.stringify(from.map(clean))) return 'changed';
  row.tools = tools;
  delete row.listing_check; // how the old tools were checked says nothing about these
  return 'repaired';
}

module.exports = { repairTools };
