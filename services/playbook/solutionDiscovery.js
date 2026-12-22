'use strict';

const STRATEGIES = Object.freeze([
  'native_existing_software',
  'existing_ai_tool',
  'mcp_or_webmcp',
  'supported_api',
  'specialist_product',
  'standalone_assisted_workflow',
]);

const REQUIRED = Object.freeze({
  'order-status': [
    { id: 'obtain_order', label: 'How customer order information is obtained', patterns: [/orders?\b/i, /fulfillment status/i] },
    { id: 'identify_order', label: 'How the correct order is identified', patterns: [/search (the )?order/i, /order number/i, /order name/i] },
    { id: 'exclude_sensitive', label: 'How sensitive or unauthorized information is excluded', patterns: [/do not (share|include|send)|permission|refund/i] },
    { id: 'prepare_ai_response', label: 'How an AI-generated response is prepared', patterns: [/sidekick/i, /shopify magic/i, /help me write/i, /gemini/i] },
    { id: 'human_send', label: 'How the support employee reviews and sends', patterns: [/drafts are saved/i, /click send/i, /person (reviews|sends)/i] },
  ],
  'shipment-status': [
    { id: 'obtain_shipment', label: 'How shipment status is obtained', patterns: [/shipment/i, /tracking/i, /in transit/i, /delivered/i] },
    { id: 'identify_shipment', label: 'How the correct shipment is identified', patterns: [/tracking number/i, /shipment id/i, /order number/i] },
    { id: 'prepare_ai_response', label: 'How an AI-generated response is prepared', patterns: [/help me write/i, /gemini/i, /sidekick/i] },
    { id: 'human_send', label: 'How a person reviews and sends', patterns: [/drafts are saved/i, /click send/i] },
    { id: 'no_booking_change', label: 'Booking changes stay outside the draft', patterns: [/do not (change|book|modify) (a )?booking/i, /booking/i] },
  ],
});

const FALLBACK_PAGES = Object.freeze({
  'order-status': [
    {
      url: 'https://help.shopify.com/en/manual/shopify-admin/productivity-tools/sidekick',
      product: 'Shopify Sidekick',
      strategy: 'existing_ai_tool',
      question: 'Does Shopify Sidekick prepare an order-status reply a person can review?',
    },
    {
      url: 'https://help.shopify.com/en/manual/shopify-admin/productivity-tools/shopify-magic',
      product: 'Shopify Magic',
      strategy: 'existing_ai_tool',
      question: 'Does Shopify Magic draft customer order-status text?',
    },
    {
      url: 'https://support.google.com/mail/answer/13397634?hl=en',
      product: 'Gmail Help me write',
      strategy: 'existing_ai_tool',
      question: 'Can Gmail Help me write prepare a draft a person sends?',
    },
  ],
  'shipment-status': [
    {
      url: 'https://docs.shipstation.com/openapi/shipments/list_shipments',
      product: 'ShipStation API',
      strategy: 'supported_api',
      question: 'Does official developer documentation describe shipment records? This is not a coordinator click path.',
      when: 'help_blocked',
    },
    {
      url: 'https://support.google.com/mail/answer/13397634?hl=en',
      product: 'Gmail Help me write',
      strategy: 'existing_ai_tool',
      question: 'Can Gmail Help me write draft a status reply from facts a person already verified?',
    },
  ],
});

function pageText(page) {
  return String(page?.text || page?.excerpt || '');
}

function failureClass(page) {
  const reason = String(page?.refresh_failed || page?.reason || '');
  if (/404|not_found/i.test(reason)) return 'missing_documentation';
  if (/403|unavailable|challenge/i.test(reason)) return 'unavailable_page';
  if (reason) return 'unavailable_page';
  if (page?.stale === true) return 'stale_evidence';
  if (/confirmed incompatible/i.test(pageText(page))) return 'confirmed_incompatible';
  if (!pageText(page).trim()) return 'missing_documentation';
  return null;
}

function capabilityHits(opportunityId, pages) {
  const requirements = REQUIRED[opportunityId] || [];
  const usable = (pages || []).filter((page) => !page.refresh_failed && pageText(page));
  return requirements.map((requirement) => {
    const matches = [];
    for (const page of usable) {
      const text = pageText(page);
      if (requirement.patterns.some((pattern) => pattern.test(text))) {
        matches.push({
          url: page.url,
          product: page.product || null,
          strategy: page.strategy || null,
          excerpt: text.replace(/\s+/g, ' ').trim().slice(0, 280),
        });
      }
    }
    return {
      id: requirement.id,
      label: requirement.label,
      status: matches.length ? 'documentation_retrieved' : 'missing_documentation',
      account_proof: false,
      matches: matches.slice(0, 3),
    };
  });
}

function discoverSolutions({ opportunityId, pages = [], failures = [] }) {
  const blocked = [...(failures || []), ...(pages || []).filter((page) => page.refresh_failed)];
  const classes = blocked.map((page) => ({
    url: page.url,
    classification: failureClass(page),
    reason: page.refresh_failed || page.reason || null,
  }));
  const capabilities = capabilityHits(opportunityId, pages);
  const ai = capabilities.find((item) => item.id === 'prepare_ai_response');
  const strategies = STRATEGIES.map((id) => {
    const evidence = (pages || []).filter((page) => page.strategy === id && !page.refresh_failed && pageText(page));
    const aiEvidence = evidence.filter((page) => /sidekick|shopify magic|help me write|gemini/i.test(pageText(page)));
    return {
      id,
      evidence_count: evidence.length,
      ai_evidence_count: id === 'existing_ai_tool' ? aiEvidence.length : 0,
      status: evidence.length ? 'documentation_retrieved' : 'not_investigated_or_unretrieved',
      purchase_required: id === 'specialist_product',
      recommended_as_verified: false,
    };
  });
  const preferredBlocked = classes.some((item) => item.classification === 'unavailable_page');
  const qualifiedAi = ai && ai.status === 'documentation_retrieved';
  return {
    opportunity_id: opportunityId,
    strategies,
    capabilities,
    blocked_pages: classes,
    preferred_product_blocked: preferredBlocked,
    ai_solution_documented: Boolean(qualifiedAi),
    discovery_continues_after_blocked_page: true,
    purchase_authorized: false,
    production_authorized: false,
    note: qualifiedAi
      ? 'An official page documents an AI drafting feature. The customer account is still unproven. Production and purchase stay unauthorized.'
      : 'No retrieved page documents an AI drafting feature for this opportunity. Manual lookup remains a control, not the AI solution. Discovery did not stop at a blocked page.',
  };
}

function nextFallbackPages(opportunityId, pages = []) {
  const seen = new Set((pages || []).map((page) => page.url));
  const helpBlocked = (pages || []).some((page) => page.refresh_failed && /help\.shipstation\.com/i.test(page.url || ''));
  return (FALLBACK_PAGES[opportunityId] || []).filter((page) => {
    if (seen.has(page.url)) return false;
    if (page.when === 'help_blocked' && !helpBlocked) return false;
    return true;
  }).map((page) => ({
    opportunity_id: opportunityId,
    question: page.question,
    name: page.product,
    url: page.url,
    role: 'supporting',
    product: page.product,
    strategy: page.strategy,
    source: 'retrieval-fallback',
    suitable_for_recommendation: page.strategy !== 'supported_api',
  }));
}

module.exports = {
  STRATEGIES,
  REQUIRED,
  FALLBACK_PAGES,
  discoverSolutions,
  nextFallbackPages,
  failureClass,
};
