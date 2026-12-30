/**
 * Search for people on /mcp and /mcp/all. It always covers the full catalog.
 *
 * The agent-facing ranking in mcpDiscoveryRelevance.js is stricter on purpose and is a
 * published MCP contract, so it is not reused here. Payment is never an input.
 */

const {
  getAllMcpServers,
  getTop100McpServers,
  getMcpCategories,
  transportLabel,
} = require('./mcpDirectoryService');
const { latencyBySlug } = require('./mcpProbeHistory');
const { getCategoryStyle } = require('../utils/mcpBranding');
const { isGeneratedOrLowQuality, meaningfulSlugTokens } = require('./mcpDiscoveryRelevance');
const directoryQuery = require('../public/js/mcp-directory-query');
const trustView = require('./mcpTrustView');

const PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 60;
const MAX_QUERY_LENGTH = 120;
const MAX_WORDS = 8;
const MAX_CORRECTED_WORDS = 3;
/** With this many good matches, servers that only mention the word in a tool description are noise. */
const ENOUGH_STRONG_MATCHES = 10;

const WEIGHT = { name: 100, slug: 55, tool: 32, category: 30, description: 16, toolDescription: 4 };
const FIELDS = Object.keys(WEIGHT);
const FIELD_BITS = 3;
/** A word that only starts with the typed text counts for less than the whole word. */
const PREFIX_FACTOR = 0.6;

/** Words that nearly every listing has. Ignored unless the query has nothing else. */
const FILLER = new Set(['mcp', 'server', 'servers', 'a', 'an', 'the', 'for', 'to', 'of', 'and', 'or', 'with', 'in', 'on', 'my', 'from']);

function words(text) {
  return String(text || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** "GitHub" is indexed as github, git and hub, so both spellings are found. */
function nameWords(text) {
  const whole = String(text || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return whole.concat(words(text));
}

function squash(text) {
  return String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
}

function toolName(tool) {
  return typeof tool === 'string' ? tool : String((tool && tool.name) || '');
}

function buildIndex(servers, top100Slugs) {
  const postings = new Map();
  const docs = servers.map((server, id) => {
    const seen = new Set();
    const add = (field, list) => {
      const code = FIELDS.indexOf(field);
      for (const word of list) {
        // The best field wins. Fields are added from strongest to weakest.
        if (seen.has(word)) continue;
        seen.add(word);
        let rows = postings.get(word);
        if (!rows) postings.set(word, (rows = []));
        rows.push((id << FIELD_BITS) | code);
      }
    };
    const tools = server.tools || [];
    add('name', nameWords(server.name));
    add('slug', meaningfulSlugTokens(server.slug));
    add('tool', tools.flatMap((tool) => nameWords(toolName(tool))));
    add('category', words(server.category));
    add('description', words(server.description));
    add('toolDescription', tools.flatMap((tool) => words(tool && tool.description)));

    const inTop100 = top100Slugs.has(server.slug);
    let standing = Math.min(Math.log10((Number(server.stars) || 0) + 1) * 5, 25);
    if (inTop100) standing += 60;
    if (server.official) standing += 15;
    if (tools.length) standing += 8;
    if (server.quality && server.quality.live_status === 'unreachable') standing -= 10;
    if (isGeneratedOrLowQuality(server)) standing -= 40;
    return {
      squashedName: squash(server.name),
      squashedSlug: squash(server.slug),
      standing,
    };
  });
  return { servers, docs, postings, vocabulary: [...postings.keys()].sort() };
}

let index = null;

function getIndex() {
  const servers = getAllMcpServers();
  // getAllMcpServers returns the same array until the catalog cache is cleared.
  if (!index || index.servers !== servers) {
    index = buildIndex(servers, new Set(getTop100McpServers().map((server) => server.slug)));
  }
  return index;
}

function lowerBound(sorted, value) {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (sorted[mid] < value) low = mid + 1;
    else high = mid;
  }
  return low;
}

/** Best weight per server for one typed word. */
function matchWord(idx, word) {
  const best = new Map();
  const take = (rows, factor) => {
    for (const row of rows) {
      const id = row >> FIELD_BITS;
      const weight = WEIGHT[FIELDS[row & ((1 << FIELD_BITS) - 1)]] * factor;
      if (weight > (best.get(id) || 0)) best.set(id, weight);
    }
  };
  if (idx.postings.has(word)) take(idx.postings.get(word), 1);
  // "databases" should also find "database".
  if (word.length > 4 && word.endsWith('s') && idx.postings.has(word.slice(0, -1))) {
    take(idx.postings.get(word.slice(0, -1)), 0.95);
  }
  if (word.length >= 2) {
    for (let i = lowerBound(idx.vocabulary, word); i < idx.vocabulary.length; i += 1) {
      const candidate = idx.vocabulary[i];
      if (!candidate.startsWith(word)) break;
      if (candidate !== word) take(idx.postings.get(candidate), PREFIX_FACTOR);
    }
  }
  return best;
}

function queryWords(q) {
  // Same split as names, without camelCase: "GitHub" typed by a person is one word.
  const all = [...new Set(String(q || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean))].slice(0, MAX_WORDS);
  const useful = all.filter((word) => !FILLER.has(word));
  return useful.length ? useful : all;
}

/** Every word must match. Returns ids with a score, best first. */
function rank(idx, q) {
  const typed = queryWords(q);
  const whole = squash(q);
  if (!whole) return [];

  let scores = null;
  for (const word of typed) {
    const matched = matchWord(idx, word);
    if (!scores) {
      scores = matched;
      continue;
    }
    const both = new Map();
    for (const [id, weight] of matched) {
      if (scores.has(id)) both.set(id, scores.get(id) + weight);
    }
    scores = both;
  }
  scores = scores || new Map();

  const hits = [];
  const perWord = Math.max(typed.length, 1);
  idx.docs.forEach((doc, id) => {
    let score = (scores.get(id) || 0) / perWord;
    // Names written with or without spaces: "google drive" and "GoogleDrive".
    if (doc.squashedName === whole) score += 400;
    else if (doc.squashedSlug === whole) score += 300;
    else if (whole.length >= 3 && doc.squashedName.startsWith(whole)) score += 60;
    else if (whole.length >= 3 && doc.squashedName.includes(whole)) score += 25;
    if (!score) return;
    hits.push({ id, match: score, score: score + doc.standing });
  });

  const strong = hits.filter((hit) => hit.match > WEIGHT.toolDescription);
  const kept = strong.length >= ENOUGH_STRONG_MATCHES ? strong : hits;
  return kept.sort((a, b) => b.score - a.score
    || (idx.servers[b.id].stars || 0) - (idx.servers[a.id].stars || 0)
    || String(idx.servers[a.id].slug).localeCompare(String(idx.servers[b.id].slug)));
}

/** Edit distance with swapped neighbours counted as one edit. Stops early above `max`. */
function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let beforePrevious = [];
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    let smallest = i;
    for (let j = 1; j <= b.length; j += 1) {
      const same = a[i - 1] === b[j - 1];
      let cost = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        cost = Math.min(cost, beforePrevious[j - 2] + 1);
      }
      current.push(cost);
      smallest = Math.min(smallest, cost);
    }
    if (smallest > max) return max + 1;
    beforePrevious = previous;
    previous = current;
  }
  return previous[b.length];
}

/** Closest word used in a server name, or null. Better-known servers win a tie. */
function correctWord(idx, word) {
  if (word.length < 4) return null;
  const max = word.length >= 7 ? 2 : 1;
  let best = null;
  for (const candidate of idx.vocabulary) {
    if (candidate.length < 4 || Math.abs(candidate.length - word.length) > max) continue;
    const distance = editDistance(word, candidate, max);
    if (distance > max) continue;
    let standing = -Infinity;
    for (const row of idx.postings.get(candidate)) {
      if ((row & ((1 << FIELD_BITS) - 1)) !== 0) continue;
      standing = Math.max(standing, idx.docs[row >> FIELD_BITS].standing);
    }
    if (standing === -Infinity) continue;
    if (!best || distance < best.distance || (distance === best.distance && standing > best.standing)) {
      best = { word: candidate, distance, standing };
    }
  }
  return best && best.word;
}

/** A corrected query, only when the typed one finds nothing. */
function correctQuery(idx, q) {
  let changed = false;
  let tries = 0;
  const fixed = queryWords(q).map((word) => {
    // Comparing with every known word is the slow part, so only for a few of them.
    if (matchWord(idx, word).size || (tries += 1) > MAX_CORRECTED_WORDS) return word;
    const better = correctWord(idx, word);
    if (!better) return word;
    changed = true;
    return better;
  });
  return changed ? fixed.join(' ') : null;
}

function matchedTools(server, typed) {
  if (!typed.length) return [];
  return (server.tools || [])
    .map(toolName)
    .filter((name) => {
      const parts = nameWords(name);
      return typed.some((word) => parts.some((part) => part === word || (word.length >= 3 && part.startsWith(word))));
    })
    .slice(0, 3);
}

/** Only what a result row shows. The full catalog is about 60 MB, a row is about 0.5 kB. */
function toRow(server, { top100Slugs, typed }) {
  const trust = trustView.trustBrief(server);
  const quality = server.quality || {};
  const style = getCategoryStyle(server.category);
  const remote = directoryQuery.isRemoteServer(server);
  return {
    slug: server.slug,
    name: server.name,
    description: String(server.description || '').replace(/\s+/g, ' ').trim().slice(0, 240),
    category: server.category || '',
    official: Boolean(server.official),
    in_top_100: top100Slugs.has(server.slug),
    tool_count: (server.tools || []).length,
    matched_tools: matchedTools(server, typed),
    transport: remote ? 'Remote' : 'Local',
    transport_label: transportLabel(server.transport),
    status: quality.live_status || 'not_probed',
    status_label: quality.live_status_label || '',
    grade: quality.verification_grade_letter || '',
    tier: quality.demoware_tier || '',
    tier_label: quality.demoware_tier_label || '',
    // Unverified is not a warning, so it gets no mark.
    ...(trust && trust.tier !== 'unverified' ? { trust: { tier: trust.tier, label: trustView.tierLabel(trust.tier) } } : {}),
    tile: [style.badgeBg, style.badgeText, style.badgeBgDark, style.badgeTextDark],
  };
}

function clampInt(value, fallback, min, max) {
  const number = Number.parseInt(String(value), 10);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function withoutCategory(state) {
  return { ...state, q: '', category: 'All' };
}

/**
 * @param {object} input URL parameters of /mcp or /mcp/all, plus offset and limit
 * @param {{ scope?: 'top' | 'all', views?: Record<string, number> | null, now?: Date }} [opts]
 */
function searchDirectory(input = {}, opts = {}) {
  const now = opts.now || new Date();
  const parsed = directoryQuery.parseDirectoryQuery(input);
  const state = trustView.isAvailable() ? parsed : directoryQuery.withoutTrust(parsed);
  // Say so, or the list looks filtered. While the layer is off these parameters mean nothing, as for any unknown one.
  const ignoredTrust = trustView.isEnabled() && (['tier', 'publisher', 'login'].some((key) => input[key] && !state[key]) || (parsed.works && !state.works));
  const needsTrust = Boolean(state.tier || state.publisher || state.login || state.works);
  // Only when somebody asks for it. The order of a search never depends on it.
  const withTrust = (server) => ({ ...server, trust: trustView.trustBrief(server) });
  state.q = state.q.slice(0, MAX_QUERY_LENGTH).trim();
  // An option of the old page. A list with it could not be continued by "Show more".
  state.toolsOnly = null;
  const requestedScope = opts.scope === 'all' ? 'all' : 'top';
  const top = getTop100McpServers();
  const top100Slugs = new Set(top.map((server) => server.slug));

  let scope = requestedScope;
  let pool;
  let correctedTo = null;
  if (state.q) {
    // A search is never limited to the Top 100.
    scope = 'all';
    const idx = getIndex();
    let hits = rank(idx, state.q);
    if (!hits.length) {
      const fixed = correctQuery(idx, state.q);
      if (fixed) {
        hits = rank(idx, fixed);
        if (hits.length) correctedTo = fixed;
      }
    }
    pool = hits.map((hit) => idx.servers[hit.id]);
  } else {
    pool = scope === 'top' ? top : getAllMcpServers();
  }

  const filters = withoutCategory(state);
  const applyFilters = (servers) => servers.filter((server) => directoryQuery.matchesDirectoryFilters(needsTrust ? withTrust(server) : server, filters, now));
  const inCategory = (servers) => (state.category === 'All' ? servers : servers.filter((server) => server.category === state.category));

  let filtered = applyFilters(pool);
  let list = inCategory(filtered);
  let widened = false;
  if (!list.length && scope === 'top') {
    // Nothing in the Top 100 has these filters: show the full catalog instead of an empty page.
    const wider = applyFilters(getAllMcpServers());
    const widerList = inCategory(wider);
    if (widerList.length) {
      filtered = wider;
      list = widerList;
      scope = 'all';
      widened = true;
    }
  }

  let leftCategory = null;
  if (state.q && !list.length && filtered.length) {
    // Listed, but in another category: show it rather than an empty page.
    leftCategory = state.category;
    state.category = 'All';
    list = filtered;
  }

  const counts = {};
  for (const server of filtered) counts[server.category] = (counts[server.category] || 0) + 1;
  const categories = getMcpCategories()
    .map((name) => ({ name, count: counts[name] || 0 }))
    .filter((category) => category.count || category.name === state.category);

  const latencies = state.sort === 'latency' ? latencyBySlug() : null;
  if (latencies) {
    list = list.map((server) => (latencies[server.slug] == null ? server : { ...server, latency_ms: latencies[server.slug] }));
  }
  if (state.sort === 'trust') list = list.map(withTrust);
  let viewsAvailable = false;
  if (state.sort === 'views') {
    const counted = directoryQuery.applyViewCounts(list, opts.views);
    list = counted.servers;
    viewsAvailable = counted.viewsAvailable;
  }
  const latencyAvailable = Boolean(latencies) && directoryQuery.catalogHasLatency(list);
  const sorted = state.sort === 'relevance'
    ? list
    : directoryQuery.sortDirectory(list, state.sort, { viewsAvailable, latencyAvailable });

  const limit = clampInt(input.limit, PAGE_SIZE, 1, MAX_PAGE_SIZE);
  const askedOffset = clampInt(input.offset, 0, 0, sorted.length);
  const offset = askedOffset < sorted.length ? askedOffset : 0;
  const typed = state.q ? queryWords(correctedTo || state.q) : [];

  return {
    ok: true,
    state,
    scope,
    widened,
    corrected_to: correctedTo,
    ...(ignoredTrust ? { trust_filter_ignored: true } : {}),
    left_category: leftCategory,
    highlight: typed,
    total: sorted.length,
    total_any_category: filtered.length,
    total_catalog: getAllMcpServers().length,
    offset,
    limit,
    caption_key: directoryQuery.captionKey(state.sort, { viewsAvailable, latencyAvailable }),
    categories,
    servers: sorted.slice(offset, offset + limit).map((server) => toRow(server, { top100Slugs, typed })),
  };
}

module.exports = { PAGE_SIZE, getIndex, searchDirectory, queryWords, buildIndex, rank, correctQuery, editDistance };
