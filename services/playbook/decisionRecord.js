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
    if (/all apps/i.test(text) && /upload/i.test(text) && /quickbooks|intuit/i.test(page.url || '')) {
      return {
        product: 'QuickBooks Online',
        path: 'All apps → Expenses & Bills → Bills, then upload and review before a person saves the bill.',
        source_url: page.url,
        verification_status: 'documentation_retrieved',
      };
    }
  }
  return null;
}

function rankOptions(options) {
  return [...options].sort((a, b) => {
    const rank = { incumbent: 0, published_specialist: 1, quote_specialist: 2, held_later: 3, manual: 4 };
    return (rank[a.rank_class] ?? 9) - (rank[b.rank_class] ?? 9) || String(a.product).localeCompare(String(b.product));
  });
}

function buildDecisionRecord({ profile, opportunity, evidence, finance }) {
  const pages = evidence?.pages || [];
  const restrictions = extractRestrictions(pages);
  const commercialProducts = plansFromEvidence(pages, { geography: profile.region === 'US' ? 'US' : profile.region, currency: 'USD' });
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
      traces.push(capabilityTrace({ capability, product, pages, restrictions, customerPlan }));
    }
  }
  const options = [];
  if ((profile.stack || []).some((item) => /quickbooks/i.test(item.name || ''))) {
    options.push({
      product: 'QuickBooks Online',
      rank_class: 'incumbent',
      status: 'promising_conditional',
      reason: 'Current ledger. Native capture stays the first account test.',
      rationale: 'Preferred starting path because it is already on the customer stack and official help documents bill upload and review.',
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
  ].filter((name) => ['AutoEntry', 'Dext', 'Hubdoc'].includes(name)))];
  for (const name of specialistNames) {
    const product = commercialProducts.find((item) => new RegExp(name, 'i').test(item.source_url));
    const autoPublish = restrictions.some((item) => item.product === name && item.id === 'automatic-publish');
    const publishedAmount = product?.plans?.find((plan) => plan.monthly_amount != null)?.monthly_amount ?? null;
    const unpublished = !product || product.model === 'per_client' || product.plans?.some((plan) => plan.quote_required) || publishedAmount == null;
    const rankClass = autoPublish ? 'held_later' : product?.model === 'credits' ? 'published_specialist' : unpublished ? 'quote_specialist' : 'published_specialist';
    options.push({
      product: name,
      rank_class: rankClass,
      status: autoPublish ? 'held_later' : 'promising_conditional',
      reason: autoPublish
        ? 'Documented automatic publish conflicts with the human ledger gate until a hold setting is shown.'
        : product?.model === 'credits'
          ? 'Published credit plans can be sized from documented rules.'
          : unpublished
            ? 'Applicable practice price is unpublished or segment-specific. A written quote is required.'
            : `Published monthly price ${publishedAmount} ${product.currency || 'USD'} is a page reference, not a customer quote.`,
      unpublished_core_price: unpublished,
      rationale: autoPublish
        ? 'Held because the official page documents automatic publish and the customer requires a person on every ledger write.'
        : product?.model === 'credits'
          ? 'Preferred among specialists that can be evaluated now because published credit rules size the stated volume without a sales quote.'
          : unpublished
            ? 'Conditional. The applicable practice price is unpublished, so a written quote is required before any purchase comparison.'
            : 'Conditional published specialist. Account behavior is still untested.',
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
      customerPlan ? null : 'Customer subscription plan is unknown. Plan-restricted publish stays conditional.',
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
  if (decision.customer_plan_status === 'unknown' && (decision.mandatory_compatibility_constraints || []).length) {
    lines.push('The customer plan is unknown. If the plan is Simple Start, do not plan unpaid-bill publish on a product whose official page blocks that path.');
  }
  return lines.filter(Boolean);
}

module.exports = { buildDecisionRecord, commercialNarrative, parseVolume };
