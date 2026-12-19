'use strict';

// Seeded Harbor research fixture. Retrieves official pages and stores excerpts.
// It does not choose a product and it does not copy golden assessment conclusions.

const fs = require('fs');
const path = require('path');
const { publishedPrices, stripHtml } = require('../services/assessmentEngine/vendorResearch');

const OUT = path.join(__dirname, '..', 'docs', 'assessment', 'fixtures', 'harbor-verified-research.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 InfluzerResearch/1.0';
const ALLOWED_HOSTS = new Set([
  'dext.com',
  'www.autoentry.com',
  'help.autoentry.com',
  'support.google.com',
  'workspace.google.com',
  'quickbooks.intuit.com',
  'developer.intuit.com',
]);

const SOURCES = [
  {
    id: 'autoentry-upload',
    opportunity_id: 'supplier-bills',
    url: 'https://help.autoentry.com/en/articles/1312931-upload-invoices-to-autoentry',
    must_include: ['Forward the invoice or receipt', 'purchase invoices'],
    window: 'You can upload both sales invoices',
  },
  {
    id: 'autoentry-publish',
    opportunity_id: 'supplier-bills',
    url: 'https://help.autoentry.com/en/articles/1312943-publish-an-invoice-to-accounting-software',
    must_include: ['review the invoice and publish'],
    window: 'Once the invoice status is showing as Ready',
  },
  {
    id: 'autoentry-pricing',
    opportunity_id: 'supplier-bills',
    url: 'https://www.autoentry.com/pricing',
    must_include: ['US Dollar Bronze', '$ 13 per month'],
    window: 'US Dollar Bronze',
  },
  {
    id: 'dext-integrations',
    opportunity_id: 'supplier-bills',
    url: 'https://dext.com/us/business/product/integrate-with-accounting-software',
    must_include: ['Nothing publishes without your review', 'accounting software'],
    window: 'publishes it to your accounting software',
  },
  {
    id: 'dext-business-pricing',
    opportunity_id: 'supplier-bills',
    url: 'https://dext.com/us/business/pricing',
    must_include: ['$ 25.21', '250 Documents Per Month'],
    window: 'Dext pricing Businesses',
  },
  {
    id: 'dext-partner-pricing',
    opportunity_id: 'supplier-bills',
    url: 'https://dext.com/us/partner/pricing',
    must_include: ['10 clients minimum', 'Per client'],
    window: 'Dext pricing Businesses Accounting',
  },
  {
    id: 'gmail-drafts',
    opportunity_id: 'client-email-draft',
    url: 'https://support.google.com/mail/answer/9259768?hl=en',
    must_include: ['automatically saves messages', 'Drafts'],
    window: 'Gmail automatically saves messages',
  },
  {
    id: 'gmail-send',
    opportunity_id: 'client-email-draft',
    url: 'https://support.google.com/mail/answer/2819488?hl=en',
    must_include: ['click Compose', 'Send'],
    window: 'Send a message',
  },
  {
    id: 'gmail-attachments',
    opportunity_id: 'client-email-draft',
    url: 'https://support.google.com/mail/answer/6584?hl=en',
    must_include: ['Click Compose', 'Attach'],
    window: 'Attach a file',
  },
  {
    id: 'drive-organize',
    opportunity_id: 'document-filing',
    url: 'https://support.google.com/drive/answer/2375091?hl=en',
    must_include: ['create folders', 'naming convention'],
    window: 'Use a naming convention',
  },
  {
    id: 'drive-upload',
    opportunity_id: 'document-filing',
    url: 'https://support.google.com/drive/answer/2424384?hl=en',
    must_include: ['File upload', 'Folder upload'],
    window: 'To upload or create files or folders',
  },
];

const QBO_ATTEMPTS = [
  'https://quickbooks.intuit.com/learn-support/en-us/',
  'https://quickbooks.intuit.com/pricing/',
  'https://quickbooks.intuit.com/accounting/manage-bills/',
  'https://developer.intuit.com/app/developer/qbo/docs/api/accounting/all-entities/bill',
];

function hostOf(url) {
  return new URL(url).hostname.replace(/^www\./, '');
}

function assertAllowed(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:') throw new Error(`Refusing non-https URL ${url}`);
  const host = parsed.hostname.replace(/^www\./, '');
  if (!ALLOWED_HOSTS.has(parsed.hostname) && !ALLOWED_HOSTS.has(host)) {
    throw new Error(`Refusing host ${parsed.hostname}`);
  }
}

async function fetchOfficial(url) {
  assertAllowed(url);
  const started = Date.now();
  const response = await fetch(url, {
    headers: { 'user-agent': UA, accept: 'text/html' },
    redirect: 'follow',
    signal: AbortSignal.timeout(20000),
  });
  const html = await response.text();
  const finalUrl = response.url || url;
  assertAllowed(finalUrl);
  const title = ((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').replace(/\s+/g, ' ').trim();
  return {
    status: response.status,
    final_url: finalUrl,
    title,
    text: stripHtml(html).replace(/&#x27;/g, "'").replace(/&#39;/g, "'"),
    latency_ms: Date.now() - started,
    retrieved_at: new Date().toISOString(),
  };
}

function excerptAround(text, marker) {
  const index = text.toLowerCase().indexOf(String(marker).toLowerCase());
  const start = index === -1 ? 0 : index;
  return text.slice(start, start + 700);
}

function pageRecord(source, fetched) {
  const pricing = /\/pricing(?:\/|$|\?)/i.test(fetched.final_url);
  const excerpt = excerptAround(fetched.text, source.window);
  const prices = publishedPrices(pricing ? fetched.text : excerpt);
  return {
    question: source.id,
    source_type: pricing ? 'pricing' : 'functionality',
    name: fetched.title,
    url: fetched.final_url,
    host: hostOf(fetched.final_url),
    outside_directory: true,
    retrieved_at: fetched.retrieved_at,
    evidence_status: fetched.status === 200 && fetched.text.length >= 80 ? 'fetched_page' : 'insufficient_text',
    excerpt,
    published_price: prices[0] || null,
    published_prices: prices,
    suitable_for_recommendation: fetched.status === 200 && !pricing,
    compatibility: 'documented_on_page',
    execution_tested: false,
    extraction_method: 'manual_excerpt_from_retrieved_html',
    verification_method: 'phrase_check_against_retrieved_text',
    verification_status: 'documentation_supported',
    links: [],
  };
}

function emptyBundle(opportunityId, note) {
  return {
    opportunity_id: opportunityId,
    questions: [],
    pages: [],
    pricing: [],
    rejected: [],
    outcomes: note ? [{ stage: 'fixture', failure: null, reason: note }] : [],
    research_quality: {
      providers_discovered: [],
      official_pages: 0,
      pricing_investigated: 0,
      prices_extracted: 0,
      unknowns: [],
      complete: false,
    },
    note,
  };
}

async function main() {
  const failures = [];
  const pagesByOpportunity = new Map();
  const reviewed = [];
  for (const source of SOURCES) {
    try {
      const fetched = await fetchOfficial(source.url);
      const excerpt = excerptAround(fetched.text, source.window);
      const missing = source.must_include.filter((phrase) => !excerpt.toLowerCase().includes(phrase.toLowerCase()) && !fetched.text.toLowerCase().includes(phrase.toLowerCase()));
      const missingFromExcerpt = source.must_include.filter((phrase) => !excerpt.toLowerCase().includes(phrase.toLowerCase()));
      if (fetched.status !== 200 || missing.length || missingFromExcerpt.length) {
        failures.push({
          id: source.id,
          url: source.url,
          status: fetched.status,
          reason: missingFromExcerpt.length ? `Excerpt did not contain: ${missingFromExcerpt.join('; ')}` : (missing.length ? `Retrieved text did not contain: ${missing.join('; ')}` : `HTTP ${fetched.status}`),
          retrieved_at: fetched.retrieved_at,
        });
        continue;
      }
      const page = pageRecord(source, fetched);
      const list = pagesByOpportunity.get(source.opportunity_id) || [];
      list.push(page);
      pagesByOpportunity.set(source.opportunity_id, list);
      reviewed.push({
        id: source.id,
        url: page.url,
        phrases_found: source.must_include,
        excerpt_is_substring: fetched.text.includes(page.excerpt.slice(0, 80)),
        price: page.published_price,
      });
      console.log('kept', source.id, page.url, page.published_price ? page.published_price.quote : 'no parsed price');
    } catch (error) {
      failures.push({ id: source.id, url: source.url, reason: error.message, retrieved_at: new Date().toISOString() });
      console.log('failed', source.id, error.message);
    }
  }

  const qbo = [];
  for (const url of QBO_ATTEMPTS) {
    try {
      const fetched = await fetchOfficial(url);
      const usable = fetched.status === 200
        && /enter (a |the )?bill|create (a |the )?bill|record bill payments/i.test(fetched.text)
        && !/Compiling and pre-filling/i.test(fetched.text);
      qbo.push({
        url,
        final_url: fetched.final_url,
        status: fetched.status,
        title: fetched.title,
        retrieved_at: fetched.retrieved_at,
        latency_ms: fetched.latency_ms,
        capability_text_present: usable,
        excerpt: fetched.text.slice(0, 400),
      });
      console.log('qbo', fetched.status, url, usable ? 'capability text' : 'no capability text');
    } catch (error) {
      qbo.push({ url, reason: error.message, retrieved_at: new Date().toISOString(), capability_text_present: false });
      console.log('qbo failed', url, error.message);
    }
  }

  const bundles = ['supplier-bills', 'client-email-draft', 'document-filing', 'proposed-prepare-a-monthly-bookkeeping-completeness-check'].map((id) => {
    const pages = pagesByOpportunity.get(id) || [];
    const pricing = pages.filter((page) => page.source_type === 'pricing').map((page) => ({
      host: page.host,
      url: page.url,
      status: page.published_price ? 'published_on_page' : 'price_amount_absent',
      failure: page.published_price ? null : 'pricing_absent',
      price: page.published_price,
    }));
    return {
      ...emptyBundle(id, id.startsWith('proposed-') ? 'No official completeness-check page was retrieved for this opportunity.' : null),
      pages,
      pricing,
      research_quality: {
        providers_discovered: [...new Set(pages.map((page) => page.host))],
        official_pages: pages.filter((page) => page.evidence_status === 'fetched_page').length,
        pricing_investigated: pricing.length,
        prices_extracted: pricing.filter((item) => item.price).length,
        unknowns: pricing.filter((item) => item.failure).map((item) => item.failure),
        complete: false,
      },
    };
  });

  const fixture = {
    kind: 'seeded_research_fixture',
    not_production_intelligence: true,
    preferred_product: null,
    profile_id: 'harbor-ledger',
    built_at: new Date().toISOString(),
    extraction_method: 'https fetch of allowlisted official pages, HTML stripped, excerpt checked for required phrases',
    verification_method: 'Each kept page must contain the listed phrases in the retrieved text. A missing phrase drops the page.',
    bundles,
    retrieval_failures: failures,
    quickbooks_online: {
      note: 'QuickBooks Online pages are recorded only when retrieved. A timeout or a script shell is not capability evidence. Native bill-entry steps and a QuickBooks price stay unknown unless a retrieved page states them.',
      attempts: qbo,
    },
    unresolved: [
      'QuickBooks Online native bill entry, receipt capture, approval, and current plan price were not confirmed from a retrieved capability page in this fixture build unless an attempt above has capability_text_present true.',
      'Dext business pricing of $25.21 per month is labeled for businesses, 250 documents, and 5 users. Whether that plan applies to a bookkeeping firm with multiple clients is unresolved.',
      'Dext partner pricing states a per-client price and a 10-client minimum. The per-client dollar amount was not present in the retrieved HTML.',
      'AutoEntry USD prices are published excluding VAT. The page also showed Targeted country: Global. Whether those amounts are the US firm price is unresolved.',
      'AutoEntry credit consumption per Harbor bill was not stated on the retrieved pricing excerpt used here.',
      'No retrieved page states that Gmail drafts require a person to press Send. The send article describes Compose and Send. Automatic sending was not documented on the retrieved pages.',
      'Google Drive pages describe folders, upload, and sharing. They do not describe an accounting filing policy for Harbor.',
      'No official page was retrieved for the monthly completeness check.',
    ],
    manual_review: reviewed,
    page_count: bundles.reduce((sum, bundle) => sum + bundle.pages.length, 0),
  };

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(fixture, null, 2));
  console.log(JSON.stringify({ out: OUT, pages: fixture.page_count, failures: failures.length, qbo: qbo.map((item) => ({ url: item.url, status: item.status || null, capability: item.capability_text_present })) }, null, 2));
  if (fixture.page_count < 6) process.exit(1);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
