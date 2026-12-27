'use strict';

/** Numbers about the mirror, and what publishing would do. Changes nothing. */

const { publishDecision } = require('./publishGate');
const { slugify } = require('./match');
const { publish } = require('../../config/mcp-registry-sync');

const tally = (rows) => Object.fromEntries(rows.map((row) => [row.k, row.n]));

async function buildReport(db, { listings, slugTaken, blockedSlugs = new Set() }) {
  const group = async (sql) => tally(await db.all(sql));
  const registryListings = listings.filter((s) => ['official-registry', 'discovered'].includes(s.source));
  const matched = await db.all('SELECT matched_slug, registry_status, missing_since FROM registry_servers WHERE matched_slug IS NOT NULL');
  const matchedSlugs = new Set(matched.map((row) => row.matched_slug));

  const namespaceSize = tally(await db.all(
    "SELECT lower(substr(registry_name, 1, instr(registry_name, '/') - 1)) AS k, COUNT(*) AS n FROM registry_servers WHERE registry_status = 'active' GROUP BY 1",
  ));
  const states = { needs_check: 0, ready: 0, blocked: 0 };
  const blockedBy = {};
  const sample = [];
  const rows = await db.all(`
    SELECT s.registry_name, s.registry_status, s.missing_since, s.publisher_proof, s.title, s.description,
      (SELECT COUNT(*) FROM registry_remotes r WHERE r.registry_name = s.registry_name AND r.url LIKE 'https://%' AND r.url NOT LIKE '%{%') AS https_remotes,
      (SELECT COUNT(*) FROM registry_packages p WHERE p.registry_name = s.registry_name) AS packages
    FROM registry_servers s WHERE s.matched_slug IS NULL`);
  for (const row of rows) {
    const { state, reasons } = publishDecision(row, {
      namespaceSize: namespaceSize[row.registry_name.split('/')[0].toLowerCase()] || 0,
      slugTaken: slugTaken(row.registry_name),
      blocked: blockedSlugs.has(slugify(row.registry_name)),
    });
    states[state] += 1;
    if (state === 'blocked') for (const reason of reasons) blockedBy[reason] = (blockedBy[reason] || 0) + 1;
    else if (sample.length < 10) sample.push(row.registry_name);
  }

  return {
    generated_at: new Date().toISOString(),
    last_run: await db.get('SELECT * FROM sync_runs ORDER BY id DESC LIMIT 1') || null,
    mirror: {
      servers: (await db.get('SELECT COUNT(*) AS n FROM registry_servers')).n,
      by_status: await group('SELECT registry_status AS k, COUNT(*) AS n FROM registry_servers GROUP BY 1'),
      by_publisher_proof: await group('SELECT publisher_proof AS k, COUNT(*) AS n FROM registry_servers GROUP BY 1'),
      missing: (await db.get('SELECT COUNT(*) AS n FROM registry_servers WHERE missing_since IS NOT NULL')).n,
    },
    listings: {
      total: listings.length,
      matched: matched.length,
      by_method: await group('SELECT match_method AS k, COUNT(*) AS n FROM registry_servers WHERE matched_slug IS NOT NULL GROUP BY 1'),
      matched_deprecated: matched.filter((row) => row.registry_status === 'deprecated').length,
      matched_deleted: matched.filter((row) => row.registry_status === 'deleted').length,
      from_registry_without_match: registryListings.filter((s) => !matchedSlugs.has(s.slug)).length,
      waiting_for_review: (await db.get("SELECT COUNT(*) AS n FROM match_reviews WHERE status = 'open'")).n,
    },
    publishing: {
      note: 'Dry run. Nothing is published, and a server needs a passed check first.',
      unmatched_servers: rows.length,
      states,
      blocked_by: Object.fromEntries(Object.entries(blockedBy).sort((a, b) => b[1] - a[1])),
      room_under_limit: Math.max(0, publish.maxListings - listings.length),
      max_per_day: publish.maxPerDay,
      sample,
    },
  };
}

module.exports = { buildReport };
