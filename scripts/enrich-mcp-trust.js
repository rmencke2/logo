#!/usr/bin/env node
'use strict';

/**
 * Check what the trust tiers need, work out every tier, and write data/mcp-trust-snapshot.json.
 * Run it after scripts/sync-mcp-registry.js. It changes no listing. The site shows
 * the snapshot with MCP_TRUST_LAYER=1. On the server, scripts/run-mcp-nightly.sh runs both every night.
 *
 *   node scripts/enrich-mcp-trust.js                          all checks that are due, within the limits
 *   node scripts/enrich-mcp-trust.js --kinds package,vulns    only these checks: package, vulns, repo, endpoint
 *   node scripts/enrich-mcp-trust.js --limit 50               at most 50 of each kind
 *   node scripts/enrich-mcp-trust.js --verdicts-only          no network: apply the rules to stored results
 *   node scripts/enrich-mcp-trust.js --candidates             also check registry servers that could be listed
 *   node scripts/enrich-mcp-trust.js --explain <slug>         print the stored verdict of one listing
 *
 * MCP_INTEL_GITHUB_TOKEN: read-only token without scopes. Without it GitHub allows 60 calls an hour.
 */

require('dotenv').config({ path: require('node:path').join(__dirname, '..', '.env') });
const { parseArgs } = require('node:util');
const { openIntelDb } = require('../services/mcpRegistry/db');
const { loadListings } = require('../services/mcpRegistry/listings');
const { getTop100McpServers } = require('../services/mcpDirectoryService');
const { loadCuratedSlugs } = require('../services/mcpCuratedSlugs');
const { samplesForSlug } = require('../services/mcpProbeHistory');
const { loadSubjects } = require('../services/mcpTrust/subjects');
const { getSurface } = require('../services/vendorGraphService');
const { loadCandidates } = require('../services/mcpTrust/candidates');
const { runTrust, candidateCheck, KINDS } = require('../services/mcpTrust/worker');
const { loadBlockedSlugs } = require('./utils/mcp-listing-blocklist');
const packs = require('../data/mcp-allowlist-packs.json').packs;

const SAMPLE_STATUS = { ok: 'ok', ok_empty: 'ok', live_ok: 'ok', auth_required: 'auth_required', unreachable: 'unreachable' };

/** The daily check writes these. Its "error" replies are unclear, so they are not samples. */
function dailySamples(slug) {
  return samplesForSlug(slug).filter((s) => SAMPLE_STATUS[s.status]).map((s) => ({ at: s.at, status: SAMPLE_STATUS[s.status] }));
}

/** Packs, then the Top 100, then our own picks, then the rest. */
function byImportance(listings, curated) {
  const packed = new Set(packs.flatMap((pack) => pack.slugs));
  const top = new Set(getTop100McpServers().map((server) => server.slug));
  const rank = ({ slug }) => (packed.has(slug) ? 0 : top.has(slug) ? 1 : curated.has(slug) ? 2 : 3);
  return listings.map((listing) => [rank(listing), listing]).sort((a, b) => a[0] - b[0]).map(([, listing]) => listing);
}

function count(values) {
  const out = {};
  for (const value of values) out[value] = (out[value] || 0) + 1;
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]));
}

async function main() {
  const { values } = parseArgs({
    options: {
      kinds: { type: 'string', default: KINDS.join(',') },
      limit: { type: 'string' },
      'verdicts-only': { type: 'boolean', default: false },
      candidates: { type: 'boolean', default: false },
      explain: { type: 'string' },
    },
  });
  const kinds = values['verdicts-only'] ? [] : values.kinds.split(',').map((kind) => kind.trim());
  if (kinds.some((kind) => !KINDS.includes(kind))) throw new Error(`--kinds takes ${KINDS.join(', ')}`);
  const limit = values.limit === undefined ? null : Number(values.limit);
  if (limit !== null && !(Number.isInteger(limit) && limit >= 1)) throw new Error('--limit is a whole number of 1 or more');

  const db = await openIntelDb();
  try {
    if (values.explain) {
      const row = await db.get('SELECT verdict, computed_at, tier_since FROM trust_verdicts WHERE slug = ?', [values.explain]);
      if (!row) throw new Error(`No verdict for ${values.explain}`);
      console.log(JSON.stringify({ computed_at: row.computed_at, tier_since: row.tier_since, ...JSON.parse(row.verdict) }, null, 2));
      return;
    }
    if (!(await db.get("SELECT 1 FROM sync_runs WHERE status = 'completed' AND mode = 'backfill'"))) {
      throw new Error('No complete registry backfill yet. Run scripts/sync-mcp-registry.js first');
    }
    const catalog = loadListings();
    const curated = loadCuratedSlugs();
    const subjects = await loadSubjects(db, byImportance(catalog.listings, curated), { handPicked: curated, publisherOf: (slug) => getSurface('mcp', slug)?.publisher }); // null when the listing was edited since
    const context = { ...catalog, blockedSlugs: loadBlockedSlugs() };
    const candidates = values.candidates ? await loadCandidates(db, context) : [];
    const run = await runTrust(db, {
      subjects,
      candidates,
      dailySamples,
      kinds,
      limits: limit === null ? {} : Object.fromEntries(KINDS.map((kind) => [kind, limit])),
      githubToken: process.env.MCP_INTEL_GITHUB_TOKEN || '',
      log: console.log,
    });
    const verdicts = [...run.verdicts.values()];
    console.log(JSON.stringify({
      listings: verdicts.length,
      tiers: count(verdicts.map((v) => v.tier)),
      provenance: count(verdicts.map((v) => v.provenance)),
      risk_flags: count(verdicts.flatMap((v) => v.risk_flags.map((f) => f.id))),
      changed: run.changed,
      ...(values.candidates ? { candidates: count(candidates.map((c) => ({ true: 'working', false: 'not_working' }[candidateCheck(c, run.signals, Date.now())] || 'not_checked'))) } : {}),
    }, null, 2));
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error(`Trust run failed: ${err.message}`);
  process.exitCode = 1;
});
