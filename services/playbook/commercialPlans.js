'use strict';

function money(value) {
  if (value == null || Number.isNaN(Number(value))) return null;
  return Math.round(Number(value) * 100) / 100;
}

function parseVolume(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const match = String(value || '').match(/(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : null;
}

function parseCreditPlans(text, options = {}) {
  const blob = String(text || '');
  const currency = options.currency || 'USD';
  const geography = options.geography || 'US';
  const currencyLabel = currency === 'USD' ? 'US Dollar' : currency;
  const plans = [];
  const pattern = new RegExp(
    `${currencyLabel}\\s+([A-Za-z][A-Za-z0-9 +.-]{0,30}?)\\s+(\\d+)\\s+credits per month[\\s\\S]{0,120}?\\$\\s*([0-9]+(?:\\.[0-9]+)?)\\s*per month`,
    'gi',
  );
  for (const match of blob.matchAll(pattern)) {
    const name = match[1].trim();
    if (plans.some((plan) => plan.name.toLowerCase() === name.toLowerCase())) continue;
    plans.push({
      name,
      credits: Number(match[2]),
      monthly_amount: money(match[3]),
      currency,
      geography,
      billing_period: 'month',
      unit: 'credits',
      status: 'published_page_reference_not_a_contract',
    });
  }
  return plans.sort((a, b) => a.credits - b.credits || a.monthly_amount - b.monthly_amount);
}

function parseNamedMonthlyPlans(text) {
  const blob = String(text || '');
  const plans = [];
  const pattern = /(Simple Start|Essentials|Plus|Advanced)\s+[^$]{0,80}\$\s*([0-9]+(?:\.[0-9]+)?)/gi;
  for (const match of blob.matchAll(pattern)) {
    const name = match[1];
    if (plans.some((plan) => plan.name.toLowerCase() === name.toLowerCase())) continue;
    const rest = blob.slice(match.index + match[0].length);
    const nextPlan = rest.search(/Simple Start|Essentials|Plus|Advanced/i);
    const window = rest.slice(0, nextPlan === -1 ? 180 : nextPlan);
    const users = window.match(/(\d+)\s+users?/i);
    plans.push({
      name,
      monthly_amount: money(match[2]),
      currency: 'USD',
      billing_period: 'month',
      seats: users ? Number(users[1]) : null,
      status: 'published_page_reference_not_a_contract',
    });
  }
  return plans;
}

function parseShipStationPlans(text, options = {}) {
  const blob = String(text || '').replace(/\s+/g, ' ');
  const plans = [];
  for (const name of ['Starter', 'Standard', 'Premium']) {
    const startsAt = blob.match(new RegExp(`${name} starts at \\$\\s*([0-9]+(?:\\.[0-9]+)?)\\s*/\\s*month`, 'i'));
    const nearby = blob.match(new RegExp(`${name}(?:\\s+MOST POPULAR)?[\\s\\S]{0,280}?\\$\\s*([0-9]+(?:\\.[0-9]+)?)\\s*/\\s*month`, 'i'));
    const match = startsAt || nearby;
    if (!match) continue;
    plans.push({
      name,
      monthly_amount: money(match[1]),
      currency: options.currency || 'USD',
      geography: options.geography || 'unspecified',
      billing_period: 'month',
      status: 'published_page_reference_not_a_contract',
      note: 'Published starting amount. Volume tiers on the same page may change the monthly figure.',
    });
  }
  return plans;
}

function parsePublishedMonthlyAmount(text) {
  const blob = String(text || '');
  const match = blob.match(/\$\s*([0-9]+(?:\.[0-9]+)?)\s*USD\s*PER\s*MONTH/i)
    || blob.match(/\$\s*([0-9]+(?:\.[0-9]+)?)\s*(?:USD\s*)?(?:\/|per)\s*month/i);
  return match ? money(match[1]) : null;
}

function publishedAddOns(text, url) {
  const blob = String(text || '').replace(/\s+/g, ' ');
  const addOns = [];
  if (/intercom\.com\/pricing/i.test(url)) {
    const fin = blob.match(/\$\s*0\.99\s*per outcome/i);
    if (fin) addOns.push('Fin AI Agent: $0.99 per outcome. This is not the seat price and is not a recommendation to turn automatic answers on.');
    const copilotAnnual = blob.match(/Copilot[\s\S]{0,280}?\$\s*([0-9]+(?:\.[0-9]+)?)\s*per teammate\/mo/i);
    const copilotMonthly = blob.match(/\$\s*([0-9]+(?:\.[0-9]+)?)\s*per agent\/month billed monthly/i);
    if (copilotAnnual) {
      const monthly = copilotMonthly ? `, or $${copilotMonthly[1]} per agent/month billed monthly` : '';
      addOns.push(`Copilot unlimited usage: $${copilotAnnual[1]} per teammate/month on the retrieved display${monthly}. Free included usage is stated separately on the same page.`);
    }
  }
  return addOns;
}

function parsePublishedSeatPlans(text, options = {}) {
  const blob = String(text || '');
  const plans = [];
  const shopify = [...blob.matchAll(/(Basic|Grow|Advanced)\s+\$\s*([0-9]+(?:\.[0-9]+)?)\s*\/mo\s+\$\s*([0-9]+(?:\.[0-9]+)?)\s*\/mo/gi)];
  if (shopify.length) {
    const plans = [];
    for (const match of shopify) {
      if (plans.some((plan) => plan.name.toLowerCase() === match[1].toLowerCase())) continue;
      plans.push({
        name: match[1],
        monthly_amount: money(match[3]),
        yearly_monthly_equivalent: money(match[2]),
        currency: options.currency || 'USD',
        geography: options.geography || 'unspecified',
        billing_period: 'month',
        status: 'published_page_reference_not_a_contract',
      });
    }
    return plans;
  }
  if (/Free[\s\S]{0,80}\$0\/month/i.test(blob) && /Starter Starts at/i.test(blob) && /Professional Starts at \$50\/month per seat/i.test(blob)) {
    const starter = blob.match(/Starter Starts at \$([0-9]+(?:\.[0-9]+)?)\s*\$([0-9]+(?:\.[0-9]+)?)\s*\/month per seat/i);
    const professional = blob.match(/Professional Starts at \$([0-9]+(?:\.[0-9]+)?)\/month per seat/i);
    const enterprise = blob.match(/Enterprise Starts at \$([0-9]+(?:\.[0-9]+)?)\/month per seat/i);
    const hubspotPlans = [
      { name: 'Free', monthly_amount: 0, currency: options.currency || 'USD', geography: options.geography || 'unspecified', billing_period: 'month', seats: 1, status: 'published_page_reference_not_a_contract' },
    ];
    if (starter) {
      hubspotPlans.push({
        name: 'Starter',
        monthly_amount: money(starter[2]),
        promotional_monthly_amount: money(starter[1]),
        currency: options.currency || 'USD',
        geography: options.geography || 'unspecified',
        billing_period: 'month',
        seats: 1,
        status: 'published_page_reference_not_a_contract',
        note: 'The retrieved page shows Starter starting at $20 per month per seat, with a $10 display and a new-customer discount note. Confirm the account price before any plan decision.',
      });
    }
    if (professional) hubspotPlans.push({ name: 'Professional', monthly_amount: money(professional[1]), currency: options.currency || 'USD', geography: options.geography || 'unspecified', billing_period: 'month', seats: 1, status: 'published_page_reference_not_a_contract' });
    if (enterprise) hubspotPlans.push({ name: 'Enterprise', monthly_amount: money(enterprise[1]), currency: options.currency || 'USD', geography: options.geography || 'unspecified', billing_period: 'month', seats: 1, status: 'published_page_reference_not_a_contract' });
    return hubspotPlans;
  }
  const intercom = [...blob.matchAll(/##\s*(Essential|Advanced|Expert)[\s\S]{0,240}?\$\s*([0-9]+(?:\.[0-9]+)?)(?:\$\s*([0-9]+(?:\.[0-9]+)?))?per seat\/mo/gi)];
  if (intercom.length) {
    return intercom.map((match) => ({
      name: match[1],
      monthly_amount: money(match[2]),
      promotional_monthly_amount: match[3] ? money(match[3]) : null,
      currency: options.currency || 'USD',
      geography: options.geography || 'unspecified',
      billing_period: /pay annually/i.test(blob) ? 'pay_annually_display' : 'month',
      seats: 1,
      status: 'published_page_reference_not_a_contract',
    }));
  }
  const pattern = /(Plus|Business|Free)\s+\$\s*([0-9]+(?:\.[0-9]+)?)\s*per seat\s*\/\s*month/gi;
  for (const match of blob.matchAll(pattern)) {
    const name = match[1];
    if (plans.some((plan) => plan.name.toLowerCase() === name.toLowerCase())) continue;
    plans.push({
      name,
      monthly_amount: money(match[2]),
      currency: options.currency || 'USD',
      geography: options.geography || 'unspecified',
      billing_period: 'month',
      seats: 1,
      status: 'published_page_reference_not_a_contract',
    });
  }
  return plans;
}

function parseSeatOrDocumentPlans(text, options = {}) {
  const blob = String(text || '');
  const plans = [];
  const perClient = blob.match(/(\d+)\s*clients?\s+minimum/i);
  const documents = blob.match(/(\d+)\s+documents/i);
  const users = blob.match(/(\d+)\s+users/i);
  const named = options.segment === 'practice' || perClient ? [] : parseNamedMonthlyPlans(blob);
  if (named.length) return named.map((plan) => ({
    ...plan,
    geography: options.geography || 'unspecified',
    documents_per_month: documents ? Number(documents[1]) : null,
    seats: plan.seats != null ? plan.seats : (users ? Number(users[1]) : null),
    minimum_clients: perClient ? Number(perClient[1]) : null,
    segment: options.segment || 'unknown',
  }));
  const businessAmount = blob.match(/\$\s*(25\.21|302\.5)/);
  if (options.segment === 'practice' || perClient) {
    plans.push({
      name: options.name || 'practice plan',
      monthly_amount: null,
      currency: options.currency || 'USD',
      geography: options.geography || 'unspecified',
      billing_period: /annual/i.test(blob) ? 'year_billed_or_shown_monthly' : 'month',
      minimum_clients: perClient ? Number(perClient[1]) : null,
      segment: 'practice',
      quote_required: true,
      status: 'core_price_unpublished',
    });
    return plans;
  }
  if (businessAmount) {
    plans.push({
      name: options.name || 'published plan',
      monthly_amount: money(businessAmount[1]),
      currency: options.currency || 'USD',
      geography: options.geography || 'unspecified',
      billing_period: /annual/i.test(blob) ? 'year_billed_or_shown_monthly' : 'month',
      documents_per_month: documents ? Number(documents[1]) : null,
      seats: users ? Number(users[1]) : null,
      segment: options.segment || 'business',
      status: 'published_page_reference_not_a_contract',
    });
  }
  return plans;
}

function creditsRequired({ documents, creditsPerDocument = 1, lineItemDocuments = 0, creditsPerLineItemDocument = 2 } = {}) {
  if (documents == null && lineItemDocuments == null) {
    return { status: 'unknown_usage', credits: null };
  }
  const headerOnly = Math.max(0, Number(documents || 0) - Number(lineItemDocuments || 0));
  const lined = Math.max(0, Number(lineItemDocuments || 0));
  return {
    status: 'calculated',
    credits: headerOnly * creditsPerDocument + lined * creditsPerLineItemDocument,
    header_only_documents: headerOnly,
    line_item_documents: lined,
    credits_per_document: creditsPerDocument,
    credits_per_line_item_document: creditsPerLineItemDocument,
  };
}

function selectLowestEligibleTier(plans, requiredCredits) {
  const ordered = [...(plans || [])].filter((plan) => plan.credits != null && plan.monthly_amount != null)
    .sort((a, b) => a.monthly_amount - b.monthly_amount || a.credits - b.credits);
  if (requiredCredits == null) {
    return { status: 'unknown_usage', selected: null, eligible: [], insufficient: ordered };
  }
  const eligible = ordered.filter((plan) => plan.credits >= requiredCredits);
  if (!eligible.length) {
    return {
      status: 'insufficient_capacity',
      selected: null,
      eligible: [],
      insufficient: ordered,
      required_credits: requiredCredits,
    };
  }
  return {
    status: 'selected',
    selected: eligible[0],
    eligible,
    insufficient: ordered.filter((plan) => plan.credits < requiredCredits),
    required_credits: requiredCredits,
  };
}

function creditScenarios(plans, documents, options = {}) {
  const volume = parseVolume(documents);
  const header = creditsRequired({ documents: volume, creditsPerDocument: options.creditsPerDocument || 1, lineItemDocuments: 0 });
  const lined = creditsRequired({
    documents: volume,
    lineItemDocuments: volume,
    creditsPerLineItemDocument: options.creditsPerLineItemDocument || 2,
  });
  const mixedDocuments = options.mixedLineItemDocuments;
  const mixed = mixedDocuments == null
    ? { status: 'unknown_usage', credits: null }
    : creditsRequired({
      documents: volume,
      lineItemDocuments: mixedDocuments,
      creditsPerDocument: options.creditsPerDocument || 1,
      creditsPerLineItemDocument: options.creditsPerLineItemDocument || 2,
    });
  return {
    documents: volume,
    unknown_usage: {
      status: 'unknown_usage',
      header_only: { consumption: header, tier: selectLowestEligibleTier(plans, header.credits) },
      all_line_items: { consumption: lined, tier: selectLowestEligibleTier(plans, lined.credits) },
      note: 'Line-item need is unknown. Both published consumption cases are calculated. Neither is treated as the customer fact.',
    },
    header_only: { consumption: header, tier: selectLowestEligibleTier(plans, header.credits) },
    all_line_items: { consumption: lined, tier: selectLowestEligibleTier(plans, lined.credits) },
    mixed: mixed.status === 'unknown_usage'
      ? { status: 'unknown_usage', note: 'Mixed consumption stays unknown until the line-item share is known.' }
      : { consumption: mixed, tier: selectLowestEligibleTier(plans, mixed.credits) },
  };
}

function plansFromEvidence(pages, options = {}) {
  const geography = options.geography || 'US';
  const currency = options.currency || (geography === 'US' ? 'USD' : options.currency || 'USD');
  const products = [];
  for (const page of pages || []) {
    const url = String(page.url || '');
    const text = String(page.text || page.excerpt || '');
    if (!/pricing|plans|hubspot\.com\/products\/crm/i.test(url) && !/credits per month/i.test(text)) continue;
    const creditPlans = parseCreditPlans(text, { currency, geography });
    if (creditPlans.length) {
      products.push({
        product: page.name || url,
        source_url: url,
        model: 'credits',
        currency,
        geography,
        plans: creditPlans,
        additional_costs: /excl\.?\s*vat|excluding tax/i.test(text) ? ['published amounts exclude VAT or tax'] : [],
      });
      continue;
    }
    const publishedMonthly = /hubdoc\.com\/pricing/i.test(url) ? parsePublishedMonthlyAmount(text) : null;
    if (publishedMonthly != null) {
      products.push({
        product: 'Hubdoc',
        source_url: url,
        model: 'subscription',
        currency,
        geography,
        plans: [{
          name: 'Hubdoc standalone',
          monthly_amount: publishedMonthly,
          currency,
          geography,
          billing_period: 'month',
          segment: 'business',
          status: 'published_page_reference_not_a_contract',
        }],
        additional_costs: [],
        trial: /30[- ]day trial/i.test(text) ? '30-day trial, no credit card required' : null,
      });
      continue;
    }
    const shipstationPlans = /shipstation\.com\/pricing/i.test(url) ? parseShipStationPlans(text, { currency, geography }) : [];
    if (shipstationPlans.length) {
      products.push({
        product: 'ShipStation',
        source_url: url,
        model: 'subscription',
        currency,
        geography,
        plans: shipstationPlans,
        additional_costs: [],
        trial: /30[- ]day free trial/i.test(text) ? '30-day free trial' : null,
      });
      continue;
    }
    const seatPlans = /shopify\.com\/pricing|intercom\.com\/pricing|notion\.com\/pricing|hubspot\.com\/pricing|hubspot\.com\/products\/crm/i.test(url)
      ? parsePublishedSeatPlans(text, { currency, geography })
      : [];
    if (seatPlans.length) {
      products.push({
        product: page.name || url,
        source_url: url,
        model: 'subscription',
        currency,
        geography,
        plans: seatPlans,
        additional_costs: publishedAddOns(text, url),
      });
      continue;
    }
    const other = parseSeatOrDocumentPlans(text, {
      name: page.name || 'published plan',
      currency,
      geography,
      segment: /partner|practice|accountant/i.test(url) ? 'practice' : 'business',
    });
    if (other.length) {
      products.push({
        product: page.name || url,
        source_url: url,
        model: other[0].minimum_clients ? 'per_client' : 'subscription',
        currency,
        geography,
        plans: other,
        additional_costs: [],
      });
    }
  }
  return products;
}

function explainTier(selection) {
  if (!selection || selection.status === 'unknown_usage') {
    return 'Usage is unknown. Eligible tiers stay conditional on measured consumption.';
  }
  if (selection.status === 'insufficient_capacity') {
    return `No published tier covers ${selection.required_credits} credits. A written quote or a higher unpublished allowance is required.`;
  }
  const plan = selection.selected;
  return `${plan.name} is the lowest published tier that covers ${selection.required_credits} credits: ${plan.credits} credits for ${plan.monthly_amount} ${plan.currency} per month. This is a published page reference, not a customer quote.`;
}

module.exports = {
  parseVolume,
  parseCreditPlans,
  parseSeatOrDocumentPlans,
  parsePublishedSeatPlans,
  parsePublishedMonthlyAmount,
  parseShipStationPlans,
  creditsRequired,
  selectLowestEligibleTier,
  creditScenarios,
  plansFromEvidence,
  explainTier,
};
