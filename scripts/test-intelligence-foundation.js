'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { validateClaim, assertClaim } = require('../services/intelligence/schema');
const { persistRecord, readStore } = require('../services/intelligence/store');
const { enrichListing } = require('../services/intelligence/pipeline');
const { enqueueSubmission } = require('../services/intelligence/queue');
const { matchOpportunity } = require('../services/intelligence/match');
const { lookupStoredIntelligence, mergeResearch, needsLiveResearch } = require('../services/intelligence/lookup');
const { assertEnrichmentUrl } = require('../services/intelligence/safety');
const { capabilitiesForTool } = require('../services/intelligence/capabilities');

async function main() {
  const missing = validateClaim({
    id: 'c1',
    subject_type: 'mcp_server',
    subject_id: 'demo',
    kind: 'capability',
    text: 'Can retrieve invoices',
    verification_status: 'documentation_supported',
  });
  assert.ok(missing.some((item) => /source URL/.test(item)));

  assert.throws(() => assertClaim({
    id: 'c2',
    subject_type: 'mcp_server',
    subject_id: 'demo',
    kind: 'capability',
    text: 'Declared',
    verification_status: 'vendor_declared',
    independent_verification: true,
  }));

  await assert.rejects(() => assertEnrichmentUrl('http://example.com/docs'), /https/);
  await assert.rejects(() => assertEnrichmentUrl('https://127.0.0.1/docs'), /Only https|private|not allowed|Invalid/i);
  await assert.rejects(() => assertEnrichmentUrl('https://localhost/docs'), /Private|not allowed|localhost/i);

  assert.deepEqual(capabilitiesForTool('create_invoice'), ['create_sales_invoice']);
  assert.ok(!capabilitiesForTool('create_invoice').includes('create_unpaid_supplier_bill'));
  assert.deepEqual(capabilitiesForTool('list_invoices'), ['retrieve_sales_invoices']);
  assert.deepEqual(capabilitiesForTool('create_bill'), ['create_unpaid_supplier_bill']);
  const { capabilitiesInText } = require('../services/intelligence/capabilities');
  assert.ok(!capabilitiesInText('GitHub code review and collaboration').includes('human_approval'));
  assert.ok(!capabilitiesInText('update an existing draft invoice').includes('draft_email'));
  assert.ok(!capabilitiesInText('create_bill_payment Create a bill payment').includes('create_unpaid_supplier_bill'));
  assert.ok(capabilitiesInText('`create_bill` Create a new bill').includes('create_unpaid_supplier_bill'));
  assert.ok(!capabilitiesInText('Deletes are confirmed in two steps').includes('human_approval'));

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'intel-'));
  const listing = {
    subject_type: 'mcp_server',
    slug: 'quickbooks',
    name: 'QuickBooks Online',
    vendor_name: 'Intuit',
    product_name: 'QuickBooks Online',
    official: true,
    docs_url: 'https://example.com/qbo',
    tools: [
      { name: 'list_invoices', description: 'List invoices' },
      { name: 'create_invoice', description: 'Create invoice' },
    ],
    protocol: 'mcp',
  };

  const record = await enrichListing(listing, {
    dir,
    persist: true,
    fetchPage: async (url) => ({
      url,
      text: 'QuickBooks Online can list invoices. The `list_invoices` operation is documented. Create invoices from the sales form. Pricing starts at $30 per month. A person should review bills before publish.',
      links: [],
      bytes: 120,
      retrieved_at: '2026-12-19T09:00:00.000Z',
      script_shell: false,
    }),
  });
  assert.equal(record.version, 1);
  assert.ok(record.claims.some((claim) => claim.verification_status === 'vendor_declared'));
  assert.ok(record.claims.some((claim) => claim.verification_status === 'documentation_supported' && claim.source_url && claim.retrieved_at && claim.excerpt));
  assert.ok(record.claims.filter((claim) => claim.verification_status === 'documentation_supported').every((claim) => claim.source_url && claim.excerpt));
  assert.ok(record.claims.filter((claim) => /^Documentation mentions /.test(claim.text || '')).every((claim) => claim.verification_status !== 'documentation_supported'));
  assert.ok(!record.claims.some((claim) => (claim.capability_ids || []).includes('create_unpaid_supplier_bill') && claim.verification_status === 'documentation_supported' && /sales form/.test(claim.excerpt)));

  const stored = readStore({ dir });
  assert.equal(stored.records.length, 1);

  const failed = await enrichListing({ ...listing, slug: 'broken', docs_url: 'https://127.0.0.1/secret' }, {
    dir,
    persist: true,
    fetchPage: async () => {
      throw Object.assign(new Error('blocked'), { code: 'unsafe_url' });
    },
  });
  assert.equal(failed.listing_slug, 'broken');
  assert.ok(failed.reviews.some((item) => item.reason === 'documentation_unretrieved'));

  const queueDir = path.join(dir, 'queue');
  const job = enqueueSubmission({
    suggestedSlug: 'demo-server',
    serverName: 'Demo',
    docsUrl: 'https://example.com/docs',
    tools: [{ name: 'search', description: 'Search' }],
    submitterEmail: 'hidden@example.com',
    testAccount: { secret: 'should-not-copy' },
  }, 'ref-1', { dir: queueDir });
  const queued = JSON.parse(fs.readFileSync(path.join(queueDir, 'ref-1.json'), 'utf8'));
  assert.equal(job.status, 'queued');
  assert.equal(queued.listing.docs_url, 'https://example.com/docs');
  assert.ok(!JSON.stringify(queued).includes('hidden@example.com'));
  assert.ok(!JSON.stringify(queued).includes('should-not-copy'));

  const match = matchOpportunity({
    id: 'supplier-bills',
    objective: 'Draft supplier bills',
    mandatory_capabilities: ['create_unpaid_supplier_bill', 'human_approval'],
    optional_capabilities: ['extract_document_data'],
    existing_software: ['quickbooks'],
  }, { dir, records: stored.records });
  const qbo = match.candidates.find((item) => item.slug === 'quickbooks');
  assert.ok(qbo);
  assert.notEqual(qbo.recommendation, 'supported');
  assert.ok(record.claims.filter((claim) => /^Documentation mentions /.test(claim.text || '')).every((claim) => claim.verification_status === 'unverified'));
  assert.ok(qbo.mandatory_unknown.includes('create_unpaid_supplier_bill') || qbo.mandatory_conditional.includes('create_unpaid_supplier_bill'));
  assert.ok(match.candidates.some((item) => item.slug === 'manual-process'));

  const lookup = lookupStoredIntelligence(
    { stack: [{ slug: 'quickbooks' }] },
    [{ id: 'supplier-bills' }],
    { dir },
  );
  assert.equal(lookup[0].source, 'intelligence_store');
  assert.ok(lookup[0].pages.length >= 1);
  assert.equal(needsLiveResearch([{ gaps: ['missing'], pages: [] }]), true);
  const merged = mergeResearch(lookup, [{ opportunity_id: 'supplier-bills', pages: [{ url: 'https://example.com/live' }] }]);
  assert.ok(merged[0].pages.some((page) => page.url === 'https://example.com/qbo'));
  assert.ok(merged[0].pages.some((page) => page.url === 'https://example.com/live'));

  console.log('intelligence foundation ok');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
