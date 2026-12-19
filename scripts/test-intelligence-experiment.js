'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadResearchFixture } = require('../services/assessmentEngine/researchFixture');
const { runPremiumAssessment } = require('../services/assessmentEngine/premium');
const { harbor } = require('../services/assessmentEngine/fixtures');

const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'assessment', 'fixtures', 'harbor-verified-research.json'), 'utf8'));

const bundles = loadResearchFixture(fixture);
assert.equal(fixture.preferred_product, null);
assert.equal(fixture.not_production_intelligence, true);
assert.ok(bundles.some((bundle) => bundle.opportunity_id === 'supplier-bills' && bundle.pages.length > 0));
assert.ok(bundles.flatMap((bundle) => bundle.pages).every((page) => page.url.startsWith('https://') && page.excerpt && page.retrieved_at));
assert.ok(bundles.flatMap((bundle) => bundle.pages).every((page) => page.execution_tested !== true));
assert.equal(bundles.flatMap((bundle) => bundle.pages).some((page) => /dictionary\.cambridge|accounts\.intuit|accounts\.quickbooks/i.test(page.url)), false);
assert.ok((fixture.quickbooks_online.attempts || []).every((attempt) => attempt.capability_text_present !== true));
assert.ok(fixture.unresolved.some((item) => /QuickBooks Online/.test(item)));

assert.throws(() => loadResearchFixture({ ...fixture, preferred_product: 'Dext' }), /preferred product/);
assert.throws(() => loadResearchFixture({
  ...fixture,
  bundles: [{ opportunity_id: 'supplier-bills', pages: [{ excerpt: 'bill', retrieved_at: '2026-12-19T00:00:00Z' }] }],
}), /source URL/);

async function main() {
  let searches = 0;
  const provider = {
    name: 'fixture-test',
    async complete() {
      throw new Error('model should not be required to validate fixture injection');
    },
  };
  const blocked = await runPremiumAssessment(harbor, {
    provider: { name: 'deterministic' },
    researchFixture: fixture,
    vendorSearch: async () => { searches += 1; return []; },
  });
  assert.equal(blocked.report.generation_state, 'degraded');
  assert.equal(searches, 0);

  const invalid = await runPremiumAssessment(harbor, {
    provider,
    researchFixture: { ...fixture, preferred_product: 'AutoEntry' },
  });
  assert.equal(invalid.error.code, 'invalid_fixture');
  assert.equal(invalid.report.generation_state, 'degraded');
  console.log('intelligence experiment fixture ok');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
