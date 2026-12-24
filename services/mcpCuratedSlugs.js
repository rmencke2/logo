const fs = require('fs');
const path = require('path');

const CURATED_PATH = path.join(__dirname, '..', 'data', 'mcp-curated-slugs.json');

/**
 * Listings the team chose, as opposed to approved submissions. A missing or
 * broken file throws: an empty set would silently drop every pick's boost.
 */
function loadCuratedSlugs() {
  return new Set(JSON.parse(fs.readFileSync(CURATED_PATH, 'utf8')).slugs);
}

module.exports = { loadCuratedSlugs };
