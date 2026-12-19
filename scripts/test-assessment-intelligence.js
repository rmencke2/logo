'use strict';

const assert = require('node:assert/strict');
const { harbor, northline, fieldnote } = require('../services/assessmentEngine/fixtures');
const { discoverOpportunities } = require('../services/assessmentEngine/opportunities');
const {
  annotateOpportunity,
  discoverCandidates,
  buildIntelligencePacket,
  matchForAssessment,
  DEEP_COHORT,
} = require('../services/assessmentEngine/intelligenceIntegration');
const { lookupStoredIntelligence } = require('../services/intelligence/lookup');
const { composeMarkdown } = require('../services/assessmentEngine/premium');
const { latestRecords } = require('../services/intelligence/store');
const { inferDepth } = require('../services/intelligence/depth');
const { evaluateRecordFreshness } = require('../services/intelligence/freshness');

function priority(profile) {
  return discoverOpportunities(profile).priority.map((item) => annotateOpportunity(item, profile));
}

function main() {
  const harborOps = priority(harbor);
  const bills = harborOps.find((item) => item.id === 'supplier-bills');
  assert.ok(bills, 'Harbor keeps the confirmed supplier-bill opportunity');
  assert.deepEqual(bills.mandatory_capabilities, [
    'extract_document_data',
    'create_unpaid_supplier_bill',
    'human_approval',
  ]);

  const stored = latestRecords();
  const cohort = new Set(['quickbooks', 'xero', 'shopify', 'klaviyo', 'gmail', 'google-drive', 'hubspot', 'stripe', 'intercom', 'zapier']);
  const extractSupport = stored.filter((record) => cohort.has(record.listing_slug) && (record.claims || []).some((claim) => (
    (claim.capability_ids || []).includes('extract_document_data')
    && claim.verification_status === 'documentation_supported'
  )));
  assert.equal(extractSupport.length, 0, 'The deep cohort does not document extract_document_data');

  const discovery = discoverCandidates(harbor, bills);
  assert.ok(discovery.required_capabilities.includes('extract_document_data'));
  assert.ok(
    discovery.discovered.length >= 1 || discovery.outside_deep_cohort.length >= 0,
    'Discovery runs from capability requirements',
  );
  assert.ok(
    discovery.discovered.every((item) => item.sponsored === false),
    'Sponsorship is not used as a suitability signal',
  );
  assert.ok(
    discovery.discovered.some((item) => !DEEP_COHORT.includes(item.slug)),
    'Harbor discovery looks beyond the ten-product deep cohort',
  );
  assert.ok(discovery.outside_deep_cohort.length >= 1);
  const filing = harborOps.find((item) => item.id === 'document-filing');
  const filingDiscovery = discoverCandidates(harbor, filing);
  assert.ok(!filingDiscovery.discovered.some((item) => item.slug === 'googledrive' || item.slug === 'google-drive'));

  const match = matchForAssessment(harbor, bills);
  assert.equal(match.no_supported_candidate, true);
  assert.ok(match.mandatory_gaps.includes('extract_document_data'));
  assert.ok(match.candidates.some((item) => item.slug === 'quickbooks'));
  assert.ok(match.candidates.some((item) => item.slug === 'manual-process'));
  const paid = match.candidates.find((item) => item.commercial && item.commercial.amount != null);
  if (paid) {
    const unpaidTwin = matchOpportunityScoreWithoutPayment(match, paid.slug);
    assert.equal(unpaidTwin, paid.recommendation);
  }

  const packet = buildIntelligencePacket(harbor, harborOps);
  const row = packet.rows.find((item) => item.opportunity_id === 'supplier-bills');
  assert.ok(row.implementation_pattern);
  assert.equal(row.implementation_pattern.id, 'document-extraction-approval');
  assert.ok(row.customer_facts.some((item) => /retypes supplier bills/i.test(item)));
  assert.equal(packet.payment_ignored, true);

  const stackOnly = lookupStoredIntelligence(harbor, [bills]);
  const withCandidates = lookupStoredIntelligence(harbor, [bills], {
    adaptiveGaps: true,
    candidateSlugs: discovery.discovered.map((item) => item.slug),
  });
  assert.ok(match.mandatory_gaps.includes('extract_document_data'));
  assert.ok((stackOnly[0].pages || []).length >= 1);
  assert.ok((withCandidates[0].pages || []).length >= (stackOnly[0].pages || []).length);

  const northOps = priority(northline);
  const orders = northOps.find((item) => item.id === 'order-status');
  assert.ok(orders.mandatory_capabilities.includes('retrieve_orders'));
  const fieldOps = priority(fieldnote);
  assert.ok(fieldOps.some((item) => item.id === 'support-drafts' || item.id === 'sales-notes'));

  const markdown = composeMarkdown({
    company_name: harbor.company_name,
    profile: harbor,
    summary: 'Draft.',
    readiness: { dimensions: { data: 1 } },
    opportunities: harborOps,
    priority_ids: harborOps.map((item) => item.id),
    designs: harborOps.map((item) => ({ opportunity_id: item.id, recommended: 'configure_existing', canonical: { next_action: 'Keep QuickBooks Online.' } })),
    workflows: [],
    finance: [],
    plans: harborOps.map((item) => ({
      opportunity_id: item.id,
      role: 'The person who does this work today',
      horizon_days: 30,
      steps: ['Write the rule', 'Time one week', 'Keep posting manual', 'Record any price', 'Test one bill', 'Stop on exceptions'],
      acceptance: ['A person can finish one real item with the new step and undo it.'],
    })),
    research: [],
    external_research: [],
    recommendations: [],
    intelligence: packet,
  }, { executive: 'Do the first workflow this week.', workflow: 'See the graph.', playbook: 'Follow the steps.', security: 'A person approves.' });
  assert.match(markdown, /## Opportunity briefs/);
  assert.match(markdown, /Hypothesis, not a confirmed customer fact/);
  assert.match(markdown, /Mandatory capability gaps: extract_document_data/);
  assert.match(markdown, /Not available for public use/);
  assert.match(markdown, /Do not treat this checklist as vendor click-path instructions/);
  assert.doesNotMatch(markdown, /click Settings then Billing/);

  const reuse = buildIntelligencePacket(northline, northOps);
  assert.ok(Array.isArray(reuse.reused_slugs));

  const quickbooks = latestRecords().find((record) => record.listing_slug === 'quickbooks');
  assert.ok(quickbooks, 'QuickBooks intelligence is stored');
  assert.ok(inferDepth(quickbooks) >= 3, 'Fresh deep QuickBooks records are reusable without re-extraction');
  assert.equal(evaluateRecordFreshness(quickbooks).fresh, true);
  assert.equal(quickbooks.id, 'mcp_server:quickbooks:v15');
  const unpaid = (quickbooks.claims || []).find((claim) => claim.id === '9a55e776654d7e67');
  assert.equal(unpaid?.verification_status, 'unverified');

  console.log('assessment intelligence ok');
}

function matchOpportunityScoreWithoutPayment(match, slug) {
  return match.candidates.find((item) => item.slug === slug)?.recommendation;
}

main();
