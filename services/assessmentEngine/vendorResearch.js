'use strict';

const { assertSafePublicUrl } = require('../webmcp/ssrf');
const cache = require('./researchCache');
const { diagnosePricingText, isPricingUrl, pricingQuestion } = require('./pricingResearch');
const { recordsFromPages } = require('./vendorIntelligence');
const { unrelatedHost } = require('./recommendation');

const MAX_PAGES = 12;
const MAX_PER_OPPORTUNITY = 4;
const SEARCH_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 InfluzerResearch/1.0';
const STOP_WORDS = new Set(['draft', 'with', 'from', 'that', 'this', 'into', 'and', 'the', 'let', 'person', 'them', 'their', 'your', 'for', 'leave', 'off', 'file']);
const SOURCE_TYPES = [
  { id: 'functionality', suffix: '' },
  { id: 'pricing', suffix: 'pricing' },
  { id: 'integration', suffix: 'integration documentation' },
  { id: 'plans', suffix: 'subscription plans' },
  { id: 'implementation', suffix: 'implementation' },
  { id: 'approval', suffix: 'approval' },
  { id: 'security', suffix: 'security privacy' },
];

function topicOf(opportunity, profile) {
  const statement = (profile?.workflows || []).find((item) => item.id === opportunity?.id)?.statement || '';
  const wordsOf = (value) => String(value || '').toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3 && !STOP_WORDS.has(word));
  const source = [opportunity?.problem, opportunity?.objective, opportunity?.title, statement].filter(Boolean).join(' ');
  const titleWords = wordsOf(opportunity?.title);
  const extra = wordsOf(source).filter((word) => !titleWords.includes(word) && !['bookkeeper', 'client', 'retypes', 'online'].includes(word));
  const preferred = extra.find((word) => /receipt|invoice|document|email|order|campaign|ticket/.test(word));
  const words = [...titleWords.slice(0, 2), preferred || extra[0]].filter(Boolean);
  return words.join(' ') || 'workflow';
}

function questionsFor(opportunity, profile) {
  const stack = (profile?.stack || []).map((item) => item.name).filter(Boolean)[0] || 'current software';
  const topic = topicOf(opportunity, profile);
  const base = [
    `${stack} ${topic}`.slice(0, 120),
    `${topic} software ${stack}`.slice(0, 120),
    `${stack} ${topic} approval`.slice(0, 120),
  ];
  for (const source of SOURCE_TYPES) {
    if (!source.suffix || source.id === 'approval') continue;
    base.push(`${topic} ${source.suffix}`.slice(0, 120));
  }
  return [...new Set(base)].slice(0, 6);
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function publishedPrices(text) {
  const found = [];
  const pattern = /\$\s*(\d{1,5}(?:,\d{3})*(?:\.\d{1,2})?)\s*(?:\/|per\s+)(month|mo|user|seat|year)\b/gi
  for (const match of String(text || '').matchAll(pattern)) {
    const amount = Number(match[1].replace(/,/g, ''));
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) continue;
    const unit = (match[2] || '').toLowerCase();
    const price = {
      amount,
      unit: unit === 'mo' ? 'month' : (unit || 'unspecified'),
      quote: match[0].replace(/\s+/g, ' ').trim(),
      status: 'published_on_page',
      contractual: false,
    };
    if (!found.some((item) => item.amount === price.amount && item.unit === price.unit)) found.push(price);
  }
  return found;
}

function publishedPrice(text) {
  return publishedPrices(text)[0] || null;
}

function pageStatus(url, text) {
  let pathname = '/';
  try { pathname = new URL(url).pathname; } catch { pathname = '/'; }
  const thin = text.length < 400;
  const home = pathname === '/' || pathname === '';
  const head = String(text).slice(0, 400);
  if (/sign in|log in|create an account/i.test(head) && text.length < 900 && !publishedPrice(text)) return 'login_wall';
  if (home && thin) return 'homepage_only';
  if (text.length < 80) return 'insufficient_text';
  return 'fetched_page';
}

function decodeDuckLink(raw) {
  const href = String(raw || '').replace(/&amp;/g, '&');
  const wrapped = href.match(/uddg=([^&"]+)/);
  const target = wrapped ? decodeURIComponent(wrapped[1]) : href;
  if (!/^https:\/\//i.test(target)) return null;
  if (/duckduckgo\.com/i.test(target)) return null;
  return target;
}

function parseBingCites(html) {
  const hits = [];
  const seen = new Set();
  const pattern = /<cite[^>]*>([\s\S]*?)<\/cite>/gi;
  let match = pattern.exec(html);
  while (match && hits.length < 5) {
    const text = stripHtml(match[1]).replace(/\s+/g, ' ').trim();
    const urlMatch = text.match(/https?:\/\/[^\s›<]+/i);
    const url = urlMatch ? urlMatch[0].replace(/[.,)]$/, '') : null;
    if (url && !seen.has(url) && !/bing\.com|microsoft\.com/i.test(url)) {
      seen.add(url);
      hits.push({ url, title: text.slice(0, 160) });
    }
    match = pattern.exec(html);
  }
  return hits;
}

function parseSearchHits(html) {
  const found = [];
  const seen = new Set();
  const pattern = /<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match = pattern.exec(html);
  while (match && found.length < 5) {
    const url = decodeDuckLink(match[1]);
    const title = stripHtml(match[2]).slice(0, 160);
    if (url && title.length >= 3 && !seen.has(url)) {
      seen.add(url);
      found.push({ url, title });
    }
    match = pattern.exec(html);
  }
  return found;
}

function responseShape(status, html, hits) {
  if (status === 202 || /anomaly-modal|g-recaptcha|cf-challenge/i.test(String(html).slice(0, 2500))) return 'blocked_page';
  if (status >= 400) return 'http_error';
  if (hits.length) return 'result_links';
  return 'empty';
}

function failureFor(status, shape, hits) {
  if (shape === 'blocked_page' || shape === 'http_error' || status === 0) return 'provider_unavailable';
  if (!hits.length) return 'no_results';
  return null;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function searchProvider(query, provider, attempt = 0) {
  const endpoint = provider === 'duckduckgo_lite'
    ? `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`
    : `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  const started = Date.now();
  await wait(attempt > 0 ? 2000 : 400);
  let status = 0;
  let html = '';
  try {
    await assertSafePublicUrl(endpoint);
    const response = await fetch(endpoint, {
      headers: { 'user-agent': SEARCH_AGENT, accept: 'text/html' },
      signal: AbortSignal.timeout(12000),
    });
    status = response.status;
    html = await response.text();
  } catch (error) {
    return {
      hits: [],
      diagnostic: {
        stage: 'search',
        query,
        provider,
        request_status: status,
        response_shape: 'error',
        result_count: 0,
        failure: 'provider_unavailable',
        reason: error.message,
      },
    };
  }
  const hits = parseSearchHits(html);
  const shape = responseShape(status, html, hits);
  const failure = failureFor(status, shape, hits);
  const diagnostic = {
    stage: 'search',
    query,
    provider,
    request_status: status,
    response_shape: shape,
    result_count: hits.length,
    failure,
    attempt,
    elapsed_ms: Date.now() - started,
    reason: failure ? `${provider} returned ${status} with ${hits.length} parsed links (${shape}).` : null,
  };
  if (failure === 'provider_unavailable' && attempt < 1) {
    const again = await searchProvider(query, provider, attempt + 1);
    return { hits: again.hits, diagnostic: again.diagnostic, prior: diagnostic };
  }
  return { hits: failure ? [] : hits, diagnostic };
}

let searchTail = Promise.resolve();

function enqueueSearch(work) {
  const run = searchTail.then(work, work);
  searchTail = run.then(() => undefined, () => undefined);
  return run;
}

async function searchPublicWeb(query) {
  return enqueueSearch(() => searchPublicWebUnlocked(query));
}

async function searchPublicWebUnlocked(query) {
  const diagnostics = [];
  const primary = await searchProvider(query, 'duckduckgo_html');
  if (primary.prior) diagnostics.push(primary.prior);
  diagnostics.push(primary.diagnostic);
  if (primary.hits.length) return { hits: primary.hits, diagnostics, provider: 'duckduckgo_html', failure: null };
  const fallback = await searchProvider(query, 'duckduckgo_lite');
  if (fallback.prior) diagnostics.push(fallback.prior);
  diagnostics.push(fallback.diagnostic);
  if (fallback.hits.length) {
    return { hits: fallback.hits, diagnostics, provider: 'duckduckgo_lite', failure: null };
  }
  const bing = await searchBing(query);
  diagnostics.push(bing.diagnostic);
  return {
    hits: bing.hits,
    diagnostics,
    provider: bing.hits.length ? 'bing_html' : null,
    failure: bing.hits.length ? null : (bing.diagnostic.failure || fallback.diagnostic.failure || primary.diagnostic.failure),
  };
}

async function searchBing(query) {
  const started = Date.now();
  const endpoint = `https://www.bing.com/search?q=${encodeURIComponent(query)}`;
  let status = 0;
  let html = '';
  try {
    const response = await fetch(endpoint, {
      headers: { 'user-agent': SEARCH_AGENT, accept: 'text/html' },
      signal: AbortSignal.timeout(12000),
    });
    status = response.status;
    html = await response.text();
  } catch (error) {
    return {
      hits: [],
      diagnostic: {
        provider: 'bing_html',
        status: 0,
        hits: 0,
        failure: 'provider_unavailable',
        elapsed_ms: Date.now() - started,
        attempt: 0,
        reason: error.message,
      },
    };
  }
  const hits = status === 200 ? parseBingCites(html) : [];
  const failure = hits.length ? null : (status >= 400 || status === 429 ? 'provider_unavailable' : 'no_results');
  return {
    hits,
    diagnostic: {
      provider: 'bing_html',
      status,
      hits: hits.length,
      failure,
      elapsed_ms: Date.now() - started,
      attempt: 0,
      reason: failure ? `bing_html returned ${status} with ${hits.length} cites.` : null,
    },
  };
}

function pageLinks(html, pageUrl) {
  const links = [];
  const pattern = /<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match = pattern.exec(html);
  while (match && links.length < 8) {
    const label = stripHtml(match[2]).slice(0, 80);
    if (label.length < 3 || label.length > 60) {
      match = pattern.exec(html);
      continue;
    }
    let absolute = null;
    try { absolute = new URL(match[1], pageUrl).href; } catch { absolute = null; }
    if (absolute && /^https:\/\//i.test(absolute)) {
      const host = new URL(absolute).hostname;
      const same = new URL(pageUrl).hostname === host;
      const skip = /duckduckgo|google|facebook|linkedin|youtube|twitter|^x\.com$|wikipedia|instagram/.test(host);
      const useful = /pricing|plans|help|docs|support|receipt|bill|invoice|draft|email/i.test(`${absolute} ${label}`);
      if (!skip && (!same || useful)) links.push({ url: absolute, title: label });
    }
    match = pattern.exec(html);
  }
  return links;
}

async function fetchPublicPage(url, redirects = 0) {
  const safe = await assertSafePublicUrl(url);
  const response = await fetch(safe.href, {
    headers: { 'user-agent': SEARCH_AGENT, accept: 'text/html' },
    redirect: 'manual',
    signal: AbortSignal.timeout(12000),
  });
  if (response.status >= 300 && response.status < 400) {
    if (redirects >= 2) throw new Error('Too many redirects');
    const next = response.headers.get('location');
    if (!next) throw new Error('Redirect without a location');
    return fetchPublicPage(new URL(next, safe.href).href, redirects + 1);
  }
  if (!response.ok) throw new Error(`Page returned ${response.status}`);
  const html = (await response.text()).slice(0, 120000);
  const text = stripHtml(html).slice(0, 4000);
  return {
    url: safe.href,
    text,
    price: publishedPrice(text),
    prices: publishedPrices(text),
    evidence_status: pageStatus(safe.href, text),
    links: pageLinks(html, safe.href).slice(0, 4),
  };
}

function normalizeSearch(result, question) {
  if (Array.isArray(result)) {
    return {
      hits: result,
      diagnostics: [{
        stage: 'search',
        query: question,
        provider: 'injected',
        request_status: 200,
        response_shape: result.length ? 'result_links' : 'empty',
        result_count: result.length,
        failure: result.length ? null : 'no_results',
        reason: result.length ? null : 'The injected search returned no links.',
      }],
    };
  }
  return {
    hits: result?.hits || [],
    diagnostics: result?.diagnostics || (result?.diagnostic ? [result.diagnostic] : []),
  };
}

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

async function investigateOpportunity(opportunity, profile, deps = {}) {
  const search = deps.search || searchPublicWeb;
  const fetchPage = deps.fetchPage || fetchPublicPage;
  const useCache = !deps.fetchPage && deps.cache !== false;
  const questions = deps.questions || [
    ...questionsFor(opportunity, profile).slice(0, 4),
    ...(opportunity.capability_questions || []),
  ].slice(0, 6);
  const pages = [];
  const rejected = [];
  const outcomes = [];
  const seen = new Set();
  for (const question of questions) {
    if (pages.length >= MAX_PER_OPPORTUNITY) break;
    let searched;
    try {
      searched = normalizeSearch(await search(question), question);
    } catch (error) {
      const outcome = {
        stage: 'search',
        query: question,
        provider: 'unknown',
        request_status: 0,
        response_shape: 'error',
        result_count: 0,
        failure: 'provider_unavailable',
        reason: error.message,
      };
      outcomes.push(outcome);
      rejected.push({ question, reason: outcome.reason, failure: outcome.failure });
      continue;
    }
    outcomes.push(...searched.diagnostics);
    if (!searched.hits.length) {
      rejected.push({
        question,
        reason: searched.diagnostics.map((item) => item.reason).filter(Boolean).join(' ') || 'Search returned no results.',
        failure: searched.diagnostics.find((item) => item.failure)?.failure || 'no_results',
      });
      continue;
    }
    for (const hit of searched.hits.slice(0, 2)) {
      if (pages.length >= MAX_PER_OPPORTUNITY) break;
      if (!hit?.url || seen.has(hit.url)) {
        outcomes.push({ stage: 'filter', query: question, url: hit?.url || null, failure: 'filtered_out', reason: 'Duplicate or empty result.' });
        continue;
      }
      const host = hostOf(hit.url);
      if (/youtube|youtu\.be|accounts\.(intuit|quickbooks)|dictionary\.|wikipedia/.test(host)) {
        outcomes.push({ stage: 'filter', query: question, url: hit.url, failure: 'url_rejected', reason: 'Video and sign-in pages are not used as product evidence.' });
        rejected.push({ url: hit.url, reason: 'Video and sign-in pages are not used as product evidence.', failure: 'url_rejected' });
        continue;
      }
      seen.add(hit.url);
      const cached = useCache ? cache.lookup(hit.url) : null;
      try {
        const page = cached || await fetchPage(hit.url);
        const status = page.evidence_status;
        const price = page.price || page.published_price || null;
        if (status !== 'fetched_page') {
          outcomes.push({
            stage: 'extract',
            query: question,
            url: page.url || hit.url,
            fetch_status: 'retrieved',
            evidence_status: status,
            failure: 'evidence_absent',
            reason: `Retrieved page is ${status}.`,
          });
        } else if (!price) {
          outcomes.push({
            stage: 'extract',
            query: question,
            url: page.url || hit.url,
            fetch_status: 'retrieved',
            evidence_status: status,
            failure: 'pricing_absent',
            reason: 'The page did not publish a parseable price.',
          });
        } else {
          outcomes.push({
            stage: 'extract',
            query: question,
            url: page.url || hit.url,
            fetch_status: cached ? 'cache' : 'retrieved',
            evidence_status: status,
            failure: null,
            reason: null,
          });
        }
        const stored = {
          question,
          source_type: SOURCE_TYPES.find((source) => source.suffix && question.endsWith(source.suffix))?.id || 'functionality',
          name: hit.title || hit.name || page.name || null,
          url: page.url || hit.url,
          host,
          outside_directory: true,
          retrieved_at: page.retrieved_at || new Date().toISOString(),
          evidence_status: status,
          excerpt: String(page.text || page.excerpt || '').slice(0, 700),
          published_price: price,
          suitable_for_recommendation: status === 'fetched_page' && !unrelatedHost({ url: page.url || hit.url }),
          compatibility: 'documented_on_page',
          execution_tested: false,
          cache_hit: Boolean(cached),
          links: page.links || [],
        };
        pages.push(stored);
        if (useCache && !cached && status === 'fetched_page') cache.store(stored);
      } catch (error) {
        outcomes.push({
          stage: 'fetch',
          query: question,
          url: hit.url,
          fetch_status: 'failed',
          failure: 'retrieval_failed',
          reason: error.message,
        });
        rejected.push({ url: hit.url, reason: error.message, failure: 'retrieval_failed' });
      }
    }
  }
  const follow = pages.flatMap((page) => page.links || []).slice(0, 2);
  for (const hit of follow) {
    if (pages.length >= MAX_PER_OPPORTUNITY || seen.has(hit.url)) continue;
    seen.add(hit.url);
    try {
      const page = await fetchPage(hit.url);
      pages.push({
        question: 'Followed a link from a fetched page',
        source_type: 'functionality',
        name: hit.title || null,
        url: page.url,
        host: hostOf(page.url),
        outside_directory: true,
        retrieved_at: new Date().toISOString(),
        evidence_status: page.evidence_status,
        excerpt: page.text.slice(0, 700),
        published_price: page.price,
        suitable_for_recommendation: page.evidence_status === 'fetched_page' && !unrelatedHost({ url: page.url }),
        compatibility: 'documented_on_page',
        execution_tested: false,
        links: [],
      });
    } catch (error) {
      outcomes.push({ stage: 'fetch', url: hit.url, failure: 'retrieval_failed', reason: error.message });
      rejected.push({ url: hit.url, reason: error.message, failure: 'retrieval_failed' });
    }
  }
  const pricing = [];
  const hosts = [...new Set(pages.filter((page) => page.evidence_status === 'fetched_page').map((page) => page.host).filter(Boolean))]
    .filter((host) => !/\.gov$|wikipedia|youtube/.test(host))
    .slice(0, 1);
  const stackNames = (profile?.stack || []).map((item) => item.name).filter(Boolean).slice(0, 2);
  const pricedNames = deps._pricedNames || (deps._pricedNames = new Set());
  for (const name of stackNames) {
    if (pricedNames.has(name)) continue;
    pricedNames.add(name);
    const query = `${name} official pricing`.slice(0, 120);
    let searched;
    try {
      searched = normalizeSearch(await search(query), query);
    } catch (error) {
      pricing.push({ host: name, url: null, status: 'inaccessible', failure: 'pricing_inaccessible', price: null });
      outcomes.push({ stage: 'pricing', query, failure: 'pricing_inaccessible', reason: error.message });
      continue;
    }
    outcomes.push(...searched.diagnostics.map((item) => ({ ...item, stage: 'pricing_search' })));
    const hit = (searched.hits || []).find((item) => isPricingUrl(item.url));
    if (!hit) {
      pricing.push({ host: name, url: null, status: 'not_discovered', failure: 'pricing_page_not_discovered', price: null });
      outcomes.push({ stage: 'pricing', query, failure: 'pricing_page_not_discovered', reason: 'No official pricing URL was in the search results.' });
      continue;
    }
    try {
      const page = await fetchPage(hit.url);
      const price = page.price || page.published_price || null;
      const diagnosis = diagnosePricingText(page.text || page.excerpt || '', { price, prices: page.prices, pricingUrlFound: true });
      pricing.push({ host: name, url: page.url || hit.url, ...diagnosis });
      if (diagnosis.failure) outcomes.push({ stage: 'pricing', url: page.url || hit.url, failure: diagnosis.failure, reason: diagnosis.status });
      else outcomes.push({ stage: 'pricing', url: page.url || hit.url, failure: null, reason: 'published_price' });
    } catch (error) {
      pricing.push({ host: name, url: hit.url, status: 'inaccessible', failure: 'pricing_inaccessible', price: null });
      outcomes.push({ stage: 'pricing', url: hit.url, failure: 'pricing_inaccessible', reason: error.message });
    }
  }
  for (const host of hosts) {
    const already = pages.find((page) => page.host === host && isPricingUrl(page.url));
    if (already) {
      const diagnosis = diagnosePricingText(already.excerpt, { price: already.published_price, pricingUrlFound: true });
      pricing.push({ host, url: already.url, ...diagnosis });
      if (diagnosis.failure) outcomes.push({ stage: 'pricing', url: already.url, failure: diagnosis.failure, reason: diagnosis.status });
      continue;
    }
    const query = pricingQuestion(host);
    let searched;
    try {
      searched = normalizeSearch(await search(query), query);
    } catch (error) {
      pricing.push({ host, url: null, status: 'inaccessible', failure: 'pricing_inaccessible', price: null });
      outcomes.push({ stage: 'pricing', query, failure: 'pricing_inaccessible', reason: error.message });
      continue;
    }
    outcomes.push(...searched.diagnostics.map((item) => ({ ...item, stage: 'pricing_search' })));
    const hit = (searched.hits || []).find((item) => isPricingUrl(item.url) || /pricing/i.test(item.title || ''));
    if (!hit) {
      pricing.push({ host, url: null, status: 'not_discovered', failure: 'pricing_page_not_discovered', price: null });
      outcomes.push({ stage: 'pricing', query, host, failure: 'pricing_page_not_discovered', reason: 'No pricing URL was in the search results.' });
      continue;
    }
    try {
      const page = await fetchPage(hit.url);
      const price = page.price || page.published_price || null;
      const diagnosis = diagnosePricingText(page.text || page.excerpt || '', { price, prices: page.prices, pricingUrlFound: true });
      pricing.push({ host, url: page.url || hit.url, ...diagnosis });
      if (diagnosis.failure) outcomes.push({ stage: 'pricing', url: page.url || hit.url, failure: diagnosis.failure, reason: diagnosis.status });
      else outcomes.push({ stage: 'pricing', url: page.url || hit.url, failure: null, reason: 'published_price' });
    } catch (error) {
      pricing.push({ host, url: hit.url, status: 'inaccessible', failure: 'pricing_inaccessible', price: null });
      outcomes.push({ stage: 'pricing', url: hit.url, failure: 'pricing_inaccessible', reason: error.message });
    }
  }
  if (!pricing.length) {
    pricing.push({ host: null, url: null, status: 'not_discovered', failure: 'pricing_page_not_discovered', price: null });
  }
  return {
    opportunity_id: opportunity.id,
    questions,
    pages,
    pricing,
    rejected,
    outcomes,
    research_quality: {
      providers_discovered: hosts,
      official_pages: pages.filter((page) => page.evidence_status === 'fetched_page').length,
      pricing_investigated: pricing.length,
      prices_extracted: pricing.filter((item) => item.failure == null && item.price).length,
      unknowns: [...new Set(pricing.map((item) => item.failure).filter(Boolean))],
      complete: hosts.length > 0
        && pages.some((page) => page.evidence_status === 'fetched_page' && !isPricingUrl(page.url))
        && pricing.length > 0
        && pricing.every((item) => item.failure == null || item.failure === 'sales_quote' || item.failure === 'plan_not_applicable'),
    },
    vendor_intelligence: recordsFromPages(pages),
    note: 'A fetched page is not a completed research result. A pricing page does not by itself select a product. Compatibility on a page is not an execution test. A published price is not a customer contract.',
  };
}

async function investigatePriority(opportunities, profile, deps = {}) {
  const sharedDeps = { ...deps, _pricedNames: deps._pricedNames || new Set() };
  const concurrency = Math.max(1, Math.min(deps.concurrency || 2, 3));
  const results = new Array(opportunities.length);
  let cursor = 0;
  async function worker() {
    while (cursor < opportunities.length) {
      const current = cursor;
      cursor += 1;
      results[current] = await investigateOpportunity(opportunities[current], profile, sharedDeps);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, opportunities.length) }, () => worker()));
  let used = 0;
  return results.map((bundle) => {
    used += (bundle.pages || []).length;
    if (used > MAX_PAGES) {
      return {
        opportunity_id: bundle.opportunity_id,
        questions: bundle.questions,
        pages: [],
        pricing: bundle.pricing || [],
        rejected: [{ reason: 'Research page cap reached.', failure: 'filtered_out' }],
        outcomes: [{ stage: 'filter', failure: 'filtered_out', reason: 'Research page cap reached.' }],
        research_quality: bundle.research_quality || null,
      };
    }
    return bundle;
  });
}

module.exports = {
  questionsFor,
  publishedPrice,
  publishedPrices,
  investigateOpportunity,
  investigatePriority,
  searchPublicWeb,
  fetchPublicPage,
  stripHtml,
  parseSearchHits,
  parseBingCites,
  pageLinks,
  responseShape,
  failureFor,
  SOURCE_TYPES,
};
