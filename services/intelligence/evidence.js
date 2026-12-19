'use strict';

const { capabilitiesInText, capabilitiesForTool, TEXT_CAPABILITIES } = require('./capabilities');

function normalize(text) {
  return String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function excerptSupported(excerpt, pageText) {
  const needle = normalize(excerpt);
  if (needle.length < 12) return false;
  return normalize(pageText).includes(needle);
}

function amountInText(amount, text) {
  if (amount == null || !Number.isFinite(Number(amount))) return false;
  const raw = String(amount);
  const compact = raw.replace(/\.0+$/, '');
  const hay = String(text || '');
  return hay.includes(raw) || hay.includes(compact) || hay.includes(Number(amount).toLocaleString('en-US'));
}

function capabilitySupported(capabilityId, excerpt, listingSlug) {
  if (!capabilityId) return false;
  if (capabilitiesInText(excerpt).includes(capabilityId)) return true;
  const tools = String(excerpt || '').match(/\b[a-z][a-z0-9_]{2,}\b/gi) || [];
  for (const tool of tools) {
    if (capabilitiesForTool(tool, listingSlug).includes(capabilityId)) return true;
  }
  const spec = TEXT_CAPABILITIES.find((item) => item.id === capabilityId);
  if (spec && spec.patterns.some((pattern) => pattern.test(excerpt || ''))) return true;
  return false;
}

function proseText(text) {
  return String(text || '')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/@[a-z-]+[^{]*\{[\s\S]*$/i, ' ')
    .replace(/\{[^{}]*\}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function looksLikeChrome(text) {
  const source = String(text || '');
  if (/this app works with javascript enabled/i.test(source) && proseText(source).length < 400) return true;
  const prose = proseText(source);
  if (prose.length >= 400) return false;
  if (/tailwindcss|@layer properties|@layer theme/i.test(source)) return true;
  const cssBlocks = (source.match(/\{[^{}]{12,}\}/g) || []).length;
  const symbols = (source.match(/[{};]/g) || []).length;
  return cssBlocks >= 6 || (source.length > 400 && symbols / source.length > 0.08);
}

function classifyPage(page, failure) {
  if (failure) {
    const reason = failure.reason || failure.code || 'fetch_failed';
    if (['http_401', 'http_403', 'http_404', 'signin_redirect', 'signin_page', 'unsafe_url', 'timeout'].includes(reason)) {
      return { status: 'unavailable', reason };
    }
    if (['too_many_redirects', 'bad_redirect', 'fetch_failed'].includes(reason)) {
      return { status: 'unavailable', reason };
    }
    if (['script_shell', 'empty_page', 'duplicate_content', 'irrelevant'].includes(reason)) {
      return { status: 'irrelevant', reason };
    }
    return { status: 'extraction_failure', reason };
  }
  if (!page) return { status: 'unavailable', reason: 'missing_page' };
  if (page.script_shell) return { status: 'irrelevant', reason: 'script_shell' };
  if (!page.text || page.text.length < 40) return { status: 'irrelevant', reason: 'empty_page' };
  if (looksLikeChrome(page.text)) return { status: 'irrelevant', reason: 'script_or_css_shell' };
  return { status: 'retrieved', reason: null };
}

function validateExtractedClaim(claim, pages, listing) {
  const errors = [];
  const page = (pages || []).find((item) => item.url === claim.source_url)
    || (pages || []).find((item) => claim.source_url && item.url && claim.source_url.startsWith(item.url));
  if (!claim.source_url) errors.push('missing_source_url');
  if (!claim.excerpt) errors.push('missing_excerpt');
  if (!page) {
    errors.push('source_not_in_retrieved_pages');
    return { ok: false, errors, page: null };
  }
  if (!excerptSupported(claim.excerpt, page.text)) {
    errors.push('excerpt_not_in_source');
  }
  if (claim.kind === 'pricing' && claim.amount != null && !amountInText(claim.amount, `${claim.excerpt} ${page.text}`)) {
    errors.push('price_not_in_source');
  }
  if (claim.kind === 'pricing' && claim.amount != null && !amountInText(claim.amount, claim.excerpt)) {
    errors.push('price_not_in_excerpt');
  }
  const unsupportedCaps = [];
  for (const capabilityId of claim.capability_ids || []) {
    if (!capabilitySupported(capabilityId, `${claim.excerpt} ${claim.text}`, listing?.slug)) {
      unsupportedCaps.push(capabilityId);
    }
  }
  if (unsupportedCaps.length) errors.push(`unsupported_capability:${unsupportedCaps.join(',')}`);
  return { ok: errors.length === 0, errors, page, unsupported_capabilities: unsupportedCaps };
}

module.exports = {
  normalize,
  excerptSupported,
  amountInText,
  capabilitySupported,
  looksLikeChrome,
  proseText,
  classifyPage,
  validateExtractedClaim,
};
