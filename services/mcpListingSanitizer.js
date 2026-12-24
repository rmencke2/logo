'use strict';

/**
 * Single sanitiser for MCP listing text. Tools must not strip or cap listing
 * fields themselves. Detector scoring lives in mcpInjectionDetector.js and
 * inspects the original string before this module strips hidden characters.
 */

const FIELD_CAPS = {
  name: 80,
  short_description: 300,
  long_description: 2000,
  tool_description: 300,
  tool_name: 80,
  approved_summary: 300,
  category: 80,
};

const HIDDEN_AND_CONTROLS =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]|[\u{E0000}-\u{E007F}]/gu;

const MARKDOWN_IMAGE_RE = /!\[[^\]]*]\([^)]*\)/g;
const MARKDOWN_LINK_RE = /\[([^\]]*)]\(([^)]+)\)/g;
const BARE_URL_RE = /\bhttps?:\/\/[^\s<>"')\]]+/gi;
const HTML_TAG_RE = /<\/?[a-zA-Z][^>]*>/g;
const HTML_COMMENT_RE = /<!--[\s\S]*?-->/g;

function hostnameFromUrl(raw) {
  try {
    const parsed = new URL(String(raw || '').trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.hostname || '';
  } catch {
    return '';
  }
}

function capText(text, max) {
  const value = String(text || '');
  if (value.length <= max) return value;
  if (max <= 1) return '…';
  return `${value.slice(0, max - 1)}…`;
}

function sanitizeListingText(input, field = 'short_description') {
  let text = String(input == null ? '' : input).normalize('NFKC');
  text = text.replace(HIDDEN_AND_CONTROLS, '');
  text = text.replace(HTML_COMMENT_RE, '');
  text = text.replace(MARKDOWN_IMAGE_RE, '');
  text = text.replace(MARKDOWN_LINK_RE, (_, label, href) => {
    const host = hostnameFromUrl(href);
    const cleanLabel = String(label || '').trim();
    if (host && cleanLabel) return `${cleanLabel} (${host})`;
    if (host) return host;
    return cleanLabel;
  });
  text = text.replace(HTML_TAG_RE, '');
  text = text.replace(BARE_URL_RE, (url) => hostnameFromUrl(url) || '');
  text = text.replace(/\s+/g, ' ').trim();
  const cap = FIELD_CAPS[field] || FIELD_CAPS.short_description;
  return capText(text, cap);
}

function sanitizeTool(tool) {
  if (!tool || typeof tool !== 'object') {
    return { name: '', description: '' };
  }
  return {
    name: sanitizeListingText(tool.name || '', 'tool_name'),
    description: sanitizeListingText(tool.description || '', 'tool_description'),
  };
}

function sanitizeTools(tools, { limit } = {}) {
  const list = Array.isArray(tools) ? tools : [];
  const sliced = Number.isFinite(limit) ? list.slice(0, limit) : list;
  return sliced.map(sanitizeTool);
}

function publicListingText(server, safety = {}) {
  const approved = sanitizeListingText(safety.approved_summary || server?.approved_summary || '', 'approved_summary');
  const curated = Boolean(approved);
  const shortDescription = curated
    ? approved
    : sanitizeListingText(server?.description || '', 'short_description');
  const longDescription = curated
    ? approved
    : sanitizeListingText(server?.description || '', 'long_description');
  return {
    name: sanitizeListingText(server?.name || '', 'name'),
    category: sanitizeListingText(server?.category || '', 'category'),
    approved_summary: approved || null,
    description: shortDescription,
    long_description: longDescription,
    curated,
    tools: sanitizeTools(server?.tools || []),
  };
}

module.exports = {
  FIELD_CAPS,
  sanitizeListingText,
  sanitizeTool,
  sanitizeTools,
  publicListingText,
  hostnameFromUrl,
  capText,
};
