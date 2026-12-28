'use strict';

/**
 * Which registry servers may become new listings. It only decides for the report: nothing publishes
 * yet, and no server passes before its address or package has been checked (services/mcpTrust).
 */

const { publish } = require('../../config/mcp-registry-sync');
const { scanText } = require('../mcpSourceSafety');

/**
 * @param {object} server a row of registry_servers with `remotes` and `packages` counts
 * @param {{ namespaceSize: number, slugTaken: boolean, blocked: boolean, checked?: boolean|null }} facts
 *   checked: true when the address or package answered, false when it did not, null when nobody looked
 * @returns {{ state: 'ready'|'needs_check'|'blocked', reasons: string[] }}
 */
function publishDecision(server, { namespaceSize, slugTaken, blocked, checked = null }) {
  const reasons = [];
  if (server.registry_status !== 'active') reasons.push(`registry_status_${server.registry_status}`);
  if (server.missing_since) reasons.push('missing_from_registry');
  if (blocked) reasons.push('on_blocklist');
  if (slugTaken) reasons.push('slug_taken');
  if (server.publisher_proof === 'none') reasons.push('publisher_not_proven');
  if (!server.https_remotes && !server.packages) reasons.push('nothing_to_connect_to');
  if (namespaceSize > publish.maxPerNamespace) reasons.push('bulk_publisher');
  if ((server.description || '').length < 12) reasons.push('no_description');
  if ([server.title, server.description].some((value) => scanText(value, 'description').some((f) => f.severity === 'high'))) reasons.push('suspicious_text');
  if (checked === false) reasons.push('check_failed');
  if (reasons.length) return { state: 'blocked', reasons };
  return checked === true ? { state: 'ready', reasons: [] } : { state: 'needs_check', reasons: ['address_or_package_not_checked'] };
}

module.exports = { publishDecision };
