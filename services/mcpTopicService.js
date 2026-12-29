/**
 * Match MCP catalog servers to topic hub definitions.
 * Curated preferredSlugs + Top 100 dominate; keyword/pattern scoring is secondary.
 */

const { getAllMcpServers, getTop100McpServers, findMcpServerBySlug, isInTop100 } = require('./mcpDirectoryService');
const { getMcpTopicBySlug, getAllMcpTopics } = require('../data/mcp-topics');
const { isGeneratedOrLowQuality, meaningfulSlugTokens, qualityTieBreak } = require('./mcpDiscoveryRelevance');

/** More matching tools than this say little about the topic. Without it, large servers fill the top of every list. */
const MAX_TOOL_HITS = 3;

/**
 * Whole words only: "rest" is not in "restaurant". Word forms count for longer
 * keywords: scrape, scraping, scraper; repository, repositories.
 */
const stemOf = (keyword) => keyword.replace(/[esy]$/, '');
const keywordRes = new Map();
function hasKeyword(text, keyword) {
  let re = keywordRes.get(keyword);
  if (!re) {
    const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const stem = escape(stemOf(keyword));
    // "contacts" also means "contact". Other bare stems, such as "scrap", are different words.
    const endings = `(?:e?s|ies|ing|ed|ers?|ions?)${keyword.endsWith('s') ? '?' : ''}`;
    const forms = keyword.length >= 5 ? `|${stem}${endings}` : '';
    re = new RegExp(`(?:^|[^a-z0-9])(?:${escape(keyword)}s?${forms})(?![a-z0-9])`);
    keywordRes.set(keyword, re);
  }
  return re.test(text);
}

/** Every form of a keyword contains its stem, so a server without any stem of a topic is not about it. */
const stemsByTopic = new WeakMap();
function mayMatch(topic, slug, text) {
  let stems = stemsByTopic.get(topic);
  if (!stems) stemsByTopic.set(topic, (stems = (topic.keywords || []).map((kw) => stemOf(String(kw).toLowerCase()))));
  return stems.some((stem) => text.includes(stem) || slug.includes(stem));
}

/**
 * A server belongs to a topic when its own name or description says so. The
 * category is too broad ("Automation") and only adds a point. Tool
 * descriptions are left out: with thousands of tool lists, some tool somewhere
 * mentions almost every keyword.
 * @param {import('../data/mcp-topics').MCP_TOPICS[0]} topic
 * @param {object} server
 */
function scoreServerForTopic(topic, server) {
  const text = `${server.name} ${server.description || ''}`.toLowerCase();
  const slug = String(server.slug || '').toLowerCase();
  if (!mayMatch(topic, slug, text)) return 0;
  // Without the registry prefix, or every io-github-* listing is about GitHub.
  const slugTokens = meaningfulSlugTokens(slug);
  let score = 0;
  let keywordHits = 0;
  let toolPatternHits = 0;

  for (const kw of topic.keywords || []) {
    const k = String(kw).toLowerCase();
    // Prefer slug/name token hits over loose description substring matches.
    const name = String(server.name || '').toLowerCase();
    if (slug === k || slugTokens.some((token) => hasKeyword(token, k)) || name === k || name.split(/\s+/).includes(k)) {
      score += 14;
      keywordHits += 1;
    } else if (hasKeyword(text, k)) {
      score += 3;
      keywordHits += 1;
    }
  }

  if (keywordHits === 0) return 0;

  for (const tool of server.tools || []) {
    if (toolPatternHits >= MAX_TOOL_HITS) break;
    if ((topic.toolPatterns || []).some((pat) => pat.test(String(tool.name || '')))) {
      score += 12;
      toolPatternHits += 1;
    }
  }

  if ((topic.categories || []).includes(server.category)) score += 1;
  if (server.official) score += 2;
  score += Math.min(server.stars || 0, 5000) / 2500;
  score += Math.min((server.tools?.length || 0) * 0.2, 4);
  if (isInTop100(server.slug)) score += 15;
  if (isGeneratedOrLowQuality(server)) score -= 40;

  return score;
}

/**
 * @param {string} topicSlug
 * @param {{ limit?: number, minScore?: number, includeGenerated?: boolean, keep?: (server: object) => boolean }} [opts]
 */
function getServersForTopic(topicSlug, opts = {}) {
  const topic = getMcpTopicBySlug(topicSlug);
  if (!topic) return { topic: null, servers: [], total: 0 };

  const limit = opts.limit ?? 60;
  const minScore = opts.minScore ?? 18;
  const includeGenerated = Boolean(opts.includeGenerated);
  const keep = opts.keep || (() => true);

  const preferred = [];
  const seen = new Set();
  for (const slug of topic.preferredSlugs || []) {
    const server = findMcpServerBySlug(slug);
    if (!server || seen.has(server.slug) || !keep(server)) continue;
    if (!includeGenerated && isGeneratedOrLowQuality(server)) continue;
    seen.add(server.slug);
    preferred.push(server);
  }

  const top100Boost = new Set(getTop100McpServers().map((s) => s.slug));
  const ranked = getAllMcpServers()
    .filter((server) => !seen.has(server.slug) && keep(server))
    .filter((server) => includeGenerated || !isGeneratedOrLowQuality(server))
    .map((server) => ({
      server,
      score: scoreServerForTopic(topic, server),
    }))
    .filter((row) => row.score >= minScore)
    .map((row) => ({ ...row, tie: qualityTieBreak(row.server, { inTop100: top100Boost.has(row.server.slug) }) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.tie - a.tie ||
        (b.server.stars || 0) - (a.server.stars || 0) ||
        String(a.server.slug).localeCompare(String(b.server.slug)),
    );

  // Prefer Top 100 topical matches ahead of long-tail noise within the scored set.
  ranked.sort((a, b) => {
    const aTop = top100Boost.has(a.server.slug) ? 1 : 0;
    const bTop = top100Boost.has(b.server.slug) ? 1 : 0;
    if (aTop !== bTop) return bTop - aTop;
    return b.score - a.score || b.tie - a.tie;
  });

  const rest = ranked.map((r) => r.server);
  const combined = [...preferred, ...rest];
  const total = combined.length;

  return {
    topic,
    servers: typeof limit === 'number' && limit >= 0 ? combined.slice(0, limit) : combined,
    total,
    preferred_count: preferred.length,
  };
}

// Scoring the whole directory for every topic takes about a quarter of a second and blocks every other request, so the
// result is kept for as long as the directory itself: getAllMcpServers returns a new list when the directory changes.
const summariesByCatalog = new WeakMap();

function getTopicSummaries() {
  const catalog = getAllMcpServers();
  if (!summariesByCatalog.has(catalog)) summariesByCatalog.set(catalog, computeTopicSummaries());
  return summariesByCatalog.get(catalog).map((summary) => ({ ...summary }));
}

function computeTopicSummaries() {
  return getAllMcpTopics().map((topic) => {
    const { total } = getServersForTopic(topic.slug, { limit: 0, minScore: 10 });
    return {
      slug: topic.slug,
      title: topic.title,
      shortTitle: topic.shortTitle,
      metaDescription: topic.metaDescription,
      matchCount: total,
    };
  });
}

module.exports = {
  hasKeyword,
  mayMatch,
  getServersForTopic,
  getTopicSummaries,
  computeTopicSummaries,
  scoreServerForTopic,
};
