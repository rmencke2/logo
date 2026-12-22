'use strict';

const fs = require('fs');
const path = require('path');
const { fetchDocumentation } = require('../services/intelligence/fetch');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'assessment', 'phase-6r-harbor-enrichment.json');

const TARGETS = [
  {
    id: 'quickbooks-bills',
    question: 'Native QuickBooks Online supplier bill entry and document capture',
    url: 'https://quickbooks.intuit.com/learn-support/en-us/help-article/pay-bills/enter-bills-record-bill-payments-quickbooks-online/L1e9Ce5J7_US_en_US',
    phrases: ['upload them from your computer', 'create a transaction you can review'],
    capability: true,
  },
  {
    id: 'quickbooks-receipts',
    question: 'Native QuickBooks Online receipt and bill upload with review',
    url: 'https://quickbooks.intuit.com/learn-support/en-us/help-article/import-transactions/upload-receipts-bills-quickbooks-online/L862MmZHn_US_en_US',
    phrases: ['extract info from it', 'create a transaction for you to review'],
    capability: true,
  },
  {
    id: 'quickbooks-email-bills',
    question: 'Native QuickBooks Online email capture for receipts and bills',
    url: 'https://quickbooks.intuit.com/learn-support/en-us/help-article/accounts-payable/email-receipts-bills-quickbooks-online/L7r2LAQ7C_US_en_US',
    phrases: ['extract info like dates and amounts', 'edit the receipt'],
    capability: true,
  },
  {
    id: 'quickbooks-accountant',
    question: 'QuickBooks accountant multi-client applicability',
    url: 'https://quickbooks.intuit.com/accountants/intuit-accountant-suite/',
    phrases: ['client files', 'multiple files'],
    capability: false,
  },
  {
    id: 'autoentry-publish',
    question: 'AutoEntry review before publishing to accounting software',
    url: 'https://help.autoentry.com/en/articles/1312943-publish-an-invoice-to-accounting-software',
    phrases: ['review', 'publish'],
    capability: true,
  },
  {
    id: 'autoentry-pricing',
    question: 'AutoEntry published pricing and credit limits',
    url: 'https://www.autoentry.com/pricing',
    phrases: ['credit'],
    capability: false,
  },
  {
    id: 'dext-qbo',
    question: 'Dext accounting integration and review before publishing',
    url: 'https://dext.com/us/business/product/integrate-with-accounting-software',
    phrases: ['review'],
    capability: true,
  },
  {
    id: 'dext-partner-pricing',
    question: 'Dext practice pricing and client minimums',
    url: 'https://dext.com/us/partner/pricing',
    phrases: ['per client', '10 clients minimum'],
    capability: false,
  },
];

function excerptAround(text, phrases) {
  const blob = String(text || '');
  const lower = blob.toLowerCase();
  const hit = phrases.map((phrase) => lower.indexOf(phrase.toLowerCase())).find((index) => index >= 0);
  if (hit == null || hit < 0) return blob.slice(0, 700);
  const start = Math.max(0, hit - 80);
  return blob.slice(start, start + 700);
}

function publishedPrice(text, enabled) {
  if (!enabled) return null;
  const match = String(text || '').match(/\$\s*([0-9]+(?:\.[0-9]+)?)\s*(?:per month|\/\s*month|a month)/i);
  if (!match) return null;
  return {
    amount: Number(match[1]),
    unit: 'month',
    quote: match[0],
    status: 'published_on_page',
    contractual: false,
  };
}

async function main() {
  const pages = [];
  const unresolved = [];
  for (const target of TARGETS) {
    const validation = `Open ${target.url}, record the retrieval date, and confirm the missing capability, price, usage limit, and human review step in a non-production account before any purchase.`;
    try {
      const fetched = await fetchDocumentation(target.url);
      const text = String(fetched.text || '');
      const missing = target.phrases.filter((phrase) => !text.toLowerCase().includes(phrase.toLowerCase()));
      if (!text || fetched.script_shell || missing.length) {
        unresolved.push({
          ...target,
          reason: fetched.script_shell ? 'script_shell' : (!text ? 'empty_excerpt' : `missing_phrases:${missing.join(',')}`),
          validation,
        });
        continue;
      }
      pages.push({
        opportunity_id: 'supplier-bills',
        question: target.question,
        name: target.question,
        url: fetched.url,
        retrieved_at: fetched.retrieved_at,
        excerpt: excerptAround(text, target.phrases),
        evidence_status: 'fetched_page',
        suitable_for_recommendation: target.capability === true,
        verification_status: 'documentation_retrieved',
        published_price: publishedPrice(text, target.id === 'autoentry-pricing' || target.id === 'dext-partner-pricing'),
      });
    } catch (error) {
      unresolved.push({
        ...target,
        reason: error.code || error.message,
        validation,
      });
    }
  }
  const partner = pages.find((page) => page.url.includes('dext.com/us/partner/pricing'));
  if (partner && !/\$\s*[0-9]/.test(partner.excerpt || '')) {
    unresolved.push({
      id: 'dext-partner-price',
      question: 'Dext practice per-client dollar amount',
      url: partner.url,
      reason: 'The retrieved practice page states a per-client unit and a 10-client minimum. The per-client dollar amount was not present in the excerpt.',
      validation: 'Ask Dext for a written practice quote covering Harbor Ledger client count, document volume, and QuickBooks Online publishing. Do not treat the business-plan price as the firm price.',
    });
  }
  const accountant = pages.find((page) => /accountant-suite/.test(page.url));
  if (accountant && /coming soon/i.test(accountant.excerpt || '')) {
    unresolved.push({
      id: 'qboa-multi-file-availability',
      question: 'Whether Harbor Ledger can currently open multiple client files at once',
      url: accountant.url,
      reason: 'The retrieved Intuit Accountant Suite page labels access to multiple client files at once as coming soon.',
      validation: 'Confirm in the firm’s current accountant account whether multi-file tabs are available today. Do not plan the pilot around a coming-soon feature.',
    });
  }
  unresolved.push({
    id: 'qbo-unpaid-bill-account-test',
    question: 'Whether Harbor Ledger QuickBooks Online capture creates an unpaid supplier bill rather than a paid expense',
    url: 'https://quickbooks.intuit.com/learn-support/en-us/help-article/pay-bills/enter-bills-record-bill-payments-quickbooks-online/L1e9Ce5J7_US_en_US',
    reason: 'The retrieved help pages describe upload, email capture, extraction, and review. They do not prove Harbor Ledger account settings or that a captured document becomes an unpaid supplier bill.',
    validation: 'In a non-production QuickBooks Online company, upload one unpaid supplier bill, one sales invoice, and one paid receipt. Confirm the bookkeeper can review each item, that only an approved unpaid bill is saved as a bill, and that nothing posts without that person.',
  });
  const record = {
    kind: 'checkpoint_d_enrichment',
    preferred_product: null,
    retrieved_at: new Date().toISOString(),
    pages,
    unresolved,
    questions: [
      'Does native QuickBooks Online capture create an unpaid supplier bill that a person still reviews and posts?',
      'Do AutoEntry or Dext publish to QuickBooks Online as an unpaid supplier bill after human review?',
      'Which published price, credit, or document limit applies to a multi-client bookkeeping firm?',
      'Which human review and posting controls are documented before a ledger write?',
    ],
    note: 'Official-page retrieval only. No preferred vendor is named. Missing pages stay unresolved. A retrieved excerpt is documentation, not proof of Harbor Ledger account behavior.',
  };
  fs.writeFileSync(OUT, JSON.stringify(record, null, 2));
  console.log(JSON.stringify({
    pages: pages.length,
    unresolved: unresolved.map((item) => ({ id: item.id, reason: item.reason })),
    out: OUT,
  }, null, 2));
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
