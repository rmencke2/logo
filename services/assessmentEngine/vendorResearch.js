'use strict';

const { assertSafePublicUrl } = require('../webmcp/ssrf');

const MAX_PAGES = 12;
const MAX_PER_OPPORTUNITY = 4;
const SEARCH_AGENT = 'Mozilla/5.0 (compatible; InfluzerResearch/1.0)';
const STOP_WORDS = new Set(['draft', 'with', 'from', 'that', 'this', 'into', 'and', 'the', 'let', 'person', 'them', 'their', 'your', 'for', 'leave', 'off', 'file']);

function topicOf(opportunity, profile) {
  const statement = (profile?.workflows || []).find((item) => item.id === opportunity?.id)?.statement || '';
  const wordsOf = (value) => String(value || '').toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3 && !STOP_WORDS.has(word));
  const titleWords = wordsOf(opportunity?.title);
  const extra = wordsOf(statement).filter((word) => !titleWords.includes(word) && !['bookkeeper', 'client', 'retypes', 'online', 'quickbooks'].includes(word));
  const preferred = extra.find((word) => /receipt|invoice|document|email/.test(word));
  const words = [...titleWords.slice(0, 2), preferred || extra[0]].filter(Boolean);
  return words.join(' ') || 'workflow';
}

function questionsFor(opportunity, profile) {
  const stack = (profile?.stack || []).map((item) => item.name).filter(Boolean)[0] || 'current software';
  const topic = topicOf(opportunity, profile);
  return [
    `${stack} ${topic}`.slice(0, 120),
    `${topic} software ${stack}`.slice(0, 120),
    `${stack} ${topic} approval`.slice(0, 120),
  ];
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

function publishedPrice(text) {
  const match = String(text || '').match(/\$(\d{1,5}(?:,\d{3})*(?:\.\d{2})?)\s*(?:\/|per\s+)?(month|mo|user|seat|year)?/i);
  if (!match) return null;
  const amount = Number(match[1].replace(/,/g, ''));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) return null;
  const unit = (match[2] || '').toLowerCase();
  return {
    amount,
    unit: unit === 'mo' ? 'month' : (unit || 'unspecified'),
    quote: match[0].trim(),
    status: 'published_on_page',
    contractual: false,
  };
}

function pageStatus(url, text) {
  let pathname = '/';
  try { pathname = new URL(url).pathname; } catch { pathname = '/'; }
  const thin = text.length < 400;
  const home = pathname === '/' || pathname === '';
  if (/sign in|log in|create an account/i.test(String(text).slice(0, 500))) return 'login_wall';
  if (home && thin) return 'homepage_only';
  if (text.length < 80) return 'insufficient_text';
  return 'fetched_page';
}

function decodeDuckLink(raw) {
  const href = String(raw || '');
  const wrapped = href.match(/uddg=([^&"]+)/);
  const target = wrapped ? decodeURIComponent(wrapped[1]) : href;
  if (!/^https:\/\//i.test(target)) return null;
  return target;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function searchPublicWeb(query, attempt = 0) {
  await wait(attempt > 0 ? 1200 * attempt : 700);
  const endpoint = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  await assertSafePublicUrl(endpoint);
  const response = await fetch(endpoint, {
    headers: { 'user-agent': SEARCH_AGENT, accept: 'text/html' },
    signal: AbortSignal.timeout(12000),
  });
  const html = await response.text();
  if (!response.ok || !html.includes('result__a')) {
    if (attempt < 2) return searchPublicWeb(query, attempt + 1);
    const error = new Error(`Search returned ${response.status} without result links`);
    error.code = 'search_unavailable';
    throw error;
  }
  const found = [];
  const pattern = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match = pattern.exec(html);
  while (match && found.length < 5) {
    const url = decodeDuckLink(match[1]);
    const title = stripHtml(match[2]).slice(0, 160);
    if (url && title) found.push({ url, title });
    match = pattern.exec(html);
  }
  return found;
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
      if (!same && !skip) links.push({ url: absolute, title: label });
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
    evidence_status: pageStatus(safe.href, text),
    links: pageLinks(html, safe.href).slice(0, 4),
  };
}

async function investigateOpportunity(opportunity, profile, deps = {}) {
  const search = deps.search || searchPublicWeb;
  const fetchPage = deps.fetchPage || fetchPublicPage;
  const questions = questionsFor(opportunity, profile);
  const pages = [];
  const rejected = [];
  const seen = new Set();
  for (const question of questions) {
    if (pages.length >= MAX_PER_OPPORTUNITY) break;
    let hits = [];
    try {
      hits = await search(question);
    } catch (error) {
      rejected.push({ question, reason: `Search failed: ${error.message}` });
      continue;
    }
    for (const hit of (hits || []).slice(0, 2)) {
      if (pages.length >= MAX_PER_OPPORTUNITY) break;
      if (!hit?.url || seen.has(hit.url)) continue;
      let host = '';
      try { host = new URL(hit.url).hostname; } catch { host = ''; }
      if (/youtube|youtu\.be|accounts\.intuit\.com/.test(host)) {
        rejected.push({ url: hit.url, reason: 'Video and sign-in pages are not used as product evidence.' });
        continue;
      }
      seen.add(hit.url);
      try {
        const page = await fetchPage(hit.url);
        pages.push({
          question,
          name: hit.title || hit.name || null,
          url: page.url,
          retrieved_at: new Date().toISOString(),
          evidence_status: page.evidence_status,
          excerpt: page.text.slice(0, 700),
          published_price: page.price,
          suitable_for_recommendation: page.evidence_status === 'fetched_page',
          links: page.links || [],
        });
      } catch (error) {
        rejected.push({ url: hit.url, reason: error.message });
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
        name: hit.title || null,
        url: page.url,
        retrieved_at: new Date().toISOString(),
        evidence_status: page.evidence_status,
        excerpt: page.text.slice(0, 700),
        published_price: page.price,
        suitable_for_recommendation: page.evidence_status === 'fetched_page',
        links: [],
      });
    } catch (error) {
      rejected.push({ url: hit.url, reason: error.message });
    }
  }
  return {
    opportunity_id: opportunity.id,
    questions,
    pages,
    rejected,
    note: 'A homepage or a directory row is not enough to call a product suitable.',
  };
}

async function investigatePriority(opportunities, profile, deps = {}) {
  const bundles = [];
  let used = 0;
  for (const opportunity of opportunities) {
    if (used >= MAX_PAGES) {
      bundles.push({ opportunity_id: opportunity.id, questions: [], pages: [], rejected: [{ reason: 'Research page cap reached.' }] });
      continue;
    }
    const bundle = await investigateOpportunity(opportunity, profile, deps);
    used += bundle.pages.length;
    bundles.push(bundle);
  }
  return bundles;
}

module.exports = {
  questionsFor,
  publishedPrice,
  investigateOpportunity,
  investigatePriority,
  searchPublicWeb,
  fetchPublicPage,
  stripHtml,
};
