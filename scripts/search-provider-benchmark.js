'use strict';

const fs = require('fs');
const path = require('path');
const { searchPublicWeb } = require('../services/assessmentEngine/vendorResearch');

const queries = [
  'QuickBooks Online official pricing',
  'Dext Prepare official pricing',
  'bookkeeping document capture software',
];

async function main() {
  const started = Date.now();
  const results = [];
  for (const query of queries) {
    const at = Date.now();
    const found = await searchPublicWeb(query);
    results.push({
      query,
      provider: found.provider,
      failure: found.failure,
      elapsed_ms: Date.now() - at,
      hits: (found.hits || []).map((hit) => ({ url: hit.url, title: hit.title })),
      diagnostics: found.diagnostics || [],
    });
  }
  const out = {
    ran_at: new Date().toISOString(),
    elapsed_ms: Date.now() - started,
    note: 'Search hits are not product recommendations. A hit still has to be fetched from an official page before it can be selected.',
    results,
  };
  const file = path.join(__dirname, '..', 'docs', 'assessments', 'internal-qa', 'search-provider-benchmark.json');
  fs.writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
  console.log(JSON.stringify({
    file,
    elapsed_ms: out.elapsed_ms,
    queries: results.map((item) => ({
      query: item.query,
      provider: item.provider,
      failure: item.failure,
      hits: item.hits.length,
      elapsed_ms: item.elapsed_ms,
    })),
  }, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
