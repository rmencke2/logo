'use strict';

/**
 * Claimed listing profile for assessment: docs, business, use case, pricing.
 * GitHub facts are observed from the public API. Missing values stay unknown.
 * Submitted text is sanitised. Prices are never invented.
 */

const { sanitizeListingText } = require('./mcpListingSanitizer');
const { parseGithubRepo } = require('./mcpGithubMetaCache');
const { PRICING_MODELS, normalizePricing } = require('./mcpPricing');

const GITHUB_TIMEOUT_MS = 4000;

function httpsUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return null;
    if (url.username || url.password) return null;
    const normalized = url.toString();
    if (url.pathname === '/' && !url.search && !url.hash && normalized.endsWith('/')) {
      return normalized.slice(0, -1);
    }
    return normalized;
  } catch {
    return null;
  }
}

function readProfile(args = {}) {
  const errors = [];
  const docsUrl = httpsUrl(args.docs_url || args.docsUrl);
  const businessUrl = httpsUrl(args.business_url || args.businessUrl);
  const pricingUrl = httpsUrl(args.pricing_url || args.pricingUrl);
  if ((args.docs_url || args.docsUrl) && !docsUrl) errors.push('docs_url must be an https URL');
  if ((args.business_url || args.businessUrl) && !businessUrl) {
    errors.push('business_url must be an https URL');
  }
  if ((args.pricing_url || args.pricingUrl) && !pricingUrl) {
    errors.push('pricing_url must be an https URL');
  }

  const commercial = args.commercial === true || args.commercial === 'true' || args.commercial === '1';
  const modelRaw = String(args.pricing_model || args.pricingModel || '')
    .trim()
    .toLowerCase();
  if (modelRaw && !PRICING_MODELS.includes(modelRaw)) {
    errors.push(`pricing_model must be one of: ${PRICING_MODELS.join(', ')}`);
  }

  const pricing = normalizePricing({
    model: modelRaw,
    summary: sanitizeListingText(args.pricing_summary || args.pricingSummary || '', 'short_description'),
    starting_price: sanitizeListingText(args.pricing_starting_price || args.startingPrice || '', 'name'),
    url: pricingUrl || '',
  });

  return {
    errors,
    profile: {
      docs_url: docsUrl || null,
      business_url: businessUrl || null,
      use_case: sanitizeListingText(args.use_case || args.useCase || '', 'short_description') || null,
      commercial,
      pricing: pricing
        ? { ...pricing, status: 'claimed', source: 'submitter' }
        : { status: 'unknown', source: 'none' },
      pricing_models: PRICING_MODELS,
    },
  };
}

function assessmentGaps(profile, github) {
  const gaps = [];
  if (!profile.docs_url) gaps.push('docs_url');
  if (!profile.use_case) gaps.push('use_case');
  if (profile.commercial && profile.pricing.status !== 'claimed') gaps.push('pricing');
  if (github && github.repo && github.stars == null) gaps.push('github_stars');
  return gaps;
}

function contributorCountFromLink(linkHeader, bodyLength) {
  const link = String(linkHeader || '');
  const last = link.match(/[?&]page=(\d+)>;\s*rel="last"/i);
  if (last) return Number(last[1]);
  if (Number.isFinite(bodyLength)) return bodyLength;
  return null;
}

async function fetchGithubProfile(repoUrl, { fetchImpl = fetch } = {}) {
  const repo = parseGithubRepo(repoUrl);
  if (!repo) {
    return { repo: null, status: 'not_github', stars: null, contributors: null };
  }

  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'influzer-mcp-discovery',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GITHUB_TIMEOUT_MS);
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}`, {
      headers,
      signal: controller.signal,
      redirect: 'error',
    });
    if (!res.ok) {
      return {
        repo,
        status: 'unknown',
        stars: null,
        contributors: null,
        error: `http_${res.status}`,
        observed_at: new Date().toISOString(),
        source: 'github_api',
      };
    }
    const body = await res.json();
    let contributors = null;
    try {
      const contribRes = await fetchImpl(
        `https://api.github.com/repos/${repo}/contributors?per_page=1&anon=false`,
        { headers, signal: controller.signal, redirect: 'error' },
      );
      if (contribRes.ok) {
        const list = await contribRes.json();
        contributors = contributorCountFromLink(
          contribRes.headers && typeof contribRes.headers.get === 'function'
            ? contribRes.headers.get('link')
            : contribRes.headers?.link,
          Array.isArray(list) ? list.length : null,
        );
      }
    } catch {
      contributors = null;
    }

    const license =
      (body.license && (body.license.spdx_id || body.license.key || body.license.name)) || null;
    return {
      repo,
      status: 'observed',
      source: 'github_api',
      observed_at: new Date().toISOString(),
      stars: Number.isFinite(body.stargazers_count) ? body.stargazers_count : null,
      forks: Number.isFinite(body.forks_count) ? body.forks_count : null,
      open_issues: Number.isFinite(body.open_issues_count) ? body.open_issues_count : null,
      contributors,
      license: license && license !== 'NOASSERTION' ? String(license) : null,
      last_push: body.pushed_at || null,
      homepage: httpsUrl(body.homepage) || null,
      description: sanitizeListingText(body.description || '', 'short_description') || null,
    };
  } catch {
    return {
      repo,
      status: 'unknown',
      stars: null,
      contributors: null,
      source: 'github_api',
      observed_at: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  readProfile,
  assessmentGaps,
  fetchGithubProfile,
  contributorCountFromLink,
  httpsUrl,
};
