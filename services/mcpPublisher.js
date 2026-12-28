'use strict';

/**
 * Who published an MCP listing, in one place for every page and tool. services/mcpTrust/provenance.js decides,
 * scripts/build-vendor-graph.js stores the answer in the vendor graph, and the trust worker reads it from there.
 */

const rules = require('../config/mcp-trust-rules');
const { fingerprint, shortHash } = require('./mcpTrust/provenance');

const OFFICIAL = new Set(['confirmed', 'vendor_address', 'vendor_github', 'domain']);
/** These say who published it. The others only say why we do not know. */
const NAMED = new Set([...OFFICIAL, 'github', 'vendor_name']);

/** Did somebody edit the listing after this answer was stored? Then it says nothing about what is there now. */
const isCurrent = (stored, listing) => Boolean(stored?.seen && listing && stored.seen === fingerprint(listing));

const classOf = (basis) => (OFFICIAL.has(basis) ? 'official_vendor' : basis === 'github' ? 'verified_community' : 'third_party_unverified');

/**
 * What the graph keeps, with what the listing said and which registry record it had at that moment. Fields without a
 * value are left out: there is one of these for each of 15,000 listings.
 */
function toStored({ basis, publisher, borrowedName, source }, listing, record = null) {
  return { basis, ...(publisher ? { publisher } : {}), ...(borrowedName ? { uses_name: borrowedName } : {}), ...(source ? { source } : {}), ...(record ? { record: shortHash(record.registry_name) } : {}), seen: fingerprint(listing) };
}

/** The same registry record, for readers that have the registry at hand. A person can accept or reject a match. */
const sameRecord = (stored, record) => (stored.record || null) === (record ? shortHash(record.registry_name) : null);

/** The same shape as provenanceOf() gives. */
function fromStored(stored) {
  return {
    class: classOf(stored.basis), basis: stored.basis, publisher: stored.publisher || null, borrowedName: stored.uses_name || null,
    ...(stored.source ? { source: stored.source } : {}),
  };
}

/** The vendor behind an exact server address, or the name as it is. */
const nameOf = ({ basis, publisher }) => (basis === 'vendor_address' && Object.hasOwn(rules.vendorHosts, publisher) ? rules.vendorHosts[publisher] : publisher) || null;

/**
 * @param {{ basis: string, publisher?: string, uses_name?: string, source?: string } | null | undefined} stored
 * @param {{ runsOn?: string | null }} [more] runsOn: the domain of its address, for when that is all we know
 * @returns {{ official: boolean, basis: string | null, name: string | null, uses_name: string | null, source: string | null, label: string }}
 */
function describePublisher(stored, { runsOn = null } = {}) {
  const basis = stored?.basis || null;
  const official = OFFICIAL.has(basis);
  const name = NAMED.has(basis) ? nameOf(stored) : null;
  // Without a name to compare with, the listing may well be the vendor's own.
  const usesName = (name && !official && stored.uses_name) || null;
  let label = runsOn ? `Runs on ${runsOn} · publisher not confirmed` : 'Publisher not confirmed';
  if (name) label = basis === 'github' ? `Published by the GitHub account ${name}` : `Published by ${name}`;
  if (usesName) label += ` · uses the name "${usesName}"`;
  return { official, basis, name, uses_name: usesName, source: stored?.source || null, label };
}

module.exports = { classOf, isCurrent, sameRecord, toStored, fromStored, describePublisher };
