'use strict';

const assert = require('assert');
const {
  investigateOpportunity,
  parseSearchHits,
  pageLinks,
  responseShape,
  failureFor,
  questionsFor,
} = require('../services/assessmentEngine/vendorResearch');

const blocked = '<html><title>anomaly-modal</title><body>no links</body></html>';
assert.equal(responseShape(202, blocked, []), 'blocked_page');
assert.equal(failureFor(202, 'blocked_page', []), 'provider_unavailable');

const linked = '<a class="result__a" href="https://html.duckduckgo.com/l/?uddg=https%3A%2F%2Fdext.com%2Fpricing">Dext pricing</a>';
const hits = parseSearchHits(linked);
assert.equal(hits.length, 1);
assert.equal(hits[0].url, 'https://dext.com/pricing');
assert.equal(responseShape(200, linked, hits), 'result_links');
assert.equal(failureFor(200, 'empty', []), 'no_results');

const profile = {
  stack: [{ name: 'QuickBooks Online', slug: 'quickbooks' }],
  workflows: [{ id: 'supplier-bills', statement: 'Staff retype supplier invoices and receipts.' }],
};
const questions = questionsFor({
  id: 'supplier-bills',
  title: 'Capture supplier invoices',
  problem: 'Receipts are retyped into the ledger.',
}, profile);
assert.ok(questions.some((question) => question.startsWith('QuickBooks')));
assert.ok(questions.some((question) => /pricing/.test(question)));
assert.equal(questions.some((question) => /Dext|AutoEntry/.test(question)), false);

const links = pageLinks('<a href="/pricing">Pricing</a><a href="https://other.example/docs">Other docs</a><a href="/about">About</a>', 'https://quickbooks.intuit.com/');
assert.ok(links.some((item) => item.url === 'https://quickbooks.intuit.com/pricing'));
assert.ok(links.some((item) => item.url === 'https://other.example/docs'));
assert.equal(links.some((item) => /\/about$/.test(item.url)), false);

async function main() {
  const unavailable = await investigateOpportunity({ id: 'supplier-bills', title: 'Capture supplier invoices' }, profile, {
    questions: ['receipt capture'],
    search: async () => ({
      hits: [],
      diagnostics: [{
        stage: 'search',
        query: 'receipt capture',
        provider: 'duckduckgo_html',
        request_status: 202,
        response_shape: 'blocked_page',
        result_count: 0,
        failure: 'provider_unavailable',
        reason: 'duckduckgo_html returned 202 with 0 parsed links (blocked_page).',
      }],
    }),
    fetchPage: async () => { throw new Error('should not fetch'); },
  });
  assert.equal(unavailable.pages.length, 0);
  assert.equal(unavailable.outcomes[0].failure, 'provider_unavailable');
  assert.equal(unavailable.rejected[0].failure, 'provider_unavailable');

  const empty = await investigateOpportunity({ id: 'supplier-bills', title: 'Capture supplier invoices' }, profile, {
    questions: ['receipt capture'],
    search: async () => [],
    fetchPage: async () => { throw new Error('should not fetch'); },
  });
  assert.equal(empty.outcomes[0].failure, 'no_results');

  const filtered = await investigateOpportunity({ id: 'supplier-bills', title: 'Capture supplier invoices' }, profile, {
    questions: ['receipt capture'],
    search: async () => [{ url: 'https://www.youtube.com/watch?v=abc', title: 'A video' }],
    fetchPage: async () => { throw new Error('should not fetch'); },
  });
  assert.equal(filtered.outcomes.some((item) => item.failure === 'url_rejected'), true);
  assert.equal(filtered.pages.length, 0);

  const retrieved = await investigateOpportunity({ id: 'supplier-bills', title: 'Capture supplier invoices' }, profile, {
    questions: ['QuickBooks receipt capture'],
    search: async () => [{ url: 'https://vendor.example/pricing', title: 'Northwind Capture pricing' }],
    fetchPage: async (url) => ({
      url,
      text: `${'Receipt capture for QuickBooks. '.repeat(30)} Plans start at $29 per month.`,
      price: { amount: 29, unit: 'month', status: 'published_on_page', contractual: false },
      evidence_status: 'fetched_page',
      links: [],
    }),
  });
  assert.equal(retrieved.pages[0].suitable_for_recommendation, true);
  assert.equal(retrieved.pages[0].published_price.amount, 29);
  assert.equal(retrieved.pages[0].execution_tested, false);
  assert.equal(retrieved.pages[0].compatibility, 'documented_on_page');
  assert.equal(JSON.stringify(retrieved).includes('Dext'), false);

  const broken = await investigateOpportunity({ id: 'supplier-bills', title: 'Capture supplier invoices' }, profile, {
    questions: ['receipt capture'],
    search: async () => [{ url: 'https://vendor.example/missing', title: 'Missing' }],
    fetchPage: async () => { throw new Error('Page returned 404'); },
  });
  assert.equal(broken.outcomes.some((item) => item.failure === 'retrieval_failed'), true);

  const home = await investigateOpportunity({ id: 'supplier-bills', title: 'Capture supplier invoices' }, profile, {
    questions: ['receipt capture'],
    search: async () => [{ url: 'https://vendor.example/', title: 'Home' }],
    fetchPage: async (url) => ({ url, text: 'Welcome', price: null, evidence_status: 'homepage_only', links: [] }),
  });
  assert.equal(home.pages[0].suitable_for_recommendation, false);
  assert.equal(home.outcomes.some((item) => item.failure === 'evidence_absent'), true);

  console.log('research diagnostics ok');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
