'use strict';

const { verifiedLike } = require('./schema');
const { CONSEQUENTIAL } = require('./capabilities');

function claimsOf(record, predicate) {
  return (record.claims || []).filter(predicate);
}

function buildProfile(record) {
  const claims = record.claims || [];
  const documented = claims.filter((claim) => verifiedLike(claim.verification_status));
  const pricing = claims.filter((claim) => claim.kind === 'pricing');
  const operations = claims.filter((claim) => claim.kind === 'operation' || (claim.capability_ids || []).length);
  const productCaps = documented.filter((claim) => claim.scope !== 'mcp' && claim.scope !== 'webmcp');
  const mcpCaps = claims.filter((claim) => claim.scope === 'mcp' || claim.scope === 'webmcp' || claim.kind === 'operation');
  const unknowns = [
    ...(record.unknowns || []),
    ...(record.reviews || []).map((review) => review.detail || review.reason),
  ];
  if (!pricing.length) unknowns.push('No published commercial plan was verified from retrieved pages.');
  if (pricing.some((claim) => !claim.plan || claim.plan === 'unknown' || claim.geography === 'unspecified')) {
    unknowns.push('A published price lacks confirmed plan, geography, or customer-type applicability.');
  }

  return {
    listing_slug: record.listing_slug,
    product: record.identity?.product || { name: record.listing_slug },
    vendor: record.identity?.vendor || null,
    protocol: record.protocol,
    tier: record.tier || 1,
    generated_at: record.stored_at || new Date().toISOString(),
    commercial_overview: {
      pricing_status: record.pricing_status || (pricing.length ? 'published_on_page' : 'unknown'),
      plans: pricing.filter((claim) => claim.verification_status !== 'unverified').map((claim) => ({
        text: claim.text,
        plan: claim.plan,
        amount: claim.amount,
        currency: claim.currency,
        unit: claim.unit,
        billing_period: claim.billing_period || claim.unit,
        geography: claim.geography,
        limitations: claim.limitations,
        source_url: claim.source_url,
        verification_status: claim.verification_status,
      })),
    },
    business_capability_matrix: productCaps.filter((claim) => claim.kind === 'capability' || claim.kind === 'implementation').map((claim) => ({
      capability_ids: claim.capability_ids,
      text: claim.text,
      verification_status: claim.verification_status,
      source_url: claim.source_url,
      excerpt: claim.excerpt,
      scope: claim.scope || 'product',
    })),
    technical_capability_matrix: operations.map((claim) => ({
      text: claim.text,
      capability_ids: claim.capability_ids,
      consequential: Boolean(claim.consequential) || (claim.capability_ids || []).some((id) => CONSEQUENTIAL.has(id)),
      verification_status: claim.verification_status,
      source_url: claim.source_url,
      scope: claim.scope || 'product',
    })),
    supported_integrations: claimsOf(record, (claim) => claim.kind === 'integration').map((claim) => ({
      text: claim.text,
      source_url: claim.source_url,
      verification_status: claim.verification_status,
    })),
    mcp_and_webmcp_operations: mcpCaps.map((claim) => ({
      text: claim.text,
      capability_ids: claim.capability_ids,
      verification_status: claim.verification_status,
      source_url: claim.source_url,
      scope: claim.scope || record.protocol,
    })),
    pricing_and_licensing: pricing,
    implementation_requirements: claimsOf(record, (claim) => claim.kind === 'implementation' || claim.kind === 'permission').map((claim) => ({
      text: claim.text,
      source_url: claim.source_url,
      excerpt: claim.excerpt,
      verification_status: claim.verification_status,
    })),
    security_and_limitations: claimsOf(record, (claim) => claim.kind === 'security' || claim.kind === 'limitation').map((claim) => ({
      text: claim.text,
      source_url: claim.source_url,
      excerpt: claim.excerpt,
      verification_status: claim.verification_status,
    })),
    evidence_ledger: documented.map((claim) => ({
      claim_id: claim.id,
      kind: claim.kind,
      text: claim.text,
      source_url: claim.source_url,
      retrieved_at: claim.retrieved_at,
      excerpt: claim.excerpt,
      verification_status: claim.verification_status,
      verification_method: claim.verification_method,
      plan: claim.plan,
      limitations: claim.limitations || null,
    })),
    unknown_or_unresolved: [...new Set(unknowns.filter(Boolean))],
    sources: record.sources || [],
    fetch_failures: record.fetch_failures || [],
    model_cost_usd: record.model_cost_usd || 0,
  };
}

module.exports = { buildProfile };
