'use strict';

/** Text from servers, packages, READMEs and owners. All of it is data: cleaned, shortened, and escaped by whoever shows it. */

const { stripHiddenUnicode } = require('../mcpSourceSafety');
const { stripText } = require('./secrets');

const MAX_TOOLS = 200;
const TOOL_NAME = /^[\w.:/-]{1,128}$/;

const line = (value, max = 200) => stripText(stripHiddenUnicode((typeof value === 'string' ? value : '').slice(0, max * 4 + 2000))).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/** @returns {{ name: string, description: string }[]} */
function cleanTools(tools) {
  const seen = new Set();
  const out = [];
  for (const tool of Array.isArray(tools) ? tools.slice(0, MAX_TOOLS) : []) {
    const name = line(tool?.name, 128);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push({ name, description: line(tool.description || tool.title || tool.annotations?.title, 500) });
  }
  return out;
}

const listIn = (value) => [value, value?.tools, value?.result?.tools].find(Array.isArray);

/**
 * A tool list as people paste it: the JSON of tools/list, or one tool a line.
 * @returns {{ tools: object[], error?: string }}
 */
function parseToolList(raw) {
  const text = (typeof raw === 'string' ? raw : '').slice(0, 100000).trim();
  if (!text) return { tools: [] };
  if (/^[[{]/.test(text)) {
    let value;
    try { value = JSON.parse(text); } catch { return { tools: [], error: 'This looks like JSON, but it is not complete. Paste the whole tools/list answer, or write one tool per line.' }; }
    const list = listIn(value);
    const tools = cleanTools((list || []).map((tool) => (typeof tool === 'string' ? { name: tool } : tool?.function || tool)));
    return tools.length ? { tools } : { tools: [], error: 'We found no tools in this JSON. Paste the tools/list answer, or write one tool per line.' };
  }
  const tools = [];
  // Cleaned before it is split: "password: hunterpass" would look like a tool with a description.
  for (const row of stripText(text).split(/\r?\n/).slice(0, 1000)) {
    const plain = row.slice(0, 700).replace(/\s+/g, ' ').replace(/^\s*(?:[-*+•]|\d+[.)])\s+/, '').replace(/[`*]/g, '').trim();
    if (!plain) continue;
    const [, name, description] = plain.match(/^([^\s:—–|]+(?:\s*\([^)]*\))?)\s*(?::|—|–|\s-\s|\|)\s*(.*)$/) || [];
    const only = plain.replace(/\s*\([^)]*\)$/, '');
    const found = String(name || only).replace(/\s*\([^)]*\)$/, '');
    if (!TOOL_NAME.test(found)) return { tools: [], error: `Write one tool per line as "name: what it does". This line has no tool name: "${line(plain, 60)}"` };
    tools.push({ name: found, description: name ? description : '' });
  }
  return { tools: cleanTools(tools) };
}

const formatToolList = (tools) => (tools || []).map((tool) => (tool.description ? `${tool.name}: ${tool.description}` : tool.name)).join('\n');

/** Tools named under a "Tools" heading in a README: list items, table rows or sub-headings with a code name. */
function toolsInReadme(markdown) {
  const rows = String(markdown || '').slice(0, 300000).split(/\r?\n/).map((row) => row.slice(0, 700));
  const tools = [];
  let level = 0;
  let fenced = false;
  for (const row of rows) {
    if (/^\s*(?:```|~~~)/.test(row)) { fenced = !fenced; continue; }
    if (fenced) continue;
    const [, marks, title] = row.match(/^(#{1,6})\s+(.*)$/) || [];
    if (marks) {
      if (/\btools?\b/i.test(title) && !/tool(?:ing|chain)|develop|install|usage with/i.test(title) && (!level || marks.length <= level)) { level = marks.length; continue; }
      if (level && marks.length <= level) { level = 0; continue; }
    }
    if (!level) continue;
    const [, name, rest] = row.match(/^\s*(?:[-*+]|\d+[.)]|\||#{2,6})\s*(?:\[?[ x]\]\s*)?(?:\*\*)?\[?`([\w.:/-]{2,128})(?:\([^`]*\))?`\]?(?:\([^)]*\))?(?:\*\*)?(.*)$/) || [];
    if (!name || (/^\s{4,}/.test(row) && tools.length)) continue; // deeper items are parameters
    tools.push({ name, description: rest.replace(/^\s*[|:—–-]+\s*/, '').replace(/\s*\|.*$/, '').replace(/[`*]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') });
  }
  return cleanTools(tools).slice(0, 100);
}

/** First plain paragraph of a README */
function readmeSummary(markdown) {
  const blocks = String(markdown || '').slice(0, 8000).replace(/<!--[\s\S]*?-->/g, '').replace(/```[\s\S]*?```/g, '').split(/\n\s*\n/);
  for (const block of blocks) {
    if (/^\s*(?:#|\||[-*+]\s|\d+\.|<|!\[|\[!\[|>)/.test(block)) continue;
    const text = line(block.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '').replace(/[`*_]{1,3}/g, ''), 300);
    if (text.length >= 20) return text;
  }
  return '';
}

/** title and description of a web page */
function pageMeta(html) {
  const head = String(html || '').slice(0, 200000);
  const decode = (value) => line(String(value || '').replace(/&#(\d+);/g, (all, n) => (n < 0x110000 ? String.fromCodePoint(n) : '')).replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (all, n) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[n]), 300);
  const meta = {};
  for (const [tag] of head.matchAll(/<meta\b[^>]{0,1000}>/gi)) {
    const attribute = (name) => tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'))?.slice(1).find((value) => value !== undefined);
    const key = String(attribute('name') || attribute('property') || '').toLowerCase();
    if (key && !(key in meta)) meta[key] = decode(attribute('content'));
  }
  const title = decode(head.match(/<title[^>]{0,200}>([^<]{0,500})/i)?.[1]);
  return { name: meta['og:site_name'] || title.split(/\s[|–—·:-]\s/)[0].trim(), description: meta.description || meta['og:description'] || '' };
}

module.exports = { line, cleanTools, parseToolList, formatToolList, toolsInReadme, readmeSummary, pageMeta, MAX_TOOLS };
