'use strict';

/**
 * Assessment ranker. Separate from mcpDiscoveryRelevance.textRelevance.
 * Weights penalize unknowns. They are not renormalized into a fake full score.
 * Payment and sponsorship are not inputs.
 */

const WEIGHTS = Object.freeze({
  relevance: 40,
  fit: 25,
  evidence: 15,
  pricing: 10,
  compatibility: 10,
});

const STOP = new Set([
  'a', 'an', 'the', 'and', 'or', 'for', 'to', 'of', 'in', 'on', 'with', 'that', 'this', 'from', 'your', 'you',
]);

function tokensOf(text) {
  const found = String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !STOP.has(word));
  return [...new Set(found)];
}

function scoreMatch(row, tokens, constraints = {}) {
  const limitations = [];
  const hay = [
    row.provider_name,
    row.capability_name,
    row.capability_description,
    row.use_case,
  ]
    .join(' ')
    .toLowerCase();
  const hits = tokens.filter((token) => hay.includes(token));
  const missed = tokens.filter((token) => !hits.includes(token));
  if (!hits.length) return { excluded: true, reason: 'no_token_overlap' };

  const relevance = Math.round((hits.length / tokens.length) * WEIGHTS.relevance);
  const useCase = String(row.use_case || '').toLowerCase();
  const useCaseHits = hits.filter((token) => useCase.includes(token));
  const fit = useCaseHits.length ? WEIGHTS.fit : Math.round(WEIGHTS.fit / 2);

  let evidence = 0;
  let evidenceConfidence = null;
  if (row.evidence_url && row.confidence === 'claimed') {
    evidence = Math.round(WEIGHTS.evidence * 0.5);
    evidenceConfidence = 'claimed';
  } else if (row.evidence_url && row.confidence === 'verified') {
    evidence = WEIGHTS.evidence;
    evidenceConfidence = 'verified';
  } else limitations.push('evidence_missing');

  let pricing = 0;
  if (row.pricing_status === 'known') pricing = WEIGHTS.pricing;
  else limitations.push('pricing_unknown');

  const compatibility = row.compatibility_status || 'unknown';
  let compatibilityPoints = 0;
  if (compatibility === 'verified_fail') return { excluded: true, reason: 'compatibility_fail' };
  if (compatibility === 'verified_pass') compatibilityPoints = WEIGHTS.compatibility;
  else if (compatibility === 'vendor_claimed') {
    compatibilityPoints = Math.round(WEIGHTS.compatibility * 0.4);
    limitations.push('compatibility_unverified');
  } else limitations.push('compatibility_unknown');

  if (constraints.commercial_only && row.commercial_status !== 'listed') {
    return { excluded: true, reason: 'not_commercial' };
  }
  if (constraints.region && row.region && String(row.region).toUpperCase() !== String(constraints.region).toUpperCase()) {
    return { excluded: true, reason: 'region_mismatch' };
  }
  if (constraints.region && !row.region) limitations.push('region_unknown');

  const protocols = Array.isArray(constraints.protocols) ? constraints.protocols.map((p) => String(p).toLowerCase()) : [];
  if (protocols.length && !protocols.includes(String(row.protocol || 'mcp').toLowerCase())) {
    return { excluded: true, reason: 'protocol_mismatch' };
  }

  const points = relevance + fit + evidence + pricing + compatibilityPoints;
  return {
    excluded: false,
    points,
    score: Math.round((points / 100) * 1000) / 1000,
    limitations,
    reasons: [`${hits.length} task term(s) matched catalog text`],
    matched_terms: hits.slice(),
    unmatched_terms: missed.slice(),
    use_case_terms: useCaseHits.slice(),
    evidence_confidence: evidenceConfidence,
    components: { relevance, fit, evidence, pricing, compatibility: compatibilityPoints },
  };
}

function rankMatches(rows, task, constraints = {}, limit = 10) {
  const tokens = tokensOf(task);
  const capped = Math.min(Math.max(Number(limit) || 10, 1), 25);
  if (!tokens.length) {
    return {
      matches: [],
      limitations: ['empty_task'],
      weights: WEIGHTS,
    };
  }

  const ranked = [];
  for (const row of rows) {
    const scored = scoreMatch(row, tokens, constraints);
    if (scored.excluded) continue;
    ranked.push({ row, scored });
  }
  ranked.sort((a, b) => b.scored.points - a.scored.points || a.row.provider_slug.localeCompare(b.row.provider_slug));

  const seen = new Set();
  const matches = [];
  for (const item of ranked) {
    const key = `${item.row.provider_slug}:${item.row.capability_slug}`;
    if (seen.has(key)) continue;
    seen.add(key);
    matches.push({
      provider_id: item.row.provider_slug,
      capability_id: item.row.capability_slug,
      score: item.scored.score,
      reasons: item.scored.reasons,
      evidence: item.row.evidence_url
        ? [{ url: item.row.evidence_url, observed_at: item.row.evidence_observed_at || null }]
        : [],
      pricing_status: item.row.pricing_status === 'known' ? 'known' : 'unknown',
      compatibility_status: item.row.compatibility_status || 'unknown',
      limitations: item.scored.limitations,
      matched_terms: item.scored.matched_terms.slice(),
      unmatched_terms: item.scored.unmatched_terms.slice(),
      use_case_terms: item.scored.use_case_terms.slice(),
      evidence_confidence: item.scored.evidence_confidence,
      components: {
        relevance: item.scored.components.relevance,
        fit: item.scored.components.fit,
        evidence: item.scored.components.evidence,
        pricing: item.scored.components.pricing,
        compatibility: item.scored.components.compatibility,
      },
    });
    if (matches.length >= capped) break;
  }

  const limitations = matches.length ? [] : ['no_catalog_match'];
  return { matches, limitations, weights: WEIGHTS };
}

module.exports = {
  WEIGHTS,
  tokensOf,
  scoreMatch,
  rankMatches,
};
