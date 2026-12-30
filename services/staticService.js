// ================================
//  Static File Service
// ================================

const express = require('express');
const path = require('path');
const fs = require('fs');
const { clientErrorMessage } = require('../utils/safeError');
const { applyNoncesToHtml } = require('../middleware/cspNonce');

const BLOG_POSTS_DIR = path.join(__dirname, '..', 'content', 'blog');
const SITE_BASE_URL = 'https://www.influzer.ai';
const SITE_DEFAULT_OG_IMAGE = `${SITE_BASE_URL}/images/og/influzer-directory.png`;
const {
  getAllMcpServers,
  getTop100McpServers,
  getSitemapMcpServers,
  isSitemapEligibleMcpServer,
  hasIndexedTools,
  findMcpServerBySlug,
  transportLabel,
  getMcpLastUpdated,
  getMcpCatalogPayload,
  getMcpHomepagePreview,
  getMcpCatalogTotals,
  getMcpHeroStats,
  searchMcpServers,
  isInTop100,
  mcpBrowsePath,
  getMcpBrowsePage,
  getMcpBrowsePaths,
} = require('./mcpDirectoryService');
const { registerIndexNowRoutes } = require('./indexNowService');
const {
  HOME_SENTENCE,
  HOME_DESCRIPTION,
  serverCard,
  ardCatalog,
  linkHeaderFor,
  markdownDocument,
  tryMarkdown,
} = require('./agentReadability');
const { registerMcpSubmissionRoutes, isReservedMcpPath, mcpSlugAlias } = require('./mcpSubmissionService');
const { registerMcpOwnerRoutes } = require('./mcpOwnerService');
const { registerMcpClaimRoutes } = require('./mcpListingClaimService');
const { registerMcpDiscoveryRoutes } = require('./mcpDiscoveryMcpService');
const { registerMcpProbeRoutes, probeMcpUrl } = require('./mcpProbeService');
const { registerMcpServerCheckRoutes } = require('./mcpServerCheck');
const { registerMcpScoreboardRoutes, buildScoreboard } = require('./mcpScoreboardService');
const { registerMcpAllowlistRoutes } = require('./mcpAllowlistService');
const { registerMcpHandshakeDiffRoutes } = require('./mcpHandshakeDiffService');
const { getPromoteOffer, presentSponsorRail, presentSponsorBox, isSponsoredSlug } = require('./mcpPromoteService');
const { refreshListingHandshake, latestCheck, listingHandshakeSvg } = require('./mcpHandshakeOverlay');
const { recordBadgeClick } = require('./mcpOwnerGrowthService');
const { registerMcpInstallRoutes } = require('./mcpInstallService');
const { registerMcpSkillRoutes } = require('./mcpSkillService');
const { buildInstallSnippets, httpsRemoteUrl } = require('./mcpInstallSnippets');
const { buildCodeModeSummary, buildCodeModeZip } = require('./mcpCodeModeExport');
const { getSitePromo } = require('../data/mcp-affiliate-links');
const { getDiscoveryPromo, getConnectClients } = require('../data/mcp-discovery-promo');
const { getMilestonePromo } = require('../data/mcp-milestone-promo');
const { getStartHereServers } = require('../data/mcp-start-here');
const { getBusinessTop100Servers } = require('../data/mcp-business-top100');
const { getHomeSeoContent, getMcpSeoContent, appendFaqToJsonLd } = require('../data/mcp-seo-content');
const { describeCatalogStats, formatExactCount } = require('./mcpCatalogStats');
const { getMcpTopicBySlug, getMcpTopicSeoContent, getMcpTopicsIndexSeoContent } = require('../data/mcp-topics');
const { getServersForTopic, getTopicSummaries } = require('./mcpTopicService');
const { getWebmcpSitemapEntries, getWebmcpBrowsePaths } = require('./webmcpDirectoryService');
const { attachBranding } = require('../utils/mcpBranding');
const { getAllNewsItems, findNewsItemBySlug, formatNewsDate } = require('./newsService');
const { getDisplayArticles } = require('./otherNewsService');
const { getDatabase } = require('../database');
const {
  listPublishedRecipes,
  listRecipesForServer,
  getSitemapRecipeEntries,
} = require('./mcpRecipeService');
const { relatedSurfacesOrNull, publishedByOrNull, getVendorSitemapEntries } = require('./vendorPages');
const { keepFresh, within } = require('../utils/keepFresh');
const { getHomeTopServersByTraffic, getDirectoryAudienceStats, getListingViewCounts } = require('./mcpListingTrafficService');
const { readHomePreviewSync } = require('./webmcp/homePreview');
const { LIST_ORDER, DIRECTORY_SORT_CAPTIONS, homeListCaption, presentSponsorAudience } = require('./mcpListOrder');
const { directoryQueryIsFiltered, toQueryString, describeResults, activeFilterCount, parseDirectoryQuery } = require('../public/js/mcp-directory-query');
const { renderResultRows, renderCategoryPills } = require('../public/js/mcp-cards');
const { searchDirectory } = require('./mcpSearchService');
const { buildVerificationSummary } = require('./mcpProbeHistory');
const { buildServerPageView } = require('./mcpServerPageView');
const { buildLlmsTxt } = require('./llmsTxt');
const { getMethodology } = require('../data/mcp-methodology');
const trustView = require('./mcpTrustView');
const homeTest = require('./homeTest/experiment');
const { homeB } = require('./homeTest/page');

function getAllBlogPosts() {
  if (!fs.existsSync(BLOG_POSTS_DIR)) {
    return [];
  }

  const files = fs.readdirSync(BLOG_POSTS_DIR).filter((file) => file.endsWith('.json'));
  const posts = [];

  for (const file of files) {
    try {
      const fullPath = path.join(BLOG_POSTS_DIR, file);
      const raw = fs.readFileSync(fullPath, 'utf8');
      const parsed = JSON.parse(raw);

      if (!parsed.slug || !parsed.title || !parsed.date || !parsed.excerpt || !parsed.contentHtml) {
        continue;
      }

      posts.push({
        slug: parsed.slug,
        title: parsed.title,
        date: parsed.date,
        excerpt: parsed.excerpt,
        tags: Array.isArray(parsed.tags) ? parsed.tags : [],
        category: parsed.category || 'General',
        featured: Boolean(parsed.featured),
        coverImage: parsed.coverImage || '',
        coverImageAlt: parsed.coverImageAlt || parsed.title,
        videoEmbedUrl: parsed.videoEmbedUrl || '',
        newsletterSubject: parsed.newsletterSubject || '',
        newsletterIntro: parsed.newsletterIntro || '',
        newsletterPullQuote: parsed.newsletterPullQuote || '',
        contentHtml: parsed.contentHtml,
      });
    } catch (error) {
      console.error(`❌ Failed to load blog post file ${file}:`, error.message);
    }
  }

  posts.sort((a, b) => {
    if (a.featured !== b.featured) {
      return a.featured ? -1 : 1;
    }
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });
  return posts;
}

function findBlogPostBySlug(slug) {
  return getAllBlogPosts().find((post) => post.slug === slug);
}

function getRelatedBlogPosts(currentPost, limit = 3) {
  const allPosts = getAllBlogPosts();
  if (!currentPost) {
    return [];
  }
  const otherPosts = allPosts.filter((post) => post.slug !== currentPost.slug);
  const sameCategory = otherPosts.filter((post) => post.category === currentPost.category);
  const remaining = otherPosts.filter((post) => post.category !== currentPost.category);
  return [...sameCategory, ...remaining].slice(0, limit);
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toRfc822Date(dateString) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    return new Date().toUTCString();
  }
  return date.toUTCString();
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function estimateReadMinutes(contentHtml) {
  const words = stripHtml(contentHtml).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

function formatPostDate(dateString) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function formatPostDateShort(dateString) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
}

function stripDuplicateCoverImage(contentHtml, coverImage) {
  if (!contentHtml || !coverImage) return contentHtml;
  const src = coverImage.startsWith('/') ? coverImage : `/${coverImage}`;
  const escaped = src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return contentHtml.replace(
    new RegExp(`<p>\\s*<img[^>]*src=["']${escaped}["'][^>]*>\\s*</p>`, 'i'),
    '',
  );
}

function mapPostForDisplay(post) {
  const contentHtml = stripDuplicateCoverImage(post.contentHtml, post.coverImage);
  return {
    ...post,
    contentHtml,
    dateDisplay: formatPostDate(post.date),
    dateShort: formatPostDateShort(post.date),
    readMinutes: estimateReadMinutes(contentHtml),
    coverImageAbsolute: toAbsoluteUrl(post.coverImage),
    articleUrl: `${SITE_BASE_URL}/insights/${post.slug}`,
  };
}

function toAbsoluteUrl(url) {
  if (!url) return `${SITE_BASE_URL}/favicon.svg`;
  if (/^https?:\/\//i.test(url)) return url;
  return `${SITE_BASE_URL}${url.startsWith('/') ? url : `/${url}`}`;
}

function getHomeBlogContent() {
  const all = getAllBlogPosts();
  const featuredRaw = all.find((post) => post.featured) || all[0] || null;
  const featuredPost = featuredRaw ? mapPostForDisplay(featuredRaw) : null;
  const morePosts = all
    .filter((post) => !featuredPost || post.slug !== featuredPost.slug)
    .slice(0, 2)
    .map(mapPostForDisplay);
  return { featuredPost, morePosts };
}

let homeWebmcpPreviewCache = null;

function getHomeWebmcpPreview(limit = 6) {
  try {
    const metaPath = path.join(__dirname, '..', 'data', 'webmcp-meta.json');
    const previewPath = path.join(__dirname, '..', 'data', 'webmcp-home-preview.json');
    const sitesGzPath = path.join(__dirname, '..', 'data', 'webmcp-sites.json.gz');
    const sitesJsonPath = path.join(__dirname, '..', 'data', 'webmcp-sites.json');
    const catalogPath = fs.existsSync(previewPath)
      ? previewPath
      : fs.existsSync(sitesGzPath)
        ? sitesGzPath
        : sitesJsonPath;
    if (!fs.existsSync(metaPath) || !fs.existsSync(catalogPath)) {
      return null;
    }
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const stat = fs.statSync(catalogPath);
    const want = Math.max(1, Number(limit) || 6);
    if (
      !homeWebmcpPreviewCache ||
      homeWebmcpPreviewCache.mtimeMs !== stat.mtimeMs ||
      homeWebmcpPreviewCache.limit !== want
    ) {
      homeWebmcpPreviewCache = {
        mtimeMs: stat.mtimeMs,
        limit: want,
        sites: readHomePreviewSync(catalogPath, want),
      };
    }
    const featuredSites = homeWebmcpPreviewCache.sites.map((site) => ({
      host: site.host,
      slug: site.slug || site.host,
      name: site.name || site.host,
      description: String(site.description || '').slice(0, 120),
      tool_count: Number(site.tool_count) || 0,
      favicon_url: site.favicon_url || '',
      site_type: site.site_type || 'live',
    }));
    return {
      siteCount: Number(meta.site_count) || featuredSites.length || 0,
      toolCount: Number(meta.tool_count) || 0,
      liveCount: Number(meta.live_count) || 0,
      featuredSites,
    };
  } catch (error) {
    console.error('Home WebMCP preview failed:', error.message);
    return null;
  }
}

function buildHomeSeo({ heroStats }) {
  const catalogCopy = heroStats.copy || describeCatalogStats(heroStats);
  const metaDescription = HOME_DESCRIPTION;
  const pageTitle = `${HOME_SENTENCE} | Influzer.ai`;
  const metaKeywords = [
    'WebMCP',
    'WebMCP directory',
    'MCP server directory',
    'Model Context Protocol',
    'MCP tools',
    'AI agents',
    'agent-ready websites',
    'Claude MCP',
    'Cursor MCP',
    'AI insights',
  ].join(', ');
  const ogImage = SITE_DEFAULT_OG_IMAGE;
  return { pageTitle, metaDescription, metaKeywords, ogImage, catalogCopy };
}

function buildMcpCollectionJsonLd({ pageUrl, pageName, description, servers }) {
  const graph = [
    {
      '@type': 'CollectionPage',
      '@id': `${pageUrl}#webpage`,
      url: pageUrl,
      name: pageName,
      description,
      isPartOf: { '@id': `${SITE_BASE_URL}/#website` },
    },
  ];
  if (servers.length) {
    graph.push({
      '@type': 'ItemList',
      '@id': `${pageUrl}#itemlist`,
      name: pageName,
      numberOfItems: servers.length,
      itemListElement: servers.slice(0, 100).map((server, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: server.name,
        url: `${SITE_BASE_URL}/mcp/${server.slug}`,
      })),
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

function buildHomeJsonLd({ heroStats, topServers, featuredPost, morePosts, description }) {
  const graph = [
    {
      '@type': 'WebSite',
      '@id': `${SITE_BASE_URL}/#website`,
      url: SITE_BASE_URL,
      name: 'Influzer.ai',
      description:
        'MCP server directory and executive insights on AI agents, workflows, and operating systems.',
      publisher: { '@id': `${SITE_BASE_URL}/#organization` },
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${SITE_BASE_URL}/mcp?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'Organization',
      '@id': `${SITE_BASE_URL}/#organization`,
      name: 'Influzer.ai',
      url: SITE_BASE_URL,
      description: HOME_DESCRIPTION,
      logo: `${SITE_BASE_URL}/favicon.svg`,
      email: 'hello@influzer.ai',
      sameAs: ['https://x.com/Influzerai', 'https://github.com/rmencke2/logo'],
      contactPoint: {
        '@type': 'ContactPoint',
        email: 'hello@influzer.ai',
        contactType: 'customer support',
        url: `${SITE_BASE_URL}/support`,
      },
    },
    {
      '@type': 'CollectionPage',
      '@id': `${SITE_BASE_URL}/#webpage`,
      url: SITE_BASE_URL,
      name: HOME_SENTENCE,
      description: description || (heroStats.copy || describeCatalogStats(heroStats)).metaDescription(''),
      isPartOf: { '@id': `${SITE_BASE_URL}/#website` },
      about: [
        { '@type': 'Thing', name: 'Model Context Protocol' },
        { '@type': 'Thing', name: 'AI agent tooling' },
      ],
      mainEntity: { '@id': `${SITE_BASE_URL}/#mcp-list` },
    },
  ];

  if (topServers.length) {
    graph.push({
      '@type': 'ItemList',
      '@id': `${SITE_BASE_URL}/#mcp-list`,
      name: 'Top MCP servers this week',
      numberOfItems: topServers.length,
      itemListElement: topServers.map((server, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: server.name,
        url: `${SITE_BASE_URL}/mcp/${server.slug}`,
      })),
    });
  }

  if (featuredPost) {
    graph.push({
      '@type': 'BlogPosting',
      '@id': `${featuredPost.articleUrl}#article`,
      headline: featuredPost.title,
      description: featuredPost.excerpt,
      datePublished: featuredPost.date,
      dateModified: featuredPost.date,
      image: featuredPost.coverImageAbsolute,
      author: {
        '@type': 'Person',
        name: 'Rasmus Mencke',
      },
      publisher: { '@id': `${SITE_BASE_URL}/#organization` },
      mainEntityOfPage: featuredPost.articleUrl,
      url: featuredPost.articleUrl,
    });
  }

  const blogItems = [featuredPost, ...morePosts].filter(Boolean);
  if (blogItems.length) {
    graph.push({
      '@type': 'Blog',
      '@id': `${SITE_BASE_URL}/insights#blog`,
      name: 'Influzer.ai Insights',
      url: `${SITE_BASE_URL}/insights`,
      blogPost: blogItems.map((post) => ({ '@id': `${post.articleUrl}#article` })),
    });
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}

/** Without trust data the page does not use the trust filters. */
function isFilteredDirectory(query) {
  if (trustView.isAvailable()) return directoryQueryIsFiltered(query);
  const { tier, publisher, login, works, ...rest } = query;
  if (parseDirectoryQuery(query).sort === 'trust') delete rest.sort;
  return directoryQueryIsFiltered(rest);
}

function directorySortCaptions() {
  const { trust, ...rest } = DIRECTORY_SORT_CAPTIONS;
  return trustView.isAvailable() ? DIRECTORY_SORT_CAPTIONS : rest;
}

/** Choices for the trust filters of the directory: [value, label]. Null hides them. */
function trustFilterOptions() {
  if (!trustView.isAvailable()) return null;
  return {
    tiers: trustView.TIERS.map(({ id, label }) => [id, trustView.MIN_TIERS.indexOf(id) > 0 ? `${label} or better` : label]),
    publishers: Object.entries(trustView.PROVENANCE_LABELS),
    // Nothing gets "none" today: see trustMethodology.
    logins: Object.entries(trustView.LOGIN_LABELS).filter(([value]) => value !== 'none'),
  };
}

function homeTransportKind(transport) {
  const t = String(transport || '').toLowerCase();
  if (t === 'stdio' || t === 'local') return 'Local';
  return 'Remote';
}

function mapHomeServerRow(server, traffic = null) {
  const toolNames = (server.tools || [])
    .map((tool) => (typeof tool === 'string' ? tool : tool.name || ''))
    .filter(Boolean)
    .join(' ');
  const desc = String(server.description || '').replace(/\s+/g, ' ').trim();
  const isOurs = server.slug === 'influzer-mcp-discovery';
  const views = traffic?.views || 0;
  return {
    slug: server.slug,
    name: server.name,
    // Homepage highlights our Discovery server as OFFICIAL (matches design); catalog may mark many as official.
    official: isOurs,
    category: server.category || 'Dev Tools',
    kind: homeTransportKind(server.transport),
    statusLabel: server.quality && server.quality.live_status_label ? server.quality.live_status_label : '',
    gradeLetter: server.quality && server.quality.verification_grade_letter ? server.quality.verification_grade_letter : '',
    handshake_svg: listingHandshakeSvg(server.quality),
    initial: String(server.name || '?').charAt(0).toUpperCase(),
    shortDesc: desc.length > 140 ? `${desc.slice(0, 137)}…` : desc,
    weeklyViews: views,
    trafficSource: traffic?.source || 'catalog',
    searchText: [server.name, desc, server.category, toolNames, server.slug]
      .join(' ')
      .toLowerCase(),
  };
}

function formatWeeklyViews(n) {
  const value = Number(n) || 0;
  if (value <= 0) return '';
  if (value >= 1000) return `${(value / 1000).toFixed(value >= 10000 ? 0 : 1).replace(/\.0$/, '')}k views`;
  return `${value} view${value === 1 ? '' : 's'}`;
}

// These count weeks of page views, which takes seconds on the live database, and longest right after a restart.
const HOME_STATS_TTL_MS = 10 * 60 * 1000;
/** Until the first count is done, the homepage shows the directory's own order and leaves the audience figures out. */
const HOME_STATS_WAIT_MS = 150;
const directoryViews = keepFresh(() => getListingViewCounts({ days: 7 }), { ttlMs: HOME_STATS_TTL_MS, name: 'directory view counts' });
const homeTrafficTop = keepFresh(() => getHomeTopServersByTraffic(6, { days: 7 }), { ttlMs: HOME_STATS_TTL_MS, version: getAllMcpServers, name: 'home traffic ranking' });
const homeAudience = keepFresh(() => getDirectoryAudienceStats({ days: 30 }), { ttlMs: HOME_STATS_TTL_MS, keep: (stats) => stats.available, name: 'home audience figures' });

/** Called once at startup, so the figures are there soon. */
async function warmHomeStats() {
  await Promise.allSettled([homeTrafficTop(), homeAudience()]);
}

async function getHomeTopServers(limit = 6) {
  try {
    const { items, trafficCount } = limit === 6 ? await within(HOME_STATS_WAIT_MS, homeTrafficTop(), 'home traffic ranking') : await getHomeTopServersByTraffic(limit, { days: 7 });
    const dynamic = trafficCount > 0;
    return {
      servers: items.map((item) =>
        mapHomeServerRow(item.server, {
          views: item.views,
          source: item.source,
        }),
      ),
      trafficCount,
      dynamic,
      caption: homeListCaption(items, dynamic),
    };
  } catch (err) {
    if (!err.stillRunning) console.error('Weekly traffic top servers failed, falling back to catalog:', err.message || err);
    const preview = getMcpHomepagePreview(limit).servers || [];
    return {
      servers: preview.slice(0, limit).map((s) => mapHomeServerRow(s)),
      trafficCount: 0,
      dynamic: false,
      caption: homeListCaption([], false),
    };
  }
}

function formatBriefSourceTag(article) {
  const source = String(article.source || 'NEWS').toUpperCase().slice(0, 10);
  const date = article.published_at ? new Date(article.published_at) : null;
  if (!date || Number.isNaN(date.getTime())) return source;
  return `${source} · ${date.getMonth() + 1}/${date.getDate()}`;
}

function getHomeAroundWeb(limit = 4) {
  const payload = getDisplayArticles(limit);
  return {
    ...payload,
    articles: (payload.articles || []).map((article) => ({
      ...article,
      sourceTag: formatBriefSourceTag(article),
    })),
  };
}

function getHomeAssetVersion() {
  try {
    const cssFiles = [
      'home.css',
      'mcp-server-page.css',
      'article-page.css',
      'mcp-directory-page.css',
      'mcp-sponsor.css',
      'insights-index.css',
      'mcp-setup-page.css',
      'legal.css',
      'briefs-page.css',
      'business-assessment.css',
      'site-header.css',
      'mcp-trust.css',
      'home-b.css',
    ];
    let latest = 0;
    for (const file of cssFiles) {
      const cssPath = path.join(__dirname, '..', 'public', 'css', file);
      latest = Math.max(latest, fs.statSync(cssPath).mtimeMs);
    }
    return String(Math.floor(latest));
  } catch {
    return String(Date.now());
  }
}

function slugifyHeading(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, 'and')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 64);
}

/**
 * Ensure h2 elements have ids and return TOC entries for the article aside.
 */
function enrichArticleContentWithToc(contentHtml) {
  const toc = [];
  const used = new Set();
  const html = String(contentHtml || '').replace(/<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/gi, (match, attrs, inner) => {
    const label = stripHtml(inner).trim();
    if (!label) return match;
    const existingId = attrs && attrs.match(/\bid=["']([^"']+)["']/i);
    let id = existingId ? existingId[1] : slugifyHeading(label);
    if (!id) id = `section-${toc.length + 1}`;
    let unique = id;
    let n = 2;
    while (used.has(unique)) {
      unique = `${id}-${n++}`;
    }
    used.add(unique);
    toc.push({ label, href: `#${unique}` });
    if (existingId) {
      return match.replace(/\bid=["'][^"']+["']/i, `id="${unique}"`);
    }
    const attrStr = attrs || '';
    return `<h2${attrStr} id="${unique}">${inner}</h2>`;
  });
  return { contentHtml: html, toc };
}

function getRelatedMcpServers(server, limit = 4) {
  if (!server) return [];
  const category = server.category;
  const others = getAllMcpServers()
    .filter((s) => s.slug !== server.slug && s.category === category)
    .slice(0, limit);
  const fallback =
    others.length >= limit
      ? others
      : [
          ...others,
          ...getAllMcpServers()
            .filter((s) => s.slug !== server.slug && !others.some((o) => o.slug === s.slug))
            .slice(0, limit - others.length),
        ];
  return fallback.slice(0, limit).map((s) => {
    const desc = String(s.description || '').replace(/\s+/g, ' ').trim();
    return {
      slug: s.slug,
      name: s.name,
      initial: String(s.name || '?').charAt(0).toUpperCase(),
      desc: desc.length > 48 ? `${desc.slice(0, 45)}…` : desc,
    };
  });
}

/** Title, description and structured data are the same for both homepages of the A/B test. */
function renderHomepageB(res, shared) {
  const { businessBlueprintEnabled, OFFER } = require('./businessBeta/blueprint/offer');
  const page = homeB({
    preview: () => getHomeWebmcpPreview(6),
    picks: () => getStartHereServers({ findBySlug: findMcpServerBySlug, limit: 8 }).servers,
    findServer: findMcpServerBySlug,
    serverCount: () => shared.heroStats.serversListed,
    sponsors: presentSponsorRail,
    connect: () => getDiscoveryPromo({ ref: 'home', serverCount: shared.heroStats.totalServers }),
    posts: getAllBlogPosts,
    plan: () => (businessBlueprintEnabled() && require('./businessBeta/flags').businessBetaCtaShown() ? { price: `$${OFFER.amount_cents / 100}` } : null),
  });
  return new Promise((resolve, reject) => {
    res.render('home-b', { ...shared, page }, (err, html) => (err ? reject(err) : resolve(html)));
  });
}

async function renderHomepage(req, res, home = { variant: 'a', counted: false }) {
  const topServersPayload = await getHomeTopServers(6);
  const topServers = topServersPayload.servers;
  const heroStats = getMcpHeroStats();
  const catalogCopy = heroStats.copy;
  const webmcpPreview = getHomeWebmcpPreview(6);
  const { featuredPost, morePosts } = getHomeBlogContent();
  const insightPosts = [featuredPost, ...morePosts].filter(Boolean).slice(0, 2);
  const indexingServers = [
    'GitHub',
    'Slack',
    'PostgreSQL',
    'Brave Search',
    'Google Drive',
    'Firecrawl',
    'Context7',
  ];
  const indexingMore = Math.max(0, heroStats.serversListed - indexingServers.length);
  const indexingMoreLabel = formatExactCount(indexingMore);
  const seo = buildHomeSeo({ heroStats, featuredPost, webmcpPreview });
  const seoContent = getHomeSeoContent(heroStats);
  const jsonLd = appendFaqToJsonLd(
    buildHomeJsonLd({
      heroStats,
      topServers,
      featuredPost,
      morePosts,
      description: seo.metaDescription,
    }),
    seoContent.faqs,
    `${SITE_BASE_URL}/`,
  );
  // "private" while the page depends on the visitor, so no shared cache gives one visitor the other's page.
  res.setHeader('Cache-Control', `${home.touched ? 'private, ' : ''}no-cache, no-store, must-revalidate`);
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  let counted = home.counted;
  if (home.variant === 'b') {
    try {
      return res.send(await renderHomepageB(res, { heroStats, seo, jsonLd, homeTestScript: counted, assetVersion: getHomeAssetVersion() }));
    } catch (err) {
      console.error('Homepage B failed, showing A:', err.message);
      counted = false; // A would be counted as B
    }
  }
  let homeRecipes = [];
  try {
    const db = await getDatabase();
    const listed = await listPublishedRecipes(db, { limit: 4 });
    homeRecipes = listed.recipes || [];
  } catch (err) {
    console.error('Home recipes load failed:', err.message || err);
  }
  res.render('home', {
    heroStats,
    catalogCopy,
    webmcpPreview,
    topServers,
    topServersDynamic: topServersPayload.dynamic,
    topServersCaption: topServersPayload.caption || LIST_ORDER.homeCatalog,
    formatWeeklyViews,
    homeRecipes,
    categories: ['Databases', 'Search & Web', 'Files & Docs', 'AI & Memory', 'Browser automation'],
    indexingServers,
    indexingMore,
    indexingMoreLabel,
    featuredPost,
    morePosts,
    insightPosts,
    otherNews: getHomeAroundWeb(4),
    seo,
    seoContent,
    jsonLd,
    promo: getSitePromo(),
    discoveryPromo: getDiscoveryPromo({ ref: 'home', serverCount: heroStats.totalServers }),
    businessBetaCta: require('./businessBeta/flags').businessBetaCtaShown(),
    businessBlueprintCta: require('./businessBeta/blueprint/offer').businessBlueprintEnabled(),
    homeText: require('./businessBeta/blueprint/homeText').pick(),
    blueprintPromise: require('./businessBeta/blueprint/homeText').promise(),
    milestonePromo: getMilestonePromo(heroStats.totalServers),
    startHere: getStartHereServers({ findBySlug: findMcpServerBySlug, limit: 8 }),
    scoreboard: buildScoreboard(),
    promoteOffer: getPromoteOffer(),
    sponsorAudience: presentSponsorAudience({
      ...(await within(HOME_STATS_WAIT_MS, homeAudience(), 'home audience figures').catch(() => ({ available: false }))),
      slotsRemaining: getPromoteOffer().remaining,
    }),
    sponsorRail: presentSponsorRail(),
    homeTestScript: counted,
    assetVersion: getHomeAssetVersion(),
  });
}

/**
 * Initialize static file serving
 * @param {express.Application} app - Express application instance
 */
function initializeStaticService(app) {
  // For the connect panel, which many pages share.
  app.locals.connectClients = getConnectClients();
  // Set up EJS as the view engine
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));

  registerIndexNowRoutes(app);

  app.use((req, res, next) => {
    res.locals.navPath = req.path;
    res.setHeader('Link', linkHeaderFor(req.path));
    if (markdownDocument(req.path)) res.setHeader('Vary', 'Accept');
    next();
  });

  function sendMarkdown(req, res, pathname, statusCode = 200) {
    const body = markdownDocument(pathname);
    if (!body) return false;
    res.status(statusCode);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Vary', 'Accept');
    res.type('text/markdown; charset=utf-8');
    res.send(body);
    return true;
  }

  function sendDiscoveryJson(res, body) {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.json(body);
  }

  app.get(['/.well-known/ard.json', '/.well-known/ai-catalog.json'], (req, res) => {
    sendDiscoveryJson(res, ardCatalog());
  });

  app.get(['/.well-known/mcp/server-card.json', '/.well-known/mcp.json'], (req, res) => {
    sendDiscoveryJson(res, serverCard());
  });

  // OpenAI ChatGPT plugin domain verification (plain token only — no JSON).
  // Token from platform.openai.com plugin Connect MCP → Domain verification.
  app.get('/.well-known/openai-apps-challenge', (req, res) => {
    const token =
      String(process.env.OPENAI_APPS_CHALLENGE_TOKEN || '').trim() ||
      'Xx9fmprBpeYasvXZzwi8d2OtbpQR2XM7sKcRNbEG76k';
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.type('text/plain; charset=utf-8');
    return res.send(token);
  });

  // Canonical host: apex → www (avoids "Alternate page with proper canonical" in GSC).
  // /auth is handled in core.js (skipped there so OAuth callbacks are not interrupted).
  app.use((req, res, next) => {
    const host = String(req.hostname || '')
      .toLowerCase()
      .replace(/:\d+$/, '');
    if (host === 'influzer.ai' && !String(req.path || '').startsWith('/auth')) {
      return res.redirect(301, `https://www.influzer.ai${req.originalUrl || '/'}`);
    }
    return next();
  });

  app.get('/favicon-generator', (req, res) => {
    res.redirect(301, '/logo-generator#favicon');
  });

  // public/index.html is the logo-generator app; do not leave it crawlable at /index.html
  app.get('/index.html', (req, res) => {
    res.redirect(301, '/logo-generator');
  });

  app.get('/login', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.render('login');
  });

  app.get('/reset-password', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.render('reset-password');
  });

  require('./siteSearch').registerSiteSearch(app, { assetVersion: getHomeAssetVersion });

  app.get('/', async (req, res) => {
    if (req.query.signup === 'true') {
      const params = new URLSearchParams(req.query);
      return res.redirect(302, `/logo-generator?${params.toString()}`);
    }
    if (req.query.login === 'true' || req.query.redirect) {
      const params = new URLSearchParams();
      if (req.query.redirect) params.set('redirect', String(req.query.redirect));
      const qs = params.toString();
      return res.redirect(302, `/login${qs ? `?${qs}` : ''}`);
    }
    if (tryMarkdown(req, res)) return;
    let home;
    try {
      // Two tests on one page would spoil both. While the $49 wording test runs, this one pauses.
      if (!require('./businessBeta/blueprint/homeText').testOn()) home = await homeTest.assign(req, res);
      else if (homeTest.readCookie(req)?.qa) home = { variant: 'a', counted: false, touched: true };
      if (home?.touched) { res.vary('Cookie'); res.vary('User-Agent'); }
    } catch (err) {
      console.error('home test assignment failed:', err.code || err.name);
    }
    renderHomepage(req, res, home).catch((err) => {
      console.error('Homepage render failed:', err);
      res.status(500).render('404', { title: 'Unavailable' });
    });
  });

  app.get(['/index.md', '/about.md', '/support.md', '/privacy.md', '/terms.md', '/cookie.md', '/mcp.md', '/webmcp.md'], (req, res) => {
    if (!sendMarkdown(req, res, req.path)) res.status(404).type('text/plain').send('Not found');
  });

  app.get('/preview/newsletter-bar', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.render('preview-newsletter-card');
  });

  app.get('/logo-generator', (req, res) => {
    const indexPath = path.join(__dirname, '..', 'public', 'index.html');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(indexPath);
  });

  // Explicitly serve app.js FIRST to ensure it's accessible
  app.get('/app.js', (req, res) => {
    const appJsPath = path.join(__dirname, '..', 'public', 'app.js');
    console.log(`📦 Serving app.js from: ${appJsPath}`);
    if (fs.existsSync(appJsPath)) {
      res.type('application/javascript');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.sendFile(appJsPath, (err) => {
        if (err) {
          console.error(`❌ Error serving app.js: ${err.message}`);
          if (!res.headersSent) {
            res.status(500).send('Error serving app.js');
          }
        } else {
          console.log(`✅ Successfully served app.js`);
        }
      });
    } else {
      console.error(`❌ app.js not found at: ${appJsPath}`);
      res.status(404).send('app.js not found');
    }
  });

  // Serve main.js with cache control
  app.get('/js/main.js', (req, res) => {
    const mainJsPath = path.join(__dirname, '..', 'public', 'js', 'main.js');
    if (fs.existsSync(mainJsPath)) {
      res.type('application/javascript');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.sendFile(mainJsPath);
    } else {
      res.status(404).send('main.js not found');
    }
  });

  // Serve styles.css with cache control
  app.get('/css/styles.css', (req, res) => {
    const cssPath = path.join(__dirname, '..', 'public', 'css', 'styles.css');
    if (fs.existsSync(cssPath)) {
      res.type('text/css');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.sendFile(cssPath);
    } else {
      res.status(404).send('styles.css not found');
    }
  });

  // Serve favicon requests
  app.get('/favicon.ico', (req, res) => {
    const svgFavicon = path.join(__dirname, '..', 'public', 'favicon.svg');
    if (fs.existsSync(svgFavicon)) {
      res.redirect(301, '/favicon.svg');
    } else {
      res.status(204).end();
    }
  });

  // Skill markdown + index need CORS/CORP before express.static.
  registerMcpSkillRoutes(app);

  // Old static copies of the tool pages. The live routes render EJS.
  // Redirect before static so those files are not served with inline handlers.
  app.get(
    ['/meme-generator.html', '/video-converter.html', '/video-to-gif.html', '/video-metadata.html'],
    (req, res) => {
      res.redirect(301, req.path.replace(/\.html$/, ''));
    },
  );

  const publicDir = path.join(__dirname, '..', 'public');
  // express.static streams HTML and cannot add a per-request nonce.
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (!req.path.toLowerCase().endsWith('.html')) return next();
    const rel = req.path.replace(/^\/+/, '');
    if (!rel || rel.includes('..') || rel.includes('\0')) return next();
    const filePath = path.resolve(publicDir, rel);
    if (!filePath.startsWith(publicDir + path.sep)) return next();
    fs.readFile(filePath, 'utf8', (err, html) => {
      if (err) return next();
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.type('html');
      res.send(applyNoncesToHtml(html, res.locals.cspNonce));
    });
  });

  // Serve static files from public directory
  app.use(express.static(publicDir, {
    maxAge: '1d',
    etag: true,
    lastModified: true,
    index: false,
  }));

  // Serve generated images
  const outputDir = path.join(__dirname, '..', 'generated_img');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  app.use(
    '/generated_img',
    express.static(outputDir, {
      maxAge: '1d',
      etag: true,
      lastModified: true,
    }),
  );

  // Latest insight summary for homepage hero freshness
  app.get('/api/insights/latest', (req, res) => {
    try {
      const posts = getAllBlogPosts();
      if (!posts.length) {
        return res.status(404).json({ error: 'No posts found' });
      }
      const [latest] = posts;
      return res.json({
        slug: latest.slug,
        title: latest.title,
        excerpt: latest.excerpt,
        date: latest.date,
        tags: latest.tags || [],
        category: latest.category || 'General',
      });
    } catch (error) {
      return res.status(500).json({ error: clientErrorMessage(error, 'Request failed') });
    }
  });

  // Latest insight list for homepage freshness
  app.get('/api/insights/recent', (req, res) => {
    try {
      const posts = getAllBlogPosts();
      const limit = Math.max(1, Math.min(12, Number(req.query.limit) || 3));
      const recent = posts.slice(0, limit).map((post) => ({
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        date: post.date,
        tags: post.tags || [],
        category: post.category || 'General',
      }));
      return res.json({ posts: recent });
    } catch (error) {
      return res.status(500).json({ error: clientErrorMessage(error, 'Request failed') });
    }
  });

  // Redirect /blog to /insights (301 permanent redirect to avoid duplicate content)
  app.get('/blog', (req, res) => {
    const qs = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
    res.redirect(301, `/insights${qs}`);
  });

  // ModelSpend — open-source LLM cost router (sister asset)
  app.get('/modelspend', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.render('modelspend', {
      assetVersion: getHomeAssetVersion(),
      navPath: req.path,
      releaseTag: 'v0.7.0b1',
    });
  });

  // News index (before /news/:slug)
  app.get('/news', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    const items = getAllNewsItems().map((item) => ({
      ...item,
      displayDate: formatNewsDate(item.date),
    }));
    res.render('news-index', {
      items,
      assetVersion: getHomeAssetVersion(),
    });
  });

  app.get('/news/:slug', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    const raw = findNewsItemBySlug(req.params.slug);

    if (!raw) {
      return res.status(404).render('news-item', {
        item: null,
        discoveryPromo: getDiscoveryPromo({ ref: 'news' }),
      });
    }

    let relatedInsightTitle = '';
    if (raw.relatedInsightSlug) {
      const related = findBlogPostBySlug(raw.relatedInsightSlug);
      relatedInsightTitle = related?.title || '';
    }

    const item = {
      ...raw,
      displayDate: formatNewsDate(raw.date),
      relatedInsightTitle,
    };

    return res.render('news-item', {
      item,
      discoveryPromo: getDiscoveryPromo({ ref: 'news' }),
    });
  });

  // Blog index
  app.get('/insights', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    const allPosts = getAllBlogPosts();
    const featuredPost = allPosts.find((post) => post.featured) || null;

    res.render('blog-index', {
      title: 'Insights',
      posts: allPosts,
      featuredPost,
      filterCategories: ['AI', 'Growth', 'Leadership'],
      assetVersion: getHomeAssetVersion(),
    });
  });

  // Serve RSS feed for insight discovery and indexing
  app.get('/insights/rss.xml', (req, res) => {
    const posts = getAllBlogPosts().slice(0, 25);
    const latest = posts.length ? posts[0].date : new Date().toISOString();
    const itemsXml = posts
      .map((post) => {
        const postUrl = `${SITE_BASE_URL}/insights/${post.slug}`;
        const description = post.excerpt || stripHtml(post.contentHtml).slice(0, 220);
        return `<item>
  <title>${escapeXml(post.title)}</title>
  <link>${escapeXml(postUrl)}</link>
  <guid>${escapeXml(postUrl)}</guid>
  <pubDate>${escapeXml(toRfc822Date(post.date))}</pubDate>
  <description>${escapeXml(description)}</description>
</item>`;
      })
      .join('\n');
    const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>Influzer.ai Insights</title>
  <link>${SITE_BASE_URL}/insights</link>
  <description>Thoughts on AI, leadership, scaling teams, and product-led execution.</description>
  <language>en-us</language>
  <lastBuildDate>${escapeXml(toRfc822Date(latest))}</lastBuildDate>
${itemsXml}
</channel>
</rss>`;
    res.type('application/rss+xml');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.send(rssXml);
  });

  // Redirect /blog/:slug to /insights/:slug (301 permanent redirect)
  app.get('/blog/:slug', (req, res) => {
    res.redirect(301, `/insights/${req.params.slug}`);
  });

  // MCP catalog JSON (scope=top | all — loaded client-side)
  app.get('/api/mcp/listing-views', async (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=120');
    try {
      const views = await getListingViewCounts({ days: 7 });
      res.json({ available: true, days: 7, views });
    } catch (err) {
      res.json({ available: false, days: 7, views: null });
    }
  });

  app.get('/api/mcp/catalog', (req, res) => {
    const scope = req.query.scope === 'top' ? 'top' : 'all';
    const toolsOnly =
      scope === 'top'
        ? true
        : !(req.query.tools_only === '0' || req.query.tools_only === 'false');
    const quality = String(req.query.quality || '').trim().toLowerCase();
    res.setHeader('Cache-Control', scope === 'top' ? 'public, max-age=7200' : 'public, max-age=3600');
    res.json(getMcpCatalogPayload(scope, { toolsOnly, quality }));
  });

  app.get('/api/mcp/preview', (req, res) => {
    const limit = Math.min(12, Math.max(1, parseInt(String(req.query.limit || '6'), 10) || 6));
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.json(getMcpHomepagePreview(limit));
  });

  app.get('/api/mcp/search', (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.status(400).json({ ok: false, error: 'q_required' });
    }
    const scope = req.query.scope === 'all' ? 'all' : 'top';
    const limit = Math.min(25, Math.max(1, parseInt(String(req.query.limit || '10'), 10) || 10));
    res.setHeader('Cache-Control', 'public, max-age=120');
    res.json(searchMcpServers({ q, scope, limit }));
  });

  // What the directory page and the homepage search box use. Searches always cover the full catalog.
  app.get('/api/mcp/directory', async (req, res) => {
    const result = await runDirectorySearch(req.query, req.query.scope);
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json({ ...result, ...describeResults(result) });
  });

  app.get('/api/mcp/server/:slug', (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const server = findMcpServerBySlug(slug);
    if (!server) {
      return res.status(404).json({ ok: false, error: 'not_found', slug });
    }
    const trust = trustView.trustDetail(server);
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json({
      ok: true,
      server: {
        slug: server.slug,
        name: server.name,
        description: String(server.description || '').slice(0, 2000),
        category: server.category,
        official: Boolean(server.official),
        transport: server.transport,
        transport_label: transportLabel(server.transport),
        in_top_100: isInTop100(server.slug),
        tool_count: (server.tools || []).length,
        tools: (server.tools || []).slice(0, 25).map((t) => ({
          name: t.name,
          description: String(t.description || '').slice(0, 400),
        })),
        github_url: server.github_url || null,
        docs_url: server.docs_url || null,
        install_command: server.install_command || null,
        setup_summary: server.setup_summary || null,
        setup_steps: server.setup_steps || null,
        mcp_endpoint: server.mcp_endpoint || server.deployment_url || null,
        page_url: `https://www.influzer.ai/mcp/${server.slug}`,
        directory: 'https://www.influzer.ai/mcp',
        install: buildInstallSnippets(server),
        ...(trust ? { trust } : {}),
      },
    });
  });

  // MCP Server Directory (must be registered before /insights/:slug)
  registerMcpDiscoveryRoutes(app);
  registerMcpProbeRoutes(app);
  registerMcpServerCheckRoutes(app);
  registerMcpInstallRoutes(app);
  registerMcpScoreboardRoutes(app);
  registerMcpAllowlistRoutes(app);
  registerMcpHandshakeDiffRoutes(app);

  app.get('/mcp/business', (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=300');
    const business = getBusinessTop100Servers({
      findBySlug: findMcpServerBySlug,
      limit: 100,
    });
    res.render('mcp-business', {
      pageTitle: 'Business Top 100 MCP servers',
      metaDescription:
        'Business-relevance Top 100 MCP servers for SaaS teams — separate from Influzer traffic Top 100. Includes official-status, readiness, and Top 25 OAuth/read-write facts; department allowlists for Sales, Support, Finance, and Ops.',
      canonicalUrl: `${SITE_BASE_URL}/mcp/business`,
      business,
      assetVersion: getHomeAssetVersion(),
      navPath: req.path,
    });
  });

  function renderMcpBrowse(req, res, page) {
    const browse = getMcpBrowsePage(page);
    if (!browse) return res.status(404).render('404', { title: 'Page Not Found' });
    const path = mcpBrowsePath(browse.page);
    res.render('crawl-index', {
      title: browse.page === 1
        ? 'All MCP server listings | Influzer.ai'
        : `All MCP server listings, page ${browse.page} | Influzer.ai`,
      description: 'Every public MCP server listing on Influzer.ai, linked so search and answer engines can fetch the page.',
      canonicalUrl: `${SITE_BASE_URL}${path}`,
      heading: 'All MCP server listings',
      lead: 'Influzer.ai publishes a page for every MCP server in the directory. This index links those pages so search engines and answer engines can fetch them.',
      page: browse.page,
      pages: browse.pages,
      total: browse.total,
      items: browse.servers,
      prevHref: browse.page > 1 ? mcpBrowsePath(browse.page - 1) : '',
      nextHref: browse.page < browse.pages ? mcpBrowsePath(browse.page + 1) : '',
      indexHref: '/mcp/all',
      indexLabel: 'Full MCP directory',
      unitLabel: 'listings',
      assetVersion: getHomeAssetVersion(),
      navPath: req.path,
    });
  }

  app.get('/mcp/browse', (req, res) => renderMcpBrowse(req, res, 1));
  app.get('/mcp/browse/:page', (req, res) => {
    if (req.params.page === '1') return res.redirect(301, '/mcp/browse');
    const page = Number(req.params.page);
    if (!Number.isInteger(page)) return res.status(404).render('404', { title: 'Page Not Found' });
    return renderMcpBrowse(req, res, page);
  });

  /** Page views are only read when the list is sorted by them. */
  async function runDirectorySearch(query, scope) {
    let views = null;
    if (query.sort === 'views') {
      try {
        views = await directoryViews();
      } catch (err) {
        console.error('Listing views unavailable:', err.message);
      }
    }
    return searchDirectory(query, { scope, views });
  }

  async function directoryLocals(req, scope) {
    const result = await runDirectorySearch({ ...req.query, limit: undefined }, scope);
    const shown = result.offset + result.servers.length;
    const query = toQueryString(result.state);
    return {
      directoryShown: shown,
      directoryMoreHref: `${req.path}?${query ? `${query}&` : ''}offset=${shown}`,
      directory: result,
      directoryText: describeResults(result),
      directoryFilterCount: activeFilterCount(result.state),
      directoryRowsHtml: renderResultRows(result.servers, result.highlight),
      directoryPillsHtml: renderCategoryPills(result, req.path),
    };
  }

  app.get('/mcp/all', async (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    const totals = getMcpCatalogTotals();
    const lastUpdated = getMcpLastUpdated();
    // Not the full payload: that put 38 MB of JSON in the page.
    const previewServers = getAllMcpServers().filter(hasIndexedTools).slice(0, 60);
    const heroStats = getMcpHeroStats();
    const canonicalUrl = `${SITE_BASE_URL}/mcp/all`;
    const metaDescription = totals.countSentence
      ? `Search the MCP registry. ${totals.countSentence}.`
      : 'Search the MCP registry. Setup steps and connection URLs.';
    const seoContent = getMcpSeoContent(heroStats, { scope: 'all', pageTitle: 'Full MCP Server Directory' });
    res.render('mcp-index', {
      noindex: isFilteredDirectory(req.query),
      ...(await directoryLocals(req, 'all')),
      catalogScope: 'all',
      listOrderNote: LIST_ORDER.fullDirectory,
      sortCaptions: directorySortCaptions(),
      trustFilters: trustFilterOptions(),
      heroStats,
      pageTitle: 'Full MCP Server Directory',
      metaDescription,
      canonicalUrl,
      ogImage: SITE_DEFAULT_OG_IMAGE,
      seoContent,
      jsonLd: appendFaqToJsonLd(
        buildMcpCollectionJsonLd({
          pageUrl: canonicalUrl,
          pageName: 'Full MCP Server Directory',
          description: metaDescription,
          servers: previewServers,
        }),
        seoContent.faqs,
        canonicalUrl,
      ),
      lastUpdated: lastUpdated.display,
      totalCatalog: totals.total,
      sisterHref: '/mcp',
      sisterLabel: 'Top 100 MCP servers',
      promo: getSitePromo(),
      featuredPromo: getSitePromo('influzer-mcp-discovery'),
      sponsorRail: presentSponsorRail(),
      promoteOffer: getPromoteOffer(),
      otherNews: getDisplayArticles(),
      topicSummaries: getTopicSummaries(),
      discoveryPromo: getDiscoveryPromo({ ref: 'mcp-all', serverCount: totals.total }),
      milestonePromo: getMilestonePromo(totals.total),
      startHere: getStartHereServers({ findBySlug: findMcpServerBySlug, limit: 8 }),
      assetVersion: getHomeAssetVersion(),
    });
  });

  app.get('/mcp', async (req, res) => {
    if (tryMarkdown(req, res)) return;
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    const totals = getMcpCatalogTotals();
    const lastUpdated = getMcpLastUpdated();
    const previewServers = getTop100McpServers().slice(0, 60);
    const heroStats = getMcpHeroStats();
    const canonicalUrl = `${SITE_BASE_URL}/mcp`;
    const metaDescription = totals.countSentence
      ? `Top 100 Model Context Protocol servers. Full registry: ${totals.countSentence}.`
      : 'Top 100 Model Context Protocol servers for AI development.';
    const seoContent = getMcpSeoContent(heroStats, { scope: 'top', pageTitle: 'Top 100 MCP Servers' });
    res.render('mcp-index', {
      noindex: isFilteredDirectory(req.query),
      ...(await directoryLocals(req, 'top')),
      catalogScope: 'top',
      listOrderNote: LIST_ORDER.top100Membership,
      sortCaptions: directorySortCaptions(),
      trustFilters: trustFilterOptions(),
      heroStats,
      pageTitle: 'Find an MCP server',
      metaDescription,
      canonicalUrl,
      ogImage: SITE_DEFAULT_OG_IMAGE,
      seoContent,
      jsonLd: appendFaqToJsonLd(
        buildMcpCollectionJsonLd({
          pageUrl: canonicalUrl,
          pageName: 'Top 100 MCP Servers',
          description: metaDescription,
          servers: previewServers,
        }),
        seoContent.faqs,
        canonicalUrl,
      ),
      lastUpdated: lastUpdated.display,
      totalCatalog: totals.total,
      sisterHref: '/mcp/all',
      sisterLabel: totals.listedLabel ? `Browse all ${totals.listedLabel} servers` : 'Browse the full directory',
      promo: getSitePromo(),
      featuredPromo: getSitePromo('influzer-mcp-discovery'),
      sponsorRail: presentSponsorRail(),
      promoteOffer: getPromoteOffer(),
      otherNews: getDisplayArticles(),
      topicSummaries: getTopicSummaries(),
      discoveryPromo: getDiscoveryPromo({ ref: 'mcp-top', serverCount: totals.total }),
      milestonePromo: getMilestonePromo(totals.total),
      startHere: getStartHereServers({ findBySlug: findMcpServerBySlug, limit: 8 }),
      assetVersion: getHomeAssetVersion(),
    });
  });

  app.get('/mcp/topics', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    const topics = getTopicSummaries();
    const canonicalUrl = `${SITE_BASE_URL}/mcp/topics`;
    const metaDescription =
      'MCP topic guides — browser automation, web scraping, RAG, PDF, OpenAPI, and coding-agent server comparisons with indexed tools.';
    const seoContent = getMcpTopicsIndexSeoContent();
    res.render('mcp-topics-index', {
      pageTitle: 'MCP Topic Guides',
      metaDescription,
      canonicalUrl,
      ogImage: SITE_DEFAULT_OG_IMAGE,
      topics,
      seoContent,
      jsonLd: appendFaqToJsonLd(
        {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'CollectionPage',
              '@id': `${canonicalUrl}#webpage`,
              url: canonicalUrl,
              name: 'MCP Topic Guides',
              description: metaDescription,
            },
          ],
        },
        seoContent.faqs,
        canonicalUrl,
      ),
    });
  });

  app.get('/mcp/topics/:slug', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    const { topic, servers, total } = getServersForTopic(req.params.slug);
    if (!topic) {
      return res.status(404).render('404', { title: 'Topic Not Found' });
    }
    const brandedServers = servers.map((s) => attachBranding(
      s.quality ? { ...s, quality: { ...s.quality, handshake_svg: listingHandshakeSvg(s.quality) } } : s,
    ));
    const relatedTopics = (topic.relatedSlugs || [])
      .map((slug) => getMcpTopicBySlug(slug))
      .filter(Boolean);
    const canonicalUrl = `${SITE_BASE_URL}/mcp/topics/${topic.slug}`;
    const seoContent = getMcpTopicSeoContent(topic, total);
    res.render('mcp-topic', {
      topic,
      servers: brandedServers,
      totalMatches: total,
      relatedTopics,
      pageTitle: topic.title,
      metaDescription: topic.metaDescription,
      canonicalUrl,
      ogImage: SITE_DEFAULT_OG_IMAGE,
      seoContent,
      jsonLd: appendFaqToJsonLd(
        buildMcpCollectionJsonLd({
          pageUrl: canonicalUrl,
          pageName: topic.title,
          description: topic.metaDescription,
          servers: brandedServers,
        }),
        seoContent.faqs,
        canonicalUrl,
      ),
    });
  });

  // Before /mcp/:slug — otherwise "submit" is treated as a server slug
  registerMcpSubmissionRoutes(app);
  registerMcpOwnerRoutes(app);
  registerMcpClaimRoutes(app);

  function renderMissingMcpListing(req, res, assetVersion) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return res.status(404).render('mcp-server', {
      server: null,
      assetVersion,
      navPath: req.path,
      noindex: true,
    });
  }

  /** The newest stored check, the same one the README badge shows. */
  function newestCheck(server) {
    const url = httpsRemoteUrl(server);
    return url ? latestCheck({ url, slug: server.slug }) : null;
  }

  function isSearchEngineBot(ua) {
    return /Googlebot|Google-InspectionTool|bingbot|BingPreview|Applebot|DuckDuckBot|YandexBot|Slurp|Baiduspider/i.test(
      String(ua || ''),
    );
  }

  function renderMcpListingPage(req, res, server, serverRecipes, assetVersion, { noindex = false } = {}) {
    const sponsored = isSponsoredSlug(server.slug);
    if (noindex) {
      res.setHeader('X-Robots-Tag', 'noindex, follow');
    }
    const installSnippets = buildInstallSnippets(server);
    const relatedSurfaces = relatedSurfacesOrNull('mcp', server.slug);
    return res.render('mcp-server', {
      server,
      installSnippets,
      view: buildServerPageView({
        server,
        installSnippets,
        latestCheck: newestCheck(server),
        verification: buildVerificationSummary(server),
        listingLabel: require('./submitFlow/labels').publicLabel(server.listing_check),
        publishedBy: publishedByOrNull(server),
        relatedSurfaces,
      }),
      trust: trustView.trustDetail(server),
      sponsored,
      sponsorBox: presentSponsorBox(),
      relatedServers: getRelatedMcpServers(server, 4),
      serverRecipes: Array.isArray(serverRecipes) ? serverRecipes : [],
      discoveryPromo: getDiscoveryPromo(),
      codeMode: buildCodeModeSummary(server),
      relatedSurfaces,
      assetVersion,
      navPath: req.path,
      noindex,
      robotsContent: noindex ? 'noindex, follow' : undefined,
    });
  }

  app.get('/mcp/:slug/code-mode.zip', (req, res) => {
    if (isReservedMcpPath(req.params.slug)) {
      return res.status(404).type('text/plain').send('No code-mode export for this path.');
    }
    const server = findMcpServerBySlug(req.params.slug);
    const zip = server ? buildCodeModeZip(server) : null;
    if (!zip) {
      return res.status(404).type('text/plain').send('This listing has no indexed tools to export.');
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${zip.filename}"`);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('X-Robots-Tag', 'noindex');
    return res.send(zip.buffer);
  });

  // A redirect keeps the query, so a badge click is still counted.
  const queryOf = (req) => (req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '');
  app.get('/mcp/:slug', async (req, res) => {
    const bot = isSearchEngineBot(req.get('user-agent'));
    // Bots get cacheable HTML without waiting on live handshake probes (GSC 5xx / crawl budget).
    res.setHeader(
      'Cache-Control',
      bot ? 'public, max-age=900' : 'no-cache, no-store, must-revalidate',
    );
    const alias = mcpSlugAlias(req.params.slug);
    // A listing can be renamed to one of these. Then the slug it is sent to leads back here.
    if (alias && findMcpServerBySlug(alias)?.slug !== req.params.slug.trim().toLowerCase()) {
      return res.redirect(301, `/mcp/${alias}${queryOf(req)}`);
    }
    if (isReservedMcpPath(req.params.slug)) {
      return res.status(404).render('404', { title: 'Page Not Found' });
    }
    const catalogServer = findMcpServerBySlug(req.params.slug);
    const assetVersion = getHomeAssetVersion();
    if (!catalogServer) {
      return renderMissingMcpListing(req, res, assetVersion);
    }
    if (catalogServer.slug.toLowerCase() !== req.params.slug.trim().toLowerCase()) {
      return res.redirect(301, `/mcp/${encodeURIComponent(catalogServer.slug)}${queryOf(req)}`);
    }
    recordBadgeClick(req, catalogServer.slug);
    const thinListing = !isSitemapEligibleMcpServer(catalogServer.slug);

    // Never let handshake / snippets / recipes / EJS blow up into the global
    // JSON 500 handler — Google indexes that as "Server error (5xx)".
    try {
      const server = await refreshListingHandshake(catalogServer, probeMcpUrl, {
        budgetMs: bot ? 1 : undefined,
      });
      let serverRecipes = [];
      try {
        const db = await getDatabase();
        serverRecipes = await listRecipesForServer(db, server.slug, 8);
      } catch (err) {
        console.error('Server recipes load failed:', err.message || err);
      }
      return renderMcpListingPage(req, res, server, serverRecipes, assetVersion, {
        noindex: thinListing,
      });
    } catch (err) {
      console.error('MCP listing render failed:', req.params.slug, err.message || err);
      try {
        return renderMcpListingPage(req, res, catalogServer, [], assetVersion, {
          noindex: thinListing,
        });
      } catch (fallbackErr) {
        console.error(
          'MCP listing fallback failed:',
          req.params.slug,
          fallbackErr.message || fallbackErr,
        );
        return renderMissingMcpListing(req, res, assetVersion);
      }
    }
  });

  // Blog post detail
  app.get('/insights/:slug', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    const raw = findBlogPostBySlug(req.params.slug);
    const assetVersion = getHomeAssetVersion();

    if (!raw) {
      return res.status(404).render('blog-post', {
        title: 'Post Not Found',
        post: null,
        relatedPosts: [],
        toc: [],
        turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || '',
        assetVersion,
        navPath: req.path,
        discoveryPromo: getDiscoveryPromo({ ref: 'insights' }),
      });
    }

    const post = mapPostForDisplay(raw);
    const enriched = enrichArticleContentWithToc(post.contentHtml);
    post.contentHtml = enriched.contentHtml;

    return res.render('blog-post', {
      title: post.title,
      post,
      relatedPosts: getRelatedBlogPosts(raw, 3),
      toc: enriched.toc,
      turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || '',
      assetVersion,
      navPath: req.path,
      discoveryPromo: getDiscoveryPromo({ ref: 'insights' }),
    });
  });

  // Policy and support pages (registry design)
  const legalPages = {
    '/terms': {
      view: 'terms',
      pageTitle: 'Terms and Conditions',
      metaDescription:
        'Terms for the Influzer.ai MCP directory, Discovery MCP, newsletter, accounts, and free tools.',
    },
    '/privacy': {
      view: 'privacy',
      pageTitle: 'Privacy Policy',
      metaDescription:
        'What Influzer.ai collects for the MCP directory, Discovery MCP, accounts, newsletter, and free tools, and how to ask for deletion.',
    },
    '/cookie': {
      view: 'cookie',
      pageTitle: 'Cookie Policy',
      metaDescription:
        'Cookies and local storage on Influzer.ai: session, Google Analytics, and AdSense on the logo generator.',
    },
    '/support': {
      view: 'support',
      pageTitle: 'Contact Influzer',
      metaDescription:
        'Contact Influzer at hello@influzer.ai for MCP listings, Discovery MCP, the newsletter, privacy requests, and sponsored placements.',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'ContactPage',
        url: `${SITE_BASE_URL}/support`,
        mainEntity: {
          '@type': 'Organization',
          name: 'Influzer.ai',
          url: SITE_BASE_URL,
          email: 'hello@influzer.ai',
          contactPoint: {
            '@type': 'ContactPoint',
            email: 'hello@influzer.ai',
            contactType: 'customer support',
            url: `${SITE_BASE_URL}/support`,
          },
        },
      },
    },
  };

  function renderLegalPage(req, res) {
    const page = legalPages[req.path];
    if (!page) return res.status(404).end();
    if (tryMarkdown(req, res)) return;
    // The privacy page follows switches, so no visitor may keep reading an older version of it.
    res.setHeader('Cache-Control', ['/privacy', '/terms'].includes(req.path) ? 'no-cache' : 'public, max-age=3600');
    return res.render(page.view, {
      pageTitle: page.pageTitle,
      metaDescription: page.metaDescription,
      canonicalUrl: `${SITE_BASE_URL}${req.path}`,
      assetVersion: getHomeAssetVersion(),
      navPath: req.path,
      jsonLd: page.jsonLd || null,
      businessBlueprint: require('./businessBeta/blueprint/offer').businessBlueprintEnabled(),
      blueprintAi: require('./businessBeta/blueprint/aiDraft').enabled(),
      blueprintAuto: require('./businessBeta/blueprint/aiDraft').automatic(),
    });
  }

  app.get('/methodology', (req, res) => {
    const page = getMethodology();
    res.render('methodology', {
      page,
      trust: trustView.trustMethodology(),
      assetVersion: getHomeAssetVersion(),
      navPath: req.path,
    });
  });

  app.get('/about', (req, res) => {
    if (tryMarkdown(req, res)) return;
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.render('about', {
      pageTitle: 'About',
      metaDescription: HOME_DESCRIPTION,
      canonicalUrl: `${SITE_BASE_URL}/about`,
      assetVersion: getHomeAssetVersion(),
      navPath: req.path,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        url: `${SITE_BASE_URL}/about`,
        name: HOME_SENTENCE,
        description: HOME_DESCRIPTION,
        mainEntity: { '@id': `${SITE_BASE_URL}/#organization` },
      },
    });
  });

  app.get(['/terms', '/privacy', '/cookie', '/support'], renderLegalPage);
  app.get(['/contact', '/contact.html', '/support.html'], (req, res) => {
    res.redirect(301, '/support');
  });
  app.get('/privacy.html', (req, res) => res.redirect(301, '/privacy'));
  app.get('/terms.html', (req, res) => res.redirect(301, '/terms'));
  app.get('/cookie.html', (req, res) => res.redirect(301, '/cookie'));

  app.get('/llms.txt', (req, res) => {
    const copy = getMcpHeroStats().copy || {};
    res.type('text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buildLlmsTxt(copy));
  });

  // Serve robots.txt
  app.get('/robots.txt', (req, res) => {
    res.type('text/plain');
    res.sendFile(path.join(__dirname, '..', 'public', 'robots.txt'));
  });

  function todayIsoDate() {
    return new Date().toISOString().slice(0, 10);
  }

  function renderUrlset(urls) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (url) => `  <url>
    <loc>${escapeXml(url.loc)}</loc>
    <lastmod>${escapeXml(url.lastmod)}</lastmod>
    <changefreq>${escapeXml(url.changefreq)}</changefreq>
    <priority>${escapeXml(url.priority)}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>`;
  }

  async function buildCoreSitemapUrls() {
    const posts = getAllBlogPosts();
    const newsItems = getAllNewsItems();
    const latestPostDate = posts.length ? posts[0].date : todayIsoDate();
    const latestNewsDate = newsItems.length ? newsItems[0].date : latestPostDate;
    const lastUpdatedRaw = getMcpLastUpdated().iso;
    const mcpLastMod = lastUpdatedRaw ? String(lastUpdatedRaw).slice(0, 10) : latestPostDate;
    const staticUrls = [
      { loc: `${SITE_BASE_URL}/`, lastmod: latestPostDate, changefreq: 'weekly', priority: '1.0' },
      { loc: `${SITE_BASE_URL}/video-converter`, lastmod: '2025-01-16', changefreq: 'monthly', priority: '0.8' },
      { loc: `${SITE_BASE_URL}/video-to-gif`, lastmod: '2025-01-16', changefreq: 'monthly', priority: '0.8' },
      { loc: `${SITE_BASE_URL}/video-metadata`, lastmod: '2025-01-16', changefreq: 'monthly', priority: '0.8' },
      { loc: `${SITE_BASE_URL}/meme-generator`, lastmod: '2025-01-16', changefreq: 'monthly', priority: '0.8' },
      { loc: `${SITE_BASE_URL}/insights`, lastmod: latestPostDate, changefreq: 'daily', priority: '0.9' },
      { loc: `${SITE_BASE_URL}/news`, lastmod: latestNewsDate, changefreq: 'daily', priority: '0.88' },
      { loc: `${SITE_BASE_URL}/mcp`, lastmod: mcpLastMod, changefreq: 'weekly', priority: '0.9' },
      { loc: `${SITE_BASE_URL}/mcp/all`, lastmod: mcpLastMod, changefreq: 'weekly', priority: '0.85' },
      ...getMcpBrowsePaths().map((browsePath) => ({
        loc: `${SITE_BASE_URL}${browsePath}`,
        lastmod: mcpLastMod,
        changefreq: 'weekly',
        priority: '0.5',
      })),
      ...getWebmcpBrowsePaths().map((browsePath) => ({
        loc: `${SITE_BASE_URL}${browsePath}`,
        lastmod: mcpLastMod,
        changefreq: 'weekly',
        priority: '0.5',
      })),
      { loc: `${SITE_BASE_URL}/mcp/submit`, lastmod: latestPostDate, changefreq: 'weekly', priority: '0.8' },
      { loc: `${SITE_BASE_URL}/methodology`, lastmod: latestPostDate, changefreq: 'monthly', priority: '0.7' },
      { loc: `${SITE_BASE_URL}/llms.txt`, lastmod: latestPostDate, changefreq: 'weekly', priority: '0.4' },
      { loc: `${SITE_BASE_URL}/mcp/topics`, lastmod: latestPostDate, changefreq: 'weekly', priority: '0.82' },
      { loc: `${SITE_BASE_URL}/mcp/discovery/setup`, lastmod: latestPostDate, changefreq: 'monthly', priority: '0.88' },
      { loc: `${SITE_BASE_URL}/mcp/discovery/starters`, lastmod: latestPostDate, changefreq: 'monthly', priority: '0.86' },
      { loc: `${SITE_BASE_URL}/mcp/discovery/skill`, lastmod: latestPostDate, changefreq: 'monthly', priority: '0.86' },
      { loc: `${SITE_BASE_URL}/mcp/probe`, lastmod: latestPostDate, changefreq: 'monthly', priority: '0.84' },
      { loc: `${SITE_BASE_URL}/mcp/badge`, lastmod: latestPostDate, changefreq: 'monthly', priority: '0.84' },
      { loc: `${SITE_BASE_URL}/mcp/check`, lastmod: latestPostDate, changefreq: 'monthly', priority: '0.84' },
      { loc: `${SITE_BASE_URL}/mcp/scoreboard`, lastmod: latestPostDate, changefreq: 'daily', priority: '0.88' },
      { loc: `${SITE_BASE_URL}/mcp/allowlist`, lastmod: latestPostDate, changefreq: 'weekly', priority: '0.86' },
      { loc: `${SITE_BASE_URL}/mcp/business`, lastmod: latestPostDate, changefreq: 'weekly', priority: '0.87' },
      { loc: `${SITE_BASE_URL}/mcp/changes`, lastmod: latestPostDate, changefreq: 'daily', priority: '0.86' },
      { loc: `${SITE_BASE_URL}/mcp/promote`, lastmod: latestPostDate, changefreq: 'monthly', priority: '0.7' },
      { loc: `${SITE_BASE_URL}/mcp/promote/terms`, lastmod: latestPostDate, changefreq: 'monthly', priority: '0.55' },
      { loc: `${SITE_BASE_URL}/modelspend`, lastmod: latestPostDate, changefreq: 'weekly', priority: '0.87' },
      { loc: `${SITE_BASE_URL}/recipes`, lastmod: latestPostDate, changefreq: 'weekly', priority: '0.86' },
      { loc: `${SITE_BASE_URL}/logo-generator`, lastmod: '2025-01-16', changefreq: 'monthly', priority: '0.7' },
      { loc: `${SITE_BASE_URL}/terms`, lastmod: '2026-12-23', changefreq: 'yearly', priority: '0.5' },
      { loc: `${SITE_BASE_URL}/privacy`, lastmod: '2026-10-24', changefreq: 'yearly', priority: '0.5' },
      { loc: `${SITE_BASE_URL}/cookie`, lastmod: '2026-10-24', changefreq: 'yearly', priority: '0.5' },
      { loc: `${SITE_BASE_URL}/support`, lastmod: '2026-10-24', changefreq: 'yearly', priority: '0.5' },
      { loc: `${SITE_BASE_URL}/about`, lastmod: '2026-12-03', changefreq: 'yearly', priority: '0.5' },
    ];
    const postUrls = posts.map((post) => ({
      loc: `${SITE_BASE_URL}/insights/${post.slug}`,
      lastmod: post.date,
      changefreq: 'monthly',
      priority: '0.7',
    }));
    const newsUrls = newsItems.map((item) => ({
      loc: `${SITE_BASE_URL}/news/${item.slug}`,
      lastmod: item.date,
      changefreq: 'weekly',
      priority: '0.65',
    }));
    const topicUrls = getTopicSummaries().map((t) => ({
      loc: `${SITE_BASE_URL}/mcp/topics/${t.slug}`,
      lastmod: latestPostDate,
      changefreq: 'weekly',
      priority: '0.75',
    }));
    let recipeUrls = [];
    try {
      const db = await getDatabase();
      recipeUrls = await getSitemapRecipeEntries(db);
    } catch (err) {
      console.error('Sitemap recipes load failed:', err.message || err);
    }
    return [...staticUrls, ...postUrls, ...newsUrls, ...topicUrls, ...recipeUrls];
  }

  function buildMcpSitemapUrls() {
    const lastUpdatedRaw = getMcpLastUpdated().iso;
    const mcpLastMod = lastUpdatedRaw ? String(lastUpdatedRaw).slice(0, 10) : todayIsoDate();
    return getSitemapMcpServers().map((s) => ({
      loc: `${SITE_BASE_URL}/mcp/${s.slug}`,
      lastmod: mcpLastMod,
      changefreq: 'monthly',
      priority: '0.6',
    }));
  }

  // Sitemap index — split so Google can prioritize core / MCP over WebMCP.
  app.get('/sitemap.xml', (req, res) => {
    const lastmod = todayIsoDate();
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${SITE_BASE_URL}/sitemap-core.xml</loc>
    <lastmod>${lastmod}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${SITE_BASE_URL}/sitemap-mcp.xml</loc>
    <lastmod>${lastmod}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${SITE_BASE_URL}/sitemap-webmcp.xml</loc>
    <lastmod>${lastmod}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${SITE_BASE_URL}/sitemap-vendors.xml</loc>
    <lastmod>${lastmod}</lastmod>
  </sitemap>
</sitemapindex>`;
    res.type('application/xml');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(xml);
  });

  app.get('/sitemap-core.xml', async (req, res) => {
    const urls = await buildCoreSitemapUrls();
    res.type('application/xml');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(renderUrlset(urls));
  });

  app.get('/sitemap-mcp.xml', (req, res) => {
    res.type('application/xml');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(renderUrlset(buildMcpSitemapUrls()));
  });

  app.get('/sitemap-webmcp.xml', (req, res) => {
    res.type('application/xml');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(renderUrlset(getWebmcpSitemapEntries()));
  });

  app.get('/sitemap-vendors.xml', (req, res) => {
    res.type('application/xml');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(renderUrlset(getVendorSitemapEntries()));
  });


  // Serve footer.html with cache-busting headers
  app.get('/footer.html', (req, res) => {
    const footerPath = path.join(__dirname, '..', 'public', 'footer.html');
    // Add cache-busting headers to prevent stale footer
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.sendFile(footerPath);
  });

  // ================================
  // Service Pages (EJS Templates)
  // ================================

  // Video Converter (AVI to MP4)
  app.get('/video-converter', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.render('video-converter');
  });

  // Video to GIF Converter
  app.get('/video-to-gif', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.render('video-to-gif');
  });

  // Video Metadata Extractor
  app.get('/video-metadata', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.render('video-metadata');
  });

  // Meme Generator
  app.get('/meme-generator', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.render('meme-generator');
  });

  // Serve admin dashboard (protected by adminService middleware - must be after admin service is initialized)
  // Note: Admin route is handled in adminService.js
}

module.exports = {
  initializeStaticService,
  warmHomeStats,
  getAllBlogPosts,
  findBlogPostBySlug,
};

