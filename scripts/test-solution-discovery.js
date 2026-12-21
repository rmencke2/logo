'use strict';

const assert = require('node:assert/strict');
const { discoverSolutions, nextFallbackPages, failureClass } = require('../services/playbook/solutionDiscovery');
const { commercialAcceptance } = require('../services/blueprint/commercialAcceptance');

const blocked = {
  url: 'https://help.shipstation.com/hc/en-us/articles/360026157731-Track-Shipments',
  refresh_failed: 'http_403',
};
assert.equal(failureClass(blocked), 'unavailable_page');
assert.equal(failureClass({ url: 'https://support.google.com/mail/answer/13397634', refresh_failed: 'http_404' }), 'missing_documentation');

const pages = [
  blocked,
  {
    url: 'https://support.google.com/mail/answer/13397634?hl=en',
    product: 'Gmail Help me write',
    strategy: 'existing_ai_tool',
    text: 'Help me write can draft an email. Drafts are saved automatically. A person clicks Send.',
  },
  {
    url: 'https://docs.shipstation.com/openapi/shipments/list_shipments',
    product: 'ShipStation API',
    strategy: 'supported_api',
    text: 'List shipments returns tracking status such as in transit or delivered. This is developer documentation.',
  },
];
const discovery = discoverSolutions({ opportunityId: 'shipment-status', pages, failures: [{ url: blocked.url, reason: 'http_403' }] });
assert.equal(discovery.preferred_product_blocked, true);
assert.equal(discovery.discovery_continues_after_blocked_page, true);
assert.equal(discovery.ai_solution_documented, true);
assert.equal(discovery.purchase_authorized, false);
assert.equal(discovery.strategies.find((item) => item.id === 'existing_ai_tool').ai_evidence_count, 1);
assert.equal(discovery.strategies.every((item) => item.recommended_as_verified === false), true);

const order = discoverSolutions({
  opportunityId: 'order-status',
  pages: [{
    url: 'https://help.shopify.com/en/manual/shopify-admin/productivity-tools/sidekick',
    product: 'Shopify Sidekick',
    strategy: 'existing_ai_tool',
    text: 'Sidekick can look up an order. It does not send the customer email. A person reviews the draft.',
  }],
});
assert.equal(order.capabilities.find((item) => item.id === 'prepare_ai_response').status, 'documentation_retrieved');
assert.equal(order.capabilities.find((item) => item.id === 'prepare_ai_response').account_proof, false);

const fallback = nextFallbackPages('shipment-status', [blocked]);
assert.ok(fallback.some((page) => /docs\.shipstation\.com/.test(page.url)));
assert.equal(nextFallbackPages('supplier-bills', []).length, 0);

const acceptance = commercialAcceptance({ numeric_score: 88, floors_passed: true });
assert.equal(acceptance.numeric_gate_passed, true);
assert.equal(acceptance.commercial_ready, false);
assert.equal(acceptance.willingness_to_pay_validated, false);
assert.equal(acceptance.price_usd, 49);

console.log('solution discovery tests ok');
