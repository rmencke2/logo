'use strict';

const fs = require('fs');
const path = require('path');
const { SAMPLE } = require('./select-deep-pilot');
const { persistRecord, latestRecords } = require('../services/intelligence/store');
const { excerptSupported, capabilitySupported } = require('../services/intelligence/evidence');
const { buildProfile } = require('../services/intelligence/profile');

function pageFor(record, url) {
  return (record.pages || []).find((page) => page.url === url) || null;
}

function validateClaim(claim, record) {
  if (claim.verification_status !== 'documentation_supported') return claim;
  const page = pageFor(record, claim.source_url);
  const reasons = [];
  if (!page) reasons.push('source_page_not_stored');
  else if (!excerptSupported(claim.excerpt, page.text)) reasons.push('excerpt_not_in_stored_page');
  if (claim.kind === 'pricing') {
    const hay = `${claim.excerpt || ''} ${page ? page.text : ''}`;
    if (claim.amount != null && !String(hay).includes(String(claim.amount)) && !String(claim.excerpt || '').includes(String(claim.amount))) {
      reasons.push('price_not_in_excerpt');
    }
    if (claim.plan && claim.plan !== 'unknown' && !new RegExp(String(claim.plan).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(claim.excerpt || '')) {
      reasons.push('plan_not_in_excerpt');
    }
  }
  for (const capabilityId of claim.capability_ids || []) {
    if (!capabilitySupported(capabilityId, claim.excerpt || '', record.listing_slug)) {
      reasons.push(`capability_not_in_excerpt:${capabilityId}`);
    }
  }
  if ((claim.capability_ids || []).includes('human_approval')
    && !/\b(human approval|human-in-the-loop|before publish|person (must|should) (review|approve)|draft email without sending|form elicitation)\b/i.test(claim.excerpt || '')) {
    reasons.push('approval_not_in_excerpt');
  }
  if (/^Documentation (mentions|describes) /i.test(claim.text || '') && (claim.excerpt || '').length < 80) {
    reasons.push('excerpt_too_thin');
  }
  if (!reasons.length) return claim;
  return {
    ...claim,
    verification_status: 'unverified',
    validation_failures: reasons,
    limitations: [claim.limitations, `Downgraded after evidence validation: ${reasons.join(', ')}`].filter(Boolean).join(' '),
  };
}

function main() {
  const deepDir = path.join(__dirname, '..', 'data', 'intelligence', 'deep');
  const latest = latestRecords();
  const summary = [];
  for (const item of SAMPLE) {
    const exported = JSON.parse(fs.readFileSync(path.join(deepDir, `${item.slug}.json`), 'utf8'));
    const record = latest.find((row) => row.listing_slug === item.slug) || exported;
    const merged = { ...record, pages: exported.pages || record.pages || [] };
    const claims = (merged.claims || []).map((claim) => validateClaim(claim, merged));
    const downgraded = claims.filter((claim, index) => claim.verification_status !== (merged.claims[index] || {}).verification_status).length;
    const updated = {
      ...merged,
      claims,
      validated_at: new Date().toISOString(),
    };
    updated.profile = buildProfile(updated);
    const stored = { ...updated };
    delete stored.pages;
    delete stored.profile;
    persistRecord(stored);
    fs.writeFileSync(path.join(deepDir, `${item.slug}.json`), JSON.stringify(updated, null, 2));
    fs.writeFileSync(path.join(deepDir, 'profiles', `${item.slug}.json`), JSON.stringify(updated.profile, null, 2));
    summary.push({
      slug: item.slug,
      documented_before: (merged.claims || []).filter((claim) => claim.verification_status === 'documentation_supported').length,
      documented_after: claims.filter((claim) => claim.verification_status === 'documentation_supported').length,
      downgraded,
    });
  }
  fs.writeFileSync(path.join(deepDir, 'validation-summary.json'), JSON.stringify({ generated_at: new Date().toISOString(), summary }, null, 2));
  console.log(JSON.stringify(summary, null, 2));
}

main();
