'use strict';

const fs = require('fs');
const path = require('path');
const { harbor, northline, fieldnote } = require('../services/assessmentEngine/fixtures');
const { matrixForBusiness } = require('../services/intelligence/match');
const { latestRecords, readStore } = require('../services/intelligence/store');

const OPPORTUNITIES = {
  'harbor-ledger': [
    {
      id: 'supplier-bills',
      process: 'Supplier bill capture and posting',
      objective: 'Draft supplier bills and let a person post them',
      mandatory_capabilities: ['extract_document_data', 'create_unpaid_supplier_bill', 'human_approval'],
      optional_capabilities: ['read_attachments', 'retrieve_supplier_bills'],
    },
    {
      id: 'document-filing',
      process: 'Client document filing',
      objective: 'Find source documents in the current file store',
      mandatory_capabilities: ['read_files', 'list_files'],
      optional_capabilities: ['search'],
    },
  ],
  'northline-goods': [
    {
      id: 'order-status',
      process: 'Order-status customer support',
      objective: 'Answer order status without editing orders or issuing refunds',
      mandatory_capabilities: ['retrieve_orders', 'human_approval'],
      optional_capabilities: ['list_products'],
    },
  ],
  fieldnote: [
    {
      id: 'support-drafts',
      process: 'Support reply drafting',
      objective: 'Draft support replies and leave sending to a person',
      mandatory_capabilities: ['list_support_conversations', 'human_approval'],
      optional_capabilities: ['search_help_articles'],
    },
    {
      id: 'sales-notes',
      process: 'Sales note capture',
      objective: 'Draft CRM notes without sending mail or touching payment data',
      mandatory_capabilities: ['search_contacts', 'human_approval'],
      optional_capabilities: ['create_crm_deal'],
    },
  ],
};

function summarize(matrix) {
  return matrix.rows.map((row) => ({
    process: row.business_process,
    candidates: row.candidates.filter((item) => item.slug !== 'manual-process').map((item) => ({
      slug: item.slug,
      recommendation: item.recommendation,
      mandatory_supported: item.mandatory_supported,
      mandatory_conditional: item.mandatory_conditional,
      mandatory_unknown: item.mandatory_unknown,
      commercial: item.commercial,
    })),
  }));
}

function newlySupported(before, after) {
  const changes = [];
  for (const row of after.rows) {
    const previous = before.rows.find((item) => item.business_process === row.business_process);
    for (const candidate of row.candidates) {
      if (candidate.slug === 'manual-process') continue;
      const old = previous?.candidates.find((item) => item.slug === candidate.slug);
      const gained = (candidate.mandatory_supported || []).filter((cap) => !(old?.mandatory_supported || []).includes(cap));
      if (gained.length || candidate.recommendation !== old?.recommendation) {
        changes.push({
          business: after.business_id,
          process: row.business_process,
          slug: candidate.slug,
          before: old ? old.recommendation : 'absent',
          after: candidate.recommendation,
          newly_supported: gained,
          commercial_before: old?.commercial || null,
          commercial_after: candidate.commercial,
        });
      }
    }
  }
  return changes;
}

function unsupportedPositive(matrices) {
  const found = [];
  for (const matrix of matrices) {
    for (const row of matrix.rows) {
      for (const candidate of row.candidates) {
        if (candidate.recommendation === 'supported') {
          const missing = (row.required_capabilities || []).filter((cap) => !(candidate.mandatory_supported || []).includes(cap));
          if (missing.length) found.push({ business: matrix.business_id, candidate: candidate.slug, missing });
        }
      }
    }
  }
  return found;
}

function main() {
  const store = readStore();
  const tier1 = store.records.filter((record) => (record.version || 1) === 1);
  const latest = latestRecords();
  const profiles = [harbor, northline, fieldnote];
  const before = profiles.map((profile) => matrixForBusiness(profile, OPPORTUNITIES[profile.id], { records: tier1 }));
  const after = profiles.map((profile) => matrixForBusiness(profile, OPPORTUNITIES[profile.id], { records: latest }));
  const outDir = path.join(__dirname, '..', 'data', 'intelligence', 'matching-5b');
  fs.mkdirSync(outDir, { recursive: true });
  for (const matrix of after) {
    fs.writeFileSync(path.join(outDir, `${matrix.business_id}.json`), JSON.stringify(matrix, null, 2));
  }
  const comparison = {
    generated_at: new Date().toISOString(),
    live_reports: false,
    phase_5a_records: tier1.length,
    phase_5b_records: latest.length,
    changes: after.flatMap((matrix, index) => newlySupported(before[index], matrix)),
    unsupported_positive_mandatory_matches: unsupportedPositive(after),
    before: before.map((matrix) => ({ business_id: matrix.business_id, rows: summarize(matrix) })),
    after: after.map((matrix) => ({ business_id: matrix.business_id, rows: summarize(matrix) })),
  };
  fs.writeFileSync(path.join(outDir, 'comparison.json'), JSON.stringify(comparison, null, 2));
  console.log(JSON.stringify({
    changes: comparison.changes.length,
    unsupported_positive_mandatory_matches: comparison.unsupported_positive_mandatory_matches,
  }, null, 2));
  if (comparison.unsupported_positive_mandatory_matches.length) process.exit(1);
}

main();
