'use strict';

const assert = require('assert');
const { reconcileRecommendation } = require('../services/assessmentEngine/recommendation');
const { reviewRecommendations, applyAdvisory } = require('../services/assessmentEngine/advisoryReview');
const { recordFromPage, recordsFromPages } = require('../services/assessmentEngine/vendorIntelligence');
const { parseBingCites } = require('../services/assessmentEngine/vendorResearch');

const design = {
  opportunity_id: 'client-email-draft',
  recommended: 'configure_existing',
  paths: [{ id: 'configure_existing', reason: 'Keep Gmail.' }],
  alternatives: [],
};

const official = {
  name: 'Spark email drafts',
  url: 'https://sparkmailapp.com/help/drafts',
  evidence_status: 'fetched_page',
  suitable_for_recommendation: true,
  excerpt: 'Draft an email reply from the inbox with a template. A person sends it.',
  retrieved_at: '2026-12-18T22:00:00.000Z',
};

const blog = {
  name: '27 Accounting Client Email Templates',
  url: 'https://aiemaily.com/blog/accounting-client-email-templates',
  evidence_status: 'fetched_page',
  excerpt: 'AI Emaily drafts a reply. Client Hub is mentioned.',
};

const selected = reconcileRecommendation(design, {
  path: 'specialized_app',
  consider: ['Spark'],
  retain: ['Gmail'],
}, { pages: [official] }, ['Gmail'], { technical: 'none' });
assert.equal(selected.comparison.length, 5);
assert.deepEqual(selected.comparison.map((item) => item.id), [
  'configure_existing', 'specialized_app', 'nocode', 'mcp_agent', 'manual',
]);
assert.equal(selected.comparison.find((item) => item.id === 'mcp_agent').stance, 'not_selected');
assert.match(selected.comparison.find((item) => item.id === 'mcp_agent').reason, /no engineer/);
assert.match(selected.next_action, /Why not the other paths/);
assert.equal(/no new system is required/i.test(selected.next_action), false);

const fromBlog = reconcileRecommendation(design, {
  path: 'specialized_app',
  consider: ['AI Emaily'],
  retain: ['Gmail'],
}, { pages: [blog] }, ['Gmail'], { technical: 'none' });
assert.equal(fromBlog.new_software.length, 0);
assert.equal(fromBlog.path, 'configure_existing');

const thirdParty = reconcileRecommendation({
  opportunity_id: 'supplier-bills',
  recommended: 'configure_existing',
  paths: [{ id: 'configure_existing', reason: 'Keep QuickBooks.' }],
}, {
  path: 'configure_existing',
  consider: [],
  retain: ['QuickBooks Online'],
}, {
  pages: [{
    name: 'How to Enter a Supplier Bill in QuickBooks Online',
    url: 'https://knowledge-base.mesa.cpa/how-to-enter-a-supplier-bill-in-quickbooks-online',
    evidence_status: 'fetched_page',
    suitable_for_recommendation: true,
    excerpt: 'Enter the supplier bill in QuickBooks Online.',
  }, {
    name: 'Enter bills in QuickBooks Online',
    url: 'https://quickbooks.intuit.com/learn-support/en-us/help-article/pay-bills/enter-bills',
    evidence_status: 'fetched_page',
    suitable_for_recommendation: true,
    excerpt: 'Enter a supplier bill and review it before you save.',
  }],
}, ['QuickBooks Online'], { technical: 'none' });
assert.match(thirdParty.next_action, /Enter bills in QuickBooks Online/);
assert.equal(/mesa\.cpa/.test(thirdParty.next_action), false);

const signInOnly = reconcileRecommendation({
  opportunity_id: 'client-email-draft',
  recommended: 'configure_existing',
  paths: [{ id: 'configure_existing', reason: 'Keep Gmail.' }],
}, {
  path: 'configure_existing',
  consider: [],
  retain: ['QuickBooks Online', 'Gmail'],
}, {
  pages: [{
    name: 'https://accounts.quickbooks.com › index.html',
    url: 'https://accounts.quickbooks.com/',
    evidence_status: 'fetched_page',
    suitable_for_recommendation: true,
    excerpt: 'Sign in to QuickBooks.',
  }],
}, ['QuickBooks Online', 'Gmail'], { technical: 'none' });
assert.equal(/accounts\.quickbooks/.test(signInOnly.next_action), false);
assert.match(signInOnly.next_action, /No new product is selected/);

const sneaky = {
  ...selected,
  path: 'specialized_app',
  new_software: [{ name: 'AI Emaily', url: blog.url }],
};
const findings = reviewRecommendations({ profile: { technical: 'none' }, recommendations: [sneaky] });
assert.ok(findings.some((item) => item.action === 'withdraw_product' && item.url === blog.url && item.stage === 'research'));
applyAdvisory([sneaky], findings);
assert.equal(sneaky.path, 'configure_existing');
assert.equal(sneaky.new_software.length, 0);
assert.equal(sneaky.advisory_changed, true);

const kept = {
  opportunity_id: 'client-email-draft',
  path: 'specialized_app',
  new_software: [{ name: 'Spark', url: official.url }],
  comparison: selected.comparison,
  unresolved: [],
};
const officialFindings = reviewRecommendations({ profile: { technical: 'none' }, recommendations: [kept] });
applyAdvisory([kept], [...officialFindings, {
  opportunity_id: 'client-email-draft',
  action: 'withdraw_product',
  url: '',
  stage: 'author',
}]);
assert.equal(kept.path, 'specialized_app');
assert.equal(kept.new_software.length, 1);
applyAdvisory([kept], [{
  opportunity_id: 'client-email-draft',
  action: 'withdraw_product',
  url: official.url,
  stage: 'author',
}]);
assert.equal(kept.new_software.length, 1);

const priced = recordFromPage({
  name: 'Example pricing',
  url: 'https://example.com/pricing',
  evidence_status: 'fetched_page',
  published_price: { amount: 25, unit: 'month', quote: '$25 per month' },
  retrieved_at: '2026-12-18T22:00:00.000Z',
});
assert.equal(priced.pricing.contractual, false);
assert.equal(priced.interfaces.mcp, 'unknown');
assert.equal(priced.security, 'unknown');
assert.equal(priced.verification, 'published_on_page');
const claimed = recordsFromPages([blog]);
assert.equal(claimed[0].verification, 'vendor_claim');
assert.equal(claimed[0].pricing, null);

const cites = `
<cite>https://quickbooks.intuit.com</cite>
<cite>https://www.bing.com/search?q=1</cite>
<cite>https://quickbooks.intuit.com › login</cite>
`;
const hits = parseBingCites(cites);
assert.equal(hits[0].url, 'https://quickbooks.intuit.com');
assert.equal(hits.some((item) => /bing\.com/.test(item.url)), false);

console.log('commercial advisory ok');
