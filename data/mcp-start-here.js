/**
 * Editorial "Start here" shortlist — curated picks, not an automated score.
 */

const fs = require('fs');
const path = require('path');

const START_HERE_PATH = path.join(__dirname, 'mcp-start-here.json');

function loadStartHereConfig() {
  try {
    const raw = JSON.parse(fs.readFileSync(START_HERE_PATH, 'utf8'));
    const items = Array.isArray(raw.items) ? raw.items : [];
    return {
      headline: raw.headline || 'Start here',
      blurb:
        raw.blurb ||
        'Editorial picks for common agent jobs — not a SAFE badge, not ranked by tool count.',
      items: items
        .map((item) => ({
          slug: String(item.slug || '').trim(),
          job: String(item.job || '').trim(),
          why: String(item.why || '').trim(),
        }))
        .filter((item) => item.slug),
    };
  } catch (err) {
    return { headline: 'Start here', blurb: '', items: [] };
  }
}

/**
 * Resolve curated Start here rows with live catalog facts.
 * Skips missing slugs. Does not invent quality.
 * @param {{ findBySlug?: (slug: string) => object|null, limit?: number }} [options]
 */
function getStartHereServers(options = {}) {
  const { findBySlug, limit = 12 } = options;
  const config = loadStartHereConfig();
  if (typeof findBySlug !== 'function') {
    return { ...config, servers: [] };
  }

  const servers = [];
  for (const item of config.items) {
    if (servers.length >= limit) break;
    const server = findBySlug(item.slug);
    if (!server) continue;
    const quality = server.quality || null;
    servers.push({
      slug: server.slug,
      name: server.name,
      category: server.category || '',
      shortDesc: item.why || String(server.description || '').replace(/\s+/g, ' ').trim().slice(0, 160),
      job: item.job || '',
      why: item.why || '',
      initial: String(server.name || '?').charAt(0).toUpperCase(),
      gradeLetter: quality && quality.verification_grade_letter ? quality.verification_grade_letter : '',
      statusLabel: quality && quality.live_status_label ? quality.live_status_label : '',
      surfaceLabel: quality && quality.demoware_tier_label ? quality.demoware_tier_label : '',
      toolDescLabel: quality && quality.tool_desc_label ? quality.tool_desc_label : '',
      toolDescUsable: quality ? quality.tool_desc_usable !== false : null,
      demowareTier: quality && quality.demoware_tier ? quality.demoware_tier : '',
    });
  }

  return {
    headline: config.headline,
    blurb: config.blurb,
    servers,
  };
}

module.exports = {
  loadStartHereConfig,
  getStartHereServers,
};
