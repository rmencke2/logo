'use strict';

/**
 * Shields-style status badge. Status colors are indigo / amber / gray.
 * Never green, never a SAFE label.
 *
 * A status is only shown when it comes from a recent check. This file applies
 * that rule itself, so no caller can print "working" from an old or undated one.
 */

const SITE_BASE = 'https://www.influzer.ai';

const LEFT_LABEL = 'MCP server';
/** Marks a visit that came from a README badge. The listing's canonical URL has no query. */
const BADGE_UTM_SOURCE = 'readme-badge';
/** Checks run daily. Two days leaves room for one late run. */
const MAX_CHECK_AGE_MS = (Number(process.env.MCP_BADGE_MAX_AGE_HOURS) || 48) * 60 * 60 * 1000;
const CLOCK_SKEW_MS = 5 * 60 * 1000;

const STATUS_STYLE = {
  live_ok: { right: 'working', color: '#4f46e5' },
  auth_required: { right: 'needs login', color: '#d97706' },
  unreachable: { right: 'not responding', color: '#6b7280' },
  not_probed: { right: 'not checked', color: '#6b7280' },
};

const ERROR_STYLE = {
  url_required: { right: 'url required', color: '#4b5563' },
  url_not_allowed: { right: 'blocked', color: '#4b5563' },
  no_http_endpoint: { right: 'stdio', color: '#6b7280' },
  stdio_only: { right: 'stdio', color: '#6b7280' },
  not_found: { right: 'not found', color: '#6b7280' },
  rate_limited: { right: 'rate limited', color: '#4b5563' },
  probe_failed: { right: 'not checked', color: '#6b7280' },
};

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function textWidth(str) {
  let w = 0;
  for (const ch of String(str)) {
    if ('il.\'| '.includes(ch)) w += 3.4;
    else if ('mwMW'.includes(ch)) w += 8.8;
    else if (ch === '_') w += 5.4;
    else w += 6.6;
  }
  return Math.ceil(w);
}

/** Milliseconds of a usable check time, or null when it is missing, unreadable or in the future. */
function checkTime(checkedAt, now = Date.now()) {
  const at = checkedAt ? Date.parse(checkedAt) : NaN;
  return Number.isFinite(at) && at <= now + CLOCK_SKEW_MS ? at : null;
}

function isRecentCheck(checkedAt, now = Date.now()) {
  const at = checkTime(checkedAt, now);
  return at !== null && now - at <= MAX_CHECK_AGE_MS;
}

function formatCheckDate(checkedAt, now = Date.now()) {
  const at = checkTime(checkedAt, now);
  if (at === null) return '';
  return new Date(at).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function resolveBadgeStyle({ liveStatus, errorCode, checkedAt, now } = {}) {
  if (errorCode && ERROR_STYLE[errorCode]) return ERROR_STYLE[errorCode];
  if (STATUS_STYLE[liveStatus] && isRecentCheck(checkedAt, now)) return STATUS_STYLE[liveStatus];
  return STATUS_STYLE.not_probed;
}

function badgeText(opts = {}) {
  const { right } = resolveBadgeStyle(opts);
  if (opts.errorCode || opts.compact) return right;
  const date = formatCheckDate(opts.checkedAt, opts.now);
  if (!date) return right;
  return right === STATUS_STYLE.not_probed.right ? `${right} since ${date}` : `${right} · ${date}`;
}

/**
 * @param {{ liveStatus?: string; checkedAt?: string; errorCode?: string; leftLabel?: string; compact?: boolean; now?: number }} [opts]
 *   compact leaves the date out, for tables that show it in their own column.
 * @returns {string}
 */
function buildHandshakeBadgeSvg(opts = {}) {
  const left = opts.leftLabel || LEFT_LABEL;
  const style = resolveBadgeStyle(opts);
  const right = badgeText(opts);
  const leftInner = textWidth(left);
  const rightInner = textWidth(right);
  const leftW = leftInner + 12;
  const rightW = rightInner + 12;
  const width = leftW + rightW;
  const leftX = leftW / 2;
  const rightX = leftW + rightW / 2;
  const label = `${left}: ${right}`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="${escapeXml(label)}">`,
    `<title>${escapeXml(`${label} — not a SAFE badge`)}</title>`,
    `<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>`,
    `<clipPath id="r"><rect width="${width}" height="20" rx="3" fill="#fff"/></clipPath>`,
    `<g clip-path="url(#r)">`,
    `<rect width="${leftW}" height="20" fill="#555"/>`,
    `<rect x="${leftW}" width="${rightW}" height="20" fill="${style.color}"/>`,
    `<rect width="${width}" height="20" fill="url(#s)"/>`,
    `</g>`,
    `<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" text-rendering="geometricPrecision" font-size="11">`,
    `<text x="${leftX}" y="15" fill="#010101" fill-opacity=".3">${escapeXml(left)}</text>`,
    `<text x="${leftX}" y="14">${escapeXml(left)}</text>`,
    `<text x="${rightX}" y="15" fill="#010101" fill-opacity=".3">${escapeXml(right)}</text>`,
    `<text x="${rightX}" y="14">${escapeXml(right)}</text>`,
    `</g>`,
    `</svg>`,
  ].join('');
}

function badgeUrlForRemote(remoteUrl) {
  if (!remoteUrl) return null;
  return `${SITE_BASE}/api/v1/probe/badge?url=${encodeURIComponent(remoteUrl)}`;
}

function badgeUrlForSlug(slug) {
  if (!slug) return null;
  return `${SITE_BASE}/api/v1/probe/badge?slug=${encodeURIComponent(slug)}`;
}

function badgeMarkdown({ badgeUrl, href }) {
  if (!badgeUrl) return null;
  const link = href || `${SITE_BASE}/mcp/probe`;
  return `[![MCP server status](${badgeUrl})](${link})`;
}

/** Where a badge click lands: the server's own listing. */
function badgeHrefForSlug(slug) {
  if (!slug) return null;
  return `${SITE_BASE}/mcp/${encodeURIComponent(slug)}?utm_source=${BADGE_UTM_SOURCE}`;
}

module.exports = {
  LEFT_LABEL,
  BADGE_UTM_SOURCE,
  MAX_CHECK_AGE_MS,
  STATUS_STYLE,
  ERROR_STYLE,
  buildHandshakeBadgeSvg,
  resolveBadgeStyle,
  badgeText,
  checkTime,
  isRecentCheck,
  formatCheckDate,
  badgeHrefForSlug,
  badgeUrlForRemote,
  badgeUrlForSlug,
  badgeMarkdown,
};
