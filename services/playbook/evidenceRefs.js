'use strict';

const COMMERCIAL_EVIDENCE = Object.freeze({
  'QBO-bills': /enter-bills-record-bill-payments/i,
  'QBO-receipts': /upload-receipts-bills/i,
  'QBO-email': /email-receipts-bills/i,
  'QBO-accountant': /intuit-accountant-suite/i,
  'QBO-batch': /create-multiple-bills/i,
  'QBO-pricing': /quickbooks\.intuit\.com\/pricing/i,
  'QBO-pricing-alt': /quickbooks\.intuit\.com\/pricing/i,
  'AE-upload': /upload-invoices-to-autoentry/i,
  'AE-publish': /publish-an-invoice-to-accounting-software/i,
  'AE-plans': /autoentry\.com\/pricing/i,
  'AE-pricing': /autoentry\.com\/pricing/i,
  'DX-integration': /integrate-with-accounting-software/i,
  'DX-publish': /publish-documents-from-dext-to-quickbooks-online/i,
  'DX-practice': /dext\.com\/.*partner\/pricing/i,
  'DX-business': /dext\.com\/.*business\/pricing/i,
  'HD-qbo': /hubdoc\.com\/quickbooks/i,
  'HD-pricing': /hubdoc\.com\/pricing/i,
  'HD-partner': /hubdoc\.com\/partnerpromotion/i,
  'shopify-pricing': /shopify\.com\/pricing/i,
  'shopify-orders': /shopify\.com\/orders/i,
  'shopify-order-api': /shopify\.dev\/docs\/api\/admin-rest\/latest\/resources\/order/i,
  'gmail-drafts': /support\.google\.com\/mail\/answer\/9259768/i,
  'gmail-send': /support\.google\.com\/mail\/answer\/2819488/i,
  'gmail-docs-drafts': /support\.google\.com\/mail\/answer\/11930385/i,
});

function pageUrls(pages) {
  return (pages || []).map((page) => String(page.url || '')).filter(Boolean);
}

function commercialUrl(id, pages) {
  const pattern = COMMERCIAL_EVIDENCE[id];
  if (!pattern) return null;
  return pageUrls(pages).find((url) => pattern.test(url)) || null;
}

function resolveEvidenceId(id, { ledgerIds, pages, authoredLedger } = {}) {
  if (!id) return false;
  if (/^E\d+$/.test(id)) return ledgerIds.has(id);
  if (ledgerIds.has(id)) return true;
  const authored = (authoredLedger || []).find((item) => item.id === id && item.url);
  if (authored && pageUrls(pages).some((url) => url.split('?')[0] === String(authored.url).split('?')[0] || url.includes(String(authored.url).split('?')[0]))) {
    return true;
  }
  return Boolean(commercialUrl(id, pages));
}

module.exports = { COMMERCIAL_EVIDENCE, commercialUrl, resolveEvidenceId };
