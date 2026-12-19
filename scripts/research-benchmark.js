'use strict';

const fs = require('fs');
const path = require('path');
const { searchPublicWeb, fetchPublicPage, publishedPrice } = require('../services/assessmentEngine/vendorResearch');
const cache = require('../services/assessmentEngine/researchCache');

const CASES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'research-benchmark.json'), 'utf8'));
const OUT = path.join(__dirname, '..', 'docs', 'assessments', 'internal-qa', 'research-benchmark.json');
const DIRECTORY_HOSTS = new Set(['zapier.com', 'n8n.io', 'corpusiq.com']);

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

async function runCase(item) {
  const searches = [];
  const pages = [];
  const seen = new Set();
  for (const query of item.queries) {
    const searched = await searchPublicWeb(query);
    const kept = [];
    const filtered = [];
    for (const hit of searched.hits) {
      const host = hostOf(hit.url);
      if (/youtube|youtu\.be|accounts\.intuit\.com/.test(host)) {
        filtered.push({ url: hit.url, failure: 'url_rejected' });
        continue;
      }
      kept.push(hit);
    }
    searches.push({
      query,
      provider: searched.provider,
      failure: searched.failure,
      diagnostics: searched.diagnostics,
      result_count: searched.hits.length,
      filtered,
    });
    let stored = false;
    for (const hit of kept.slice(0, 3)) {
      if (seen.has(hit.url) || pages.length >= 2 || stored) continue;
      seen.add(hit.url);
      try {
        const page = await fetchPublicPage(hit.url);
        const price = page.price || publishedPrice(page.text);
        const useful = page.evidence_status === 'fetched_page';
        pages.push({
          query,
          name: hit.title,
          url: page.url,
          host: hostOf(page.url),
          outside_directory: !DIRECTORY_HOSTS.has(hostOf(page.url)),
          evidence_status: page.evidence_status,
          published_price: price,
          suitable_for_recommendation: page.evidence_status === 'fetched_page',
          compatibility: 'documented_on_page',
          execution_tested: false,
          excerpt: page.text.slice(0, 320),
        });
        if (useful) {
          stored = true;
          cache.store({
            url: page.url,
            name: hit.title,
            evidence_status: page.evidence_status,
            published_price: price,
            excerpt: page.text.slice(0, 700),
            retrieved_at: new Date().toISOString(),
            query,
          });
        }
      } catch (error) {
        searches[searches.length - 1].fetches = searches[searches.length - 1].fetches || [];
        searches[searches.length - 1].fetches.push({ url: hit.url, failure: 'retrieval_failed', reason: error.message });
      }
    }
  }
  const hosts = pages.map((page) => page.host);
  const references = (item.reference_hosts || []).map((host) => ({
    host,
    discovered: searches.some((search) => (search.diagnostics || []).some(() => true) && JSON.stringify(search).includes(host))
      || hosts.some((found) => found === host || found.endsWith(`.${host}`))
      || searches.some((search) => JSON.stringify(search.diagnostics).includes(host) || (search.result_count && JSON.stringify(searches).includes(host))),
  }));
  const discoveredReferences = (item.reference_hosts || []).filter((host) => {
    const blob = JSON.stringify({ searches, pages });
    return blob.includes(host);
  });
  return {
    id: item.id,
    industry: item.industry,
    problem: item.problem,
    searches,
    pages,
    reference_hosts_found: discoveredReferences,
    references,
    official_page: pages.some((page) => page.evidence_status === 'fetched_page'),
    published_price: pages.some((page) => page.published_price),
    outside_directory: pages.some((page) => page.outside_directory && page.evidence_status === 'fetched_page'),
  };
}

async function main() {
  const started = Date.now();
  const cases = [];
  for (const item of CASES.cases) cases.push(await runCase(item));
  const summary = {
    generated_at: new Date().toISOString(),
    elapsed_ms: Date.now() - started,
    cases: cases.length,
    official_pages: cases.filter((item) => item.official_page).length,
    priced_pages: cases.filter((item) => item.published_price).length,
    outside_directory: cases.filter((item) => item.outside_directory).length,
    provider_unavailable: cases.filter((item) => item.searches.every((search) => search.failure === 'provider_unavailable')).length,
    reference_hosts_found: [...new Set(cases.flatMap((item) => item.reference_hosts_found))],
  };
  const report = { summary, cases };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(summary, null, 2));
  if (summary.official_pages < 1) {
    console.error('Research benchmark retrieved no official page.');
    process.exit(1);
  }
  if (summary.provider_unavailable === summary.cases) {
    console.error('Every benchmark search was provider_unavailable.');
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
