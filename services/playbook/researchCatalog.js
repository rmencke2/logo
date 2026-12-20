'use strict';

const CATALOG = Object.freeze([
  {
    product: 'AutoEntry',
    hosts: ['autoentry.com', 'help.autoentry.com'],
    pages: [
      { url: 'https://www.autoentry.com/pricing', role: 'pricing', question: 'Published AutoEntry credit plans' },
      { url: 'https://help.autoentry.com/en/articles/1312943-publish-an-invoice-to-accounting-software', role: 'supporting', question: 'AutoEntry review before publish' },
      { url: 'https://help.autoentry.com/en/articles/1635807-what-version-of-quickbooks-online-does-autoentry-work-with', role: 'restriction', question: 'AutoEntry QuickBooks plan restrictions' },
      { url: 'https://help.autoentry.com/en/articles/1312900-sign-up-for-autoentry-free-trial', role: 'supporting', question: 'AutoEntry free trial terms' },
    ],
  },
  {
    product: 'Dext',
    hosts: ['dext.com', 'help.dext.com'],
    pages: [
      { url: 'https://dext.com/us/partner/pricing', role: 'pricing', question: 'Dext practice pricing' },
      { url: 'https://dext.com/us/business/pricing', role: 'pricing', question: 'Dext business pricing' },
      { url: 'https://help.dext.com/en/articles/377056-how-to-publish-documents-from-dext-to-quickbooks-online', role: 'restriction', question: 'Dext Publish to Bill and Simple Start' },
    ],
  },
  {
    product: 'Hubdoc',
    hosts: ['hubdoc.com'],
    pages: [
      { url: 'https://www.hubdoc.com/pricing', role: 'pricing', question: 'Hubdoc published price' },
      { url: 'https://www.hubdoc.com/partnerpromotion', role: 'pricing', question: 'Hubdoc advisor client price' },
      { url: 'https://www.hubdoc.com/quickbooks', role: 'restriction', question: 'Hubdoc QuickBooks publish behavior' },
    ],
  },
  {
    product: 'QuickBooks Online',
    hosts: ['quickbooks.intuit.com'],
    pages: [
      { url: 'https://quickbooks.intuit.com/learn-support/en-us/help-article/pay-bills/enter-bills-record-bill-payments-quickbooks-online/L1e9Ce5J7_US_en_US', role: 'supporting', question: 'Native QuickBooks bill entry and upload path' },
      { url: 'https://quickbooks.intuit.com/pricing/', role: 'pricing', question: 'QuickBooks Online published plans' },
    ],
  },
]);

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

function relevantProducts(profile, opportunityId, pages) {
  const names = new Set((profile.stack || []).map((item) => String(item.name || '').toLowerCase()));
  const hosts = new Set((pages || []).map((page) => hostOf(page.url)));
  const products = [];
  for (const entry of CATALOG) {
    const inStack = [...names].some((name) => name.includes(entry.product.toLowerCase()) || entry.product.toLowerCase().includes(name));
    const inEvidence = entry.hosts.some((host) => [...hosts].some((item) => item.includes(host)));
    const accountingCapture = opportunityId === 'supplier-bills' && (profile.stack || []).some((item) => /quickbooks/i.test(item.name || ''));
    if (inStack || inEvidence || (accountingCapture && ['AutoEntry', 'Dext', 'Hubdoc', 'QuickBooks Online'].includes(entry.product))) {
      products.push(entry);
    }
  }
  return products;
}

function requiredPages(profile, opportunityId, pages) {
  const existing = new Set((pages || []).map((page) => String(page.url || '').replace(/\/$/, '')));
  const extra = [];
  for (const entry of relevantProducts(profile, opportunityId, pages)) {
    for (const page of entry.pages) {
      const key = page.url.replace(/\/$/, '');
      if (existing.has(key) || [...existing].some((url) => url.startsWith(key))) continue;
      extra.push({
        opportunity_id: opportunityId,
        question: page.question,
        name: `${entry.product} ${page.role} evidence`,
        url: page.url,
        role: page.role,
        product: entry.product,
        source: 'research-catalog',
        suitable_for_recommendation: page.role !== 'restriction' ? true : true,
      });
    }
  }
  return extra;
}

module.exports = { CATALOG, requiredPages, relevantProducts, hostOf };
