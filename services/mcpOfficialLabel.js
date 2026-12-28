'use strict';

/**
 * The importer marked every row of the Official MCP Registry "official". The registry is official,
 * the servers in it are not: anyone can publish there. With MCP_STRICT_OFFICIAL=1 a listing from the
 * registry loses the mark. It stays on listings a person here marked, on the reference servers
 * read from the README of modelcontextprotocol/servers, and on rows from other sources.
 */

const README_SOURCE = 'official-mcp-servers';
const isStrict = () => process.env.MCP_STRICT_OFFICIAL === '1';

/** Does not change the rows it gets. */
function strictOfficial(servers, discoveredRows = [], { strict = isStrict() } = {}) {
  if (!strict) return servers;
  const fromReadme = new Set((discoveredRows || [])
    .filter((row) => (row.provenance?.discovered_via || []).includes(README_SOURCE))
    .map((row) => row.slug));
  return servers.map((server) => {
    if (!server.official) return server;
    const imported = server.source === 'official-registry' || (server.source === 'discovered' && !fromReadme.has(server.slug));
    return imported ? { ...server, official: false } : server;
  });
}

module.exports = { strictOfficial };
