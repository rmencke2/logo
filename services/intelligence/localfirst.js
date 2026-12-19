'use strict';

const { documentationClaims, vendorDeclaredToolClaims, detectConflicts } = require('./extract');
const { deterministicDeepClaims } = require('./deepExtract');
const { validateExtractedClaim } = require('./evidence');
const { extractDeepClaims } = require('./deepExtract');
const { buildIndex, searchIndex, pagesToDocuments } = require('./semantic');
const { fingerprintPages } = require('./fingerprint');
const { hostedEnrichmentSpendEnabled } = require('./flags');
const { localModelAvailability } = require('./localModel');

function uniqueClaims(claims) {
  const seen = new Set();
  const out = [];
  for (const claim of claims) {
    const key = `${claim.kind}|${claim.text}|${claim.source_url}|${claim.excerpt}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(claim);
  }
  return out;
}

function missingCapabilities(claims, required) {
  const { verifiedLike } = require('./schema');
  const supported = new Set();
  for (const claim of claims || []) {
    if (!verifiedLike(claim.verification_status)) continue;
    for (const id of claim.capability_ids || []) supported.add(id);
  }
  return (required || []).filter((id) => !supported.has(id));
}

function localSearchForCapabilities(listing, pages, required) {
  const index = buildIndex(pagesToDocuments(pages, listing.slug));
  return (required || []).map((capabilityId) => ({
    capability_id: capabilityId,
    search: searchIndex(index, capabilityId.replace(/_/g, ' '), { limit: 3 }),
  }));
}

async function enrichLocalFirst(listing, pages, options = {}) {
  const started = Date.now();
  const retrievedAt = new Date().toISOString();
  const declared = vendorDeclaredToolClaims(listing, retrievedAt);
  const documented = (pages || []).flatMap((page) => documentationClaims(listing, page));
  const deepDeterministic = deterministicDeepClaims(listing, pages || []);
  const validated = [];
  const rejected = [];
  for (const claim of uniqueClaims([...documented, ...deepDeterministic])) {
    const validation = validateExtractedClaim(claim, pages, listing);
    if (validation.ok && claim.verification_status === 'documentation_supported') validated.push(claim);
    else if (claim.verification_status !== 'documentation_supported') validated.push(claim);
    else rejected.push({ claim, errors: validation.errors });
  }
  const localClaims = uniqueClaims([...declared, ...validated]);
  const required = options.required_capabilities || [];
  const missing = missingCapabilities(localClaims, required);
  const search = localSearchForCapabilities(listing, pages, missing);
  const allowHosted = options.allow_hosted === true
    && hostedEnrichmentSpendEnabled()
    && options.provider
    && missing.length > 0
    && options.reason !== 'listing_view';

  let hosted = {
    used: false,
    cost_usd: 0,
    input_tokens: 0,
    output_tokens: 0,
    reason: allowHosted ? null : (missing.length ? 'hosted_not_authorized_or_not_needed' : 'local_coverage_sufficient'),
  };
  let claims = localClaims;
  if (allowHosted) {
    const extracted = await extractDeepClaims(listing, pages, {
      provider: options.provider,
      model: options.model,
      maxTokens: options.maxTokens,
      timeoutMs: options.timeoutMs,
      tier1Claims: localClaims,
    });
    claims = uniqueClaims([...localClaims, ...extracted.claims]);
    rejected.push(...extracted.rejected);
    hosted = extracted.model;
  }

  const stillMissing = missingCapabilities(claims, required);
  return {
    subject_type: listing.subject_type,
    subject_id: listing.slug,
    listing_slug: listing.slug,
    claims,
    rejected_claims: rejected.map((item) => ({
      text: item.claim?.text || null,
      errors: item.errors,
      source_url: item.claim?.source_url || null,
    })),
    conflicts: detectConflicts(claims),
    local_search: search,
    missing_capabilities: stillMissing,
    processing: {
      deterministic_local: true,
      local_semantic_search: true,
      local_model: localModelAvailability(),
      hosted_model: hosted,
    },
    fingerprints: fingerprintPages(pages),
    extraction_method: hosted.used ? 'local_first_plus_hosted' : 'local_first_deterministic',
    model_cost_usd: hosted.cost_usd || 0,
    latency_ms: Date.now() - started,
    depth_level: hosted.used || ((pages || []).some((page) => ['pricing', 'security', 'api'].includes(page.role)) && claims.some((claim) => claim.verification_status === 'documentation_supported'))
      ? 3
      : (claims.length ? 2 : 1),
    tier: hosted.used ? 2 : 1,
    pages,
  };
}

module.exports = {
  uniqueClaims,
  missingCapabilities,
  localSearchForCapabilities,
  enrichLocalFirst,
};
