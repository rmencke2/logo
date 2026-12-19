'use strict';

const fs = require('fs');
const path = require('path');
const { persistRecord, latestRecords } = require('../services/intelligence/store');
const { buildProfile } = require('../services/intelligence/profile');
const { claimId, excerptHash } = require('../services/intelligence/extract');

const DOWNGRADE = new Set([
  'cddb36d090356eb5',
  '9b2556bb991afe01',
  '88e8b0420c66d035',
  'feb02534d22fc60a',
  '31fa12a9ce5bee08',
]);

function approvalClaim(record, page, excerpt) {
  return {
    id: claimId(['approval', record.listing_slug, page.url, excerpt]),
    subject_type: record.subject_type,
    subject_id: record.listing_slug,
    kind: 'capability',
    capability_ids: ['human_approval'],
    text: 'Official MCP documentation describes server-driven human-in-the-loop approvals through form elicitation.',
    source_url: page.url,
    excerpt,
    excerpt_hash: excerptHash(excerpt),
    retrieved_at: page.retrieved_at,
    extraction_method: 'deterministic_phrase',
    verification_method: 'excerpt_in_retrieved_source',
    verification_status: 'documentation_supported',
    confidence: 'medium',
    product: record.identity?.product?.name || record.listing_slug,
    plan: null,
    version: null,
    geography: null,
    refresh_days: 30,
    consequential: false,
    independent_verification: false,
    scope: 'mcp',
  };
}

function findExcerpt(text, needle) {
  const index = String(text || '').indexOf(needle);
  if (index < 0) return null;
  return String(text).slice(index, index + needle.length);
}

function repair(slug) {
  const deepDir = path.join(__dirname, '..', 'data', 'intelligence', 'deep');
  const exported = JSON.parse(fs.readFileSync(path.join(deepDir, `${slug}.json`), 'utf8'));
  const latest = latestRecords().find((record) => record.listing_slug === slug) || exported;
  const pages = exported.pages || [];
  let claims = (latest.claims || []).map((claim) => {
    if (!DOWNGRADE.has(claim.id) || claim.verification_status !== 'documentation_supported') return claim;
    return {
      ...claim,
      verification_status: 'unverified',
      validation_failures: ['independent_review_excerpt_does_not_support_claim'],
      limitations: 'Downgraded after independent review because the cited excerpt does not support the claim.',
    };
  });
  if (slug === 'gmail' || slug === 'google-drive') {
    const page = pages.find((item) => /configure-mcp-server/.test(item.url));
    const excerpt = page && (
      findExcerpt(page.text, 'Google Workspace MCP servers still return form elicitation prompts for human-in-the-loop confirmation')
      || findExcerpt(page.text, 'Google Workspace MCP servers use server-driven human-in-the-loop approvals')
    );
    if (page && excerpt && !claims.some((claim) => (claim.capability_ids || []).includes('human_approval') && claim.verification_status === 'documentation_supported' && /form elicitation|human-in-the-loop/i.test(claim.excerpt || ''))) {
      claims.push(approvalClaim({ ...latest, listing_slug: slug }, page, excerpt));
    }
  }
  const updated = { ...latest, pages, claims, repaired_at: new Date().toISOString() };
  updated.profile = buildProfile(updated);
  const stored = { ...updated };
  delete stored.pages;
  delete stored.profile;
  persistRecord(stored);
  fs.writeFileSync(path.join(deepDir, `${slug}.json`), JSON.stringify(updated, null, 2));
  fs.writeFileSync(path.join(deepDir, 'profiles', `${slug}.json`), JSON.stringify(updated.profile, null, 2));
}

for (const slug of ['quickbooks', 'gmail', 'google-drive', 'stripe']) repair(slug);
console.log('repair complete');
