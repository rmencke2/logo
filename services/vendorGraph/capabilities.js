'use strict';

/**
 * Capability tags shared by MCP servers and WebMCP sites, from the fixed list in data/capabilities.json.
 * Same input, same tags: there is no model in here.
 *
 * A capability has `things` (what it works on) and optionally `actions`. A tool counts when its NAME has a
 * thing and its name or description has an action. `strict` wants the action in the name as well, and a tool
 * name with a `not` phrase never counts. Without tools, the listing's own text can earn a weaker tag.
 */

/** Words in order, "createInvoice" and "create_invoice" alike, with plain plurals folded. */
function tokens(text) {
  return String(text || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map(singular);
}

/** Not plurals, or a different word without the s. */
const KEEP = new Set(['news', 'canvas', 'atlas', 'always', 'kubernetes', 'series', 'postgres']);

function singular(word) {
  if (KEEP.has(word)) return word;
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && /(?:ss|x|ch|sh)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !/(?:ss|us|is)$/.test(word)) return word.slice(0, -1);
  return word;
}

const spaced = (text) => ` ${tokens(text).join(' ')} `;

function compile(list) {
  return list.map((cap) => ({
    id: cap.id,
    label: cap.label,
    things: cap.things.map(spaced),
    actions: (cap.actions || []).map(spaced),
    not: (cap.not || []).map(spaced),
    strict: Boolean(cap.strict),
  }));
}

const hasAny = (text, phrases) => phrases.some((phrase) => text.includes(phrase));

/**
 * @param {{name?: string, description?: string, tools?: object[]}} listing
 * @returns {{id: string, basis: 'tools' | 'description', tool?: string}[]}
 */
function tagListing(listing, compiled) {
  const tools = (listing.tools || []).map((tool) => {
    const name = typeof tool === 'string' ? tool : tool?.name;
    const nameText = spaced(name);
    return { name: String(name || '').slice(0, 80), nameText, text: nameText + spaced(tool?.description).slice(0, 400) };
  });
  const about = `${spaced(listing.name)}${spaced(listing.description)}`;
  const tags = [];
  for (const cap of compiled) {
    const tool = tools.find((t) => hasAny(t.nameText, cap.things) && !hasAny(t.nameText, cap.not)
      && (!cap.actions.length || hasAny(cap.strict ? t.nameText : t.text, cap.actions)));
    if (tool) tags.push({ id: cap.id, basis: 'tools', tool: tool.name });
    else if (hasAny(about, cap.things) && (!cap.actions.length || hasAny(about, cap.actions))) tags.push({ id: cap.id, basis: 'description' });
  }
  return tags;
}

/** Capabilities a search phrase asks for, best first. Empty when none fits. */
function matchCapabilities(query, compiled) {
  const text = spaced(String(query || '').slice(0, 200));
  const hits = [];
  for (const cap of compiled) {
    const thing = cap.things.filter((phrase) => text.includes(phrase)).sort((a, b) => b.length - a.length)[0];
    if (!thing) continue;
    const action = hasAny(text, cap.actions);
    hits.push({ id: cap.id, label: cap.label, score: thing.length + (action ? 5 : 0) });
  }
  return hits.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).map(({ id, label }) => ({ id, label }));
}

module.exports = { tokens, compile, tagListing, matchCapabilities };
