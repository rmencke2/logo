'use strict';

/**
 * Which vendor a hostname belongs to. The public suffix list decides where a registrable domain starts,
 * including hosting platforms: a.vercel.app and b.vercel.app are two vendors.
 */

const net = require('net');
const { parse } = require('tldts');

function hostOf(value) {
  const raw = String(value || '').trim();
  if (!raw || /[{}<>\s]/.test(raw)) return '';
  try {
    const url = new URL(raw.includes('://') ? raw : `https://${raw}`);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    return url.hostname.toLowerCase().replace(/\.$/, '');
  } catch {
    return '';
  }
}

/**
 * @param {string} value a URL, hostname or domain
 * @param {{shared?: string[], aliases?: Record<string, string>, owned_suffixes?: Record<string, string>}} [rules]
 * @returns {string} the vendor domain, or '' when the host does not identify one
 */
function vendorDomain(value, rules = {}) {
  const host = hostOf(value);
  if (!host || !host.includes('.') || host.startsWith('[') || net.isIP(host)) return '';
  for (const suffix of rules.shared || []) {
    if (host === suffix) return '';
    if (host.endsWith(`.${suffix}`)) return `${host.slice(0, -suffix.length - 1).split('.').pop()}.${suffix}`;
  }
  for (const [suffix, owner] of Object.entries(rules.owned_suffixes || {})) {
    if (host === suffix || host.endsWith(`.${suffix}`)) return owner;
  }
  const parsed = parse(host, { allowPrivateDomains: true });
  if (!parsed.domain || !(parsed.isIcann || parsed.isPrivate)) return '';
  return Object.hasOwn(rules.aliases || {}, parsed.domain) ? rules.aliases[parsed.domain] : parsed.domain;
}

module.exports = { hostOf, vendorDomain };
