'use strict';

const fs = require('fs');
const path = require('path');
const { SAMPLE } = require('./select-deep-pilot');
const { persistRecord, readStore } = require('../services/intelligence/store');
const { buildProfile } = require('../services/intelligence/profile');

function sanitizePricing(claim) {
  if (claim.kind !== 'pricing') return claim;
  const next = { ...claim };
  const hay = `${next.excerpt || ''} ${next.text || ''}`;
  if (next.amount === 1) {
    next.plan = 'unknown';
    next.verification_status = 'unverified';
    next.limitations = 'A $1 introductory or promotional amount is not a verified base-plan price.';
  }
  if (next.extraction_method === 'deterministic_price' && next.amount === 299 && /grow/i.test(String(next.plan || ''))) {
    next.plan = 'unknown';
    next.verification_status = 'unverified';
    next.limitations = 'The nearby plan name did not uniquely apply to this amount.';
  }
  if (next.extraction_method === 'deterministic_price'
    && /^(free|plus|advanced|early|basic|standard|premium|growth|enterprise)$/i.test(String(next.plan || ''))
    && !new RegExp(`\\b${next.plan}\\b`, 'i').test(hay)) {
    next.plan = 'unknown';
    next.verification_status = 'unverified';
    next.limitations = [next.limitations, 'Nearby plan wording was too weak to verify applicability.'].filter(Boolean).join(' ');
  }
  return next;
}

function sourceRecord(store, slug) {
  return store.records
    .filter((record) => record.listing_slug === slug && (record.tier || 1) === 2 && record.extraction_method === 'tier2_model' && !record.postprocessed_at)
    .sort((a, b) => (b.version || 0) - (a.version || 0))[0] || null;
}

function main() {
  const deepDir = path.join(__dirname, '..', 'data', 'intelligence', 'deep');
  const profileDir = path.join(deepDir, 'profiles');
  fs.mkdirSync(profileDir, { recursive: true });
  const store = readStore();
  for (const item of SAMPLE) {
    const record = sourceRecord(store, item.slug);
    if (!record) continue;
    const exportPath = path.join(deepDir, `${item.slug}.json`);
    const exported = fs.existsSync(exportPath) ? JSON.parse(fs.readFileSync(exportPath, 'utf8')) : {};
    const claims = (record.claims || []).map(sanitizePricing);
    const updated = {
      ...record,
      claims,
      pages: exported.pages || record.pages,
      postprocessed_at: new Date().toISOString(),
      postprocess: 'pricing_applicability_only',
    };
    updated.profile = buildProfile(updated);
    const stored = { ...updated };
    delete stored.pages;
    delete stored.profile;
    persistRecord(stored);
    fs.writeFileSync(exportPath, JSON.stringify(updated, null, 2));
    fs.writeFileSync(path.join(profileDir, `${item.slug}.json`), JSON.stringify(updated.profile, null, 2));
  }
  console.log('postprocess complete');
}

main();
