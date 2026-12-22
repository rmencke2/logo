'use strict';

const { validateWorkflows } = require('../assessmentEngine/schemas');
const { validateContract, asArray } = require('./contract');
const { resolveEvidenceId } = require('./evidenceRefs');

const GENERIC = [
  /person keeps the system/i,
  /a person, existing system/i,
  /use ai to improve/i,
  /consider implementing automation/i,
];

function blob(value) {
  return JSON.stringify(value || {}).toLowerCase();
}

function normalizeUrl(url) {
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`.replace(/\/$/, '');
  } catch {
    return String(url || '');
  }
}

function allowedUrls(evidence) {
  return new Set((evidence?.pages || []).map((page) => normalizeUrl(page.url)).filter(Boolean));
}

function validatePlaybook(record, context = {}) {
  const failures = validateContract(record);
  const profile = context.profile || {};
  const finance = context.finance || {};
  const evidence = context.evidence || { pages: [] };

  if (record.company_name && profile.company_name && record.company_name !== profile.company_name) {
    failures.push('company_name does not match the profile');
  }
  if (record.synthetic_profile === true && asArray(record.clarification_questions).some((item) => item.answer != null && item.answer !== '')) {
    failures.push('synthetic clarification answers were invented');
  }
  if (finance.weekly_labor_usd != null && record.finance && record.finance.weekly_labor_usd !== finance.weekly_labor_usd) {
    failures.push('finance weekly labor disagrees with deterministic calculation');
  }
  if (record.finance && record.finance.capacity_is_not_cash !== true) {
    failures.push('capacity must not be presented as cash');
  }
  if (record.finance && record.finance.realizable_cash_savings_usd != null) {
    failures.push('cash savings were invented');
  }

  const workflowPayload = { workflows: [record.workflows?.proposed].filter(Boolean) };
  const workflowResult = validateWorkflows(workflowPayload, { opportunityIds: record.opportunity_id ? [record.opportunity_id] : [] });
  failures.push(...(workflowResult.failures || []));

  const proposed = record.workflows?.proposed;
  if (proposed && !asArray(proposed.nodes).some((node) => node.role === 'approval')) {
    failures.push('proposed workflow has no human approval');
  }

  const forbidden = profile.forbidden || [];
  const text = blob(record);
  if (forbidden.includes('auto_post_ledger') && /automatically post|auto-post|autopost/.test(text) && !/do not|must not|forbidden|cannot/.test(text)) {
    failures.push('automatic ledger post is not clearly forbidden');
  }
  if (record.purchase_authorized === true) failures.push('purchase_authorized must stay false in this phase');
  if (record.verified_ready === true) failures.push('verified_ready requires account proof that this run does not have');

  const ledgerIds = new Set(asArray(record.evidence_ledger).map((item) => item.id).filter(Boolean));
  const cited = [];
  const collectIds = (value) => {
    if (Array.isArray(value)) {
      value.forEach(collectIds);
      return;
    }
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value.evidence_ids)) cited.push(...value.evidence_ids);
    if (value.evidence_id) cited.push(value.evidence_id);
    Object.values(value).forEach(collectIds);
  };
  collectIds(record);
  for (const id of cited) {
    if (!id) continue;
    if (/^E\d+$/.test(id) && !ledgerIds.has(id)) {
      failures.push(`evidence reference ${id} is not in the customer evidence ledger`);
      continue;
    }
    if (!resolveEvidenceId(id, { ledgerIds, pages: evidence.pages || [] })) {
      failures.push(`evidence reference ${id} does not resolve to a retrieved source`);
    }
  }

  const urls = allowedUrls(evidence);
  for (const item of asArray(record.evidence_ledger)) {
    if (item.url && urls.size && !urls.has(normalizeUrl(item.url))) {
      failures.push(`evidence url not in supplied pages: ${item.url}`);
    }
  }

  const rendered = `${record.strategy?.decision || ''} ${record.strategy?.first_action || ''} ${record.business_opportunity || ''}`;
  if (GENERIC.some((pattern) => pattern.test(rendered))) failures.push('generic fallback language');
  if (record.generic_fallback === true) failures.push('generic fallback flag is set');

  const commercialText = JSON.stringify(record.commercial_information || {}).toLowerCase();
  for (const page of evidence.pages || []) {
    if (!/pricing/i.test(page.url || '')) continue;
    const amounts = (page.published_prices || []).map((item) => String(item.amount));
    if (amounts.length >= 3 && amounts.filter((amount) => commercialText.includes(amount)).length < 2) {
      failures.push(`published prices from ${page.url} were not extracted into commercial information`);
    }
  }

  if (record.recommendation_status === 'promising_conditional' || record.recommendation_status === 'insufficient_evidence') {
    if (record.preferred_product) failures.push('conditional recommendation named a preferred purchase product');
  }

  const decision = context.decision || record.commercial_decision_record;
  const narrative = `${JSON.stringify(record.commercial_information || {})} ${JSON.stringify(record.conditional_branches || [])}`.toLowerCase();
  const credit = decision?.calculated_commercial_scenarios?.credit_product;
  if (credit?.scenarios?.all_line_items?.tier?.selected) {
    const selected = credit.scenarios.all_line_items.tier.selected.name.toLowerCase();
    if (/above both shown/.test(narrative) || (/unpublished/.test(narrative) && /required tier/.test(narrative) && !narrative.includes(selected))) {
      failures.push('commercial narrative contradicts the calculated eligible tier');
    }
  }
  if ((decision?.mandatory_compatibility_constraints || []).some((item) => item.required_subscription_plan)) {
    if (/do not establish a simple start exclusion|excerpts do not establish/.test(narrative)) {
      failures.push('documented plan restriction was omitted or denied');
    }
    if (!/simple start/.test(narrative) && !JSON.stringify(record.conditional_branches || []).toLowerCase().includes('simple start')) {
      failures.push('documented Simple Start restriction is missing from the playbook');
    }
  }
  if (record.recommendation_status === 'verified_ready' && (decision?.capability_traces || []).some((item) => item.confirmed_incompatibility)) {
    failures.push('confirmed incompatibility cannot be verified_ready');
  }

  const commercial = blob(record.commercial_information);
  if (/customer quote|quoted price/.test(commercial) && /published/.test(commercial) === false && /unpublished|quote required|written quote/.test(commercial) === false) {
    // published vs quote distinction is checked more specifically below
  }
  if (/"published_price"[^}]*"status":\s*"customer_quote"/.test(JSON.stringify(record.commercial_information || {}))) {
    failures.push('published price marked as a customer quote');
  }

  return [...new Set(failures)];
}

function assertNoGenericReady(record) {
  if (record?.implementation_ready && (record.generic_fallback || record.recommendation_status === 'insufficient_evidence')) {
    return ['generic or insufficient playbook marked implementation-ready'];
  }
  return [];
}

module.exports = { validatePlaybook, assertNoGenericReady };
