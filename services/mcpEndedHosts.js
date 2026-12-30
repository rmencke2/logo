'use strict';

/**
 * MCP hosting that has ended for good. A listing with such an address cannot be used, but registries
 * still hold copies of it, so everything that adds listings leaves these out.
 */

const { httpsRemoteUrl } = require('./mcpInstallSnippets');

/** Smithery's hosting stopped on 31 Oct 2026, see https://smithery.ai/future and docs/server-page/smithery-listings.md. */
const ENDED_HOSTS = ['run.tools', 'server.smithery.ai'];

function isEndedAddress(url) {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/\.$/, '');
    return ENDED_HOSTS.some((ended) => host === ended || host.endsWith(`.${ended}`));
  } catch {
    return false;
  }
}

/** The registry importer stores the address as docs_url when there is one. */
const hasEndedAddress = (row) => isEndedAddress(httpsRemoteUrl(row) || row.docs_url);

const withoutEndedHosts = (rows) => rows.filter((row) => !hasEndedAddress(row));

module.exports = { ENDED_HOSTS, isEndedAddress, hasEndedAddress, withoutEndedHosts };
