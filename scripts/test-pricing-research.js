'use strict';

const assert = require('assert');
const { diagnosePricingText } = require('../services/assessmentEngine/pricingResearch');
const { publishedPrice } = require('../services/assessmentEngine/vendorResearch');

function priced(text) {
  return diagnosePricingText(text, { price: publishedPrice(text), pricingUrlFound: true });
}

const quickbooks = priced('Simple Start $38 per month. Essentials $85 per month. Plus $140 per month. Advanced $340 per month. Promotions excluded.');
assert.equal(quickbooks.status, 'published_price');
assert.equal(quickbooks.price.amount, 38);
assert.equal(quickbooks.price.unit, 'month');

const dext = priced('Business offer $25.21/month equivalent, $302.50 billed annually, 250 documents a month.');
assert.equal(dext.status, 'published_price');
assert.equal(dext.price.amount, 25.21);
assert.equal(dext.price.unit, 'month');

const autoentry = priced('US Gold tier published at $46/month for 200 credits.');
assert.equal(autoentry.status, 'published_price');
assert.equal(autoentry.price.amount, 46);

const quote = diagnosePricingText('Accounting firm plans require you to contact sales for a quote.', { pricingUrlFound: true });
assert.equal(quote.failure, 'sales_quote');

const bare = diagnosePricingText('Plans start at $7/ for a seat.', { price: publishedPrice('Plans start at $7/ for a seat.'), pricingUrlFound: true });
assert.equal(bare.failure, 'unit_unavailable');

const dynamic = diagnosePricingText('Enable JavaScript. Loading pricing.', { pricingUrlFound: true });
assert.equal(dynamic.failure, 'dynamic_render');

const missing = diagnosePricingText('Product overview with no amount.', { pricingUrlFound: false });
assert.equal(missing.failure, 'pricing_page_not_discovered');

const inaccessible = diagnosePricingText('', { fetchFailed: true, pricingUrlFound: true });
assert.equal(inaccessible.failure, 'pricing_inaccessible');

const plan = diagnosePricingText('Bill destination is not available on Simple Start. Check the plan required for this customer.', { pricingUrlFound: true });
assert.equal(plan.failure, 'plan_not_applicable');

const extracted = diagnosePricingText(`${'A long product page with no amount and no plan language. '.repeat(20)}`, { pricingUrlFound: true });
assert.equal(extracted.failure, 'extraction_failed');

assert.notEqual(quote.failure, dynamic.failure);
assert.notEqual(missing.failure, inaccessible.failure);
assert.notEqual(bare.failure, extracted.failure);

console.log('pricing research ok');
