'use strict';

const fs = require('fs');
const path = require('path');
const { harbor, northline, fieldnote } = require('../services/assessmentEngine/fixtures');
const { matrixForBusiness } = require('../services/intelligence/match');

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

function main() {
  const outDir = path.join(__dirname, '..', 'data', 'intelligence', 'matching');
  fs.mkdirSync(outDir, { recursive: true });
  const matrices = [harbor, northline, fieldnote].map((profile) => matrixForBusiness(profile, OPPORTUNITIES[profile.id]));
  for (const matrix of matrices) {
    fs.writeFileSync(path.join(outDir, `${matrix.business_id}.json`), JSON.stringify(matrix, null, 2));
  }
  const unsupportedPositive = [];
  for (const matrix of matrices) {
    for (const row of matrix.rows) {
      for (const candidate of row.candidates) {
        if (candidate.recommendation === 'supported') {
          const missing = (row.required_capabilities || []).filter((cap) => !(candidate.mandatory_supported || []).includes(cap));
          if (missing.length) unsupportedPositive.push({ business: matrix.business_id, candidate: candidate.slug, missing });
        }
      }
    }
  }
  const summary = {
    generated_at: new Date().toISOString(),
    live_reports: false,
    businesses: matrices.map((matrix) => matrix.business_id),
    unsupported_positive_mandatory_matches: unsupportedPositive,
  };
  fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  if (unsupportedPositive.length) process.exit(1);
}

main();
