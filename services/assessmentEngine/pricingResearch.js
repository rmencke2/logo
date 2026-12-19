'use strict';

function isPricingUrl(url) {
  return /\/pricing(?:\/|$|\?)/i.test(String(url || ''));
}

function diagnosePricingText(text, meta = {}) {
  const body = String(text || '');
  const price = meta.price || null;
  if (meta.fetchFailed) return { status: 'inaccessible', failure: 'pricing_inaccessible', price: null };
  if (price && price.unit && price.unit !== 'unspecified') {
    return { status: 'published_price', failure: null, price, prices: meta.prices || [price] };
  }
  if (/contact sales|request a (?:quote|demo)|talk to sales|custom pricing/i.test(body) && !price) {
    return { status: 'sales_quote', failure: 'sales_quote', price: null };
  }
  if (price && (!price.unit || price.unit === 'unspecified')) return { status: 'unit_unavailable', failure: 'unit_unavailable', price };
  if (/\$\s?\d/.test(body)) return { status: 'unit_unavailable', failure: 'unit_unavailable', price: null };
  if (body.length < 280 && /enable javascript|__NEXT_DATA__|loading pricing/i.test(body)) {
    return { status: 'dynamic_render', failure: 'dynamic_render', price: null };
  }
  if (meta.pricingUrlFound === false) return { status: 'not_discovered', failure: 'pricing_page_not_discovered', price: null };
  if (/simple start|plan required|not available on/i.test(body)) return { status: 'plan_not_applicable', failure: 'plan_not_applicable', price: null };
  return { status: 'extraction_failed', failure: 'extraction_failed', price: null };
}

function pricingQuestion(host) {
  return `${host} official pricing`.slice(0, 120);
}

module.exports = { isPricingUrl, diagnosePricingText, pricingQuestion };
