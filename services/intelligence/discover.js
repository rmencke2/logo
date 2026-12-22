'use strict';

const { fetchDocumentation } = require('./fetch');
const { githubRawCandidates, assertEnrichmentUrl } = require('./safety');
const { classifyPage } = require('./evidence');

const MAX_PAGES = 8;
const MAX_CANDIDATES = 24;
const PAGE_BUDGET_MS = 90000;

const USEFUL_PATH = /pricing|plans|security|privacy|integrat|docs|help|mcp|api|guide|implement|changelog|release|sitemap|llms/i;
const THIRD_PARTY_HOSTS = Object.freeze(['smithery.ai', 'www.smithery.ai']);
const MAX_INDEX_PAGES = 4;

function originOf(url) {
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

function sitemapLocs(xml) {
  const locs = [];
  const pattern = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
  let match = pattern.exec(xml || '');
  while (match) {
    locs.push(match[1].trim());
    match = pattern.exec(xml || '');
  }
  return locs;
}

function llmsLinks(text) {
  const links = [];
  const pattern = /https:\/\/[^\s)>\]]+/g;
  let match = pattern.exec(text || '');
  while (match) {
    links.push(match[0].replace(/[.,;]+$/, ''));
    match = pattern.exec(text || '');
  }
  return links;
}

function seedUrls(listing, extraSeeds = []) {
  const urls = [];
  const add = (url) => {
    if (url && !urls.includes(url)) urls.push(url);
  };
  for (const url of [listing.docs_url, listing.canonical_url, listing.github_url, ...extraSeeds]) {
    add(url);
    for (const raw of githubRawCandidates(url || '')) add(raw);
  }
  const origins = new Set();
  for (const url of urls) {
    const origin = originOf(url);
    if (origin && !origin.includes('github.com') && !origin.includes('githubusercontent.com')) origins.add(origin);
  }
  for (const origin of origins) {
    add(`${origin}/llms.txt`);
    add(`${origin}/sitemap.xml`);
    add(`${origin}/pricing`);
    add(`${origin}/docs`);
  }
  return urls;
}

function classifyFailure(url, error) {
  return {
    url,
    reason: error.code || 'fetch_failed',
    detail: error.message,
    classification: classifyPage(null, { reason: error.code || 'fetch_failed' }),
  };
}

async function discoverDocumentation(listing, options = {}) {
  const fetchPage = options.fetchPage || ((url) => fetchDocumentation(url, {
    maxRedirects: options.maxRedirects == null ? 4 : options.maxRedirects,
    maxBytes: options.maxBytes || 800000,
    maxText: options.maxText || 40000,
    timeoutMs: Math.min(options.timeoutMs || options.pageBudgetMs || 12000, options.pageBudgetMs || 12000),
  }));
  const started = Date.now();
  const pages = [];
  const failures = [];
  const discovered = [];
  const candidates = seedUrls(listing, options.extraSeeds || []);
  const seen = new Set();
  let indexPages = 0;
  const listingHosts = new Set();
  for (const url of [listing.docs_url, listing.canonical_url, listing.github_url, ...(options.extraSeeds || [])]) {
    try { listingHosts.add(new URL(url).hostname.replace(/^www\./, '')); } catch { /* ignore */ }
  }

  function canonicalize(url) {
    try {
      const parsed = new URL(url);
      if (parsed.hostname.endsWith('google.com') && parsed.searchParams.has('hl')) {
        parsed.searchParams.set('hl', 'en');
      }
      return parsed.href;
    } catch {
      return url;
    }
  }

  function allowedHost(url) {
    try {
      const host = new URL(url).hostname.replace(/^www\./, '');
      if (THIRD_PARTY_HOSTS.includes(host) && ![...listingHosts].includes(host)) return false;
      return true;
    } catch {
      return false;
    }
  }

  async function consider(url, role) {
    const index = role === 'index' || /sitemap|llms\.txt/i.test(url || '');
    url = canonicalize(url);
    if (!url || seen.has(url)) return;
    if (!allowedHost(url)) {
      failures.push({ url, reason: 'third_party_directory', classification: { status: 'irrelevant', reason: 'third_party_directory' } });
      return;
    }
    if (!index && pages.length >= (options.maxPages || MAX_PAGES)) return;
    if (index && indexPages >= MAX_INDEX_PAGES) return;
    if (options.isCancelled && options.isCancelled()) return;
    if (Date.now() - started > (options.pageBudgetMs || PAGE_BUDGET_MS)) return;
    seen.add(url);
    try {
      await assertEnrichmentUrl(url);
    } catch (error) {
      failures.push(classifyFailure(url, error));
      return;
    }
    try {
      const page = await fetchPage(url);
      if (index) {
        indexPages += 1;
        discovered.push({ url: page.url || url, role: 'index', retrieved_at: page.retrieved_at });
        if (/sitemap/i.test(page.url || url) || /<urlset|<sitemapindex/i.test(page.raw || page.text || '')) {
          for (const loc of sitemapLocs(page.raw || page.text)) {
            if (candidates.length >= MAX_CANDIDATES) break;
            if (USEFUL_PATH.test(loc) && allowedHost(loc) && !candidates.includes(loc)) candidates.push(loc);
          }
        }
        if (/llms\.txt$/i.test(page.url || url)) {
          for (const link of llmsLinks(page.text)) {
            if (candidates.length >= MAX_CANDIDATES) break;
            if (allowedHost(link) && !candidates.includes(link)) candidates.push(link);
          }
        }
        return;
      }
      const classified = classifyPage(page);
      if (classified.status !== 'retrieved') {
        failures.push({
          url: page.url || url,
          reason: classified.reason,
          classification: classified,
        });
        return;
      }
      if (/\/login|\/signin|sign[_-]?in/i.test(page.url || url) || /sign in to github/i.test(page.text || '')) {
        failures.push({
          url: page.url || url,
          reason: 'signin_page',
          classification: { status: 'unavailable', reason: 'signin_page' },
        });
        return;
      }
      if (pages.some((existing) => existing.text === page.text)) {
        failures.push({
          url: page.url || url,
          reason: 'duplicate_content',
          classification: { status: 'irrelevant', reason: 'duplicate_content' },
        });
        return;
      }
      const stored = {
        ...page,
        role: role || 'documentation',
        classification: classified,
      };
      pages.push(stored);
      discovered.push({ url: page.url, role: stored.role, retrieved_at: page.retrieved_at });

      for (const link of page.links || []) {
        if (candidates.length >= MAX_CANDIDATES) break;
        if (allowedHost(link.url) && !candidates.includes(link.url)) candidates.push(link.url);
      }
    } catch (error) {
      failures.push(classifyFailure(url, error));
    }
  }

  candidates.sort((a, b) => Number(/sitemap|llms\.txt/i.test(b)) - Number(/sitemap|llms\.txt/i.test(a)));
  for (let i = 0; i < candidates.length; i += 1) {
    const url = candidates[i];
    const index = /sitemap|llms\.txt/i.test(url);
    if (!index && pages.length >= (options.maxPages || MAX_PAGES)) continue;
    if (options.isCancelled && options.isCancelled()) break;
    if (Date.now() - started > (options.pageBudgetMs || PAGE_BUDGET_MS)) break;
    const role = /pricing|plans/i.test(url) ? 'pricing'
      : /security|privacy/i.test(url) ? 'security'
        : index ? 'index'
          : /api/i.test(url) ? 'api'
            : 'documentation';
    await consider(url, role);
  }

  return {
    pages,
    failures,
    discovered,
    candidates_considered: seen.size,
    latency_ms: Date.now() - started,
    limits: {
      max_pages: options.maxPages || MAX_PAGES,
      page_budget_ms: options.pageBudgetMs || PAGE_BUDGET_MS,
    },
  };
}

module.exports = {
  MAX_PAGES,
  MAX_CANDIDATES,
  PAGE_BUDGET_MS,
  seedUrls,
  sitemapLocs,
  llmsLinks,
  discoverDocumentation,
};
