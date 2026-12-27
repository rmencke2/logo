/**
 * Captions that match the sort actually used by each public list.
 * Sponsored slots are a separate labeled rail. They are not a rank.
 */

const { formatExactCount } = require('./mcpCatalogStats');

const LIST_ORDER = {
  homeTraffic: 'Ranked by listing page views, last 7 days.',
  homeTrafficFill:
    'Ranked by listing page views, last 7 days. Remaining rows are filled from the Top 100 in catalog order.',
  homeCatalog:
    'Ranked by Top 100 catalog order: editorial pins first, then catalog score (capped stars, official, indexed tools, listings picked by our team). Listing-page views were not available.',
  directoryRelevance:
    'Best match first: server name, then tool names, category and description. Top 100 and official servers rank higher among similar matches. Paying does not change rank.',
  directoryStars: 'Ranked by GitHub stars, then name.',
  directoryTools: 'Ranked by indexed tool count.',
  directoryOfficial: 'Official servers first, then name.',
  directoryQuality:
    'Ranked by listing-quality tier (ready, indexed, thin, unverified), then indexed tool count.',
  directoryName: 'Ranked by name, A to Z.',
  directoryViews: 'Ranked by listing page views, last 7 days.',
  directoryViewsUnavailable: 'Listing page views were not available, so this list was not reordered.',
  directoryVerified:
    'Ranked by last stored probe time, newest first. Listings with no probe time stay at the end.',
  directoryLatency:
    'Ranked by latest stored probe latency, fastest first. Servers with no stored latency stay at the end.',
  directoryLatencyNone: 'No stored probe latency yet, so this list was not reordered by response time.',
  directoryAdded:
    'Ranked by the catalog last_updated date, newest first. That date is not the day Influzer first saw the server.',
  directoryGrade: 'Ranked by verification grade (0–100), highest first. Not a safety score.',
  directoryTrust: 'Ranked by trust tier, then name. Caution comes last. Not a safety score.',
  top100Membership:
    'Top 100 membership is editorial pins first, then catalog score (capped stars, official, indexed tools, listings picked by our team, longer descriptions). Servers whose last 3 probes failed are left out. Not ordered by last handshake. Sponsored slots are labeled and are never part of this list.',
  fullDirectory:
    'This is the full catalog, not the Top 100. Sponsored slots are labeled and are never part of this list.',
  scoreboard:
    'Organic rows follow Top 100 order: editorial pins first, then catalog score. Not ordered by last handshake. Sponsored pins sit above this table and are labeled Sponsored.',
};

const DIRECTORY_SORT_CAPTIONS = {
  relevance: LIST_ORDER.directoryRelevance,
  stars: LIST_ORDER.directoryStars,
  popular: LIST_ORDER.directoryStars,
  tools: LIST_ORDER.directoryTools,
  official: LIST_ORDER.directoryOfficial,
  quality: LIST_ORDER.directoryQuality,
  name: LIST_ORDER.directoryName,
  views: LIST_ORDER.directoryViews,
  viewsUnavailable: LIST_ORDER.directoryViewsUnavailable,
  verified: LIST_ORDER.directoryVerified,
  latency: LIST_ORDER.directoryLatency,
  latencyNone: LIST_ORDER.directoryLatencyNone,
  added: LIST_ORDER.directoryAdded,
  grade: LIST_ORDER.directoryGrade,
  trust: LIST_ORDER.directoryTrust,
};

function homeListCaption(items, dynamic) {
  if (!dynamic) return LIST_ORDER.homeCatalog;
  const filled = (items || []).some((item) => item && item.source === 'catalog');
  return filled ? LIST_ORDER.homeTrafficFill : LIST_ORDER.homeTraffic;
}

/**
 * Sponsor block figures. Null labels are omitted. Never invent a visitor or click count.
 * listing page views are rows in page_views for /mcp/:slug, not outbound clicks.
 */
function presentSponsorAudience({
  available = false,
  visitors = null,
  listingViews = null,
  slotsRemaining = null,
} = {}) {
  if (!available) {
    return { available: false, visitorsLabel: null, listingViewsLabel: null, slotsRemainingLabel: null };
  }
  const slots = Number(slotsRemaining);
  return {
    available: true,
    visitorsLabel: formatExactCount(visitors),
    listingViewsLabel: formatExactCount(listingViews),
    slotsRemainingLabel: formatExactCount(slotsRemaining),
    visitorsCaption: 'visitors, last 30 days',
    listingViewsCaption: 'listing page views, last 30 days',
    slotsCaption: slots === 1 ? 'sponsor slot open' : 'sponsor slots open',
  };
}

module.exports = {
  LIST_ORDER,
  DIRECTORY_SORT_CAPTIONS,
  homeListCaption,
  presentSponsorAudience,
};
