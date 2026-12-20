'use strict';

const { plansFromEvidence, creditScenarios, explainTier, parseVolume } = require('./commercialPlans');
const { extractRestrictions, capabilityTrace, productFromPage } = require('./compatibility');

function workflowVolume(profile, opportunityId) {
  const workflow = (profile.workflows || []).find((item) => item.id === opportunityId) || profile.workflows?.[0];
  return workflow?.volume || null;
}

function documentedPath(pages) {
  for (const page of pages || []) {
    const text = String(page.text || page.excerpt || '');
    if (/help\.shopify\.com/i.test(page.url || '') && /shopify admin/i.test(text) && /orders/i.test(text) && /fulfillment status/i.test(text) && /order details/i.test(text)) {
      return {
        product: 'Shopify',
        path: 'Shopify admin → Orders → search the order → view order details and fulfillment status. Do not edit the order.',
        source_url: page.url,
        verification_status: 'documentation_retrieved',
      };
    }
    if (/all apps/i.test(text) && /upload/i.test(text) && /quickbooks|intuit/i.test(page.url || '')) {
      return {
        product: 'QuickBooks Online',
        path: 'All apps → Expenses & Bills → Bills, then upload and review before a person saves the bill.',
        source_url: page.url,
        verification_status: 'documentation_retrieved',
      };
    }
  }
  for (const page of pages || []) {
    const text = String(page.text || page.excerpt || '');
    if (/support\.google\.com\/mail/i.test(page.url || '') && /draft/i.test(text) && /save/i.test(text)) {
      return {
        product: 'Gmail',
        path: 'Gmail saves a draft. A person reviews the draft and sends it.',
        source_url: page.url,
        verification_status: 'documentation_retrieved',
      };
    }
    if (/intercom\.com\/help/i.test(page.url || '') && /inbox/i.test(text) && /reply|copilot draft/i.test(text)) {
      return {
        product: 'Intercom',
        path: 'Open the conversation in the Intercom Inbox, prepare a reply in the composer, and let a person send it. Leave Copilot off for the first dry run.',
        source_url: page.url,
        verification_status: 'documentation_retrieved',
      };
    }
    if (/knowledge\.hubspot\.com\/records\/manually-log-activities-on-records/i.test(page.url || '') && /note icon/i.test(text) && /save note/i.test(text)) {
      return {
        product: 'HubSpot',
        path: 'Open the HubSpot record, click the Note icon, review and correct the prepared note, and have the seller click Save note. The saved note appears on the record timeline.',
        source_url: page.url,
        verification_status: 'documentation_retrieved',
      };
    }
    if (/help\.shipstation\.com/i.test(page.url || '') && /tracking/i.test(text) && /(shipment|status)/i.test(text)) {
      return {
        product: 'ShipStation',
        path: 'Open the shipment record, read the documented tracking or shipment status, and do not change a booking.',
        source_url: page.url,
        verification_status: 'documentation_retrieved',
      };
    }
  }
  return null;
}

function stackHas(profile, name) {
  return (profile.stack || []).some((item) => String(item.name || '').toLowerCase().includes(String(name).toLowerCase()));
}

function productOwnsCapability(product, capability) {
  if (capability === 'retrieve_orders') return product === 'Shopify';
  if (capability === 'retrieve_shipment_status') return product === 'ShipStation';
  if (capability === 'search_help_articles') return product === 'Notion' || product === 'Intercom';
  if (capability === 'list_support_conversations') return product === 'Intercom';
  if (capability === 'draft_email') return product === 'Gmail' || product === 'Intercom';
  if (capability === 'extract_document_data' || capability === 'create_unpaid_supplier_bill') {
    return ['QuickBooks Online', 'AutoEntry', 'Dext', 'Hubdoc'].includes(product);
  }
  return true;
}

function incumbentReason(product, opportunityId, index) {
  const preferred = index === 0;
  if (product === 'QuickBooks Online') {
    return {
      reason: 'Current ledger. Native capture stays the first account test.',
      rationale: 'Preferred starting path because it is already on the customer stack and official help documents bill upload and review.',
    };
  }
  if (opportunityId === 'order-status' && product === 'Shopify') {
    return {
      reason: 'Current order system. Look up the order in the existing store before any new software.',
      rationale: 'Preferred starting path because Shopify is already on the customer stack and official pages document order records and fulfillment status.',
    };
  }
  if (opportunityId === 'support-drafts' && product === 'Intercom') {
    return {
      reason: 'Current support inbox. Draft in the existing conversation and keep a person on send.',
      rationale: 'Preferred starting path because Intercom is already on the customer stack and official help documents Inbox replies.',
    };
  }
  if (opportunityId === 'sales-notes' && product === 'HubSpot') {
    return {
      reason: 'Current CRM. Draft the note for seller review and keep the seller on the save.',
      rationale: 'Preferred starting path because HubSpot is already on the customer stack and official pages document notes as CRM activities.',
    };
  }
  if (!preferred) {
    return {
      reason: `Current ${product} path. Test it after the first incumbent path.`,
      rationale: `Second incumbent path. ${product} is already on the customer stack and is tested after the first path.`,
    };
  }
  return {
    reason: `Current ${product} path. Test the existing account before any new software.`,
    rationale: `Preferred starting path because ${product} is already on the customer stack.`,
  };
}

function rankOptions(options) {
  return [...options].sort((a, b) => {
    const rank = { incumbent: 0, published_specialist: 1, quote_specialist: 2, held_later: 3, manual: 4 };
    return (rank[a.rank_class] ?? 9) - (rank[b.rank_class] ?? 9)
      || (a.incumbent_order ?? 9) - (b.incumbent_order ?? 9)
      || String(a.product).localeCompare(String(b.product));
  });
}

function buildDecisionRecord({ profile, opportunity, evidence, finance }) {
  const pages = evidence?.pages || [];
  const restrictions = extractRestrictions(pages);
  const commercialProducts = plansFromEvidence(pages, {
    geography: profile.region === 'US' ? 'US' : `USD published page; ${profile.region} account region is not established by the pricing page`,
    currency: 'USD',
  });
  const volume = workflowVolume(profile, opportunity.id);
  const creditProduct = commercialProducts.find((item) => item.model === 'credits');
  const scenarios = creditProduct
    ? creditScenarios(creditProduct.plans, volume)
    : null;
  const customerPlan = profile.plan || profile.subscription_plan || null;
  const products = [...new Set(pages.map(productFromPage).filter((name) => name && name !== 'unknown product'))];
  const traces = [];
  for (const product of products) {
    for (const capability of opportunity.mandatory_capabilities || ['extract_document_data', 'create_unpaid_supplier_bill', 'human_approval']) {
      if (!productOwnsCapability(product, capability)) continue;
      const trace = capabilityTrace({ capability, product, pages, restrictions, customerPlan });
      if (!(trace.supporting_evidence || []).length && !(trace.conflicting_evidence || []).length) continue;
      traces.push(trace);
    }
  }
  const options = [];
  const incumbentNames = [];
  if (stackHas(profile, 'QuickBooks')) incumbentNames.push('QuickBooks Online');
  if (opportunity.id === 'order-status' && stackHas(profile, 'Shopify')) incumbentNames.push('Shopify');
  if (opportunity.id === 'support-drafts' && stackHas(profile, 'Intercom')) incumbentNames.push('Intercom');
  if (opportunity.id === 'support-drafts' && stackHas(profile, 'Notion')) incumbentNames.push('Notion');
  if (opportunity.id === 'sales-notes' && stackHas(profile, 'HubSpot')) incumbentNames.push('HubSpot');
  if (opportunity.id === 'shipment-status' && stackHas(profile, 'ShipStation')) incumbentNames.push('ShipStation');
  if (stackHas(profile, 'Gmail') && ['order-status', 'support-drafts', 'shipment-status'].includes(opportunity.id)) incumbentNames.push('Gmail');
  for (const [index, name] of incumbentNames.entries()) {
    const copy = incumbentReason(name, opportunity.id, index);
    options.push({
      product: name,
      rank_class: 'incumbent',
      incumbent_order: index,
      status: 'promising_conditional',
      reason: copy.reason,
      rationale: copy.rationale,
    });
  }
  const specialistNames = [...new Set([
    ...commercialProducts.map((product) => (
      /autoentry/i.test(product.source_url) ? 'AutoEntry'
        : /dext/i.test(product.source_url) ? 'Dext'
          : /hubdoc/i.test(product.source_url) ? 'Hubdoc'
            : null
    )),
    ...pages.map(productFromPage),
  ].filter((name) => ['AutoEntry', 'Dext', 'Hubdoc'].includes(name)).concat(
    opportunity.id === 'sales-notes' ? ['Fireflies', 'Otter', 'Gong'].filter((name) => pages.some((page) => productFromPage(page) === name)) : [],
  ))];
  for (const name of specialistNames) {
    const product = commercialProducts.find((item) => new RegExp(name, 'i').test(item.source_url));
    const autoPublish = restrictions.some((item) => item.product === name && item.id === 'automatic-publish');
    const publishedAmount = product?.plans?.find((plan) => plan.monthly_amount != null)?.monthly_amount ?? null;
    const unpublished = !product || product.model === 'per_client' || product.plans?.some((plan) => plan.quote_required) || publishedAmount == null;
    const salesSpecialist = ['Fireflies', 'Otter', 'Gong'].includes(name);
    const rankClass = salesSpecialist ? 'held_later' : autoPublish ? 'held_later' : product?.model === 'credits' ? 'published_specialist' : unpublished ? 'quote_specialist' : 'published_specialist';
    options.push({
      product: name,
      rank_class: rankClass,
      status: salesSpecialist || autoPublish ? 'held_later' : 'promising_conditional',
      reason: salesSpecialist
        ? 'Not on the current stack. Compare only if the HubSpot path cannot produce a reviewable seller-saved note. Do not buy from this plan.'
        : autoPublish
        ? 'Documented automatic publish conflicts with the human ledger gate until a hold setting is shown.'
        : product?.model === 'credits'
          ? 'Published credit plans can be sized from documented rules.'
          : unpublished
            ? 'Applicable practice price is unpublished or segment-specific. A written quote is required.'
            : `Published monthly price ${publishedAmount} ${product.currency || 'USD'} is a page reference, not a customer quote.`,
      unpublished_core_price: unpublished,
      rationale: salesSpecialist
        ? 'Held as a comparison option. HubSpot is already on the customer stack, and this plan does not authorize a new meeting-note purchase.'
        : autoPublish
        ? 'Held because the official page documents automatic publish and the customer requires a person on every ledger write.'
        : product?.model === 'credits'
          ? 'Preferred among specialists that can be evaluated now because published credit rules size the stated volume without a sales quote.'
          : unpublished
            ? 'Conditional. The applicable practice price is unpublished, so a written quote is required before any purchase comparison.'
            : 'Conditional published specialist. Account behavior is still untested.',
    });
  }
  if (restrictions.some((item) => item.id === 'automatic-customer-reply')) {
    options.push({
      product: 'Fin automatic customer replies',
      rank_class: 'held_later',
      status: 'held_later',
      reason: 'Documented automatic customer answers conflict with a person-sends gate until a draft-only setting is shown.',
      rationale: 'Held because official Intercom pages document Fin answering customers and the profile forbids automatic send.',
    });
  }
  options.push({
    product: 'Improved manual process',
    rank_class: 'manual',
    status: 'available',
    reason: 'Fallback that needs no new software.',
    rationale: 'Fallback when a product, permission, plan, or commercial gate fails. It needs no new software.',
  });
  const ranked = rankOptions(options.filter((item, index, all) => all.findIndex((other) => other.product === item.product) === index));
  const excluded = traces
    .filter((item) => item.confirmed_incompatibility)
    .map((item) => ({
      product: item.applicable_product,
      reason: item.documented_restrictions.join(' '),
      status: 'confirmed_incompatible',
    }));
  return {
    schema_version: 'commercial-decision-1',
    opportunity_id: opportunity.id,
    customer_plan: customerPlan,
    customer_plan_status: customerPlan ? 'stated' : 'unknown',
    applicable_product_options: ranked,
    calculated_commercial_scenarios: {
      credit_product: creditProduct ? {
        product: /autoentry/i.test(creditProduct.source_url) ? 'AutoEntry' : creditProduct.product,
        source_url: creditProduct.source_url,
        plans: creditProduct.plans,
        scenarios,
        header_only_explanation: scenarios ? explainTier(scenarios.header_only.tier) : null,
        line_item_explanation: scenarios ? explainTier(scenarios.all_line_items.tier) : null,
      } : null,
      other_products: commercialProducts.filter((item) => item !== creditProduct),
      volume_note: volume ? `Stated volume ${volume} is used as a planning figure, not a measured count.` : 'Volume is unknown.',
    },
    mandatory_compatibility_constraints: restrictions,
    conditional_requirements: [
      customerPlan ? null : (restrictions.some((item) => item.required_subscription_plan)
        ? 'Customer subscription plan is unknown. Plan-restricted publish stays conditional.'
        : 'Customer subscription plan is unknown. Published plan prices are references, not a recommendation to change plan.'),
      'Account behavior is untested. Documentation is not account proof.',
    ].filter(Boolean),
    relevant_limitations: restrictions.map((item) => item.documented_restriction),
    excluded_options: excluded,
    supporting_evidence: pages.map((page) => ({
      url: page.url,
      claim: page.question || page.name || 'Official page retrieved',
      role: page.role || (restrictions.some((item) => item.source_url === page.url) ? 'restriction' : 'supporting'),
    })),
    capability_traces: traces,
    documented_implementation_path: documentedPath(pages),
    finance: {
      weekly_labor_usd: finance?.weekly_labor_usd ?? null,
      base_recoverable_monthly_usd: (finance?.recoverable_capacity || []).find((item) => item.id === 'base')?.monthly_usd ?? null,
      capacity_is_not_cash: true,
    },
    purchase_authorized: false,
    advisor_must_not_recalculate_tiers: true,
  };
}

function commercialNarrative(decision) {
  const credit = decision.calculated_commercial_scenarios?.credit_product;
  const lines = [];
  if (credit) {
    lines.push(`${credit.product} published credit plans:`);
    for (const plan of credit.plans) {
      lines.push(`${plan.name}: ${plan.credits} credits, $${plan.monthly_amount} per month. Published page reference, not a contract.`);
    }
    lines.push(credit.header_only_explanation);
    lines.push(credit.line_item_explanation);
    lines.push(credit.scenarios?.unknown_usage?.note);
  }
  for (const restriction of decision.mandatory_compatibility_constraints || []) {
    lines.push(`${restriction.product}: ${restriction.documented_restriction} Source: ${restriction.source_url}`);
  }
  if (decision.customer_plan_status === 'unknown' && (decision.mandatory_compatibility_constraints || []).some((item) => item.required_subscription_plan === 'Simple Start')) {
    lines.push('The customer plan is unknown. If the plan is Simple Start, do not plan unpaid-bill publish on a product whose official page blocks that path.');
  }
  return lines.filter(Boolean);
}

module.exports = { buildDecisionRecord, commercialNarrative, parseVolume };
