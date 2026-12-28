'use strict';

/**
 * Links to one tool on a WebMCP site page.
 *
 * Tool names repeat within a site when several of its pages register the same
 * tool, and neither page_url nor stable_key tells every repeat apart. The first
 * tool with a name keeps the original ?tool=name link. Later ones add &n=2,
 * &n=3 and so on, in catalog order.
 */

function toolQuery(tool, occurrence) {
  const params = new URLSearchParams({ tool: String(tool.name) });
  if (occurrence > 1) params.set('n', String(occurrence));
  return `?${params.toString()}`;
}

/** One link query per tool, in the same order as the list. */
function toolQueries(tools) {
  const seen = new Map();
  return (tools || []).map((tool) => {
    const occurrence = (seen.get(tool.name) || 0) + 1;
    seen.set(tool.name, occurrence);
    return toolQuery(tool, occurrence);
  });
}

/**
 * Index of the tool a link asks for. No ?tool= means the first tool. A name or
 * position the site does not have gives -1, so the page can say so.
 */
function findToolIndex(tools, query = {}) {
  const list = tools || [];
  if (query.tool == null || query.tool === '') return list.length ? 0 : -1;
  const wanted = query.n == null || query.n === '' ? 1 : Number(query.n);
  let occurrence = 0;
  return list.findIndex((tool) => tool.name === query.tool && ++occurrence === wanted);
}

module.exports = { toolQueries, findToolIndex };
