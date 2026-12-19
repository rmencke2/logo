'use strict';

function loadResearchFixture(fixture) {
  if (!fixture || fixture.kind !== 'seeded_research_fixture') {
    const error = new Error('Research fixture is missing or has the wrong kind.');
    error.code = 'invalid_fixture';
    throw error;
  }
  if (fixture.not_production_intelligence !== true) {
    const error = new Error('Research fixture must be marked as seeded test data.');
    error.code = 'invalid_fixture';
    throw error;
  }
  if (fixture.preferred_product) {
    const error = new Error('Research fixture must not name a preferred product.');
    error.code = 'invalid_fixture';
    throw error;
  }
  if (!Array.isArray(fixture.bundles) || fixture.bundles.length === 0) {
    const error = new Error('Research fixture has no opportunity bundles.');
    error.code = 'invalid_fixture';
    throw error;
  }
  for (const bundle of fixture.bundles) {
    if (!bundle.opportunity_id) {
      const error = new Error('Research fixture bundle is missing an opportunity id.');
      error.code = 'invalid_fixture';
      throw error;
    }
    for (const page of bundle.pages || []) {
      if (!/^https:\/\//i.test(page.url || '') || !page.retrieved_at || !page.excerpt) {
        const error = new Error(`Research fixture page is missing a source URL, retrieval time, or excerpt: ${page.url || 'no url'}`);
        error.code = 'invalid_fixture';
        throw error;
      }
      if (page.execution_tested === true) {
        const error = new Error('Research fixture must not claim a functional execution test.');
        error.code = 'invalid_fixture';
        throw error;
      }
    }
  }
  return fixture.bundles.map((bundle) => ({
    opportunity_id: bundle.opportunity_id,
    questions: bundle.questions || [],
    pages: bundle.pages || [],
    pricing: bundle.pricing || [],
    rejected: bundle.rejected || [],
    outcomes: bundle.outcomes || [],
    research_quality: bundle.research_quality || null,
    note: bundle.note || 'Seeded research fixture. Not production intelligence.',
  }));
}

module.exports = { loadResearchFixture };
