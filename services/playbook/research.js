'use strict';

const fs = require('fs');
const path = require('path');
const { fetchDocumentation } = require('../intelligence/fetch');
const { requiredPages } = require('./researchCatalog');
const { nextFallbackPages } = require('./solutionDiscovery');

const ROOT = path.join(__dirname, '..', '..');
const MAX_PAGES = 20;
const MAX_FOLLOW = 8;

function fetchOptions(url, options = {}) {
  return {
    timeoutMs: options.timeoutMs || 12000,
    maxText: /pricing/i.test(url || '') ? 50000 : undefined,
  };
}

function readJson(file) {
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function storedPages(profile, opportunityId, options = {}) {
  const pages = [];
  const unresolved = [];
  if (options.benchmarkFixture === true && profile.id === 'harbor-ledger') {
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
    ? ['bronze', 'silver', 'gold', 'platinum', 'per month', 'credit', 'per client', 'per seat', 'basic', 'grow', 'essential', 'trial', 'staff', 'cardless', 'outcome', 'copilot', '$']
    : ['simple start', 'cannot', 'hides bill', 'all apps', 'upload', 'for review', 'save and close', 'publish to', 'inbox', 'trial', 'publish', 'bill', 'review', 'automatically', 'order', 'fulfillment', 'orders page', 'draft', 'article', 'search', 'reply', 'send', 'copilot', 'permission', 'note', 'activity', 'breeze', 'summar', 'mcp', 'starter', 'professional', 'shipment', 'tracking', 'in transit', 'delivered'];
  const lower = blob.toLowerCase();
  const windows = [];
  for (const needle of needles) {
    let from = 0;
    while (from < lower.length) {
      const hit = lower.indexOf(needle, from);
      if (hit < 0) break;
      windows.push(blob.slice(Math.max(0, hit - 160), hit + 420));
      from = hit + needle.length;
      if (windows.length >= 12) break;
    }
    if (windows.length >= 12) break;
  }
  const fallbackStart = needles.map((needle) => lower.indexOf(needle)).find((index) => index >= 0);
  const start = fallbackStart == null || fallbackStart < 0 ? 0 : Math.max(0, fallbackStart - 120);
  if (pricing) return blob.slice(start, start + 16000);
  const focused = windows.join(' … ');
  const fallback = blob.slice(start, start + 2400);
  return `${focused} ${fallback}`.replace(/\s+/g, ' ').trim().slice(0, 8000);
}

function publishedPrices(text) {
  const blob = String(text || '');
  const matches = [...blob.matchAll(/\$\s*([0-9]+(?:\.[0-9]+)?)/g)];
  const prices = [];
  for (const match of matches) {
    const start = Math.max(0, match.index - 24);
    const window = blob.slice(start, match.index + match[0].length + 28);
    if (/under\s*\$\s*[0-9]/i.test(window) || /\$\s*[0-9]+(?:\.[0-9]+)?\s*M\b/i.test(window)) continue;
    const label = /per outcome/i.test(window) ? 'per outcome'
      : /per seat/i.test(window) ? 'per seat'
        : /per teammate|per agent/i.test(window) ? 'per teammate'
          : null;
    prices.push({
      amount: Number(match[1]),
      quote: match[0],
      label,
      status: 'published_on_page',
      contractual: false,
    });
    if (prices.length >= 8) break;
  }
  return prices;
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
      let fetched;
      try {
        fetched = await fetchDocumentation(page.url, fetchOptions(page.url, options));
      } catch (firstError) {
        if (firstError.code !== 'http_403') throw firstError;
        fetched = await fetchDocumentation(page.url, fetchOptions(page.url, options));
      }
      refreshed.push({
        ...page,
        retrieved_at: fetched.retrieved_at,
        excerpt: excerpt(fetched.text, page.url) || page.excerpt,
        text: fetched.text,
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
    const accountingFollow = pages.some((page) => /quickbooks|autoentry|dext\.com|hubdoc/i.test(page.url || ''));
    if (accountingFollow) {
      if (!/pricing|publish|trial|quickbooks|bill|invoice|plan/i.test(`${link.url} ${link.title || ''}`)) continue;
    } else {
      const seedHosts = new Set(pages.map((page) => {
        try { return new URL(page.url).hostname.replace(/^www\./, ''); } catch { return ''; }
      }).filter(Boolean));
      let host = '';
      try { host = new URL(link.url).hostname.replace(/^www\./, ''); } catch { host = ''; }
      if (![...seedHosts].some((seed) => host === seed || host.endsWith(`.${seed}`) || seed.endsWith(`.${host}`))) continue;
      if (/community|\/pos\/|edit-orders|\/collections\/|\/signup/i.test(link.url)) continue;
      if (/\.(jpg|jpeg|png|gif|webp|svg)(\?|$)/i.test(link.url)) continue;
      if (/^https:\/\/support\.google\.com\/mail\/?(?:\?hl=en)?$/i.test(link.url)) continue;
      if (/learn more at the gmail help center/i.test(link.title || '') && !/\/answer\//.test(link.url)) continue;
      if (!/pricing|trial|plan|order|draft|article|permission|inbox|search|fulfillment|note|activity|breeze|summar|mcp|ai|shipment|tracking|status/i.test(`${link.url} ${link.title || ''}`)) continue;
      if (/hubspot\.com/i.test(link.url) && !/note|activity|breeze|summar|mcp|permission|assistant|agent-hub|ai-crm|manually-log|work-with-records/i.test(link.url)) continue;
    }
    seen.add(link.url);
    try {
      const fetched = await fetchDocumentation(link.url, fetchOptions(link.url, options));
      if (/community|\/pos\/|edit-orders|\/collections\/|\/signup/i.test(fetched.url || '')) continue;
      refreshed.push({
        opportunity_id: pages[0]?.opportunity_id || null,
        question: link.title || link.url,
        name: link.title || link.url,
        url: fetched.url,
        retrieved_at: fetched.retrieved_at,
        excerpt: excerpt(fetched.text, fetched.url),
        text: fetched.text,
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
  const stored = storedPages(profile, opportunityId, { benchmarkFixture: options.benchmarkFixture === true });
  const required = requiredPages(profile, opportunityId, stored.pages);
  const refreshed = await refreshPages([...stored.pages, ...required], {
    ...options,
    maxPages: options.maxPages == null ? 28 : options.maxPages,
  });
  const fallback = nextFallbackPages(opportunityId, refreshed.pages);
  if (fallback.length && options.fetch !== false) {
    const extra = await refreshPages(fallback, {
      ...options,
      maxPages: Math.min(fallback.length, options.fallbackPages == null ? 4 : options.fallbackPages),
    });
    refreshed.pages.push(...extra.pages);
    refreshed.failures.push(...extra.failures);
    refreshed.pages_fetched += extra.pages_fetched;
    refreshed.latency_ms += extra.latency_ms;
  }
  const unresolved = [...stored.unresolved];
  if (opportunityId === 'order-status' && (profile.stack || []).some((item) => /shopify/i.test(item.name || ''))) {
    const helpFetched = refreshed.pages.some((page) => /help\.shopify\.com/i.test(page.url || '') && !page.refresh_failed);
    if (!helpFetched) {
      unresolved.push({
        id: 'shopify-help-path',
        question: 'Which Shopify admin path shows order status to a support person?',
        reason: 'Shopify Help Center pages were not retrieved. Official order fields may still be documented on Shopify developer pages. An admin click path stays unknown until a help page or account check confirms it.',
        validation: 'Open a non-production order and record the status fields a support person can see. Do not invent a menu path.',
      });
    }
  }
  return {
    pages: refreshed.pages,
    unresolved,
    failures: refreshed.failures,
    latency_ms: refreshed.latency_ms,
    retrieval_cost_usd: 0,
    pages_fetched: refreshed.pages_fetched,
    reused_pages: stored.pages.length,
    required_pages: required.map((page) => page.url),
    note: 'Stored official pages are reused first. Required supporting and restriction pages are retrieved before advice. A retrieved page is documentation, not proof of customer account behavior.',
  };
}

module.exports = { collectEvidence, storedPages, refreshPages, publishedPrices };
