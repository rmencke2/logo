'use strict';

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

function sourceClass(page) {
  const url = String(page?.url || '');
  return {
    pricing: /\/pricing(?:\/|$|\?)/i.test(url),
    roundup: /\/(blog|templates|magazine)\//i.test(url) || (/\/(resources|articles)\//i.test(url) && !/^https:\/\/(help|support)\./i.test(url)),
    official: page?.evidence_status === 'fetched_page' && !(/\/(blog|templates|magazine)\//i.test(url) || (/\/(resources|articles)\//i.test(url) && !/^https:\/\/(help|support)\./i.test(url))),
  };
}

function recordFromPage(page) {
  const kind = sourceClass(page);
  const price = page?.published_price || null;
  let verification = 'unknown';
  if (kind.roundup) verification = 'vendor_claim';
  else if (kind.official && price) verification = 'published_on_page';
  else if (kind.official) verification = 'fetched_page';
  return {
    vendor: hostOf(page?.url),
    product: page?.name || null,
    category: null,
    use_cases: [],
    segment: 'unknown',
    urls: { page: page?.url || null, documentation: kind.official && !kind.pricing ? page?.url || null : null },
    pricing: price ? {
      amount: price.amount,
      unit: price.unit,
      currency: 'USD',
      geography: 'unspecified',
      billing: price.unit || 'unknown',
      commitment: 'unknown',
      contractual: false,
      quote: price.quote || null,
    } : null,
    limits: 'unknown',
    seats: 'unknown',
    integration: 'unknown',
    interfaces: { native: 'unknown', api: 'unknown', mcp: 'unknown', webmcp: 'unknown' },
    expertise: 'unknown',
    security: 'unknown',
    limitations: [],
    applicability: 'unknown',
    verification,
    sources: [{
      url: page?.url || null,
      retrieved_at: page?.retrieved_at || null,
      evidence_status: page?.evidence_status || 'unknown',
    }],
  };
}

function recordsFromPages(pages) {
  return (pages || []).filter((page) => page && page.url).map(recordFromPage);
}

module.exports = { hostOf, sourceClass, recordFromPage, recordsFromPages };
