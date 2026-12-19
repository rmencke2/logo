'use strict';

const assert = require('assert');
const { reconcileRecommendation } = require('../services/assessmentEngine/recommendation');
const { renderHtml } = require('../services/assessmentEngine/html');

const design = {
  opportunity_id: 'client-email-draft',
  recommended: 'configure_existing',
  paths: [{ id: 'configure_existing', reason: 'No new system is required.' }],
  alternatives: [],
};

const pricingOnly = {
  name: 'Spark pricing',
  url: 'https://sparkmailapp.com/pricing',
  evidence_status: 'fetched_page',
  suitable_for_recommendation: true,
  excerpt: 'Spark is $5 per month.',
};

const pricingRecord = reconcileRecommendation(design, {
  path: 'specialized_app',
  consider: ['Spark'],
  retain: ['Gmail'],
}, { pages: [pricingOnly] }, ['Gmail']);
assert.equal(pricingRecord.path, 'configure_existing');
const stale = reconcileRecommendation({
  ...design,
  recommended: 'specialized_app',
}, null, { pages: [pricingOnly] }, ['Gmail']);
assert.equal(stale.path, 'configure_existing');
assert.equal(stale.new_software.length, 0);
assert.ok(/current-software path stands/.test(stale.unresolved.join(' ')));
assert.equal(pricingRecord.new_software.length, 0);
assert.ok(/pricing page/.test(pricingRecord.unresolved.join(' ')));
assert.equal(/Spark/.test(pricingRecord.next_action), false);

const helpArticle = {
  name: 'Upload invoices to AutoEntry',
  url: 'https://help.autoentry.com/en/articles/1312931-upload-invoices-to-autoentry',
  evidence_status: 'fetched_page',
  suitable_for_recommendation: true,
  excerpt: 'Forward the invoice or receipt as an attachment. Review the bill before publishing.',
};
const helpRecord = reconcileRecommendation({
  opportunity_id: 'supplier-bills',
  recommended: 'specialized_app',
  paths: [],
  alternatives: [],
}, {
  path: 'specialized_app',
  consider: ['AutoEntry'],
  retain: ['QuickBooks Online'],
}, { pages: [helpArticle] }, ['QuickBooks Online']);
assert.equal(helpRecord.new_software.some((item) => item.name === 'AutoEntry'), true);

const blogArticle = {
  ...helpArticle,
  name: 'AutoEntry bill roundup',
  url: 'https://example.com/articles/autoentry-bills',
};
const blogRecord = reconcileRecommendation({
  opportunity_id: 'supplier-bills',
  recommended: 'specialized_app',
  paths: [],
  alternatives: [],
}, {
  path: 'specialized_app',
  consider: ['AutoEntry'],
  retain: ['QuickBooks Online'],
}, { pages: [blogArticle] }, ['QuickBooks Online']);
assert.equal(blogRecord.new_software.length, 0);

const capability = {
  name: 'Spark email drafts',
  url: 'https://sparkmailapp.com/help/drafts',
  evidence_status: 'fetched_page',
  suitable_for_recommendation: true,
  excerpt: 'Draft an email reply from the inbox with a template. A person sends it.',
};

const blog = {
  name: '27 Accounting Client Email Templates',
  url: 'https://aiemaily.com/blog/accounting-client-email-templates',
  evidence_status: 'fetched_page',
  suitable_for_recommendation: true,
  excerpt: 'AI Emaily reads your inbox and drafts a reply. Client Hub is mentioned in a roundup.',
};
const fromBlog = reconcileRecommendation(design, {
  path: 'specialized_app',
  consider: ['AI Emaily', 'Client Hub'],
  retain: ['Gmail'],
}, { pages: [blog] }, ['Gmail']);
assert.equal(fromBlog.path, 'configure_existing');
assert.equal(fromBlog.new_software.length, 0);

const selected = reconcileRecommendation(design, {
  path: 'specialized_app',
  consider: ['Spark'],
  retain: ['Gmail'],
}, { pages: [capability, pricingOnly] }, ['Gmail']);
assert.equal(selected.path, 'specialized_app');
assert.equal(selected.new_software[0].name, 'Spark');
assert.ok(selected.next_action.includes('Spark'));

function cardReport(record) {
  return {
    company_name: 'Harbor Ledger',
    generation_state: record ? 'rejected' : 'failed_validation',
    opportunities: [{ id: 'client-email-draft', title: 'Client email', kind: 'draft', complexity: 'medium' }],
    designs: [{ ...design, canonical: record }],
    research: [],
    finance: [],
    plans: [],
    workflows: [],
    run: { live_validation: true, outcome: 'failed_validation' },
  };
}

const pricingHtml = renderHtml(cardReport(pricingRecord));
assert.ok(pricingHtml.includes(pricingRecord.next_action));
assert.equal(pricingHtml.includes('No new system is required'), false);
assert.equal(pricingHtml.includes('Spark'), false);

const missing = renderHtml(cardReport(null));
assert.ok(missing.includes('A recommendation was not completed for this opportunity.'));
assert.ok(missing.includes('Not a customer deliverable.'));

const selectedHtml = renderHtml(cardReport(selected));
assert.ok(selectedHtml.includes(selected.next_action));
assert.equal(selectedHtml.includes('No new system is required'), false);

const orderDesign = {
  opportunity_id: 'order-status',
  recommended: 'configure_existing',
  paths: [{ id: 'configure_existing', reason: 'No new system is required.' }],
  alternatives: [],
};
const legalPage = {
  name: 'Issue with an order - Shopify',
  url: 'https://www.shopify.com/legal/tools/report-an-issue/order-issue',
  evidence_status: 'fetched_page',
  suitable_for_recommendation: true,
  excerpt: 'Report an issue with an order. This page is a legal reporting form.',
};
const legalRecord = reconcileRecommendation(orderDesign, {
  path: 'configure_existing',
  retain: ['Shopify'],
}, { pages: [legalPage] }, ['Shopify'], { technical: 'ops' });
assert.equal(/Issue with an order/.test(legalRecord.next_action), false);

const agentRecord = reconcileRecommendation({
  opportunity_id: 'sales-notes',
  recommended: 'mcp_agent',
  paths: [],
  alternatives: [],
}, { path: 'mcp_agent', retain: ['HubSpot'] }, { pages: [] }, ['HubSpot'], { technical: 'engineering' });
assert.equal(agentRecord.path, 'configure_existing');
assert.equal(/no engineer/.test(agentRecord.next_action), false);
assert.equal(/do not start with an agent connection/.test(agentRecord.next_action), false);
assert.match(agentRecord.next_action, /configure the current software/);

const unrelated = reconcileRecommendation({
  opportunity_id: 'supplier-bills',
  recommended: 'configure_existing',
  paths: [],
  alternatives: [],
}, { path: 'configure_existing', retain: ['QuickBooks Online'] }, {
  pages: [{
    name: 'WinRAR',
    url: 'https://www.win-rar.com/',
    evidence_status: 'fetched_page',
    suitable_for_recommendation: true,
    excerpt: 'WinRAR is a file archiver. It can extract invoice archives.',
  }],
}, ['QuickBooks Online']);
assert.equal(unrelated.verified_capabilities.length, 0);

console.log('recommendation consistency ok');
