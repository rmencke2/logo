'use strict';

const { assertEnrichmentUrl } = require('./safety');

const SEARCH_AGENT = 'Mozilla/5.0 (compatible; InfluzerIntelligence/1.0; +https://www.influzer.ai)';
const MAX_BYTES = 200000;
const MAX_TEXT = 20000;
const TIMEOUT_MS = 12000;
const MAX_REDIRECTS = 2;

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

function sameHostLinks(html, pageUrl) {
  const links = [];
  const host = new URL(pageUrl).hostname;
  const pattern = /<a\s[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match = pattern.exec(html);
  while (match) {
    try {
      const absolute = new URL(match[1], pageUrl).href;
      const linkHost = new URL(absolute).hostname;
      const label = stripHtml(match[2]).slice(0, 80);
      const useful = /pricing|plans|security|privacy|integrat|docs|help|mcp|api/i.test(`${absolute} ${label}`);
      const githubMarketing = linkHost === 'github.com' && !/\/(blob|tree|raw)\//.test(absolute);
      if (linkHost === host && useful && absolute.startsWith('https:') && !githubMarketing) {
        links.push({ url: absolute.split('#')[0], title: label });
      }
    } catch {
      // Ignore untrusted hrefs that do not parse.
    }
    match = pattern.exec(html);
  }
  const seen = new Set();
  return links.filter((item) => {
    if (seen.has(item.url) || item.url === pageUrl) return false;
    seen.add(item.url);
    return true;
  }).slice(0, 6);
}

async function fetchDocumentation(url, redirects = 0) {
  const safe = await assertEnrichmentUrl(url);
  const response = await fetch(safe.href, {
    headers: { 'user-agent': SEARCH_AGENT, accept: 'text/html,text/plain,text/markdown;q=0.9' },
    redirect: 'manual',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status >= 300 && response.status < 400) {
    if (redirects >= MAX_REDIRECTS) {
      const error = new Error('Too many redirects');
      error.code = 'too_many_redirects';
      throw error;
    }
    const next = response.headers.get('location');
    if (!next) {
      const error = new Error('Redirect without a location');
      error.code = 'bad_redirect';
      throw error;
    }
    const resolved = new URL(next, safe.href).href;
    if (/\/login|\/signin|sign[_-]?in/i.test(resolved)) {
      const error = new Error('Sign-in redirects are not documentation');
      error.code = 'signin_redirect';
      throw error;
    }
    return fetchDocumentation(resolved, redirects + 1);
  }
  if (!response.ok) {
    const error = new Error(`Page returned ${response.status}`);
    error.code = `http_${response.status}`;
    throw error;
  }
  const raw = await response.text();
  const html = raw.slice(0, MAX_BYTES);
  const contentType = String(response.headers.get('content-type') || '');
  const text = (/json|markdown|plain/i.test(contentType) || safe.href.includes('raw.githubusercontent.com')
    ? html
    : stripHtml(html)
  ).slice(0, MAX_TEXT);
  return {
    url: safe.href,
    status: response.status,
    content_type: contentType,
    bytes: html.length,
    text,
    links: /html/i.test(contentType) || html.includes('<a ') ? sameHostLinks(html, safe.href) : [],
    retrieved_at: new Date().toISOString(),
    script_shell: /compiling and pre-filling|enable javascript|cf-browser-verification/i.test(text) && text.length < 400,
  };
}

module.exports = {
  fetchDocumentation,
  stripHtml,
  sameHostLinks,
  MAX_BYTES,
  MAX_TEXT,
  TIMEOUT_MS,
};
