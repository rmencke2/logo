'use strict';

/**
 * What the page of one WebMCP site shows around its tools, and in which words. The template only lays it out.
 * Tools, grouping and findings come from ./webmcp/sitePage.
 */

const { day } = require('./mcpServerPageView');
const { summarize } = require('./webmcp/sitePage');

const FIRST_ISSUES = 3;
const LIVE = {
  verified_live: 'Tools seen',
  not_detected: 'No tools seen',
  unreachable: 'Page unavailable',
};
const PLATFORMS = [['desktop', 'Desktop'], ['web', 'Web'], ['ios', 'iOS'], ['android', 'Android']];
const PLATFORM_SUPPORT = { supported: 'Supported', unknown: 'Unknown' };
const TIER_WORDS = { strong: 'strong', good: 'good', 'needs-review': 'need review', flagged: 'flagged' };
const SUBSCORES = [['safety', 'Safety'], ['spec_hygiene', 'Clear definitions'], ['origin_permissions', 'Permissions'], ['ui_parity', 'Matches the page']];

/** "Needs Review" reads "Needs review" in a sentence. */
const tierLabel = (trust) => trust.tier_label.charAt(0) + trust.tier_label.slice(1).toLowerCase();
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function verificationOf(site) {
  if (site.verification_status === 'verified') return site.detection_method === 'source-inspection' ? 'Verified from source' : 'Verified by Influzer';
  return site.verification_status === 'announced' ? 'Announced, not verified' : 'Not verified';
}

/** Our own last visit. Null when we have not been there in the last 30 days. */
function visitOf(liveCheck) {
  const text = liveCheck.status === 'degraded' ? (liveCheck.tools_found ? 'Some tools missing' : 'Listed tools changed') : LIVE[liveCheck.status];
  if (!text) return null;
  return { text, date: day(liveCheck.checked_at), problem: liveCheck.status !== 'verified_live', down: liveCheck.status === 'unreachable' };
}

function statusView(site, visit) {
  const trust = site.trust || null;
  const scored = trust && trust.overall_score != null;
  return {
    tier: scored ? trust.tier : 'none',
    label: scored ? `${tierLabel(trust)} · ${trust.overall_score}` : 'No score yet',
    down: Boolean(visit?.down),
    facts: [
      day(site.last_seen_at) && `Seen ${day(site.last_seen_at)}`,
      verificationOf(site),
      site.site_type === 'demo' && 'Demo site',
    ].filter(Boolean).join(' · '),
    warning: visit?.problem ? `${visit.text}, ${visit.date}` : '',
  };
}

function sideFacts(site, relatedSurfaces) {
  const source = site.provenance?.source_name ? site.provenance : null;
  return [
    { label: 'Tools', value: String((site.tools || []).length) },
    site.category && { label: 'Category', value: site.category, href: `/webmcp/categories/${site.category_slug}` },
    { label: 'First seen', value: day(site.first_seen_at) },
    { label: 'Last seen', value: day(site.last_seen_at) },
    { label: 'Implementation', value: site.implementation },
    source && { label: 'Source', value: source.source_name, href: /^https?:\/\//i.test(source.source_url || '') ? source.source_url : '', external: true },
    // With an MCP server, "Also on MCP" on Overview has this link
    relatedSurfaces && !relatedSurfaces.mcp.length && { label: 'Same vendor', value: `All ${relatedSurfaces.total} listings`, href: relatedSurfaces.href },
  ].filter((row) => row && row.value);
}

function technicalFacts(site, visit, listingLabel) {
  return [
    visit && { label: 'Our last visit', value: `${visit.text}, ${visit.date}` },
    listingLabel && { label: 'Check when it was submitted', value: [listingLabel.text, day(listingLabel.date)].filter(Boolean).join(', '), note: `${listingLabel.help} This does not say that the site is safe.` },
    { label: 'Detected', value: site.detection_timestamp ? day(site.detection_timestamp) + (site.detection_method ? ` via ${site.detection_method}` : '') : '' },
    { label: 'Registration', value: site.registration_mode },
    { label: 'API versions', value: (site.webmcp_api_versions || []).join(', ') },
    { label: 'SDK', value: site.sdk_version },
    { label: 'Platforms', value: site.platform_support ? PLATFORMS.map(([key, label]) => `${label}: ${PLATFORM_SUPPORT[site.platform_support[key]] || 'Not supported'}`).join(', ') : '' },
  ].filter((row) => row && row.value);
}

function qualityView(site, page) {
  const trust = site.trust;
  if (!trust || trust.overall_score == null) return null;
  const improvements = [
    ...page.siteNotes.map((label) => ({ count: 'Site', label })),
    ...page.issues,
  ];
  return {
    score: trust.overall_score,
    label: tierLabel(trust),
    tier: trust.tier,
    reason: trust.tier_reason || '',
    subscores: SUBSCORES.map(([key, label]) => ({ label, value: trust.subscores?.[key] == null ? 'Not checked' : String(trust.subscores[key]) })),
    tiers: page.tiers.map((tier) => ({ ...tier, text: `${tier.count} ${tier.key === 'needs-review' && tier.count === 1 ? 'needs review' : TIER_WORDS[tier.key]}` })),
    scored: day(trust.scored_at),
    scorer: trust.scorer_version,
    improvements,
    first: FIRST_ISSUES,
    nothing: trust.overall_score === 100 ? 'Nothing to improve in what we checked.' : 'Nothing important to improve in what we checked.',
  };
}

/** @param {{ site: object, page: object, liveCheck: object, listingLabel?: object, relatedSurfaces?: object }} data */
function buildSitePageView({ site, page, liveCheck, listingLabel = null, relatedSurfaces = null }) {
  const visit = visitOf(liveCheck || {});
  const description = String(site.description || '').replace(/\s+/g, ' ').trim();
  const lead = summarize(description);
  const toolCount = (site.tools || []).length;
  return {
    toolCount,
    toolWords: count(toolCount, 'tool'),
    lead,
    about: lead === description ? '' : description,
    status: statusView(site, visit),
    actions: [
      { label: 'Read information', count: page.kinds.find((kind) => kind.key === 'reads').count },
      { label: 'Change things', count: page.kinds.find((kind) => kind.key === 'changes').count },
      { label: 'Sensitive, such as deleting or paying', count: page.kinds.find((kind) => kind.key === 'sensitive').count },
    ].filter((row) => row.count),
    side: sideFacts(site, relatedSurfaces),
    quality: qualityView(site, page),
    technical: technicalFacts(site, visit, listingLabel),
    mcp: (relatedSurfaces?.mcp || []).map((server) => ({
      name: server.name,
      href: server.href,
      text: [
        server.tool_count ? count(server.tool_count, 'tool') : '',
        server.checked_on ? `${server.status} on ${day(server.checked_on)}` : String(server.status || '').toLowerCase(),
      ].filter(Boolean).join(' · '),
    })),
  };
}

module.exports = { buildSitePageView };
