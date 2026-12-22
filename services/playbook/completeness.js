'use strict';

const { extractImplementationFacts } = require('./implementation');

const IRRELEVANT_URL = /\/community\/|\/experts\/|quickbooks-desktop|enter-bills-inventory|\/all-topics\/|transfer-billing-accountant|create-multiple-bills|\/pos\/pricing|edit-orders|answer\/11930385/i;

function pageText(page) {
  return String(page?.text || page?.excerpt || '')
    .replace(/&#x27;|&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function money(value) {
  if (value == null || Number.isNaN(Number(value))) return null;
  return Number(value);
}

function freshnessNote(pages, url) {
  const page = (pages || []).find((item) => item.url === url);
  if (!page?.retrieved_at) return '';
  const previous = page.previous_retrieved_at ? ` Previous retrieval: ${page.previous_retrieved_at}.` : '';
  return `Evidence retrieved ${page.retrieved_at}.${previous} A later public page can differ. Confirm the account price before any plan decision.`;
}

function staffLimitNote(pages, url) {
  const page = (pages || []).find((item) => item.url === url);
  const text = pageText(page);
  const limits = [];
  if (/Grow[\s\S]{0,280}Up to 5 staff accounts/i.test(text)) limits.push('Grow: up to 5 staff accounts');
  if (/Advanced[\s\S]{0,280}Up to 15 staff accounts/i.test(text)) limits.push('Advanced: up to 15 staff accounts');
  if (/Plus[\s\S]{0,280}Unlimited staff accounts/i.test(text)) limits.push('Plus: unlimited staff accounts');
  if (limits.length) {
    return `Published staff-account limits on the pricing page: ${limits.join('; ')}. The Basic staff-account limit was not isolated in the retrieved text. Current plan is unknown. Confirm the account edition and whether the published limit covers the people who need access.`;
  }
  const match = text.match(/up to\s+(\d+)\s+staff accounts/i);
  if (!match) return '';
  return `The pricing page states up to ${match[1]} staff accounts. The retrieved text does not isolate which plan that limit belongs to. Confirm the account edition.`;
}

function trialFromPages(pages, pattern) {
  const page = (pages || []).find((item) => pattern.test(item.url || ''));
  const text = pageText(page);
  if (!page || !text) return null;
  if (/25 free credits/i.test(text)) {
    const extras = [];
    if (/unlimited users/i.test(text)) extras.push('Unlimited users with all plans.');
    if (/90 days/i.test(text)) extras.push('Unused credits can be kept for up to 90 days.');
    if (/don.?t need to (register|enter).*card|no credit card/i.test(text)) extras.push('No credit card is required to start the trial.');
    if (/expire after three months/i.test(text)) extras.push('The trial expires after three months.');
    return { text: ['Trial includes 25 free credits.', ...extras].join(' '), source_url: page.url };
  }
  if (/14[- ]day/i.test(text) && /no card/i.test(text)) return { text: '14-day trial, no card required.', source_url: page.url };
  if (/14[- ]day/i.test(text) && /no credit card|cardless/i.test(text)) {
    return { text: '14-day trial. The retrieved page says the trial is cardless or needs no credit card.', source_url: page.url };
  }
  if (/try 3 days free/i.test(text) && /\$1\/month for 3 months/i.test(text)) {
    return { text: 'Try 3 days free, then $1/month for 3 months.', source_url: page.url };
  }
  if (/30[- ]day(?: free)? trial/i.test(text)) {
    const card = /no credit card required/i.test(text) ? ', no credit card required' : '';
    return { text: `30-day free trial${card}.`, source_url: page.url };
  }
  return null;
}

function claimFor(page, decision) {
  const known = {
    'autoentry-upload': 'AutoEntry invoice upload and Inbox review',
    'dext-business-pricing': 'Dext business pricing example, not the practice price',
  };
  const raw = page.question || page.name || 'Official page retrieved';
  if (known[raw]) return known[raw];
  if (/shipstation\.com\/fulfillment\/api/i.test(page.url || '')) return 'ShipStation API marketing page, not a shipment-status click path';
  if (/^[a-z0-9-]+$/.test(raw) && page.name && page.name !== raw) return page.name;
  if ((decision?.mandatory_compatibility_constraints || []).some((item) => item.source_url === page.url)) {
    return page.question || page.name || 'Documented compatibility restriction';
  }
  return raw;
}

function filterDecisionEvidence(decision) {
  if (!decision) return decision;
  const keepUrl = (url) => url && !IRRELEVANT_URL.test(String(url).replace(/&amp;/g, '&'));
  const traces = (decision.capability_traces || []).map((trace) => ({
    ...trace,
    source_evidence: (trace.source_evidence || []).filter(keepUrl),
    supporting_evidence: (trace.supporting_evidence || []).filter((item) => keepUrl(item.url)),
  }));
  return {
    ...decision,
    supporting_evidence: (decision.supporting_evidence || []).filter((item) => keepUrl(item.url)),
    capability_traces: traces,
  };
}

function customerEvidence(pages, decision) {
  const cited = new Set([
    ...(decision?.supporting_evidence || []).map((item) => item.url),
    ...(decision?.mandatory_compatibility_constraints || []).map((item) => item.source_url),
    decision?.documented_implementation_path?.source_url,
    decision?.calculated_commercial_scenarios?.credit_product?.source_url,
  ].filter(Boolean));
  const kept = [];
  for (const page of pages || []) {
    if (!page.url || page.refresh_failed || IRRELEVANT_URL.test(page.url)) continue;
    if (/^https:\/\/support\.google\.com\/mail\/?(?:\?hl=en)?$/i.test(page.url)) continue;
    if (/support\.google\.com\/mail\/topic\//i.test(page.url)) continue;
    if (/learn more at the gmail help center/i.test(`${page.question || ''} ${page.name || ''} ${page.claim || ''}`)) continue;
    const material = cited.has(page.url)
      || /pricing|help\.autoentry|help\.dext|hubdoc\.com|enter-bills|upload-receipts|email-receipts|accountant-suite|free-trial|shopify\.com|shopify\.dev|intercom\.com|notion\.com|support\.google\.com\/mail|support\.google\.com\/a\/|knowledge\.workspace\.google\.com|onward-transfers|shipstation\.com/i.test(page.url);
    if (!material) continue;
    if (/https:\/\/www\.hubspot\.com\/(products\/(marketing|sales|service|content|data|revenue)|pricing\/(marketing|smart-crm))\/?$/i.test(page.url)) continue;
    const titleOnly = String(page.text || page.excerpt || '').trim().length < 40;
    kept.push({
      url: page.url,
      claim: titleOnly && /hubspot\.com\/pricing/i.test(page.url)
        ? 'HubSpot pricing page retrieval returned only a title and is not a price source'
        : claimFor(page, decision),
      role: page.role || ((decision?.mandatory_compatibility_constraints || []).some((item) => item.source_url === page.url) ? 'restriction' : 'supporting'),
      verification_status: titleOnly ? 'retrieval_incomplete' : 'documentation_retrieved',
    });
  }
  const seen = new Set();
  return kept.filter((item) => {
    const key = item.url.replace(/\?.*$/, '');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map((item, index) => ({ id: `E${index + 1}`, ...item }));
}

function dextPracticeAddOns(pages) {
  const page = (pages || []).find((item) => /dext\.com\/.*partner\/pricing/i.test(item.url || ''));
  const text = pageText(page);
  if (!page || !text) return [];
  const addOns = [];
  const assist = text.match(/AI Assist[\s\S]{0,120}?\$([0-9]+(?:\.[0-9]+)?)\/client/i);
  const health = text.match(/Data health(?: and insights| & insights)?[\s\S]{0,80}?\$([0-9]+(?:\.[0-9]+)?)\/client\/month/i);
  const commerce = text.match(/Commerce Lite[\s\S]{0,40}?\$([0-9]+(?:\.[0-9]+)?)\/client\/month/i);
  if (assist) addOns.push(`AI Assist displayed at $${assist[1]}/client`);
  if (health) addOns.push(`Data health and insights $${health[1]}/client/month`);
  if (commerce) addOns.push(`Commerce Lite $${commerce[1]}/client/month`);
  return addOns;
}

function applicableCommercialRows(decision, pages, commercial) {
  const rows = [];
  const credit = decision?.calculated_commercial_scenarios?.credit_product;
  if (credit) {
    const trialHelp = trialFromPages(pages, /help\.autoentry\.com\/.*free-trial/i);
    const trialPrice = trialFromPages(pages, /autoentry\.com\/pricing/i);
    const trial = {
      text: [...new Set([trialPrice?.text, trialHelp?.text].filter(Boolean).join(' ').split(/(?<=\.)\s+/))].join(' '),
      source_url: trialHelp?.source_url || trialPrice?.source_url,
    };
    rows.push({
      product: credit.product,
      applicability: 'applicable_published_reference',
      plans: (credit.plans || []).map((plan) => `${plan.name}: ${plan.credits} credits, $${plan.monthly_amount} ${plan.currency} per ${plan.billing_period || 'month'}`),
      usage: credit.scenarios?.unknown_usage?.note,
      sizing: [credit.header_only_explanation, credit.line_item_explanation].filter(Boolean),
      trial: trial?.text || commercial?.autoentry?.terms || null,
      billing_period: 'month',
      source_url: credit.source_url,
      note: 'Published page reference, not a customer quote. Amounts exclude VAT where the page says so.',
    });
  }
  const practice = (decision?.calculated_commercial_scenarios?.other_products || []).find((item) => item.model === 'per_client' || item.plans?.some((plan) => plan.quote_required));
  if (practice) {
    const trial = trialFromPages(pages, /dext\.com\/.*partner\/pricing/i);
    rows.push({
      product: 'Dext practice',
      applicability: 'applicable_quote_required',
      plans: [`Practice core price unpublished. Minimum ${practice.plans?.[0]?.minimum_clients || 'unknown'} clients.`],
      usage: 'Client count and document allowance stay unknown until a written quote.',
      sizing: [],
      trial: trial?.text || commercial?.dext?.practice?.trial || null,
      billing_period: practice.plans?.[0]?.billing_period || 'year_billed_or_shown_monthly',
      source_url: practice.source_url,
      note: 'A published add-on or business-plan price is not the practice price.',
      add_ons: dextPracticeAddOns(pages),
    });
  }
  const business = (decision?.calculated_commercial_scenarios?.other_products || []).find((item) => /business\/pricing/i.test(item.source_url || ''));
  if (business?.plans?.[0]?.monthly_amount != null) {
    rows.push({
      product: 'Dext business',
      applicability: 'non_applicable_example',
      plans: [`$${business.plans[0].monthly_amount} per month on the displayed annual view, ${business.plans[0].documents_per_month || 'unknown'} documents, ${business.plans[0].seats || 'unknown'} users.`],
      usage: 'Business segment only.',
      sizing: [],
      trial: commercial?.dext?.business_reference_only?.trial || trialFromPages(pages, /dext\.com\/us\/business\/pricing/i)?.text || null,
      billing_period: business.plans[0].billing_period,
      source_url: business.source_url,
      note: 'Not a substitute for the accounting-practice price.',
    });
  }
  const qbo = (decision?.calculated_commercial_scenarios?.other_products || []).find((item) => /quickbooks\.intuit\.com\/pricing/i.test(item.source_url || ''));
  if (qbo) {
    rows.push({
      product: 'QuickBooks Online',
      applicability: 'incumbent_published_reference',
      plans: (qbo.plans || []).map((plan) => `${plan.name}: $${plan.monthly_amount} per month${plan.seats ? `, ${plan.seats} ${plan.seats === 1 ? 'user' : 'users'}` : ''}`),
      usage: 'Current ledger plan is unknown. These are published ledger prices, not a recommendation to change plan.',
      sizing: [],
      trial: 'Published page mentions a 30-day trial. Promotional discounts are not the regular plan price.',
      billing_period: 'month',
      source_url: qbo.source_url,
      note: 'Test the existing account without a plan change.',
    });
  }
  const hubdoc = (decision?.calculated_commercial_scenarios?.other_products || []).find((item) => /hubdoc\.com\/pricing/i.test(item.source_url || ''));
  const hubdocAmount = hubdoc?.plans?.[0]?.monthly_amount ?? commercial?.hubdoc?.public_price_reference?.match(/\$([0-9]+)/)?.[1];
  const advisorPage = (pages || []).find((page) => /hubdoc\.com\/partnerpromotion/i.test(page.url || ''));
  const advisorAmount = pageText(advisorPage).match(/\$12 per month per client/i) ? 12 : null;
  if (hubdocAmount != null) {
    rows.push({
      product: 'Hubdoc',
      applicability: 'held_published_reference',
      plans: [
        `$${hubdocAmount} USD per month after trial.`,
        advisorAmount != null ? `Advisor client accounts: $${advisorAmount} USD per client per month.` : null,
      ].filter(Boolean),
      usage: 'Held later because automatic publish conflicts with the human ledger gate.',
      sizing: [],
      trial: hubdoc?.trial || trialFromPages(pages, /hubdoc\.com\/pricing/i)?.text || commercial?.hubdoc?.public_price_reference || null,
      billing_period: 'month',
      source_url: hubdoc?.source_url || 'https://www.hubdoc.com/pricing',
      note: 'Public reference only. Not a purchase candidate until a hold setting is shown.',
    });
  }
  const known = new Set(rows.map((row) => row.product));
  for (const product of decision?.calculated_commercial_scenarios?.other_products || []) {
    const url = product.source_url || '';
    const name = /shopify\.com\/pricing/i.test(url) ? 'Shopify'
      : /intercom\.com\/pricing/i.test(url) ? 'Intercom'
        : /notion\.com\/pricing/i.test(url) ? 'Notion'
          : /hubspot\.com\/products\/crm|hubspot\.com\/pricing/i.test(url) ? 'HubSpot'
            : /shipstation\.com\/pricing/i.test(url) ? 'ShipStation'
              : null;
    if (!name || known.has(name) || !(product.plans || []).length) continue;
    rows.push({
      product: name,
      applicability: 'incumbent_published_reference',
      plans: (product.plans || []).map((plan) => {
        const promo = plan.promotional_monthly_amount != null ? `. Promotional display $${plan.promotional_monthly_amount} is not the regular seat price` : '';
        const period = plan.billing_period === 'pay_annually_display' ? 'month' : (plan.billing_period || 'month');
        const monthlyLabel = plan.yearly_monthly_equivalent != null
          ? `${plan.name}: $${plan.monthly_amount} per month billed monthly, or $${plan.yearly_monthly_equivalent} per month on the yearly view`
          : `${plan.name}: $${plan.monthly_amount} per ${period}${plan.seats ? ' per seat' : ''}`;
        return `${monthlyLabel}${promo}`;
      }),
      usage: 'Current plan is unknown. These are published prices, not a recommendation to change plan.',
      sizing: [],
      trial: trialFromPages(pages, new RegExp(url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'))?.text || null,
      billing_period: product.plans[0]?.billing_period || 'month',
      add_ons: product.additional_costs || [],
      source_url: url,
      note: [
        'Test the existing account without a plan change. A promotional price is not the regular plan price.',
        staffLimitNote(pages, url),
        product.geography && !/^US$/i.test(product.geography) ? `Price geography: ${product.geography}.` : '',
        freshnessNote(pages, url),
      ].filter(Boolean).join(' '),
    });
  }
  return rows;
}

function laterComparison(record, decision, commercialRows) {
  const base = (record?.finance?.recoverable_capacity || []).find((item) => item.id === 'base');
  const budget = record?.finance?.budget?.new_software_ceiling_monthly_usd;
  const scenarios = decision?.calculated_commercial_scenarios?.credit_product?.scenarios?.unknown_usage
    || decision?.calculated_commercial_scenarios?.credit_product?.scenarios
    || {};
  const header = scenarios.header_only?.tier?.selected;
  const lineItems = scenarios.all_line_items?.tier?.selected;
  const incumbent = (decision?.applicable_product_options || []).find((item) => item.rank_class === 'incumbent');
  const net = [];
  if (base?.monthly_usd != null) {
    net.push({
      path: incumbent ? `Native ${incumbent.product}` : 'Native current software',
      monthly_software_usd: 0,
      net_capacity_usd: base.monthly_usd,
      note: 'No new software. Capacity, not cash.',
    });
    for (const tier of [header, lineItems]) {
      if (!tier || tier.monthly_amount == null) continue;
      if (net.some((row) => row.path === `AutoEntry ${tier.name}`)) continue;
      net.push({
        path: `AutoEntry ${tier.name}`,
        monthly_software_usd: tier.monthly_amount,
        net_capacity_usd: Number((base.monthly_usd - tier.monthly_amount).toFixed(2)),
        note: 'Base recoverable capacity minus the published tier. Capacity, not cash.',
      });
    }
    if ((commercialRows || []).some((row) => row.product === 'Dext practice')) {
      net.push({
        path: 'Dext practice',
        monthly_software_usd: null,
        net_capacity_usd: null,
        note: 'Blank until a written practice quote.',
      });
    }
  }
  const hubdoc = (commercialRows || []).find((row) => row.product === 'Hubdoc');
  const advisor = hubdoc && (hubdoc.plans || []).map(String).join(' ').match(/\$([0-9]+(?:\.[0-9]+)?) USD per client/);
  let ceiling = null;
  if (advisor && budget != null && Number(advisor[1]) > 0) {
    const price = Number(advisor[1]);
    const inside = Math.floor(Number(budget) / price);
    const exceed = inside + 1;
    ceiling = {
      price_usd: price,
      budget_usd: Number(budget),
      inside_clients: inside,
      inside_total_usd: Number((inside * price).toFixed(2)),
      exceed_clients: exceed,
      exceed_total_usd: Number((exceed * price).toFixed(2)),
      note: 'Client count is unknown. Hubdoc stays held. This is a ceiling check, not a purchase recommendation.',
    };
  }
  if (!ceiling) return { net_capacity: net };
  return { net_capacity: net, hubdoc_ceiling: ceiling };
}

function decisionDiagram(decision, record, later) {
  const options = decision?.applicable_product_options || [];
  const incumbents = options.filter((item) => item.rank_class === 'incumbent');
  const incumbent = incumbents[0];
  const specialists = options.filter((item) => item.rank_class === 'published_specialist' || item.rank_class === 'quote_specialist');
  const held = options.filter((item) => item.rank_class === 'held_later' || item.status === 'held_later');
  const manual = options.find((item) => item.rank_class === 'manual');
  const ceiling = later?.hubdoc_ceiling;
  const billWorkflow = (decision?.mandatory_compatibility_constraints || []).some((item) => item.required_subscription_plan === 'Simple Start')
    || /quickbooks/i.test(incumbent?.product || '');
  const approval = billWorkflow
    ? 'Human approval checkpoint: a person reviews every draft and completes every ledger write.'
    : 'Human approval checkpoint: a person reviews every draft and completes every consequential action.';
  const branches = [
    { id: 'start', label: 'Start with the improved manual baseline and record the current plan, role, and sample timing.', kind: 'start' },
    { id: 'incumbent', label: incumbent ? `Test ${incumbent.product} first. ${incumbent.rationale || incumbent.reason}` : 'Test the current software path first.', kind: 'path' },
    ...(incumbents[1] ? [{ id: 'incumbent-next', label: `Then test ${incumbents[1].product}. ${incumbents[1].rationale || incumbents[1].reason}`, kind: 'next_path' }] : []),
    { id: 'approval', label: approval, kind: 'approval' },
    {
      id: 'native-success',
      when: billWorkflow
        ? 'If the incumbent path creates a reviewable unpaid bill and measured time falls'
        : 'If the incumbent path produces a reviewable draft and measured time falls',
      label: 'Continue a narrow pilot and buy nothing.',
      kind: 'condition',
    },
    ...(billWorkflow ? [{
      id: 'plan-block',
      when: 'If the plan is Simple Start',
      label: 'Do not use a specialist whose official page blocks unpaid-bill publish.',
      kind: 'restriction',
    }] : []),
    {
      id: 'specialist-branch',
      when: billWorkflow
        ? 'If the incumbent path fails and the plan permits unpaid-bill publish'
        : 'If the incumbent path fails',
      label: specialists.length
        ? 'Evaluate the specialists in the comparison order.'
        : held.length
          ? 'Stay with the improved manual process. Compared specialist options stay held unless the incumbent path fails and a later purchase review is authorized.'
          : 'Stay with the improved manual process. No specialist capability has been researched for this opportunity, so none is recommended.',
      kind: 'alternative',
      children: specialists.map((item, index) => ({
        id: `specialist-${index + 1}`,
        label: `${index === 0 ? 'Evaluate' : 'Then evaluate'} ${item.product}. ${item.rationale || item.reason}`,
        kind: 'alternative',
      })),
    },
    ...held.map((item) => ({
      id: `held-${item.product}`,
      when: `Hold ${item.product}`,
      label: item.rationale || item.reason,
      kind: 'held',
    })),
  ];
  if (ceiling) {
    branches.push({
      id: 'client-ceiling',
      when: 'If client count is later confirmed',
      label: `${ceiling.inside_clients} × $${ceiling.price_usd} = $${ceiling.inside_total_usd} stays inside the $${ceiling.budget_usd} ceiling. ${ceiling.exceed_clients} × $${ceiling.price_usd} = $${ceiling.exceed_total_usd} exceeds it. ${ceiling.note}`,
      kind: 'condition',
    });
  }
  branches.push(
    { id: 'unresolved', label: `Unresolved requirements: ${(decision?.conditional_requirements || []).join(' ')}`, kind: 'unresolved' },
    { id: 'fallback', label: manual ? `Fallback: ${manual.product}. ${manual.rationale || manual.reason}` : 'Fallback: keep the improved manual process.', kind: 'fallback' },
    { id: 'stop', label: record?.strategy?.stop_condition || 'Stop if an unapproved consequential action occurs.', kind: 'stop' },
  );
  const steps = branches.flatMap((item) => {
    const label = item.when ? `${item.when}: ${item.label}` : item.label;
    const parent = { id: item.id, label, kind: item.kind };
    return [parent, ...(item.children || [])];
  });
  return {
    title: 'Decision branches from the commercial decision record',
    steps,
    branches,
    agrees_with: options.map((item) => item.product),
  };
}

function buildCompleteness({ record, decision, evidence }) {
  const pages = evidence?.pages || [];
  const implementation = extractImplementationFacts(pages);
  const commercial_rows = applicableCommercialRows(decision, pages, record?.commercial_information);
  const customer_evidence = customerEvidence(pages, decision);
  const later = laterComparison(record, decision, commercial_rows);
  const diagram = decisionDiagram(decision, record, later);
  return {
    comparison_rows: (decision?.applicable_product_options || []).map((item) => ({
      product: item.product,
      status: item.status,
      rationale: item.rationale || item.reason,
    })),
    commercial_rows,
    restrictions: decision?.mandatory_compatibility_constraints || [],
    implementation,
    later_comparison: later,
    uncertainties: [
      ...(decision?.conditional_requirements || []),
      decision?.calculated_commercial_scenarios?.volume_note,
      'Published prices are page references, not customer quotes.',
      'Account behavior remains untested.',
    ].filter(Boolean),
    customer_evidence,
    research_archive_urls: pages.map((page) => page.url).filter(Boolean),
    decision_diagram: diagram,
  };
}

function attachCompleteness(record, { decision, evidence }) {
  const completeness = buildCompleteness({ record, decision, evidence });
  record.deliverable_completeness = completeness;
  record.implementation_facts = completeness.implementation;
  record.decision_diagram = completeness.decision_diagram;
  record.evidence_ledger = completeness.customer_evidence;
  record.research_archive = {
    urls: completeness.research_archive_urls,
    note: 'Internal research provenance. The customer-facing source list is the filtered evidence ledger.',
  };
  if (decision) {
    record.commercial_decision_record = filterDecisionEvidence(decision);
  }
  return record;
}

module.exports = {
  buildCompleteness,
  attachCompleteness,
  customerEvidence,
  decisionDiagram,
  laterComparison,
  filterDecisionEvidence,
  IRRELEVANT_URL,
};
