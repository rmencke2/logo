'use strict';

const RESTRICTION_PATTERNS = [
  {
    id: 'simple-start-unpaid-publish',
    plan: 'Simple Start',
    capability: 'create_unpaid_supplier_bill',
    test: (text) => /simple start/i.test(text) && /(cannot|can't|unable|must be marked as paid|hides bill|not available|no bill)/i.test(text),
    restriction: 'Simple Start cannot publish an unpaid bill. A paid-expense publish is not an unpaid supplier bill.',
  },
  {
    id: 'automatic-publish',
    plan: null,
    capability: 'human_approval',
    test: (text) => /to quickbooks online,\s*automatically|publish(?:es)?\s+automatically\s+to/i.test(text),
    restriction: 'The page documents automatic publish. A person must still hold every ledger write.',
  },
  {
    id: 'automatic-customer-reply',
    plan: null,
    capability: 'human_approval',
    test: (text, page) => /fin-ai-agent/i.test(page?.url || '') && /fin ai agent/i.test(text) && /(answers|generates a response|24\/7|handover)/i.test(text),
    restriction: 'The page documents Fin answering customers. Automatic customer replies conflict with a person-sends gate until a draft-only or hold setting is shown.',
  },
];

function pageText(page) {
  return `${page?.name || ''} ${page?.text || ''} ${page?.excerpt || ''}`;
}

function productFromPage(page) {
  const url = String(page?.url || '').toLowerCase();
  if (url.includes('autoentry')) return 'AutoEntry';
  if (url.includes('dext.com') || url.includes('help.dext.com')) return 'Dext';
  if (url.includes('hubdoc')) return 'Hubdoc';
  if (url.includes('quickbooks') || url.includes('intuit.com')) return 'QuickBooks Online';
  if (url.includes('shopify.com') || url.includes('shopify.dev')) return 'Shopify';
  if (url.includes('support.google.com/mail') || url.includes('mail.google.com')) return 'Gmail';
  if (url.includes('intercom.com')) return 'Intercom';
  if (url.includes('notion.com') || url.includes('notion.so')) return 'Notion';
  if (url.includes('hubspot.com')) return 'HubSpot';
  if (url.includes('fireflies.ai')) return 'Fireflies';
  if (url.includes('otter.ai')) return 'Otter';
  if (url.includes('gong.io')) return 'Gong';
  if (url.includes('shipstation.com')) return 'ShipStation';
  return page?.name || 'unknown product';
}

function integrationFor(product) {
  if (product === 'QuickBooks Online') return 'native';
  if (['AutoEntry', 'Dext', 'Hubdoc'].includes(product)) return 'QuickBooks Online';
  return 'native';
}

function officialRestrictionSource(page) {
  const url = String(page?.url || '');
  if (/\/community\/|\/blog\/|\/experts\//i.test(url)) return false;
  return /^https:\/\/(help\.|support\.|www\.|knowledge\.|developers\.)?(autoentry\.com|dext\.com|hubdoc\.com|quickbooks\.intuit\.com|intuit\.com|shopify\.com|shopify\.dev|intercom\.com|notion\.com|notion\.so|google\.com|hubspot\.com|shipstation\.com)/i.test(url);
}

function extractRestrictions(pages) {
  const found = [];
  for (const page of pages || []) {
    if (!officialRestrictionSource(page)) continue;
    const text = pageText(page);
    for (const rule of RESTRICTION_PATTERNS) {
      if (rule.plan === 'Simple Start') {
        const near = new RegExp(`simple start[\\s\\S]{0,180}(cannot|can't|unable|must be marked as paid|hides bill|not available)|(cannot|can't|unable|must be marked as paid|hides bill|not available)[\\s\\S]{0,180}simple start`, 'i');
        if (!near.test(text)) continue;
      } else if (!rule.test(text, page)) continue;
      found.push({
        id: rule.id,
        product: productFromPage(page),
        integration: integrationFor(productFromPage(page)),
        required_subscription_plan: rule.plan,
        documented_restriction: rule.restriction,
        required_permissions: rule.id === 'automatic-customer-reply'
          ? 'A person reviews and sends every customer reply.'
          : 'A person reviews and completes the ledger write.',
        source_url: page.url,
        excerpt: String(page.excerpt || page.text || '').slice(0, 400),
        verification_status: 'documentation_retrieved',
        capability: rule.capability,
      });
    }
  }
  return found;
}

function capabilityTrace({ capability, product, pages, restrictions, customerPlan }) {
  const supporting = [];
  const conflicting = [];
  for (const page of pages || []) {
    if (productFromPage(page) !== product && product !== 'QuickBooks Online') continue;
    const text = pageText(page).toLowerCase();
    if (capability === 'create_unpaid_supplier_bill' && /(bill|invoice|publish)/.test(text)) {
      supporting.push({ url: page.url, claim: page.name || 'Official page retrieved' });
    }
    if (capability === 'extract_document_data' && /(extract|capture|upload|ocr)/.test(text)) {
      supporting.push({ url: page.url, claim: page.name || 'Official page retrieved' });
    }
    if (capability === 'retrieve_orders' && /(\borders\b|fulfillment)/.test(text)) {
      supporting.push({ url: page.url, claim: page.name || 'Official page retrieved' });
    }
    if (capability === 'retrieve_shipment_status' && /(shipment|tracking|status)/.test(text)) {
      supporting.push({ url: page.url, claim: page.name || 'Official page retrieved' });
    }
    if (capability === 'search_help_articles' && /(article|help center|search|knowledge)/.test(text)) {
      supporting.push({ url: page.url, claim: page.name || 'Official page retrieved' });
    }
    if (capability === 'draft_email' && /(draft|compose)/.test(text)) {
      supporting.push({ url: page.url, claim: page.name || 'Official page retrieved' });
    }
    if (capability === 'list_support_conversations' && /(inbox|conversation|reply)/.test(text)) {
      supporting.push({ url: page.url, claim: page.name || 'Official page retrieved' });
    }
    if (capability === 'human_approval' && /(review|approv|send|draft)/.test(text)) {
      supporting.push({ url: page.url, claim: page.name || 'Official page retrieved' });
    }
  }
  for (const restriction of restrictions || []) {
    if (restriction.product === product && (restriction.capability === capability || restriction.capability === 'human_approval')) {
      conflicting.push(restriction);
    }
  }
  const planUnknown = !customerPlan;
  const confirmed = conflicting.find((item) => item.required_subscription_plan
    && customerPlan
    && String(customerPlan).toLowerCase() === String(item.required_subscription_plan).toLowerCase()
    && item.capability === capability);
  let verification_status = 'unknown';
  if (confirmed) verification_status = 'confirmed_incompatible';
  else if (conflicting.length && planUnknown) verification_status = 'conditional_unknown_plan';
  else if (supporting.length) verification_status = 'documentation_supported_account_untested';
  return {
    applicable_product: product,
    integration: product === 'QuickBooks Online' || ['AutoEntry', 'Dext', 'Hubdoc'].includes(product)
      ? (product === 'QuickBooks Online' ? 'native' : 'QuickBooks Online')
      : 'native',
    capability,
    required_subscription_plan: conflicting.find((item) => item.required_subscription_plan)?.required_subscription_plan || null,
    documented_restrictions: conflicting.map((item) => item.documented_restriction),
    required_permissions: 'A person reviews and completes the consequential action.',
    source_evidence: [...supporting.map((item) => item.url), ...conflicting.map((item) => item.source_url)],
    verification_status,
    supporting_evidence: supporting,
    conflicting_evidence: conflicting,
    unknown_applicability: planUnknown && conflicting.length > 0,
    confirmed_incompatibility: Boolean(confirmed),
  };
}

function applyRestrictionsToMatch(candidate, restrictions, customerPlan) {
  const relevant = (restrictions || []).filter((item) => item.product === candidate.name || item.product === candidate.product);
  if (!relevant.length) return candidate;
  const confirmed = relevant.some((item) => item.required_subscription_plan
    && customerPlan
    && String(customerPlan).toLowerCase() === String(item.required_subscription_plan).toLowerCase());
  return {
    ...candidate,
    documented_restrictions: relevant,
    recommendation: confirmed ? 'confirmed_incompatible' : 'conditional',
    positive_evidence_overridden_by_restriction: true,
  };
}

module.exports = {
  extractRestrictions,
  capabilityTrace,
  applyRestrictionsToMatch,
  productFromPage,
  integrationFor,
};
