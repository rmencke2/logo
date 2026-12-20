'use strict';

const { fetchDocumentation } = require('../intelligence/fetch');

const SALES_PAGES = [
  { url: 'https://developers.hubspot.com/docs/api-reference/legacy/crm/activities/notes/guide', question: 'HubSpot notes activities' },
  { url: 'https://knowledge.hubspot.com/records/work-with-records', question: 'HubSpot record work' },
];

async function collectSalesEvidence(options = {}) {
  const pages = [];
  const failures = [];
  if (options.fetch === false) return { pages, failures, retrieval_cost_usd: 0, pages_fetched: 0 };
  for (const item of SALES_PAGES) {
    try {
      const fetched = await fetchDocumentation(item.url, { timeoutMs: options.timeoutMs || 12000 });
      pages.push({
        url: fetched.url,
        question: item.question,
        retrieved_at: fetched.retrieved_at,
        excerpt: focusedExcerpt(String(fetched.text || ''), item.question),
        evidence_status: 'documentation_retrieved',
      });
    } catch (error) {
      failures.push({ url: item.url, reason: error.code || error.message });
    }
  }
  return {
    pages,
    failures,
    retrieval_cost_usd: 0,
    pages_fetched: pages.length,
  };
}

function focusedExcerpt(text, question) {
  const source = String(text || '').replace(/\s+/g, ' ');
  const markers = /notes/i.test(question)
    ? ['You can log notes on CRM records', 'Create a note']
    : ['log activities', 'record page layout'];
  for (const marker of markers) {
    const index = source.toLowerCase().indexOf(marker.toLowerCase());
    if (index >= 0) return source.slice(index, index + 500);
  }
  return source.slice(0, 500);
}

function salesPath(pages) {
  const notes = (pages || []).find((item) => /notes/i.test(`${item.question} ${item.url}`) && /log notes on CRM records|create a note/i.test(item.excerpt || ''));
  const record = (pages || []).find((item) => /record page/i.test(`${item.question} ${item.excerpt}`) && /log activities/i.test(item.excerpt || ''));
  const page = notes || record;
  if (!page) return null;
  const bits = [];
  if (record) bits.push('The HubSpot record page documents logging activities on the record.');
  if (notes) bits.push('HubSpot documents notes as CRM activities that can be created and associated with records.');
  bits.push('Neither page establishes Fieldnote\'s permissions. Prepare the note and let the seller save it.');
  return {
    product: 'HubSpot',
    path: bits.join(' '),
    source_url: page.url,
    verification_status: 'documentation_retrieved',
  };
}

module.exports = { collectSalesEvidence, salesPath, SALES_PAGES };
