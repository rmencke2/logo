'use strict';

const { SCHEMA_VERSION, asArray } = require('./contract');
const { commercialNarrative } = require('./decisionRecord');
const { attachCompleteness } = require('./completeness');
const { resolveEvidenceId } = require('./evidenceRefs');

function customerFacts(profile) {
  return {
    company_name: profile.company_name,
    industry: profile.industry,
    business_model: profile.business_model || null,
    people: profile.people,
    region: profile.region,
    stack: (profile.stack || []).map((item) => item.name),
    technical: profile.technical,
    budget_monthly_usd: profile.budget_monthly_usd,
    horizon_days: profile.horizon_days,
    workflows: profile.workflows,
    forbidden: profile.forbidden,
    goals: profile.goals,
    residency_required: profile.residency_required || null,
    synthetic: profile.synthetic === true,
  };
}

function asList(value) {
  if (Array.isArray(value)) return value;
  if (value == null || value === '') return [];
  if (typeof value === 'object') return [value];
  return [value];
}

function normalizeWorkflowRoles(workflows) {
  if (!workflows || typeof workflows !== 'object') return workflows;
  const next = { ...workflows };
  for (const key of Object.keys(next)) {
    const graph = next[key];
    if (!graph || !Array.isArray(graph.nodes)) continue;
    next[key] = {
      ...graph,
      nodes: graph.nodes.map((node) => {
        const role = node.role === 'human_approval' || node.role === 'human-approval' ? 'approval' : node.role;
        return role === node.role ? node : { ...node, role };
      }),
    };
  }
  return next;
}

const STATUS_ALIASES = Object.freeze({
  conditional: 'promising_conditional',
  conditional_plan: 'promising_conditional',
  promising: 'promising_conditional',
});

function composePlaybook({ authored, profile, opportunity, finance, clarification, evidence, decision }) {
  const record = {
    ...(authored || {}),
    schema_version: SCHEMA_VERSION,
    company_name: profile.company_name,
    opportunity_id: opportunity.id,
    synthetic_profile: profile.synthetic === true,
    customer_facts: customerFacts(profile),
    finance,
    clarification_questions: clarification.questions,
    conditional_branches: (() => {
      const allowed = new Set((clarification.questions || []).map((item) => item.id));
      const authoredBranches = asArray(authored?.conditional_branches).filter((item) => {
        const id = item && typeof item === 'object' ? item.question_id : null;
        return !id || allowed.has(id);
      });
      const scoped = (authoredBranches.length ? authoredBranches : clarification.conditional_branches).filter((item) => {
        const text = typeof item === 'string' ? item : item.branch || '';
        const evidenceText = (evidence.pages || []).map((page) => `${page.text || ''} ${page.excerpt || ''}`).join(' ');
        if (/\bAU hosting\b|AU-hosted/i.test(text) && !/AU hosted|Australia/i.test(evidenceText)) return false;
        if (profile.residency_required) return true;
        return !/\bresidency\b/i.test(text);
      });
      return scoped;
    })(),
    purchase_authorized: false,
    verified_ready: false,
    preferred_product: authored?.preferred_product || null,
    commercial_release_approved: false,
    customer_deliverable: false,
    generated_at: new Date().toISOString(),
    evidence_reused_pages: evidence.reused_pages || 0,
  };
  record.workflows = normalizeWorkflowRoles(record.workflows);
  if (STATUS_ALIASES[record.recommendation_status]) {
    record.recommendation_status = STATUS_ALIASES[record.recommendation_status];
  }
  if (record.recommendation_status === 'verified_ready') {
    record.recommendation_status = 'promising_conditional';
  }
  if (record.preferred_product && record.recommendation_status !== 'verified_ready') {
    record.preferred_product = null;
  }
  if (!record.evidence_ledger || !record.evidence_ledger.length) {
    record.evidence_ledger = (evidence.pages || []).slice(0, 12).map((page, index) => ({
      id: `src-${index + 1}`,
      url: page.url,
      claim: page.name || page.question || 'Official page retrieved',
      retrieved_at: page.retrieved_at || null,
      verification_status: 'documentation_retrieved',
    }));
  }
  if (!decision?.calculated_commercial_scenarios?.credit_product && Array.isArray(record.customer_effort_eliminated)) {
    record.customer_effort_eliminated = record.customer_effort_eliminated.map((item) => String(item).replace(/, credit allowances/, ''));
  }
  record.hypotheses_and_assumptions = asList(record.hypotheses_and_assumptions);
  record.alternatives = asList(record.alternatives);
  record.capability_requirements = asList(record.capability_requirements);
  record.product_comparisons = asList(record.product_comparisons);
  record.implementation_checklist = asList(record.implementation_checklist);
  record.pilot_test_suite = asList(record.pilot_test_suite);
  record.roadmap = asList(record.roadmap);
  record.evidence_ledger = asList(record.evidence_ledger);
  record.outstanding_decisions = asList(record.outstanding_decisions).filter((item) => {
    if (opportunity.id === 'supplier-bills') return true;
    const blob = `${item?.id || ''} ${item?.decision || ''} ${item?.validation || ''}`.toLowerCase();
    if (item?.id === 'usage-detail' || /line-item extraction|credit-metered/.test(blob)) return false;
    return true;
  }).map((item) => {
    const evidenceText = (evidence.pages || []).map((page) => `${page.text || ''} ${page.excerpt || ''}`).join(' ');
    if (/AU hosted|Australia/i.test(evidenceText)) return item;
    const clean = (value) => String(value || '').replace(/\s*Treat the supplied AU-hosted workspace warning as a blocker for the affected integration path, not proof that manual Inbox use is unavailable\.?/gi, '').trim();
    return {
      ...item,
      validation: item.validation ? clean(item.validation) : item.validation,
      validation_procedure: item.validation_procedure ? clean(item.validation_procedure) : item.validation_procedure,
    };
  });
  const publishedExtracts = [];
  for (const page of evidence.pages || []) {
    if (!/pricing/i.test(page.url || '')) continue;
    const text = String(page.excerpt || '');
    const plans = [...text.matchAll(/(US Dollar)\s+([A-Za-z][A-Za-z0-9 +.-]{0,30}?)\s+(\d+)\s+credits per month[\s\S]{0,80}?\$\s*([0-9]+(?:\.[0-9]+)?)\s*per month/gi)];
    for (const match of plans) {
      publishedExtracts.push({
        source_url: page.url,
        plan: `${match[1]} ${match[2]}`.trim(),
        credits: Number(match[3]),
        monthly_usd: Number(match[4]),
        currency: 'USD',
        status: 'published_page_reference_not_a_contract',
      });
    }
  }
  if (publishedExtracts.length) {
    const seen = new Set();
    record.commercial_information = {
      ...(record.commercial_information && typeof record.commercial_information === 'object' ? record.commercial_information : { note: record.commercial_information }),
      published_plan_extracts: publishedExtracts.filter((item) => {
        const key = `${item.plan}|${item.credits}|${item.monthly_usd}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }),
    };
  }
  if (decision) {
    record.commercial_decision_record = decision;
    if (record.commercial_information && typeof record.commercial_information === 'object' && decision.calculated_commercial_scenarios) {
      record.commercial_information.calculated_commercial_scenarios = decision.calculated_commercial_scenarios;
    }
    const prior = record.commercial_information && typeof record.commercial_information === 'object'
      ? record.commercial_information
      : { note: record.commercial_information };
    record.commercial_information = {
      ...prior,
      calculated_scenarios: decision.calculated_commercial_scenarios,
      compatibility_constraints: decision.mandatory_compatibility_constraints,
      ranked_options: decision.applicable_product_options,
      canonical_narrative: commercialNarrative(decision),
      published_plan_geography: (decision.calculated_commercial_scenarios?.other_products || []).map((item) => ({
        source_url: item.source_url,
        geography: item.geography,
      })),
      applicability: [
        decision.calculated_commercial_scenarios?.credit_product?.header_only_explanation,
        decision.calculated_commercial_scenarios?.credit_product?.line_item_explanation,
        decision.calculated_commercial_scenarios?.credit_product?.scenarios?.unknown_usage?.note,
      ].filter(Boolean).join(' '),
    };
    const rewrite = (value) => String(value || '')
      .replace(/above both shown US tiers/gi, 'covered by the calculated published tier')
      .replace(/obtain a written quote if the required tier[^.]*\./gi, 'Use the calculated published tier. Request a written quote only for unpublished practice or client terms.');
    if (typeof record.commercial_information.note === 'string') record.commercial_information.note = rewrite(record.commercial_information.note);
    for (const key of ['options', 'items', 'products']) {
      if (!Array.isArray(record.commercial_information[key])) continue;
      record.commercial_information[key] = record.commercial_information[key].map((item) => {
        if (!item || typeof item !== 'object') return rewrite(item);
        const next = { ...item };
        if (next.applicability) next.applicability = rewrite(next.applicability);
        return next;
      });
    }
    const restrictionBranches = (decision.mandatory_compatibility_constraints || [])
      .filter((item) => item.required_subscription_plan)
      .map((item) => `If the plan is ${item.required_subscription_plan}, ${item.product}: ${item.documented_restriction}`);
    if (restrictionBranches.length) {
      const existing = asList(record.conditional_branches)
        .map((item) => (typeof item === 'string' ? item : item.branch || ''))
        .filter((item) => item && !/do not establish a Simple Start exclusion/i.test(item));
      record.conditional_branches = [...new Set([...restrictionBranches, ...existing])];
    }
    if (decision.documented_implementation_path) {
      record.configuration_guidance = {
        ...(record.configuration_guidance && typeof record.configuration_guidance === 'object' && !Array.isArray(record.configuration_guidance)
          ? record.configuration_guidance
          : { steps: asList(record.configuration_guidance) }),
        documented_path: decision.documented_implementation_path,
      };
    }
  }
  attachCompleteness(record, { decision, evidence });
  const failedShipStationHelp = (evidence.pages || []).some((page) => page.refresh_failed && /help\.shipstation\.com/i.test(page.url || ''));
  if (failedShipStationHelp) {
    record.product_comparisons = asList(record.product_comparisons).map((row) => row?.product === 'ShipStation' ? {
      ...row,
      fit: 'ShipStation is already on the customer stack. Official help pages for shipment tracking, order status, and shipment records were not retrieved. This packet does not document a click path.',
      documented: 'ShipStation is already on the customer stack. Official help pages for shipment tracking, order status, and shipment records were not retrieved. This packet does not document a click path.',
      limits: row.limits || 'Account behavior, carrier coverage, and the current plan remain unverified.',
    } : row);
  }
  reconcileEvidenceReferences(record, evidence);
  reconcilePublishedPrices(record);
  rewriteFallbackCopy(record);
  record.conditional_branches = asList(record.conditional_branches).map((item) => {
    const text = typeof item === 'string' ? item : item.branch || '';
    const cleaned = String(text)
      .replace(/the record's/gi, 'the')
      .replace(/the decision record's/gi, 'the comparison')
      .replace(/null remaining budget/gi, 'unknown remaining budget');
    return typeof item === 'string' ? cleaned : { ...item, branch: cleaned };
  });
  record.alternatives = asList(record.alternatives).map((item) => {
    if (!item || typeof item !== 'object') return item;
    const use = String(item.use || '')
      .replace(/the decision record's order/gi, 'the comparison order above')
      .replace(/the record's/gi, 'the');
    return use === item.use ? item : { ...item, use };
  });
  const evidenceBlob = (evidence.pages || []).map((page) => `${page.url || ''} ${page.name || ''} ${page.text || ''} ${page.excerpt || ''}`).join('\n').toLowerCase();
  const supportedName = (name) => {
    const value = String(name || '').trim();
    if (!value) return true;
    const lower = value.toLowerCase();
    if ((profile.stack || []).some((item) => String(item.name || '').toLowerCase() === lower)) return true;
    if ((decision?.applicable_product_options || []).some((item) => String(item.product || '').toLowerCase() === lower)) return true;
    return (evidence.pages || []).some((page) => String(page.name || '').toLowerCase().includes(lower) || String(page.question || '').toLowerCase().includes(lower));
  };
  const unsupportedNamedProduct = (name) => {
    const value = String(name || '').trim();
    if (!value || supportedName(value)) return false;
    if (/\b(current|improved|manual|capture|process|ledger|inbox|draft|native)\b/i.test(value)) return false;
    return true;
  };
  const unsupportedNames = asList(record.product_comparisons)
    .map((item) => item?.name || item?.product)
    .filter((name) => unsupportedNamedProduct(name));
  record.product_comparisons = asList(record.product_comparisons).filter((item) => !unsupportedNamedProduct(item?.name || item?.product));
  const stripUnsupported = (value) => {
    let text = String(value || '');
    for (const name of unsupportedNames) {
      const pattern = new RegExp(`[^.]*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^.]*\\.?`, 'gi');
      text = text.replace(pattern, '').replace(/\s+/g, ' ').trim();
    }
    return text.replace(/named as an alternative in the opportunity/gi, 'not established by the customer profile or retrieved pages');
  };
  record.alternatives = asList(record.alternatives).map((item) => {
    if (!item || typeof item !== 'object') return item;
    const next = { ...item };
    for (const key of ['use', 'tradeoff', 'role', 'disposition']) {
      if (next[key]) next[key] = stripUnsupported(next[key]);
    }
    return next;
  });
  const pathReady = (record.implementation_facts || []).some((item) => item.product === 'Shopify' && item.menu_or_configuration_path);
  if (pathReady) {
    record.outstanding_decisions = asList(record.outstanding_decisions).filter((item) => item?.id !== 'shopify-help-path' && !/no shopify help center navigation was supplied/i.test(`${item?.decision || ''} ${item?.validation || ''}`));
  }
  const shopifyTrial = (record.deliverable_completeness?.commercial_rows || []).find((item) => item.product === 'Shopify' && item.trial);
  if (shopifyTrial && record.commercial_information && typeof record.commercial_information === 'object') {
    const figures = record.commercial_information.additional_published_page_figures;
    if (figures && typeof figures === 'object') {
      record.commercial_information.additional_published_page_figures = {
        ...figures,
        basic_grow_advanced_trial_wording: shopifyTrial.trial,
        trial_duration: shopifyTrial.trial,
      };
    }
  }
  if (pathReady) {
    record.product_comparisons = asList(record.product_comparisons).map((item) => {
      if (!item || typeof item !== 'object' || !/shopify/i.test(item.name || item.product || '')) return item;
      if (!/admin path/i.test(item.not_verified || '')) return item;
      return {
        ...item,
        not_verified: 'Intended-role access and visible fields, account plan, and EU handling. The Help Center documents the Orders path. Documentation is not account proof.',
      };
    });
  }
  const residencyPages = (evidence.pages || []).filter((page) => !page.refresh_failed && /onward-transfers|answer\/7630496|choose-a-geographic-location/i.test(page.url || ''));
  if (residencyPages.length) {
    record.published_residency_terms = residencyPages.map((page) => {
      const text = String(page.text || page.excerpt || '').replace(/\s+/g, ' ');
      const europe = /stored at rest in Europe/i.test(text)
        ? 'The page says new merchants in Europe have store, order, and customer personal data stored at rest in Europe by default, and that international transfers are still used for processing.'
        : /Europe/i.test(text) && /data region/i.test(text)
          ? 'The page says an administrator can choose a Europe data region for covered data, and that users without a supported edition are not covered.'
          : 'The retrieved page discusses data location. Account settings are not established by the page.';
      return { source_url: page.url, published_term: europe, account_proof: false };
    });
  }
  const trials = (record.deliverable_completeness?.commercial_rows || []).filter((item) => item.trial);
  if (Array.isArray(record.customer_effort_eliminated)) {
    record.customer_effort_eliminated = record.customer_effort_eliminated.map((item) => {
      const text = String(item);
      if (/no published price figure or trial term was available/i.test(text) && (record.deliverable_completeness?.commercial_rows || []).some((row) => (row.plans || []).length)) {
        return 'Published plan amounts and trial terms from the retrieved pricing page are carried in the commercial table. They are references, not a customer quote, and they are not a recommendation to change plan.';
      }
      if (!/trial terms/i.test(text)) return text;
      if (trials.length) return text;
      return text.replace(/ and visible trial terms are extracted/gi, ' are extracted. The retrieved pricing pages did not state trial terms');
    });
  }
  for (const item of evidence.unresolved || []) {
    if (pathReady && item.id === 'shopify-help-path') continue;
    if (!record.outstanding_decisions.some((decision) => decision.id === item.id)) {
      record.outstanding_decisions.push({
        id: item.id,
        decision: item.question,
        owner: 'customer_or_vendor',
        validation: item.validation || item.reason,
      });
    }
  }
  return record;
}

function ledgerIds(record) {
  return new Set((record.evidence_ledger || []).map((item) => item.id).filter(Boolean));
}

function reconcileEvidenceReferences(record, evidence) {
  const ids = ledgerIds(record);
  const pages = evidence?.pages || [];
  const authoredLedger = record.evidence_ledger;
  const keep = (id) => resolveEvidenceId(id, { ledgerIds: ids, pages, authoredLedger });
  const walk = (value) => {
    if (Array.isArray(value)) return value.map(walk);
    if (!value || typeof value !== 'object') return value;
    const next = { ...value };
    if (Array.isArray(next.evidence_ids)) next.evidence_ids = next.evidence_ids.filter((id) => keep(id));
    if (next.evidence_id && /^E\d+$/.test(next.evidence_id) && !ids.has(next.evidence_id)) delete next.evidence_id;
    for (const [key, child] of Object.entries(next)) {
      if (key === 'evidence_ids') continue;
      next[key] = walk(child);
    }
    return next;
  };
  const cleaned = walk(record);
  Object.assign(record, cleaned);
  record.product_comparisons = (record.product_comparisons || []).map((item) => {
    if (!item || typeof item !== 'object') return item;
    const documented = String(item.documented || '').replace(/\s*The developer guide documents Help Center search_articles with at least one search parameter\./g, '');
    return documented === item.documented ? item : { ...item, documented: documented.trim() };
  });
}

function reconcilePublishedPrices(record) {
  const rows = record.deliverable_completeness?.commercial_rows || [];
  const labeled = rows.some((row) => /\$0\.99 per outcome/i.test(JSON.stringify(row)))
    && rows.some((row) => /Plus: \$10/i.test(JSON.stringify(row.plans || [])));
  const terms = record.commercial_information?.other_published_terms?.Intercom;
  if (labeled && terms && typeof terms === 'object' && terms.unmapped_price_figures) {
    terms.unmapped_price_figures = 'Fin $0.99 per outcome and Notion Plus $10 per seat are labeled published prices. They are not unmapped. Neither figure is a recommendation to change plan or enable automatic answers.';
  }
  const ship = rows.find((row) => row.product === 'ShipStation' && (row.plans || []).length);
  const refs = record.commercial_information?.published_references;
  if (ship && Array.isArray(refs)) {
    record.commercial_information.published_references = refs.map((item) => {
      if (!/shipstation/i.test(item.product || '')) return item;
      return {
        ...item,
        published_plan_amounts: ship.plans,
        published_trial_terms: ship.trial || item.published_trial_terms,
        note: 'Published starting amounts from the retrieved pricing page. Volume tiers can change the monthly figure. Current plan is unknown. These are not a recommendation to change plan.',
      };
    });
  }
}

function rewriteFallbackCopy(record) {
  const researched = (record.commercial_decision_record?.applicable_product_options || [])
    .some((item) => ['held_later', 'published_specialist', 'quote_specialist'].includes(item.rank_class) && item.product !== 'Improved manual process');
  const heldCopy = 'Stay with the improved manual process. Compared specialist options stay held unless the incumbent path fails and a later purchase review is authorized.';
  const unresearchedCopy = 'Stay with the improved manual process. No specialist capability has been researched for this opportunity, so none is recommended.';
  const rewrite = (value) => String(value || '')
    .replace(/Stay with the improved manual process until a documented specialist path exists\./g, researched ? heldCopy : unresearchedCopy)
    .replace(/Stay with the improved manual process\. No specialist capability has been researched for this opportunity, so none is recommended\./g, researched ? heldCopy : unresearchedCopy);
  const walk = (value) => {
    if (typeof value === 'string') return rewrite(value);
    if (Array.isArray(value)) return value.map(walk);
    if (!value || typeof value !== 'object') return value;
    const next = {};
    for (const [key, child] of Object.entries(value)) next[key] = walk(child);
    return next;
  };
  Object.assign(record, walk(record));
}

module.exports = { composePlaybook, customerFacts };
