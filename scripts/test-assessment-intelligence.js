'use strict';

const assert = require('node:assert/strict');
const { harbor, northline, fieldnote } = require('../services/assessmentEngine/fixtures');
const { discoverOpportunities } = require('../services/assessmentEngine/opportunities');
const {
  annotateOpportunity,
  discoverCandidates,
  buildIntelligencePacket,
  matchForAssessment,
  applyMatchConstraints,
  enrichAssessmentIntelligence,
  DEEP_COHORT,
} = require('../services/assessmentEngine/intelligenceIntegration');
const { lookupStoredIntelligence } = require('../services/intelligence/lookup');
const { composeMarkdown } = require('../services/assessmentEngine/premium');
const { latestRecords } = require('../services/intelligence/store');
const { inferDepth } = require('../services/intelligence/depth');
const { evaluateRecordFreshness } = require('../services/intelligence/freshness');
const { reconcileRecommendation, explainRecommendation } = require('../services/assessmentEngine/recommendation');
const { applyAdvisory } = require('../services/assessmentEngine/advisoryReview');
const { design } = require('../services/assessmentEngine/architecture');
const { checkReport } = require('../services/assessmentEngine/quality');
const { documentationClaims } = require('../services/intelligence/extract');
const { deterministicDeepClaims } = require('../services/intelligence/deepExtract');
const { matchOpportunity } = require('../services/intelligence/match');
const { planFor } = require('../services/assessmentEngine/plan');

function priority(profile) {
  return discoverOpportunities(profile).priority.map((item) => annotateOpportunity(item, profile));
}

async function main() {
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
  assert.ok(discovery.discovered.length >= 1, 'Discovery returns at least one candidate');
  assert.ok(discovery.outside_deep_cohort.length >= 1, 'Discovery looks outside the deep cohort');
  assert.ok(
    discovery.discovered.every((item) => item.sponsored === false),
    'Sponsorship is not used as a suitability signal',
  );
  assert.ok(
    discovery.discovered.some((item) => !DEEP_COHORT.includes(item.slug)),
    'Harbor discovery looks beyond the ten-product deep cohort',
  );
  const filing = harborOps.find((item) => item.id === 'document-filing');
  const filingDiscovery = discoverCandidates(harbor, filing);
  assert.ok(!filingDiscovery.discovered.some((item) => item.slug === 'googledrive' || item.slug === 'google-drive'));

  const match = matchForAssessment(harbor, bills);
  assert.equal(match.no_supported_candidate, true);
  assert.ok(match.mandatory_gaps.includes('extract_document_data'));
  assert.ok(match.candidates.some((item) => item.slug === 'quickbooks'));
  assert.ok(match.candidates.some((item) => item.slug === 'manual-process'));

  const baselineOrder = match.candidates.map((item) => `${item.slug}:${item.recommendation}`).join('|');
  const pricedRecords = latestRecords().map((record) => ({
    ...record,
    claims: (record.claims || []).map((claim) => (
      claim.kind === 'pricing' && claim.amount != null
        ? { ...claim, amount: Number(claim.amount) + 1000 }
        : claim
    )),
  }));
  assert.ok(pricedRecords.some((record) => (record.claims || []).some((claim) => claim.kind === 'pricing' && claim.amount != null)), 'The store must contain a published price to test payment independence');
  const rescored = matchForAssessment(harbor, bills, { records: pricedRecords });
  const rescoredOrder = rescored.candidates.map((item) => `${item.slug}:${item.recommendation}`).join('|');
  assert.equal(rescoredOrder, baselineOrder, 'Changing a listed price must not change capability matching');

  const packet = buildIntelligencePacket(harbor, harborOps);
  const row = packet.rows.find((item) => item.opportunity_id === 'supplier-bills');
  assert.ok(row.implementation_pattern);
  assert.equal(row.implementation_pattern.id, 'document-extraction-approval');
  assert.ok(row.customer_facts.some((item) => /retypes supplier bills/i.test(item)));
  assert.equal(packet.payment_ignored, true);

  const openGapRecord = reconcileRecommendation({
    opportunity_id: 'supplier-bills',
    recommended: 'configure_existing',
    paths: [],
    alternatives: [],
  }, { path: 'configure_existing', retain: ['QuickBooks Online', 'Gmail', 'Google Drive'] }, { pages: [] }, ['QuickBooks Online'], harbor);
  applyMatchConstraints(openGapRecord, row, harbor);
  assert.equal(openGapRecord.conditional, true);
  assert.equal(openGapRecord.path, 'conditional_verify');
  assert.notEqual(openGapRecord.path, 'configure_existing');
  assert.ok(openGapRecord.mandatory_gaps.includes('extract_document_data'));
  assert.match(openGapRecord.next_action, /do not configure or connect software/i);
  assert.match(openGapRecord.next_action, /extract_document_data/);
  assert.doesNotMatch(openGapRecord.next_action, /Next action: configure the current software/);
  assert.equal(openGapRecord.confidence, 'unverified_mandatory');

  const afterAdvisory = { ...openGapRecord, path: 'specialized_app', new_software: [{ name: 'Roundup App', url: 'https://example.com/blog/roundup' }] };
  applyAdvisory([afterAdvisory], [{ opportunity_id: 'supplier-bills', action: 'withdraw_product', url: 'https://example.com/blog/roundup' }]);
  assert.equal(afterAdvisory.path, 'configure_existing');
  explainRecommendation(afterAdvisory, harbor);
  applyMatchConstraints(afterAdvisory, row, harbor);
  assert.equal(afterAdvisory.path, 'conditional_verify');
  assert.match(afterAdvisory.next_action, /do not configure or connect software/i);
  assert.doesNotMatch(afterAdvisory.next_action, /Next action: configure the current software/);

  const specialist = reconcileRecommendation({
    opportunity_id: 'supplier-bills',
    recommended: 'configure_existing',
    paths: [],
    alternatives: [],
    mandatory_capabilities: ['extract_document_data', 'create_unpaid_supplier_bill'],
  }, { path: 'specialized_app', retain: ['QuickBooks Online'], consider: ['Dext'] }, {
    pages: [{
      name: 'Dext and QuickBooks',
      url: 'https://dext.com/en/integrations/quickbooks',
      evidence_status: 'fetched_page',
      suitable_for_recommendation: true,
      excerpt: 'Dext uploads supplier bills and receipts, extracts the fields, and publishes the bill to QuickBooks. Nothing publishes without review.',
    }],
  }, ['QuickBooks Online'], harbor);
  applyMatchConstraints(specialist, row, harbor);
  assert.equal(specialist.conditional, true);
  assert.ok(specialist.mandatory_gaps.includes('extract_document_data'));
  assert.match(specialist.next_action, /conditional pilot of Dext/i);
  assert.match(specialist.next_action, /extract_document_data/);
  assert.doesNotMatch(specialist.next_action, /Next action: configure the current software/);

  const agentRecord = reconcileRecommendation({
    opportunity_id: 'sales-notes',
    recommended: 'mcp_agent',
    paths: [],
    alternatives: [],
  }, { path: 'mcp_agent', retain: ['HubSpot'] }, { pages: [] }, ['HubSpot'], fieldnote);
  assert.notEqual(agentRecord.path, 'mcp_agent');
  assert.doesNotMatch(agentRecord.next_action, /do not start with an agent connection/);

  const fieldDesign = design(fieldnote, priority(fieldnote).find((item) => item.id === 'sales-notes'), { vendors: [] });
  assert.notEqual(fieldDesign.recommended, 'mcp_agent');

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

  const northMarkdown = composeMarkdown({
    company_name: northline.company_name,
    profile: northline,
    summary: 'Draft.',
    readiness: { dimensions: { data: 1 } },
    opportunities: northOps,
    priority_ids: northOps.map((item) => item.id),
    designs: [],
    workflows: [],
    finance: [],
    plans: [],
    research: [],
    external_research: [],
    recommendations: [],
    intelligence: buildIntelligencePacket(northline, northOps),
  }, { executive: 'Start with order status.', workflow: 'See the graph.', playbook: 'Follow the steps.', security: 'A person sends.' });
  assert.match(northMarkdown, /Hypothesis, not a confirmed customer fact/);
  assert.doesNotMatch(northMarkdown, /The company already sends marketing mail/);
  assert.doesNotMatch(northMarkdown, /Staff write similar status emails from the books/);

  const factFailure = checkReport({
    methodology: { model_called: true },
    markdown: '## Executive\n## Readiness\n## Opportunities\n## Recommendations\n## Workflow\n## Financial\n## Roadmap\n## Playbook\n## Security\n## Sources\nThe company already sends marketing mail.',
    opportunities: [{ id: 'marketing-mail', title: 'Leave marketing mail on its current tool', kind: 'discovered', hypothesis: 'The company already sends marketing mail.' }],
    workflows: [{ id: 'marketing-mail', nodes: [] }],
    plans: [{ opportunity_id: 'marketing-mail', steps: ['a', 'b', 'c', 'd', 'e', 'f'] }],
    research: [{ vendors: [{ slug: 'klaviyo', price: null, pricing_scenario: { status: 'unknown' } }] }],
    finance: [],
    recommendations: [{
      opportunity_id: 'order-status',
      path: 'configure_existing',
      next_action: 'Keep Shopify. Next action: configure the current software.',
      mandatory_gaps: ['retrieve_orders'],
      verified_capabilities: [{ url: 'https://www.win-rar.com/' }],
    }],
    profile: northline,
  });
  assert.ok(factFailure.failures.some((item) => item.code === 'unconfirmed_as_fact'));
  assert.ok(factFailure.failures.some((item) => item.code === 'unverified_mandatory_recommendation'));
  assert.ok(factFailure.failures.some((item) => item.code === 'irrelevant_evidence'));

  const unlabeledTitle = checkReport({
    methodology: { model_called: true },
    markdown: '## Executive\n## Readiness\n## Opportunities\n### Draft client email and leave Send off\n\nStaff may write similar status emails.\n## Recommendations\n## Workflow\n## Financial\n## Roadmap\n## Playbook\n## Security\n## Sources\n',
    opportunities: [{
      id: 'client-email-draft',
      title: 'Draft client email and leave Send off',
      kind: 'discovered',
      hypothesis: 'Hypothesis, not a confirmed customer fact: Staff may write similar status emails.',
    }],
    workflows: [{ id: 'client-email-draft', nodes: [] }],
    plans: [{ opportunity_id: 'client-email-draft', steps: ['Write the draft rule now', 'Time one normal week', 'Keep sending manual', 'Record any price', 'Test one real email', 'Stop on exceptions'] }],
    research: [{ vendors: [{ slug: 'gmail', price: null, pricing_scenario: { status: 'unknown' } }] }],
    finance: [],
    recommendations: [],
    profile: harbor,
  });
  assert.ok(unlabeledTitle.failures.some((item) => item.code === 'unconfirmed_as_fact' && /not labeled as a hypothesis/.test(item.detail)));

  const laterUnlabeled = checkReport({
    methodology: { model_called: true },
    markdown: `## Executive\n## Readiness\n## Opportunities\n### Hypothesis, not a confirmed customer fact: Draft client email and leave Send off\n\nHypothesis, not a confirmed customer fact: Staff may write similar status emails.\n${'Measured context. '.repeat(40)}\n## Recommendations\n### Draft client email and leave Send off\nKeep Gmail.\n## Workflow\n## Financial\n## Roadmap\n## Playbook\n## Security\n## Sources\n`,
    opportunities: [{
      id: 'client-email-draft',
      title: 'Draft client email and leave Send off',
      kind: 'discovered',
      hypothesis: 'Hypothesis, not a confirmed customer fact: Staff may write similar status emails.',
    }],
    workflows: [{ id: 'client-email-draft', nodes: [] }],
    plans: [{ opportunity_id: 'client-email-draft', steps: ['Write the draft rule now', 'Time one normal week', 'Keep sending manual', 'Record any price', 'Test one real email', 'Stop on exceptions'] }],
    research: [{ vendors: [{ slug: 'gmail', price: null, pricing_scenario: { status: 'unknown' } }] }],
    finance: [],
    recommendations: [],
    profile: harbor,
  });
  assert.ok(laterUnlabeled.failures.some((item) => item.code === 'unconfirmed_as_fact' && /not labeled as a hypothesis/.test(item.detail)));

  const reusePacket = buildIntelligencePacket(northline, northOps);
  assert.ok(reusePacket.reused_slugs.includes('shopify') || reusePacket.reused_slugs.includes('gmail') || reusePacket.reused_slugs.includes('klaviyo'));

  const quickbooks = latestRecords().find((record) => record.listing_slug === 'quickbooks');
  assert.ok(quickbooks, 'QuickBooks intelligence is stored');
  assert.ok(inferDepth(quickbooks) >= 3, 'Fresh deep QuickBooks records are reusable without re-extraction');
  assert.equal(evaluateRecordFreshness(quickbooks).fresh, true);
  assert.equal(quickbooks.id, 'mcp_server:quickbooks:v15');
  const unpaid = (quickbooks.claims || []).find((claim) => claim.id === '9a55e776654d7e67');
  assert.equal(unpaid?.verification_status, 'unverified');

  const shopify = latestRecords().find((record) => record.listing_slug === 'shopify');
  assert.ok(shopify, 'Shopify intelligence is stored');
  assert.ok(inferDepth(shopify) >= 3);
  assert.equal(evaluateRecordFreshness(shopify).fresh, true);
  const reuseRun = await enrichAssessmentIntelligence(northline, northOps);
  assert.ok(reuseRun.enrichment.reused.includes('shopify'), 'Fresh depth-3 Shopify intelligence must be reused');
  assert.equal(reuseRun.enrichment.researched.includes('shopify'), false, 'A fresh depth-3 Shopify record must not be re-extracted');

  const northPlan = planFor(northline, orders, { recommended: 'configure_existing', blocker: null }, { tool_policy: { allow: [], deny: [] } });
  assert.equal(northPlan.horizon_days, 60);

  const generic = documentationClaims(
    { slug: 'example', name: 'Example', subject_type: 'mcp_server' },
    { url: 'https://example.com/docs', text: 'This documentation describes extract document data from receipts and invoices for bookkeeping teams that review every field before posting.', retrieved_at: '2026-12-19T00:00:00.000Z' },
  );
  assert.ok(generic.length >= 1);
  assert.ok(generic.every((claim) => claim.verification_status !== 'documentation_supported'));

  const deepGeneric = deterministicDeepClaims(
    { slug: 'example', name: 'Example', subject_type: 'mcp_server' },
    [{ url: 'https://example.com/docs', text: 'This documentation describes extract document data from receipts and invoices for bookkeeping teams that review every field before posting.', retrieved_at: '2026-12-19T00:00:00.000Z' }],
  );
  assert.ok(deepGeneric.length >= 1);
  assert.ok(deepGeneric.every((claim) => claim.verification_status !== 'documentation_supported'));
  assert.ok(deepGeneric.every((claim) => /^Documentation describes /.test(claim.text)));

  const receipt = latestRecords().find((record) => record.listing_slug === 'com-acjlabs-receipt-extraction');
  assert.ok(receipt, 'Receipt Extraction intelligence is stored');
  const receiptMatch = matchOpportunity({
    mandatory_capabilities: ['extract_document_data'],
    optional_capabilities: [],
    existing_software: [],
  }, { records: [receipt] });
  const receiptCandidate = (receiptMatch.candidates || []).find((item) => item.slug === 'com-acjlabs-receipt-extraction');
  assert.equal((receiptCandidate?.mandatory_supported || []).includes('extract_document_data'), false);

  const unrelated = reconcileRecommendation({
    opportunity_id: 'supplier-bills',
    recommended: 'configure_existing',
    mandatory_capabilities: ['extract_document_data', 'create_unpaid_supplier_bill'],
    paths: [],
    alternatives: [],
  }, { path: 'configure_existing', retain: ['QuickBooks Online'] }, {
    pages: [{
      name: 'WinRAR',
      url: 'https://www.win-rar.com/',
      evidence_status: 'fetched_page',
      suitable_for_recommendation: true,
      excerpt: 'WinRAR is a file archiver. It can extract invoice archives.',
    }],
  }, ['QuickBooks Online'], harbor);
  assert.equal(unrelated.verified_capabilities.length, 0);

  const overview = reconcileRecommendation({
    opportunity_id: 'supplier-bills',
    recommended: 'configure_existing',
    mandatory_capabilities: ['extract_document_data', 'create_unpaid_supplier_bill'],
    paths: [],
    alternatives: [],
  }, { path: 'configure_existing', retain: ['QuickBooks Online'] }, {
    pages: [{
      name: 'QuickBooks invoices overview',
      url: 'https://quickbooks.intuit.com/learn-support/invoices',
      evidence_status: 'fetched_page',
      suitable_for_recommendation: true,
      excerpt: 'QuickBooks Online can create and send sales invoices to customers.',
    }],
  }, ['QuickBooks Online'], harbor);
  assert.equal(overview.verified_capabilities.length, 0);

  const unnamed = reconcileRecommendation({
    opportunity_id: 'supplier-bills',
    recommended: 'configure_existing',
    mandatory_capabilities: ['extract_document_data', 'create_unpaid_supplier_bill'],
    paths: [],
    alternatives: [],
  }, { path: 'configure_existing', retain: ['QuickBooks Online'] }, {
    pages: [{
      name: 'Extract invoice archives',
      url: 'https://files.example-archive.test/invoice-extract',
      evidence_status: 'fetched_page',
      suitable_for_recommendation: true,
      excerpt: 'This tool can extract invoice archives and upload invoice files.',
    }],
  }, ['QuickBooks Online'], harbor);
  applyMatchConstraints(unnamed, row, harbor);
  assert.equal(unnamed.verified_capabilities.length, 0);
  assert.equal((unnamed.specialist_candidates || []).length, 0);
  assert.equal(unnamed.path, 'conditional_verify');
  assert.equal((unnamed.new_software || []).length, 0);

  const namedFiles = reconcileRecommendation({
    opportunity_id: 'supplier-bills',
    recommended: 'configure_existing',
    mandatory_capabilities: ['extract_document_data', 'create_unpaid_supplier_bill'],
    paths: [],
    alternatives: [],
    candidate_names: ['Files'],
  }, { path: 'specialized_app', retain: ['QuickBooks Online'], consider: ['Files'] }, {
    pages: [{
      name: 'Extract invoice archives',
      url: 'https://files.example-archive.test/invoice-extract',
      evidence_status: 'fetched_page',
      suitable_for_recommendation: true,
      excerpt: 'This tool can extract invoice archives and upload invoice files.',
    }],
  }, ['QuickBooks Online'], harbor);
  applyMatchConstraints(namedFiles, row, harbor);
  assert.equal(namedFiles.verified_capabilities.length, 0);
  assert.equal((namedFiles.specialist_candidates || []).length, 0);
  assert.equal(namedFiles.path, 'conditional_verify');
  assert.equal((namedFiles.new_software || []).length, 0);

  const titledArchive = reconcileRecommendation({
    opportunity_id: 'supplier-bills',
    recommended: 'configure_existing',
    mandatory_capabilities: ['extract_document_data', 'create_unpaid_supplier_bill'],
    paths: [],
    alternatives: [],
    candidate_names: ['Files'],
  }, { path: 'configure_existing', retain: ['QuickBooks Online'] }, {
    pages: [{
      name: 'example-archive invoice extract',
      url: 'https://files.example-archive.test/invoice-extract',
      evidence_status: 'fetched_page',
      suitable_for_recommendation: true,
      excerpt: 'This tool can extract invoice archives and upload invoice files.',
    }],
  }, ['QuickBooks Online'], harbor);
  applyMatchConstraints(titledArchive, row, harbor);
  assert.equal(titledArchive.verified_capabilities.length, 0);
  assert.equal((titledArchive.specialist_candidates || []).length, 0);
  assert.equal(titledArchive.path, 'conditional_verify');

  const invoiceTools = reconcileRecommendation({
    opportunity_id: 'supplier-bills',
    recommended: 'configure_existing',
    mandatory_capabilities: ['extract_document_data', 'create_unpaid_supplier_bill'],
    paths: [],
    alternatives: [],
  }, { path: 'configure_existing', retain: ['QuickBooks Online'] }, {
    pages: [{
      name: 'invoicetools capture',
      url: 'https://www.invoicetools.example/capture',
      evidence_status: 'fetched_page',
      suitable_for_recommendation: true,
      excerpt: 'InvoiceTools can extract invoice data and upload supplier bills.',
    }],
  }, ['QuickBooks Online'], harbor);
  applyMatchConstraints(invoiceTools, row, harbor);
  assert.equal(invoiceTools.verified_capabilities.length, 0);
  assert.equal((invoiceTools.specialist_candidates || []).length, 0);
  assert.equal(invoiceTools.path, 'conditional_verify');

  const tipsHost = reconcileRecommendation({
    opportunity_id: 'supplier-bills',
    recommended: 'configure_existing',
    mandatory_capabilities: ['extract_document_data', 'create_unpaid_supplier_bill'],
    paths: [],
    alternatives: [],
  }, { path: 'configure_existing', retain: ['QuickBooks Online'] }, {
    pages: [{
      name: 'QuickBooks extract tips',
      url: 'https://quickbooks-tips.example/extract',
      evidence_status: 'fetched_page',
      suitable_for_recommendation: true,
      excerpt: 'QuickBooks tips for extracting supplier bills and uploading invoices.',
    }],
  }, ['QuickBooks Online'], harbor);
  assert.equal(tipsHost.verified_capabilities.length, 0);

  const receiptTips = reconcileRecommendation({
    opportunity_id: 'supplier-bills',
    recommended: 'configure_existing',
    mandatory_capabilities: ['extract_document_data', 'create_unpaid_supplier_bill'],
    paths: [],
    alternatives: [],
    candidate_names: ['Receipt Extraction'],
  }, { path: 'configure_existing', retain: ['QuickBooks Online'] }, {
    pages: [{
      name: 'Receipt Extraction tips',
      url: 'https://receipt-tips.example/extract',
      evidence_status: 'fetched_page',
      suitable_for_recommendation: true,
      excerpt: 'Receipt Extraction tips for extracting supplier bills and uploading invoices.',
    }],
  }, ['QuickBooks Online'], harbor);
  applyMatchConstraints(receiptTips, row, harbor);
  assert.equal(receiptTips.verified_capabilities.length, 0);
  assert.equal((receiptTips.specialist_candidates || []).length, 0);
  assert.equal(receiptTips.path, 'conditional_verify');

  const zapierTips = reconcileRecommendation({
    opportunity_id: 'supplier-bills',
    recommended: 'configure_existing',
    mandatory_capabilities: ['extract_document_data', 'create_unpaid_supplier_bill'],
    paths: [],
    alternatives: [],
    candidate_names: ['zapier'],
  }, { path: 'configure_existing', retain: ['QuickBooks Online'] }, {
    pages: [{
      name: 'Zapier extract tips',
      url: 'https://zapier-tips.example/extract',
      evidence_status: 'fetched_page',
      suitable_for_recommendation: true,
      excerpt: 'Zapier tips for extracting supplier bills and uploading invoices.',
    }],
  }, ['QuickBooks Online'], harbor);
  applyMatchConstraints(zapierTips, row, harbor);
  assert.equal(zapierTips.verified_capabilities.length, 0);
  assert.equal((zapierTips.specialist_candidates || []).length, 0);
  assert.equal(zapierTips.path, 'conditional_verify');

  const mentioned = reconcileRecommendation({
    opportunity_id: 'supplier-bills',
    recommended: 'configure_existing',
    mandatory_capabilities: ['extract_document_data', 'create_unpaid_supplier_bill'],
    paths: [],
    alternatives: [],
    candidate_names: ['Dext'],
  }, { path: 'configure_existing', retain: ['QuickBooks Online'] }, {
    pages: [{
      name: 'Accounting Integrations | Xero, QuickBooks, Sage | Dext',
      url: 'https://dext.com/us/business/product/integrate-with-accounting-software',
      evidence_status: 'fetched_page',
      suitable_for_recommendation: true,
      excerpt: 'Dext uploads supplier bills and receipts, extracts the fields, and publishes the bill to QuickBooks. Nothing publishes without review.',
    }],
  }, ['QuickBooks Online'], harbor);
  assert.equal(mentioned.verified_capabilities.some((item) => /quickbooks\.intuit\.com|learn-support/i.test(item.url)), false);
  assert.equal(mentioned.specialist_candidates.some((item) => item.name === 'Dext'), true);

  const fixturePilot = reconcileRecommendation({
    opportunity_id: 'supplier-bills',
    recommended: 'configure_existing',
    mandatory_capabilities: ['extract_document_data', 'create_unpaid_supplier_bill'],
    paths: [],
    alternatives: [],
    candidate_names: ['AutoEntry'],
  }, { path: 'configure_existing', retain: ['QuickBooks Online'] }, {
    pages: [
      {
        name: 'Upload invoices to AutoEntry | AutoEntry Help Center',
        url: 'https://help.autoentry.com/en/articles/1312931-upload-invoices-to-autoentry',
        evidence_status: 'fetched_page',
        suitable_for_recommendation: true,
        excerpt: 'You can upload both sales invoices and purchase invoices to AutoEntry, as well as credit notes and receipts.',
      },
      {
        name: 'Publish an invoice to accounting software | AutoEntry Help Center',
        url: 'https://help.autoentry.com/en/articles/1312943-publish-an-invoice-to-accounting-software',
        evidence_status: 'fetched_page',
        suitable_for_recommendation: true,
        excerpt: 'You can then review the invoice and publish it to your integrated accounting software.',
      },
      {
        name: 'Pricing - Data Entry Automation Software | AutoEntry',
        url: 'https://www.autoentry.com/pricing',
        evidence_status: 'fetched_page',
        suitable_for_recommendation: true,
        excerpt: 'US Dollar Bronze 50 credits per month $ 13 per month',
        published_price: { amount: 13, unit: 'month', quote: '$ 13 per month', status: 'published_on_page', contractual: false },
      },
    ],
  }, ['QuickBooks Online'], harbor);
  applyMatchConstraints(fixturePilot, row, harbor);
  assert.equal(fixturePilot.conditional, true);
  assert.equal(fixturePilot.path, 'specialized_app');
  assert.equal(fixturePilot.new_software[0].name, 'AutoEntry');
  assert.match(fixturePilot.next_action, /conditional pilot of AutoEntry/i);
  assert.match(fixturePilot.next_action, /extract_document_data/);
  assert.doesNotMatch(fixturePilot.next_action, /Next action: configure the current software/);
  assert.doesNotMatch(fixturePilot.comparison.find((item) => item.id === 'specialized_app').reason, /No official page shows a specialist/);

  const marketingOk = checkReport({
    methodology: { model_called: true },
    markdown: '## Executive\n## Readiness\n## Opportunities\n## Recommendations\n## Workflow\n## Financial\n## Roadmap\n## Playbook\n## Security\n## Sources\n- marketing-mail: Keep Klaviyo. Next action: configure the current software.\n- order-status: do not configure or connect software yet.',
    opportunities: [{ id: 'order-status', title: 'Answer order-status questions from the store', kind: 'confirmed', hypothesis: 'Support staff look up order status.' }],
    workflows: [{
      id: 'order-status',
      nodes: [
        { id: 't', role: 'trigger', label: 'A customer asks for order status' },
        { id: 'a', role: 'action', label: 'A person looks up the order' },
        { id: 'd', role: 'decision', label: 'Is the requester verified?' },
        { id: 'p', role: 'approval', label: 'A person approves the reply' },
        { id: 'o', role: 'outcome', label: 'The customer receives the status' },
        { id: 'e', role: 'exception', label: 'Hold the ticket for a person' },
      ],
      edges: [
        { from: 't', to: 'a' },
        { from: 'a', to: 'd' },
        { from: 'd', to: 'p', when: 'yes' },
        { from: 'p', to: 'o', when: 'approved' },
        { from: 'd', to: 'e', when: 'no' },
      ],
    }],
    plans: [{ opportunity_id: 'order-status', steps: ['Write the reply rule now', 'Time one normal support week', 'Keep refunds manual today', 'Record any software price', 'Test one real ticket', 'Stop on unverified requesters'] }],
    research: [{ vendors: [{ slug: 'shopify', price: null, pricing_scenario: { status: 'unknown' } }] }],
    finance: [],
    recommendations: [
      {
        opportunity_id: 'order-status',
        path: 'conditional_verify',
        next_action: 'Keep Shopify. Next action: do not configure or connect software for this workflow yet.',
        mandatory_gaps: ['retrieve_orders'],
        verified_capabilities: [],
      },
      {
        opportunity_id: 'marketing-mail',
        path: 'configure_existing',
        next_action: 'Keep Klaviyo. Next action: configure the current software.',
        mandatory_gaps: [],
        verified_capabilities: [],
      },
    ],
    profile: northline,
  });
  assert.equal(marketingOk.failures.some((item) => item.code === 'recommendation_conflict'), false);

  console.log('assessment intelligence ok');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
