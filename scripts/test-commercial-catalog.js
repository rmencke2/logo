'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { openDatabase, closeDatabase, applyCommercialSchema, get, all } = require('../services/commercialDb');
const { mapListing, seedCommercialCatalog } = require('../services/commercialCatalog');

function cleanup(file) {
  for (const suffix of ['', '-wal', '-shm']) {
    const target = `${file}${suffix}`;
    if (fs.existsSync(target)) fs.unlinkSync(target);
  }
}

async function tempDb() {
  const file = path.join(os.tmpdir(), `commercial-cat-${process.pid}-${Date.now()}.db`);
  const db = await openDatabase(file);
  await applyCommercialSchema(db);
  return { db, file };
}

function server(overrides = {}) {
  return {
    name: 'Fixture',
    slug: 'fixture',
    website: 'https://fixture.example',
    tools: [{ name: 'list_invoices', description: 'List invoices' }],
    ...overrides,
  };
}

async function main() {
  const listed = {
    slug: 'fixture',
    status: 'listed',
    service: 'Fixture',
    category: 'Finance & accounting',
    docs_url: 'https://fixture.example/docs',
    official: 'official_ga',
    official_detail: 'Official – vendor-maintained (GA)',
    readiness: 'production',
    readiness_detail: 'Ready – production',
  };
  const mapped = mapListing(listed, server({ pricing: { model: 'paid', starting_price: '$9/mo' } }));
  assert.equal(mapped.skip, false);
  assert.equal(mapped.compatibility.status, 'vendor_claimed');
  assert.equal(mapped.provider.verification_status, 'unverified');
  assert.equal(mapped.provider.synthetic, 0);
  assert.equal(mapped.evidence.confidence, 'claimed');
  assert.equal(mapped.evidence.observed_at, null);
  assert.equal(mapListing({ slug: 'x', status: 'missing' }, server()).reason, 'not_listed');
  assert.equal(mapListing(listed, null).reason, 'not_in_directory');
  assert.equal(mapListing({ ...listed, synthetic: true }, server()).provider.synthetic, 1);

  const { db, file } = await tempDb();
  try {
    const lookup = async (slug) => (slug === 'fixture' ? server() : null);
    const first = await seedCommercialCatalog(db, [listed, { slug: 'absent', status: 'listed' }, { slug: 'nope', status: 'missing' }], lookup);
    const second = await seedCommercialCatalog(db, [listed, { slug: 'absent', status: 'listed' }, { slug: 'nope', status: 'missing' }], lookup);
    assert.equal(first.providers, 1);
    assert.equal(second.providers, 1);
    assert.equal(first.capabilities, 1);
    assert.equal(second.capabilities, 1);
    assert.equal(first.pricing_snapshots, 0);
    assert.equal(first.verified_results, 0);
    assert.ok(first.skipped.some((row) => row.slug === 'absent' && row.reason === 'not_in_directory'));
    assert.ok(first.skipped.some((row) => row.slug === 'nope' && row.reason === 'not_listed'));
    const caps = await get(db, 'SELECT COUNT(*) AS n FROM commercial_capabilities');
    assert.equal(caps.n, 1);
    const prices = await all(db, 'SELECT amount_min FROM commercial_pricing_snapshots');
    assert.equal(prices.length, 0);
  } finally {
    await closeDatabase(db);
    cleanup(file);
  }

  const realFile = path.join(os.tmpdir(), `commercial-cat-real-${process.pid}.db`);
  const realDb = await openDatabase(realFile);
  await applyCommercialSchema(realDb);
  try {
    const business = require('../data/mcp-business-top100.json');
    const { findMcpServerBySlug } = require('../services/mcpDirectoryService');
    const listed = business.items.filter((item) => item.status === 'listed').length;
    const real = await seedCommercialCatalog(realDb, business.items, (slug) => findMcpServerBySlug(slug));
    const again = await seedCommercialCatalog(realDb, business.items, (slug) => findMcpServerBySlug(slug));
    assert.equal(real.providers, again.providers);
    assert.equal(real.pricing_snapshots, 0);
    assert.equal(real.verified_results, 0);
    assert.ok(real.providers >= 1);
    assert.ok(real.providers <= listed);
    const zendesk = await get(realDb, `SELECT verification_status, synthetic FROM commercial_providers WHERE slug = 'zendesk'`);
    assert.ok(zendesk);
    assert.equal(zendesk.verification_status, 'unverified');
    assert.equal(zendesk.synthetic, 0);
    const invented = await get(realDb, `SELECT slug FROM commercial_providers WHERE slug = 'not-a-real-provider'`);
    assert.equal(invented, null);
    console.log('commercial catalog ok', { providers: real.providers, use_cases: real.use_cases, skipped: real.skipped.length });
  } finally {
    await closeDatabase(realDb);
    cleanup(realFile);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
