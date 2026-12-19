'use strict';

/**
 * Builds a documentation reference set from retrieved Phase 5B pages.
 * This is an author-built reference, not an independent review.
 */
const fs = require('fs');
const path = require('path');
const { SAMPLE } = require('./select-deep-pilot');
const { capabilitiesInText } = require('../services/intelligence/capabilities');

function main() {
  const deepDir = path.join(__dirname, '..', 'data', 'intelligence', 'deep');
  const references = [];
  for (const item of SAMPLE) {
    const file = path.join(deepDir, `${item.slug}.json`);
    if (!fs.existsSync(file)) continue;
    const record = JSON.parse(fs.readFileSync(file, 'utf8'));
    const pages = record.pages || [];
    const expected = [];
    for (const page of pages) {
      for (const capability of capabilitiesInText(page.text || '')) {
        expected.push({
          capability_id: capability,
          source_url: page.url,
          evidence: 'phrase_present_on_retrieved_page',
        });
      }
    }
    const documented = (record.claims || []).filter((claim) => claim.verification_status === 'documentation_supported');
    references.push({
      slug: item.slug,
      pages: pages.map((page) => page.url),
      expected_capabilities: expected,
      extracted_documented_claims: documented.length,
      extracted_capability_ids: [...new Set(documented.flatMap((claim) => claim.capability_ids || []))],
      missing_expected: expected
        .map((row) => row.capability_id)
        .filter((id, index, all) => all.indexOf(id) === index)
        .filter((id) => !documented.some((claim) => (claim.capability_ids || []).includes(id))),
    });
  }
  const out = {
    generated_at: new Date().toISOString(),
    independent: false,
    note: 'Author-built reference from retrieved pages. Independent review is recorded separately.',
    products: references,
  };
  fs.writeFileSync(path.join(deepDir, 'reference-set.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ products: references.length, missing: references.map((row) => ({ slug: row.slug, missing: row.missing_expected })) }, null, 2));
}

main();
