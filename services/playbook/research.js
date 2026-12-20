'use strict';

const fs = require('fs');
const path = require('path');
const { fetchDocumentation } = require('../intelligence/fetch');

const ROOT = path.join(__dirname, '..', '..');
const MAX_PAGES = 20;
const MAX_FOLLOW = 8;

function readJson(file) {
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function storedPages(profile, opportunityId) {
  const pages = [];
  const unresolved = [];
  if (profile.id === 'harbor-ledger') {
    const enrichment = readJson(path.join(ROOT, 'docs/assessment/phase-6r-harbor-enrichment.json'));
    for (const page of enrichment?.pages || []) {
      if (!page.opportunity_id || page.opportunity_id === opportunityId) pages.push({ ...page, reused: true, source: 'phase-6r-enrichment' });
    }
    unresolved.push(...(enrichment?.unresolved || []).map((item) => ({ ...item, reused: true })));
    const fixture = readJson(path.join(ROOT, 'docs/assessment/fixtures/harbor-verified-research.json'));
    for (const bundle of fixture?.bundles || []) {
      if (bundle.opportunity_id !== opportunityId) continue;
      for (const page of bundle.pages || []) {
        pages.push({
          opportunity_id: opportunityId,
          question: page.question,
          name: page.name,
          url: page.url,
          retrieved_at: page.retrieved_at,
          excerpt: page.excerpt,
          evidence_status: page.evidence_status,
          suitable_for_recommendation: page.suitable_for_recommendation,
          published_price: page.published_price || null,
          reused: true,
          source: 'harbor-verified-research',
        });
      }
    }
  }
  const seen = new Set();
  return {
    pages: pages.filter((page) => {
      if (!page.url || seen.has(page.url)) return false;
      seen.add(page.url);
      return true;
    }),
    unresolved,
  };
}

function excerpt(text, url = '') {
  const blob = String(text || '').replace(/\s+/g, ' ').trim();
  const pricing = /pricing|plans/i.test(url);
  const needles = pricing
    ? ['bronze', 'silver', 'per month', 'credit', 'per client', '$']
    : ['publish', 'bill', 'review', 'simple start', 'upload'];
  const lower = blob.toLowerCase();
  const hit = needles.map((needle) => lower.indexOf(needle)).find((index) => index >= 0);
  const start = hit == null || hit < 0 ? 0 : Math.max(0, hit - 120);
  return blob.slice(start, start + (pricing ? 8000 : 1400));
}

function publishedPrices(text) {
  const blob = String(text || '');
  const matches = [...blob.matchAll(/\$\s*([0-9]+(?:\.[0-9]+)?)/g)].slice(0, 8);
  return matches.map((match) => ({
    amount: Number(match[1]),
    quote: match[0],
    status: 'published_on_page',
    contractual: false,
  }));
}

async function refreshPages(pages, options = {}) {
  const started = Date.now();
  const refreshed = [];
  const failures = [];
  const follow = [];
  const limit = options.maxPages == null ? MAX_PAGES : options.maxPages;
  for (const page of pages.slice(0, limit)) {
    if (options.fetch === false) {
      refreshed.push(page);
      continue;
    }
    try {
      const fetched = await fetchDocumentation(page.url, { timeoutMs: options.timeoutMs || 12000 });
      refreshed.push({
        ...page,
        retrieved_at: fetched.retrieved_at,
        excerpt: excerpt(fetched.text, page.url) || page.excerpt,
        evidence_status: 'fetched_page',
        published_prices: publishedPrices(fetched.text),
        reused: true,
        refreshed: true,
      });
      for (const link of fetched.links || []) follow.push(link);
    } catch (error) {
      failures.push({ url: page.url, reason: error.code || error.message });
      refreshed.push({ ...page, refresh_failed: error.code || error.message });
    }
  }
  const seen = new Set(refreshed.map((page) => page.url));
  let followed = 0;
  for (const link of follow) {
    if (followed >= MAX_FOLLOW || refreshed.length >= limit) break;
    if (!link.url || seen.has(link.url)) continue;
    if (!/pricing|publish|trial|quickbooks|bill|invoice|plan/i.test(`${link.url} ${link.title || ''}`)) continue;
    seen.add(link.url);
    try {
      const fetched = await fetchDocumentation(link.url, { timeoutMs: options.timeoutMs || 12000 });
      refreshed.push({
        opportunity_id: pages[0]?.opportunity_id || null,
        question: link.title || link.url,
        name: link.title || link.url,
        url: fetched.url,
        retrieved_at: fetched.retrieved_at,
        excerpt: excerpt(fetched.text, fetched.url),
        published_prices: publishedPrices(fetched.text),
        evidence_status: 'fetched_page',
        suitable_for_recommendation: true,
        reused: false,
        refreshed: true,
        source: 'follow_up_official_link',
      });
      followed += 1;
    } catch (error) {
      failures.push({ url: link.url, reason: error.code || error.message });
    }
  }
  return {
    pages: refreshed,
    failures,
    latency_ms: Date.now() - started,
    retrieval_cost_usd: 0,
    pages_fetched: refreshed.filter((page) => page.refreshed).length,
  };
}

async function collectEvidence(profile, opportunityId, options = {}) {
  const stored = storedPages(profile, opportunityId);
  const refreshed = await refreshPages(stored.pages, options);
  return {
    pages: refreshed.pages,
    unresolved: stored.unresolved,
    failures: refreshed.failures,
    latency_ms: refreshed.latency_ms,
    retrieval_cost_usd: 0,
    pages_fetched: refreshed.pages_fetched,
    reused_pages: stored.pages.length,
    note: 'Stored official pages are reused first. A retrieved page is documentation, not proof of customer account behavior.',
  };
}

module.exports = { collectEvidence, storedPages, refreshPages };
