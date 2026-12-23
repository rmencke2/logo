/**
 * Match MCP catalog servers to topic hub definitions.
 * Curated preferredSlugs + Top 100 dominate; keyword/pattern scoring is secondary.
 */

const { getAllMcpServers, getTop100McpServers, findMcpServerBySlug, isInTop100 } = require('./mcpDirectoryService');
const { getMcpTopicBySlug, getAllMcpTopics } = require('../data/mcp-topics');
const { isGeneratedOrLowQuality, qualityTieBreak } = require('./mcpDiscoveryRelevance');

function haystack(server) {
  const toolText = (server.tools || [])
    .map((t) => `${t.name} ${t.description || ''}`)
    .join(' ');
  return `${server.name} ${server.description || ''} ${server.category || ''} ${toolText}`.toLowerCase();
}

/**
 * @param {import('../data/mcp-topics').MCP_TOPICS[0]} topic
 * @param {object} server
 */
function scoreServerForTopic(topic, server) {
  const text = haystack(server);
  const slug = String(server.slug || '').toLowerCase();
  let score = 0;
  let keywordHits = 0;
  let toolPatternHits = 0;

  for (const kw of topic.keywords || []) {
    const k = String(kw).toLowerCase();
    // Prefer slug/name token hits over loose description substring matches.
    const name = String(server.name || '').toLowerCase();
    if (slug === k || slug.split('-').includes(k) || name === k || name.split(/\s+/).includes(k)) {
      score += 14;
      keywordHits += 1;
    } else if (text.includes(k)) {
      score += 3;
      keywordHits += 1;
    }
  }

  for (const tool of server.tools || []) {
    const toolStr = `${tool.name} ${tool.description || ''}`;
    for (const pat of topic.toolPatterns || []) {
      if (pat.test(toolStr)) {
        score += 12;
        toolPatternHits += 1;
        break;
      }
    }
  }

  // Require slug/name keyword or a real tool-pattern hit — not category/stars alone.
  if (keywordHits === 0 && toolPatternHits === 0) return 0;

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
 * @param {{ limit?: number, minScore?: number, includeGenerated?: boolean }} [opts]
 */
function getServersForTopic(topicSlug, opts = {}) {
  const topic = getMcpTopicBySlug(topicSlug);
  if (!topic) return { topic: null, servers: [], total: 0 };

  const limit = opts.limit ?? 60;
  const minScore = opts.minScore ?? 18;
  const includeGenerated = Boolean(opts.includeGenerated);

  const preferred = [];
  const seen = new Set();
  for (const slug of topic.preferredSlugs || []) {
    const server = findMcpServerBySlug(slug);
    if (!server || seen.has(server.slug)) continue;
    if (!includeGenerated && isGeneratedOrLowQuality(server)) continue;
    seen.add(server.slug);
    preferred.push(server);
  }

  const top100Boost = new Set(getTop100McpServers().map((s) => s.slug));
  const ranked = getAllMcpServers()
    .filter((server) => !seen.has(server.slug))
    .filter((server) => includeGenerated || !isGeneratedOrLowQuality(server))
    .map((server) => ({
      server,
      score: scoreServerForTopic(topic, server),
      tie: qualityTieBreak(server, { inTop100: top100Boost.has(server.slug) }),
    }))
    .filter((row) => row.score >= minScore)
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
  getServersForTopic,
  getTopicSummaries,
  computeTopicSummaries,
  scoreServerForTopic,
};
