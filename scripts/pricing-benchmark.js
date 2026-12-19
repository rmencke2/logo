'use strict';

const fs = require('fs');
const path = require('path');
const { fetchPublicPage, searchPublicWeb, publishedPrice, publishedPrices } = require('../services/assessmentEngine/vendorResearch');
const { diagnosePricingText, isPricingUrl } = require('../services/assessmentEngine/pricingResearch');

const FIXTURES = [
  { id: 'quickbooks', url: 'https://quickbooks.intuit.com/pricing/', query: 'QuickBooks Online official pricing' },
  { id: 'dext', url: 'https://dext.com/us/business/pricing', query: 'Dext official pricing' },
  { id: 'autoentry', url: 'https://www.autoentry.com/pricing', query: 'AutoEntry official pricing' },
];

async function direct(item) {
  const started = Date.now();
  try {
    const page = await fetchPublicPage(item.url);
    const prices = page.prices || publishedPrices(page.text);
    const diagnosis = diagnosePricingText(page.text, { price: page.price || publishedPrice(page.text), prices, pricingUrlFound: true });
    return {
      id: item.id,
      url: page.url,
      elapsed_ms: Date.now() - started,
      evidence_status: page.evidence_status,
      text_chars: (page.text || '').length,
      diagnosis,
    };
  } catch (error) {
    return {
      id: item.id,
      url: item.url,
      elapsed_ms: Date.now() - started,
      diagnosis: diagnosePricingText('', { fetchFailed: true, pricingUrlFound: true }),
      error: error.message,
    };
  }
}

async function discovered(item) {
  const started = Date.now();
  try {
    const searched = await searchPublicWeb(item.query);
    const hit = (searched.hits || []).find((entry) => isPricingUrl(entry.url));
    return {
      id: item.id,
      query: item.query,
      elapsed_ms: Date.now() - started,
      provider: searched.provider,
      failure: hit ? null : (searched.failure || 'pricing_page_not_discovered'),
      hits: (searched.hits || []).slice(0, 5).map((entry) => entry.url),
      pricing_url: hit ? hit.url : null,
      diagnostics: searched.diagnostics || [],
    };
  } catch (error) {
    return { id: item.id, query: item.query, elapsed_ms: Date.now() - started, failure: 'pricing_inaccessible', error: error.message };
  }
}

async function main() {
  const directResults = [];
  for (const item of FIXTURES) directResults.push(await direct(item));
  const searchResults = [];
  for (const item of FIXTURES) searchResults.push(await discovered(item));
  const body = {
    generated_at: new Date().toISOString(),
    note: 'Direct fetches are the documented official pricing pages. Search results are independent discovery. Prices are parsed from retrieved text and are not copied from the golden assessment.',
    direct: directResults,
    search: searchResults,
  };
  const out = path.join(__dirname, '..', 'docs', 'assessments', 'internal-qa', 'pricing-benchmark.json');
  fs.writeFileSync(out, `${JSON.stringify(body, null, 2)}\n`);
  console.log(JSON.stringify({
    direct: directResults.map((item) => ({ id: item.id, status: item.diagnosis.status, failure: item.diagnosis.failure, amount: item.diagnosis.price && item.diagnosis.price.amount, elapsed_ms: item.elapsed_ms })),
    search: searchResults.map((item) => ({ id: item.id, failure: item.failure, pricing_url: item.pricing_url, elapsed_ms: item.elapsed_ms })),
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
