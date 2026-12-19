'use strict';

const crypto = require('crypto');
const { run, get, all } = require('./commercialDb');

const COMPATIBILITY_STATUSES = new Set(['unknown', 'vendor_claimed', 'verified_pass', 'verified_fail']);

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function hashText(value) {
  return crypto.createHash('sha256').update(String(value || ''), 'utf8').digest('hex');
}

function compatibilityFromReport(item) {
  // The business report is a claim. An execution test is the only path to verified_*.
  if (item && (item.readiness || item.official || item.official_label)) return 'vendor_claimed';
  return 'unknown';
}

function mapListing(item, server, { synthetic = false } = {}) {
  if (!item || item.status !== 'listed' || !item.slug) {
    return { skip: true, reason: 'not_listed' };
  }
  if (!server || server.hidden) {
    return { skip: true, reason: 'not_in_directory' };
  }
  const providerSlug = slugify(item.slug);
  if (!providerSlug) return { skip: true, reason: 'invalid_slug' };

  const status = compatibilityFromReport(item);
  if (!COMPATIBILITY_STATUSES.has(status) || status === 'verified_pass' || status === 'verified_fail') {
    throw new Error('catalog seed cannot record an execution result');
  }

  const tools = Array.isArray(server.tools) ? server.tools : [];
  const capabilities = [];
  const seen = new Set();
  for (const tool of tools) {
    const name = String(tool?.name || '').trim();
    if (!name) continue;
    const capSlug = `${providerSlug}--${slugify(name)}`;
    if (!capSlug || capSlug.endsWith('--') || seen.has(capSlug)) continue;
    seen.add(capSlug);
    capabilities.push({
      slug: capSlug,
      provider_slug: providerSlug,
      name,
      description: String(tool.description || '').slice(0, 500),
      source_type: 'vendor_claimed',
    });
  }

  const sourceUrl = String(item.docs_url || server.docs_url || server.website || '').trim() || null;
  const detail = [item.official_detail, item.readiness_detail, item.access_detail].filter(Boolean).join(' | ');
  const category = String(item.category || '').trim();

  return {
    skip: false,
    provider: {
      slug: providerSlug,
      name: String(server.name || item.service || providerSlug),
      website: server.website || server.docs_url || null,
      commercial_status: 'listed',
      verification_status: 'unverified',
      protocol: 'mcp',
      region: null,
      synthetic: synthetic || item.synthetic === true ? 1 : 0,
    },
    capabilities,
    evidence: {
      subject_type: 'provider',
      subject_id: providerSlug,
      source_url: sourceUrl,
      observed_at: null,
      source_type: 'report_sourced',
      confidence: sourceUrl ? 'claimed' : 'unknown',
      excerpt_hash: detail ? hashText(detail) : null,
      synthetic: synthetic || item.synthetic === true ? 1 : 0,
    },
    compatibility: {
      provider_slug: providerSlug,
      client: 'unspecified',
      check_type: 'report_review',
      status,
    },
    useCase: category
      ? {
          slug: slugify(category),
          category,
          problem: String(server.use_case || category).trim() || category,
          source_type: 'report_sourced',
          synthetic: synthetic || item.synthetic === true ? 1 : 0,
        }
      : null,
  };
}

async function seedCommercialCatalog(db, items, getServer, options = {}) {
  const now = options.now || new Date().toISOString();
  const skipped = [];
  const mapped = [];

  for (const item of items) {
    let server = null;
    if (item && item.status === 'listed' && item.slug) {
      server = await getServer(String(item.slug).trim().toLowerCase());
    }
    const row = mapListing(item, server, options);
    if (row.skip) {
      skipped.push({ slug: item && item.slug ? String(item.slug) : '', reason: row.reason });
      continue;
    }
    mapped.push(row);
  }

  await run(db, 'BEGIN');
  try {
    for (const row of mapped) {
      const provider = row.provider;
      await run(
        db,
        `INSERT INTO commercial_providers
          (slug, name, website, commercial_status, verification_status, protocol, region, synthetic, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET
           name = excluded.name,
           website = excluded.website,
           commercial_status = excluded.commercial_status,
           verification_status = excluded.verification_status,
           protocol = excluded.protocol,
           synthetic = excluded.synthetic,
           updated_at = excluded.updated_at`,
        [
          provider.slug,
          provider.name,
          provider.website,
          provider.commercial_status,
          provider.verification_status,
          provider.protocol,
          provider.region,
          provider.synthetic,
          now,
        ],
      );

      await run(db, 'DELETE FROM commercial_capabilities WHERE provider_slug = ?', [provider.slug]);
      for (const cap of row.capabilities) {
        await run(
          db,
          `INSERT INTO commercial_capabilities (slug, provider_slug, name, description, source_type)
           VALUES (?, ?, ?, ?, ?)`,
          [cap.slug, cap.provider_slug, cap.name, cap.description, cap.source_type],
        );
      }

      await run(
        db,
        `DELETE FROM commercial_evidence
         WHERE subject_type = 'provider' AND subject_id = ? AND source_type = 'report_sourced'`,
        [provider.slug],
      );
      await run(
        db,
        `INSERT INTO commercial_evidence
          (subject_type, subject_id, source_url, observed_at, source_type, confidence, excerpt_hash, synthetic)
         VALUES ('provider', ?, ?, ?, ?, ?, ?, ?)`,
        [
          row.evidence.subject_id,
          row.evidence.source_url,
          row.evidence.observed_at,
          row.evidence.source_type,
          row.evidence.confidence,
          row.evidence.excerpt_hash,
          row.evidence.synthetic,
        ],
      );

      await run(
        db,
        `INSERT INTO commercial_compatibility (provider_slug, client, check_type, status)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(provider_slug, client, check_type) DO UPDATE SET status = excluded.status`,
        [
          row.compatibility.provider_slug,
          row.compatibility.client,
          row.compatibility.check_type,
          row.compatibility.status,
        ],
      );

      if (row.useCase) {
        await run(
          db,
          `INSERT INTO commercial_use_cases (slug, category, problem, source_type, synthetic)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(slug) DO UPDATE SET
             category = excluded.category,
             problem = excluded.problem,
             source_type = excluded.source_type,
             synthetic = excluded.synthetic`,
          [
            row.useCase.slug,
            row.useCase.category,
            row.useCase.problem,
            row.useCase.source_type,
            row.useCase.synthetic,
          ],
        );
        await run(
          db,
          `INSERT INTO commercial_use_case_links (use_case_slug, provider_slug, importance)
           VALUES (?, ?, 'unspecified')
           ON CONFLICT(use_case_slug, provider_slug) DO NOTHING`,
          [row.useCase.slug, provider.slug],
        );
      }
    }
    await run(db, 'COMMIT');
  } catch (err) {
    await run(db, 'ROLLBACK');
    throw err;
  }

  const providers = await get(db, 'SELECT COUNT(*) AS n FROM commercial_providers');
  const capabilities = await get(db, 'SELECT COUNT(*) AS n FROM commercial_capabilities');
  const useCases = await get(db, 'SELECT COUNT(*) AS n FROM commercial_use_cases');
  const snapshots = await get(db, 'SELECT COUNT(*) AS n FROM commercial_pricing_snapshots');
  const verified = await get(
    db,
    `SELECT COUNT(*) AS n FROM commercial_compatibility WHERE status IN ('verified_pass', 'verified_fail')`,
  );

  return {
    providers: providers.n,
    capabilities: capabilities.n,
    use_cases: useCases.n,
    pricing_snapshots: snapshots.n,
    verified_results: verified.n,
    skipped,
  };
}

async function loadRankRows(db) {
  return all(
    db,
    `SELECT
       p.slug AS provider_slug,
       p.name AS provider_name,
       p.commercial_status AS commercial_status,
       p.protocol AS protocol,
       p.region AS region,
       c.slug AS capability_slug,
       c.name AS capability_name,
       c.description AS capability_description,
       u.problem AS use_case,
       e.source_url AS evidence_url,
       e.observed_at AS evidence_observed_at,
       e.confidence AS confidence,
       compat.status AS compatibility_status,
       CASE WHEN snap.amount_min IS NOT NULL THEN 'known' ELSE 'unknown' END AS pricing_status
     FROM commercial_capabilities c
     JOIN commercial_providers p ON p.slug = c.provider_slug
     LEFT JOIN commercial_use_case_links l ON l.provider_slug = p.slug
     LEFT JOIN commercial_use_cases u ON u.slug = l.use_case_slug
     LEFT JOIN commercial_evidence e
       ON e.subject_type = 'provider' AND e.subject_id = p.slug AND e.source_type = 'report_sourced'
     LEFT JOIN commercial_compatibility compat
       ON compat.provider_slug = p.slug AND compat.check_type = 'report_review'
     LEFT JOIN commercial_pricing_snapshots snap ON snap.provider_slug = p.slug`,
  );
}

module.exports = {
  slugify,
  compatibilityFromReport,
  mapListing,
  seedCommercialCatalog,
  loadRankRows,
};
