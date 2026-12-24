const fs = require('fs');
const path = require('path');
const { loadCuratedSlugs } = require('./mcpCuratedSlugs');

const STARS_PATH = path.join(__dirname, '..', 'data', 'mcp-github-stars.json');

/**
 * Stars for a manual row. The team's own picks keep the number on the row.
 * A submitter's number is a claim, so a submitted row only gets a count that
 * was read from GitHub.
 */
function createManualStars({ curated = loadCuratedSlugs(), checked = JSON.parse(fs.readFileSync(STARS_PATH, 'utf8')).stars } = {}) {
  return (server) => {
    if (curated.has(server.slug)) return server.stars || 0;
    return Object.hasOwn(checked, server.slug) ? checked[server.slug] : 0;
  };
}

module.exports = { createManualStars };
