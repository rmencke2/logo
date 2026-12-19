'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { excerptSupported, validateExtractedClaim } = require('../services/intelligence/evidence');
const { sitemapLocs, llmsLinks, seedUrls } = require('../services/intelligence/discover');
const { enrichTier2 } = require('../services/intelligence/tiered');
const { buildProfile } = require('../services/intelligence/profile');
const { scoreCandidate, estimateCatalogCost } = require('../services/intelligence/prioritize');

async function main() {
  assert.equal(excerptSupported('Create a new bill for a supplier', 'Use create_bill. Create a new bill for a supplier after review.'), true);
  assert.equal(excerptSupported('invented capability', 'The page never says that.'), false);
  assert.deepEqual(sitemapLocs('<urlset><loc>https://example.com/docs/api</loc><loc>https://example.com/pricing</loc></urlset>'), [
    'https://example.com/docs/api',
    'https://example.com/pricing',
  ]);
  assert.ok(llmsLinks('See https://example.com/docs/mcp for tools').includes('https://example.com/docs/mcp'));
  const seeds = seedUrls({
    docs_url: 'https://docs.example.com/mcp',
    canonical_url: 'https://www.example.com',
    github_url: null,
  });
  assert.ok(seeds.includes('https://docs.example.com/llms.txt'));
  assert.ok(seeds.includes('https://docs.example.com/pricing'));

  const page = {
    url: 'https://docs.example.com/mcp',
    text: 'QuickBooks Online can create a new bill. Pricing starts at $30 per month on the Simple Start plan. A person should review bills before publish.',
    retrieved_at: '2026-12-19T09:00:00.000Z',
    bytes: 140,
    role: 'documentation',
  };
  const unsupported = validateExtractedClaim({
    kind: 'pricing',
    text: 'Costs $99 per month',
    excerpt: 'Pricing starts at $30 per month',
    source_url: page.url,
    amount: 99,
    capability_ids: [],
  }, [page], { slug: 'quickbooks' });
  assert.equal(unsupported.ok, false);
  assert.ok(unsupported.errors.includes('price_not_in_excerpt') || unsupported.errors.includes('price_not_in_source'));

  const invented = validateExtractedClaim({
    kind: 'capability',
    text: 'Can post payroll automatically',
    excerpt: 'Create a new bill',
    source_url: page.url,
    capability_ids: ['create_unpaid_supplier_bill'],
  }, [page], { slug: 'quickbooks' });
  assert.equal(invented.ok, true);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'intel-deep-'));
  const listing = {
    subject_type: 'mcp_server',
    slug: 'quickbooks',
    name: 'QuickBooks Online',
    vendor_name: 'Intuit',
    product_name: 'QuickBooks Online',
    official: true,
    docs_url: page.url,
    tools: [{ name: 'create_bill', description: 'Create a bill' }],
    protocol: 'mcp',
  };
  const provider = {
    name: 'fixture',
    async complete() {
      return {
        used: true,
        cost_usd: 0.01,
        input_tokens: 100,
        output_tokens: 50,
        model: 'fixture',
        json: {
          claims: [
            {
              kind: 'capability',
              text: 'QuickBooks can create a new bill.',
              excerpt: 'QuickBooks Online can create a new bill.',
              source_url: page.url,
              capability_ids: ['create_unpaid_supplier_bill'],
              scope: 'product',
            },
            {
              kind: 'pricing',
              text: 'Simple Start is $30 per month.',
              excerpt: 'Pricing starts at $30 per month on the Simple Start plan.',
              source_url: page.url,
              amount: 30,
              currency: 'USD',
              unit: 'month',
              plan: 'Simple Start',
              capability_ids: [],
            },
            {
              kind: 'capability',
              text: 'Can run payroll without evidence.',
              excerpt: 'This sentence is not on the page.',
              source_url: page.url,
              capability_ids: ['run_payroll'],
            },
          ],
          unknowns: ['Tax treatment is not stated.'],
          pricing_status: 'published_plan',
        },
      };
    },
  };

  const record = await enrichTier2(listing, {
    dir,
    persist: true,
    skipFetch: true,
    pages: [page],
    provider,
  });
  assert.equal(record.tier, 2);
  assert.ok(record.claims.some((claim) => (claim.capability_ids || []).includes('create_unpaid_supplier_bill')));
  assert.ok(record.claims.some((claim) => claim.kind === 'pricing' && claim.amount === 30 && claim.plan === 'Simple Start'));
  assert.ok(record.rejected_claims.some((claim) => /payroll/i.test(claim.text || '')));
  assert.ok(!record.claims.some((claim) => /payroll/i.test(claim.text)));
  const profile = buildProfile(record);
  assert.ok(profile.evidence_ledger.length >= 1);
  assert.ok(profile.unknown_or_unresolved.length >= 1);
  assert.ok(scoreCandidate({ assessment_relevance: 1, documentation_completeness: 0.2, missing_capability_importance: 1 }) > 0);
  assert.equal(estimateCatalogCost(0.05).length, 3);
  const { looksLikeChrome } = require('../services/intelligence/evidence');
  assert.equal(looksLikeChrome('This app works with JavaScript enabled.'), true);
  const { publishedPrices } = require('../services/intelligence/extract');
  const fragment = publishedPrices('Starts at $1/mo for a limited offer', 'https://example.com/');
  assert.equal(fragment[0].plan, 'unknown');
  const planned = publishedPrices('Simple Start $19 /mo', 'https://example.com/pricing');
  assert.equal(planned[0].plan, 'Simple Start');
  assert.equal(looksLikeChrome('Shopify Pricing /*! tailwindcss v4.1.18 | MIT License */ @layer properties{*,:before{--tw-translate-x:0}}'), true);
  assert.equal(looksLikeChrome('Shopify MCP lets merchants manage a store. '.repeat(20) + ' /*! tailwindcss */ @layer properties{*,:before{--tw-translate-x:0}}'), false);
  console.log('intelligence deep ok');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
