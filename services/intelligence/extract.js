'use strict';

const crypto = require('crypto');
const { capabilitiesForTool, capabilitiesInText, excerptAround, TEXT_CAPABILITIES, CONSEQUENTIAL } = require('./capabilities');

function claimId(parts) {
  return crypto.createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 16);
}

function excerptHash(excerpt) {
  return crypto.createHash('sha256').update(String(excerpt || '')).digest('hex');
}

function publishedPrices(text) {
  const found = [];
  const patterns = [
    { currency: 'USD', regex: /\$\s*(\d{1,5}(?:,\d{3})*(?:\.\d{1,2})?)\s*(?:\/\s*|per\s+)(month|mo|user|seat|year|client)\b/gi },
    { currency: 'EUR', regex: /€\s*(\d{1,5}(?:,\d{3})*(?:\.\d{1,2})?)\s*(?:\/\s*|per\s+)(month|mo|user|seat|year|client)\b/gi },
    { currency: 'GBP', regex: /£\s*(\d{1,5}(?:,\d{3})*(?:\.\d{1,2})?)\s*(?:\/\s*|per\s+)(month|mo|user|seat|year|client)\b/gi },
  ];
  for (const item of patterns) {
    for (const match of String(text || '').matchAll(item.regex)) {
      const amount = Number(match[1].replace(/,/g, ''));
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) continue;
      const unit = (match[2] || '').toLowerCase() === 'mo' ? 'month' : (match[2] || 'unspecified');
      const quote = match[0].replace(/\s+/g, ' ').trim();
      if (!found.some((price) => price.amount === amount && price.unit === unit && price.currency === item.currency)) {
        found.push({
          amount,
          unit,
          currency: item.currency,
          quote,
          geography: /united states|\bus\b|usa/i.test(text) ? 'US' : 'unspecified',
          commitment: /annual|annually|year/i.test(text) ? 'annual_mentioned' : 'unknown',
          usage_limit: (text.match(/(\d[\d,]*)\s+(credits?|documents?|invoices?)/i) || [])[0] || null,
          contractual: false,
        });
      }
    }
  }
  return found;
}

function vendorDeclaredToolClaims(listing, retrievedAt) {
  const claims = [];
  for (const tool of listing.tools || []) {
    const name = typeof tool === 'string' ? tool : tool.name;
    const description = typeof tool === 'string' ? '' : (tool.description || '');
    if (!name) continue;
    const caps = capabilitiesForTool(name, listing.slug);
    claims.push({
      id: claimId(['tool', listing.slug, name]),
      subject_type: listing.subject_type,
      subject_id: listing.slug,
      kind: 'operation',
      capability_ids: caps,
      text: description ? `${name}: ${description}` : `Listing declares tool ${name}.`,
      source_url: listing.docs_url || listing.github_url || listing.canonical_url || null,
      excerpt: description || name,
      excerpt_hash: excerptHash(description || name),
      retrieved_at: retrievedAt,
      extraction_method: 'catalog_tool_list',
      verification_method: 'vendor_or_directory_declaration',
      verification_status: 'vendor_declared',
      confidence: 'low',
      product: listing.name,
      plan: null,
      version: listing.version || null,
      geography: null,
      refresh_days: 90,
      consequential: caps.some((id) => CONSEQUENTIAL.has(id)),
      independent_verification: false,
    });
  }
  return claims;
}

function documentationClaims(listing, page) {
  const claims = [];
  if (!page?.text || page.script_shell) return claims;
  const retrievedAt = page.retrieved_at;
  for (const capability of capabilitiesInText(page.text)) {
    const spec = TEXT_CAPABILITIES.find((item) => item.id === capability);
    const excerpt = excerptAround(page.text, spec.patterns[0]);
    claims.push({
      id: claimId(['doc', listing.slug, capability, page.url]),
      subject_type: listing.subject_type,
      subject_id: listing.slug,
      kind: 'capability',
      capability_ids: [capability],
      text: `Documentation mentions ${capability.replace(/_/g, ' ')}.`,
      source_url: page.url,
      excerpt,
      excerpt_hash: excerptHash(excerpt),
      retrieved_at: retrievedAt,
      extraction_method: 'deterministic_phrase',
      verification_method: 'documentation_fetch',
      verification_status: 'documentation_supported',
      confidence: 'medium',
      product: listing.name,
      plan: null,
      version: listing.version || null,
      geography: null,
      refresh_days: 30,
      consequential: CONSEQUENTIAL.has(capability),
      independent_verification: false,
    });
  }
  for (const tool of listing.tools || []) {
    const name = typeof tool === 'string' ? tool : tool.name;
    if (!name) continue;
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const distinctive = name.includes('_') || name.length >= 10;
    const pattern = distinctive
      ? new RegExp(`\\b${escaped}\\b`, 'i')
      : new RegExp(`[\\\`'\"]${escaped}[\\\`'\"]`, 'i');
    if (!pattern.test(page.text)) continue;
    const excerpt = excerptAround(page.text, pattern);
    claims.push({
      id: claimId(['tool-doc', listing.slug, name, page.url]),
      subject_type: listing.subject_type,
      subject_id: listing.slug,
      kind: 'operation',
      capability_ids: capabilitiesForTool(name, listing.slug),
      text: `Documentation names the operation ${name}.`,
      source_url: page.url,
      excerpt,
      excerpt_hash: excerptHash(excerpt),
      retrieved_at: retrievedAt,
      extraction_method: 'tool_name_on_page',
      verification_method: 'documentation_fetch',
      verification_status: 'documentation_supported',
      confidence: 'medium',
      product: listing.name,
      plan: null,
      version: listing.version || null,
      geography: null,
      refresh_days: 30,
      consequential: capabilitiesForTool(name).some((id) => CONSEQUENTIAL.has(id)),
      independent_verification: false,
    });
  }
  for (const price of publishedPrices(page.text)) {
    claims.push({
      id: claimId(['price', listing.slug, page.url, price.quote]),
      subject_type: listing.subject_type,
      subject_id: listing.slug,
      kind: 'pricing',
      capability_ids: [],
      text: `Published price ${price.quote}. This is not a customer contract.`,
      source_url: page.url,
      excerpt: price.quote,
      excerpt_hash: excerptHash(price.quote),
      retrieved_at: retrievedAt,
      extraction_method: 'deterministic_price',
      verification_method: 'documentation_fetch',
      verification_status: 'documentation_supported',
      confidence: 'medium',
      product: listing.name,
      plan: 'unknown',
      version: listing.version || null,
      geography: price.geography,
      currency: price.currency,
      amount: price.amount,
      unit: price.unit,
      usage_limit: price.usage_limit,
      commitment: price.commitment,
      contractual: false,
      refresh_days: 14,
      independent_verification: false,
    });
  }
  return claims;
}

function detectConflicts(claims) {
  const conflicts = [];
  const byCap = new Map();
  for (const claim of claims) {
    for (const cap of claim.capability_ids || []) {
      if (!byCap.has(cap)) byCap.set(cap, []);
      byCap.get(cap).push(claim);
    }
  }
  const declared = claims.filter((claim) => claim.verification_status === 'vendor_declared');
  const documented = claims.filter((claim) => claim.verification_status === 'documentation_supported');
  for (const claim of declared) {
    for (const cap of claim.capability_ids || []) {
      const docs = documented.filter((item) => (item.capability_ids || []).includes(cap));
      if (!docs.length && documented.length) {
        conflicts.push({
          capability_id: cap,
          reason: 'The listing declares this operation, and fetched documentation did not repeat it.',
          status: 'unverified',
        });
      }
    }
  }
  return conflicts;
}

module.exports = {
  claimId,
  excerptHash,
  publishedPrices,
  vendorDeclaredToolClaims,
  documentationClaims,
  detectConflicts,
};
