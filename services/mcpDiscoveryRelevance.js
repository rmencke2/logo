/**
 * Discovery search / stack / recommend relevance helpers.
 * Text match drives inclusion; quality signals are tie-breakers only.
 */

const { qualityRankBoost } = require('../scripts/utils/mcp-quality');

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Slug tokens with registry namespace prefixes stripped (io-github-*, com-github-*, …)
 * so a query for "github" does not match every GitHub-hosted package id.
 * @param {string} slug
 * @returns {string[]}
 */
function meaningfulSlugTokens(slug) {
  const parts = String(slug || '')
    .toLowerCase()
    .split(/[-_./]+/)
    .filter(Boolean);
  if (parts.length >= 3 && (parts[0] === 'io' || parts[0] === 'com') && (parts[1] === 'github' || parts[1] === 'gitlab')) {
    return parts.slice(2);
  }
  if (parts.length >= 2 && parts[0] === 'github') {
    // github-repos-manager… keeps "repos", "manager" — first token still matches query "github"
    return parts;
  }
  return parts;
}

/** @param {string} name */
function stripRegistryNamePrefix(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/^io\.github\.[^/]+\//, '')
    .replace(/^com\.github\.[^/]+\//, '')
    .replace(/^io\.github\./, '')
    .replace(/^com\.github\./, '');
}

const STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'for',
  'to',
  'of',
  'in',
  'on',
  'at',
  'by',
  'with',
  'from',
  'into',
  'that',
  'this',
  'these',
  'those',
  'using',
  'use',
  'used',
  'via',
  'as',
  'is',
  'are',
  'be',
  'been',
  'was',
  'were',
  'it',
  'its',
  'my',
  'our',
  'your',
  'their',
  'server',
  'servers',
  'mcp',
  'tool',
  'tools',
  'bot',
  'agent',
  'agents',
  'app',
  'apps',
  'api',
  'workflow',
  'workflows',
  'stack',
  'build',
  'building',
  'create',
  'creating',
  'make',
  'making',
  'help',
  'need',
  'needs',
  'want',
  'wants',
  'please',
  'me',
  'i',
  'we',
  'you',
  'reads',
  'read',
  'writes',
  'write',
  'writing',
  'reading',
  'support',
  'supports',
  'only',
  'no',
  'not',
  'none',
  'https',
  'http',
  'remote',
  'local',
  'auth',
  'top',
  '100',
]);

const CAPABILITY_WORDS = new Set([
  'read',
  'reads',
  'write',
  'writes',
  'search',
  'scrape',
  'browse',
  'automate',
  'automation',
  'query',
  'sync',
  'notify',
  'ticket',
  'issue',
  'pr',
  'deploy',
]);

/**
 * @param {object} server
 * @returns {boolean}
 */
function isGeneratedOrLowQuality(server) {
  const slug = String(server.slug || '').toLowerCase();
  const name = String(server.name || '').toLowerCase();
  const tools = Array.isArray(server.tools) ? server.tools.length : 0;
  // The weekly import relabels some registry rows "discovered". They are the same rows.
  const fromRegistry = server.source === 'official-registry' || (server.source === 'discovered' && Boolean(server.registry_name));

  if (slug.startsWith('ai-getvda-') || name.startsWith('ai.getvda/')) return true;
  if (/stack-generator$/i.test(slug)) return true;
  if (fromRegistry && tools === 0 && !server.github_url) return true;
  if (tools === 0 && server.quality?.demoware_tier === 'thin' && fromRegistry) {
    return true;
  }
  return false;
}

/**
 * @param {string} text
 * @returns {string[]}
 */
function significantWords(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s._/-]+/g, ' ')
    .split(/[\s/_-]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
}

/**
 * @param {object} server
 * @returns {string}
 */
function haystack(server) {
  const toolText = (server.tools || [])
    .map((t) => `${t.name} ${t.description || ''}`)
    .join(' ');
  return `${server.name} ${server.description || ''} ${server.category || ''} ${toolText}`.toLowerCase();
}

/**
 * Does a tool name contain the word as a word? "rag" is in rag_query, not in
 * get_coverage or storage. Longer words may continue: scrape, scraper.
 */
function toolNameHasWord(toolName, word) {
  const tokens = String(toolName || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/);
  return tokens.some((token) => token === word || token === `${word}s` || (word.length >= 4 && token.startsWith(word)));
}

/** The same rule for running text: "pr" is not in "product". */
function textWordRe(word) {
  return new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(word)}${word.length >= 4 ? '' : 's?(?![a-z0-9])'}`);
}

/**
 * Pure text/slug relevance. tier 0 = no match (exclude from counts).
 * @param {object} server
 * @param {string} query
 * @returns {{ tier: number, score: number, reason: string }}
 */
function textRelevance(server, query) {
  const q = String(query || '')
    .toLowerCase()
    .trim();
  if (!q) return { tier: 0, score: 0, reason: 'empty' };

  const slug = String(server.slug || '').toLowerCase();
  const name = String(server.name || '').toLowerCase();
  const text = haystack(server);
  const slugParts = meaningfulSlugTokens(slug);

  if (slug === q || name === q) {
    return { tier: 4, score: 1000, reason: 'exact_slug_or_name' };
  }
  // Prefix on slug/name — but do not treat registry namespaces like "io-github-*" as a github hit.
  if (slug.startsWith(`${q}-`) || name.startsWith(q)) {
    return { tier: 3, score: 800, reason: 'prefix' };
  }
  if (slugParts.includes(q)) {
    return { tier: 2, score: 650, reason: 'slug_token' };
  }
  // Name contains as a whole word; ignore reverse-DNS registry prefixes (io.github.*).
  const nameForMatch = stripRegistryNamePrefix(name);
  if (
    nameForMatch === q ||
    new RegExp(`(^|[^a-z0-9])${escapeRegExp(q)}([^a-z0-9]|$)`).test(nameForMatch)
  ) {
    return { tier: 2, score: 600, reason: 'name_contains' };
  }

  const words = significantWords(q);
  if (!words.length) return { tier: 0, score: 0, reason: 'stopwords_only' };

  let wordHits = 0;
  let toolHits = 0;
  for (const word of words) {
    const inTool = (server.tools || []).some((tool) => toolNameHasWord(tool.name, word));
    if (inTool) toolHits += 1;
    // The cheap substring test first: most servers fail it.
    if (inTool || slugParts.includes(word) || (text.includes(word) && textWordRe(word).test(text))) wordHits += 1;
  }

  // Single-token queries: description-only hits are too noisy (e.g. "github" in setup text).
  // Require slug/name (handled above) or a tool-name hit.
  if (words.length === 1) {
    if (toolHits > 0) {
      return { tier: 1, score: 100 + toolHits * 20, reason: 'tool_name' };
    }
    return { tier: 0, score: 0, reason: 'single_token_desc_only' };
  }

  if (text.includes(q) && wordHits >= words.length) {
    return { tier: 2, score: 500 + toolHits * 10, reason: 'phrase_in_text' };
  }

  const needed = Math.ceil(words.length * 0.75);
  if (wordHits >= needed) {
    return {
      tier: 1,
      score: 120 + wordHits * 40 + toolHits * 25,
      reason: toolHits ? 'words_and_tools' : 'words_in_text',
    };
  }

  return { tier: 0, score: 0, reason: 'no_match' };
}

/**
 * Tie-breaker only — never used for inclusion.
 * @param {object} server
 * @param {{ inTop100?: boolean }} [opts]
 */
function qualityTieBreak(server, opts = {}) {
  let score = 0;
  if (server.official) score += 4;
  score += Math.min(Number(server.stars) || 0, 5000) / 1000;
  score += Math.min((server.tools || []).length, 20) * 0.25;
  if (opts.inTop100) score += 8;
  score += qualityRankBoost(server.quality) * 0.5;
  if (isGeneratedOrLowQuality(server)) score -= 50;
  return score;
}

/**
 * @param {object[]} servers
 * @param {string} query
 * @param {{
 *   includeGenerated?: boolean,
 *   top100Slugs?: Set<string>,
 *   minTier?: number,
 *   limit?: number,
 * }} [opts]
 */
function rankByRelevance(servers, query, opts = {}) {
  const includeGenerated = Boolean(opts.includeGenerated);
  const top100Slugs = opts.top100Slugs || new Set();
  const minTier = opts.minTier ?? 1;
  const limit = opts.limit;

  let hiddenGenerated = 0;
  const ranked = [];

  for (const server of servers) {
    const generated = isGeneratedOrLowQuality(server);
    const rel = textRelevance(server, query);
    if (rel.tier < minTier || rel.score <= 0) continue;
    if (generated && !includeGenerated) {
      hiddenGenerated += 1;
      continue;
    }
    ranked.push({
      server,
      tier: rel.tier,
      relevance: rel.score,
      reason: rel.reason,
      generated,
      tie: qualityTieBreak(server, { inTop100: top100Slugs.has(server.slug) }),
    });
  }

  ranked.sort(
    (a, b) =>
      b.tier - a.tier ||
      b.relevance - a.relevance ||
      b.tie - a.tie ||
      (b.server.stars || 0) - (a.server.stars || 0) ||
      String(a.server.slug).localeCompare(String(b.server.slug)),
  );

  const totalMatches = ranked.length;
  const sliced = typeof limit === 'number' ? ranked.slice(0, limit) : ranked;
  return {
    ranked: sliced,
    total_matches: totalMatches,
    shown: sliced.length,
    hidden_generated: hiddenGenerated,
    no_good_match: totalMatches === 0,
  };
}

/**
 * Extract named product/capability slots from a free-text goal.
 * Products come from capitalized tokens and significant non-capability words;
 * catalog lookup decides whether a product exists (no hard-coded query cases).
 * @param {string} goal
 * @returns {{ products: string[], capabilities: string[], residual: string[] }}
 */
function extractGoalSlots(goal) {
  const raw = String(goal || '').trim();
  const products = [];
  const seen = new Set();

  // Capitalized / CamelCase runs: Zendesk, Linear, GitHub, PostgreSQL
  const proper = raw.match(/\b[A-Z][a-zA-Z0-9+#.]*(?:\s+[A-Z][a-zA-Z0-9+#.]*)*\b/g) || [];
  for (const p of proper) {
    const key = p.toLowerCase().trim();
    if (!key || STOPWORDS.has(key) || CAPABILITY_WORDS.has(key) || seen.has(key)) continue;
    // Skip sentence starters that are common English when alone and short?
    if (key === 'i' || key.length < 2) continue;
    seen.add(key);
    products.push(p.trim());
  }

  const words = significantWords(raw);
  const capabilities = [];
  const residual = [];
  for (const w of words) {
    if (CAPABILITY_WORDS.has(w)) {
      capabilities.push(w);
      continue;
    }
    if (seen.has(w)) continue;
    // Prefer leftovers that look like product tokens (not pure capability prose)
    residual.push(w);
  }

  return { products, capabilities, residual };
}

/**
 * Probe presentation: distinct states + reasons for UI/text honesty.
 * @param {object} server
 * @param {object|null} quality
 */
function buildProbePresentation(server, quality) {
  const live = quality?.live_status || 'not_probed';
  const transport = String(server.transport || '').toLowerCase();
  const remote = server.mcp_endpoint || server.deployment_url || server.connection_url || null;
  const hasHttps = remote && /^https:\/\//i.test(String(remote));

  let probe_state = 'not_probed';
  let probe_reason = 'not_yet_scheduled';
  let probe_label = 'Not probed yet';

  if (live === 'live_ok') {
    probe_state = 'probed_ok';
    probe_reason = 'handshake_ok';
    probe_label = 'Probed OK';
  } else if (live === 'auth_required') {
    probe_state = 'probed_failing';
    probe_reason = 'auth_required';
    probe_label = 'Probed — auth required';
  } else if (live === 'unreachable') {
    probe_state = 'probed_failing';
    probe_reason = 'unreachable';
    probe_label = 'Probed — unreachable';
  } else if (live === 'local_unprobed' || ((transport === 'stdio' || transport === 'local') && !hasHttps)) {
    probe_state = 'not_probed';
    probe_reason = 'local_stdio_only';
    probe_label = 'Local only — cannot probe remotely';
  } else if (live === 'not_probed') {
    probe_state = 'not_probed';
    probe_reason = hasHttps ? 'not_yet_scheduled' : 'no_remote_endpoint';
    probe_label = hasHttps ? 'Not probed yet' : 'No remote endpoint to probe';
  }

  return {
    probe_state,
    probe_reason,
    probe_label,
    live_status: live,
    live_status_label: quality?.live_status_label || probe_label,
  };
}

module.exports = {
  STOPWORDS,
  meaningfulSlugTokens,
  isGeneratedOrLowQuality,
  significantWords,
  haystack,
  textRelevance,
  qualityTieBreak,
  rankByRelevance,
  extractGoalSlots,
  buildProbePresentation,
};
