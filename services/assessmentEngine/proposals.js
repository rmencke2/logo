'use strict';

const { TAXONOMY } = require('./catalog');
const { weeklyLabor } = require('./finance');

const CATEGORIES = ['CUSTOMER_FACT', 'DERIVED_FACT', 'DISCOVERED_HYPOTHESIS', 'EXTERNAL_FACT'];
const WEEKLY_FORMULA = 'people * hours_per_week * hourly_rate_usd';

function normalize(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function slugify(value) {
  const slug = normalize(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
  return slug || 'opportunity';
}

function fieldIndex(profile) {
  const fields = new Map();
  const put = (id, value) => {
    if (value == null || value === '') return;
    fields.set(id, value);
  };
  put('company_name', profile?.company_name);
  put('industry', profile?.industry);
  put('business_model', profile?.business_model);
  put('people', profile?.people);
  put('region', profile?.region);
  put('technical', profile?.technical);
  put('budget_monthly_usd', profile?.budget_monthly_usd);
  put('horizon_days', profile?.horizon_days);
  (profile?.goals || []).forEach((goal, index) => put(`goals.${index}`, goal));
  (profile?.forbidden || []).forEach((item, index) => put(`forbidden.${index}`, item));
  (profile?.stack || []).forEach((item, index) => {
    put(`stack.${index}.name`, item.name);
    put(`stack.${index}.slug`, item.slug);
    if (item.slug) put(`stack.${item.slug}.name`, item.name);
  });
  (profile?.workflows || []).forEach((item) => {
    const id = item.id || 'workflow';
    put(`workflows.${id}.statement`, item.statement);
    put(`workflows.${id}.volume`, item.volume);
    put(`workflows.${id}.human_gate`, item.human_gate);
    put(`workflows.${id}.people`, item.people);
    put(`workflows.${id}.hours_per_week`, item.hours_per_week);
    put(`workflows.${id}.hourly_rate_usd`, item.hourly_rate_usd);
  });
  return fields;
}

function tokens(value) {
  return normalize(value).toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3);
}

function dollarAmounts(text) {
  return String(text || '').match(/\$\d[\d,]*(?:\.\d+)?/g) || [];
}

function amountKnown(token, fields, derived) {
  const digits = token.replace(/[$,]/g, '');
  for (const value of fields.values()) {
    if (String(value).replace(/[$,]/g, '') === digits) return true;
  }
  return derived.some((value) => String(value) === digits);
}

function violatesConstraint(text, profile) {
  const forbidden = profile?.forbidden || [];
  const body = normalize(text).toLowerCase();
  if (forbidden.includes('auto_post_ledger') && /auto(?:matically)? post|posts? (?:the )?ledger|no human/.test(body) && !/person|bookkeeper|approv/.test(body)) {
    return 'The implementation removes the required human ledger approval.';
  }
  if (forbidden.includes('auto_send') && /auto(?:matically)? send/.test(body) && !/person|approv/.test(body)) {
    return 'The implementation sends customer messages without the required approval.';
  }
  if (forbidden.includes('auto_refund') && /auto(?:matically)? refund/.test(body)) {
    return 'The implementation issues refunds automatically.';
  }
  return null;
}

function duplicateOf(proposal, existing) {
  const title = normalize(proposal.title).toLowerCase();
  const words = title.split(/[^a-z0-9]+/).filter((word) => word.length > 3);
  if (!words.length) return null;
  let best = null;
  let bestScore = 0;
  for (const item of existing) {
    const hay = `${item.id} ${item.title}`.toLowerCase();
    const hits = words.filter((word) => hay.includes(word)).length;
    const score = hits / words.length;
    if (score > bestScore) {
      best = item;
      bestScore = score;
    }
  }
  return bestScore >= 0.6 ? best : null;
}

function claimsFrom(item, fields) {
  const claims = Array.isArray(item?.claims) ? item.claims.map((claim) => ({ ...claim })) : [];
  for (const fact of Array.isArray(item?.profile_facts) ? item.profile_facts : []) {
    const text = normalize(fact);
    if (!text) continue;
    let field = null;
    for (const [id, value] of fields) {
      if (normalize(value) === text) {
        field = id;
        break;
      }
    }
    claims.push({
      category: 'CUSTOMER_FACT',
      field,
      value: field ? fields.get(field) : text,
      unmatched: !field,
    });
  }
  if (!claims.length && (item?.relevance || item?.objective)) {
    claims.push({ category: 'DISCOVERED_HYPOTHESIS' });
  }
  return claims;
}

function checkCustomerFact(claim, fields) {
  if (claim.unmatched || !claim.field || !fields.has(claim.field)) {
    return { ok: false, reason: 'A customer fact does not reference a profile field.' };
  }
  const stored = fields.get(claim.field);
  if (claim.value != null && normalize(claim.value) !== normalize(stored)) {
    return { ok: false, reason: `Customer fact ${claim.field} does not match the profile.` };
  }
  return {
    ok: true,
    category: 'CUSTOMER_FACT',
    provenance: { field: claim.field, value: stored },
  };
}

function checkDerivedFact(claim, profile) {
  const workflow = (profile?.workflows || []).find((item) => item.id === claim.workflow_id);
  if (!workflow) return { ok: false, reason: 'A derived fact does not name a workflow with inputs.' };
  if (normalize(claim.formula) !== WEEKLY_FORMULA) {
    return { ok: false, reason: 'The formula is not a supported deterministic calculation.' };
  }
  const result = weeklyLabor(workflow);
  if (result == null) {
    return { ok: false, code: 'insufficient_inputs', reason: 'The weekly labor inputs are incomplete, so the figure stays uncalculated.' };
  }
  if (Number(claim.result) !== result) {
    return { ok: false, reason: `Derived result ${claim.result} does not match the calculated ${result}.` };
  }
  return {
    ok: true,
    category: 'DERIVED_FACT',
    result,
    provenance: {
      formula: WEEKLY_FORMULA,
      inputs: {
        people: workflow.people,
        hours_per_week: workflow.hours_per_week,
        hourly_rate_usd: workflow.hourly_rate_usd,
      },
      workflow_id: workflow.id,
      result,
    },
  };
}

function checkHypothesis(item, fields) {
  const cited = Array.isArray(item?.relevance?.fields) ? item.relevance.fields : [];
  const reason = normalize(item?.relevance?.reason);
  if (!cited.length) return { ok: false, reason: 'No profile fields were cited for relevance.' };
  const resolved = cited.filter((id) => fields.has(id));
  if (!resolved.length) return { ok: false, reason: 'Cited profile fields do not exist on this company.' };
  if (reason.length < 24) return { ok: false, reason: 'The relevance reason is missing.' };
  const hay = reason.toLowerCase();
  const connected = resolved.some((id) => tokens(fields.get(id)).some((word) => hay.includes(word)));
  if (!connected) return { ok: false, reason: 'The relevance reason does not use the cited company context.' };
  const gaps = [];
  if (!normalize(item.objective)) gaps.push('Business objective is missing.');
  if (!normalize(item.proposal || item.workflow)) gaps.push('Proposed opportunity is missing.');
  if (!Array.isArray(item.assumptions) || !item.assumptions.length) gaps.push('Assumptions are missing.');
  if (!normalize(item.confidence)) gaps.push('Confidence is missing.');
  if (!Array.isArray(item.validation_questions) || !item.validation_questions.length) gaps.push('Validation questions are missing.');
  if (!normalize(item.approach || item.workflow)) gaps.push('Implementation approach is missing.');
  if (!Array.isArray(item.constraints) || !item.constraints.length) gaps.push('Constraints are missing.');
  if (gaps.length) return { ok: false, reason: gaps.join(' ') };
  return {
    ok: true,
    category: 'DISCOVERED_HYPOTHESIS',
    provenance: { fields: resolved, reason },
  };
}

function checkExternal(claim, evidence) {
  const record = (evidence || []).find((item) => item.id === claim.evidence_id);
  if (!record) return { ok: false, reason: 'An external fact has no evidence record.' };
  if (!record.url || record.evidence_status !== 'fetched_page') {
    return { ok: false, reason: 'An external fact is not backed by a fetched page.' };
  }
  return {
    ok: true,
    category: 'EXTERNAL_FACT',
    provenance: { evidence_id: record.id, url: record.url },
  };
}

function hypothesisShape(item) {
  return Boolean(item?.relevance || item?.objective || (item?.claims || []).some((claim) => claim.category === 'DISCOVERED_HYPOTHESIS'));
}

function listText(value, limit) {
  return (Array.isArray(value) ? value : []).map((entry) => normalize(entry)).filter(Boolean).slice(0, limit);
}

function evaluateOpportunityPipeline(raw, profile, opportunities, options = {}) {
  const fields = fieldIndex(profile);
  const taxonomy = TAXONOMY.opportunities || [];
  const existing = [...(opportunities || []), ...taxonomy.map((item) => ({ id: item.id, title: item.title }))];
  const seen = new Set(existing.map((item) => item.id));
  const evidence = options.evidence || [];
  const accepted = [];
  const rejected = [];
  const stages = {
    candidates: [],
    relevance: [],
    duplicates: [],
    feasibility: [],
    priority: [],
    classification: [],
  };

  for (const item of Array.isArray(raw) ? raw : []) {
    const title = normalize(item?.title || item?.proposal).slice(0, 140);
    const objective = normalize(item?.objective).slice(0, 240);
    const proposal = normalize(item?.proposal || item?.workflow).slice(0, 400);
    const approach = normalize(item?.approach || item?.workflow).slice(0, 400);
    stages.candidates.push({ title: title || null });
    const reasons = [];
    if (!title) reasons.push('A title is required.');

    const claims = claimsFrom(item, fields);
    const checked = [];
    let hasCustomerFact = false;
    let hasHypothesis = false;
    let derivedResult = null;
    let derivedBlocked = false;
    for (const claim of claims) {
      if (!CATEGORIES.includes(claim.category)) {
        reasons.push('A claim uses an unknown information category.');
        continue;
      }
      let result;
      if (claim.category === 'CUSTOMER_FACT') result = checkCustomerFact(claim, fields);
      else if (claim.category === 'DERIVED_FACT') result = checkDerivedFact(claim, profile);
      else if (claim.category === 'DISCOVERED_HYPOTHESIS') result = checkHypothesis(item, fields);
      else result = checkExternal(claim, evidence);
      if (!result.ok) {
        if (result.code === 'insufficient_inputs') derivedBlocked = true;
        else reasons.push(result.reason);
      } else {
        checked.push(result);
        if (result.category === 'CUSTOMER_FACT') hasCustomerFact = true;
        if (result.category === 'DISCOVERED_HYPOTHESIS') hasHypothesis = true;
        if (result.category === 'DERIVED_FACT') derivedResult = result.result;
      }
    }

    const prose = [title, objective, proposal, approach, item?.benefit, item?.problem].filter(Boolean).join(' ');
    for (const token of dollarAmounts(prose)) {
      if (!amountKnown(token, fields, derivedResult == null ? [] : [derivedResult])) {
        reasons.push(`A customer-specific amount is not in the profile or a derived calculation (${token}).`);
        break;
      }
    }

    const grounded = hasCustomerFact || hasHypothesis || derivedResult != null;
    if (!claims.length) reasons.push('The proposal has no provenance.');
    else if (!grounded && reasons.length === 0) reasons.push('The proposal has no accepted claim.');

    if (hypothesisShape(item) && !hasCustomerFact && !hasHypothesis && !reasons.some((reason) => /relevance|Assumptions|Confidence|Validation|approach|Constraints|objective|Proposed/i.test(reason))) {
      const hypothesis = checkHypothesis(item, fields);
      if (!hypothesis.ok) reasons.push(hypothesis.reason);
    }

    const relevanceRecord = {
      title: title || null,
      accepted: grounded && !reasons.some((reason) => /relevance|profile field|does not match|customer fact|provenance|amount/i.test(reason)),
      reasons: reasons.filter((reason) => /relevance|profile field|does not match|customer fact|provenance|amount/i.test(reason)),
    };
    stages.relevance.push(relevanceRecord);

    if (reasons.length) {
      rejected.push({ title: title || null, reasons: [...new Set(reasons)], problem: normalize(item?.problem).slice(0, 500) || null });
      stages.classification.push({ title: title || null, classification: null, status: 'rejected' });
      continue;
    }

    const duplicate = title ? duplicateOf({ title }, existing) : null;
    const constraint = violatesConstraint(`${proposal} ${approach}`, profile);
    let classification = 'discovered';
    if (item?.classification === 'deferred') classification = 'deferred';
    else if (constraint) classification = 'conditional';
    else if (item?.classification === 'discovered' || item?.classification === 'strategic') classification = 'discovered';
    else if (hasCustomerFact || derivedResult != null) classification = 'confirmed';
    else if (hasHypothesis) classification = 'discovered';

    const financeStatus = derivedResult != null
      ? 'calculated'
      : (item?.planning_assumption === true ? 'assumption_labeled' : 'insufficient_inputs');
    const quantified = derivedResult != null || item?.planning_assumption === true;

    stages.duplicates.push({ title, duplicate_of: duplicate ? duplicate.id : null });
    stages.feasibility.push({
      title,
      implementation_status: constraint ? 'blocked' : 'unresearched',
      vendor_required: false,
      reason: constraint,
    });
    stages.priority.push({
      title,
      priority: constraint || classification === 'deferred' ? 'later' : 'candidate',
    });
    stages.classification.push({ title, classification, status: duplicate ? 'merged' : 'accepted' });

    const record = {
      id: duplicate ? duplicate.id : null,
      title: duplicate?.title || title,
      objective: objective || null,
      proposal,
      approach,
      relevance: item?.relevance || null,
      context: listText(item?.context, 6),
      assumptions: listText(item?.assumptions, 6),
      confidence: normalize(item?.confidence).slice(0, 40) || (hasHypothesis ? 'hypothesis' : 'stated'),
      validation_questions: listText(item?.validation_questions, 4),
      constraints: listText(item?.constraints, 6),
      claims: checked,
      classification,
      implementation_status: constraint ? 'blocked' : 'unresearched',
      implementation_block: constraint,
      vendor_required: false,
      duplicate_of: duplicate ? duplicate.id : null,
      profile_facts: checked.filter((claim) => claim.category === 'CUSTOMER_FACT').map((claim) => normalize(claim.provenance.value)),
      problem: normalize(item?.problem || item?.relevance?.reason).slice(0, 500),
      benefit: quantified ? normalize(item?.benefit).slice(0, 240) || null : null,
      capabilities: listText(item?.capabilities, 6),
      status: duplicate ? 'merged' : 'accepted',
      quantified,
      finance_status: financeStatus,
      derived_result: derivedResult,
      fact_basis: hasHypothesis && !hasCustomerFact ? 'DISCOVERED_HYPOTHESIS' : (derivedResult != null && !hasCustomerFact ? 'DERIVED_FACT' : 'CUSTOMER_FACT'),
    };
    if (derivedBlocked) record.finance_status = 'insufficient_inputs';

    if (!duplicate) {
      let id = `proposed-${slugify(title)}`;
      while (seen.has(id)) id = `${id}-2`;
      seen.add(id);
      record.id = id;
    }
    accepted.push(record);
  }

  return { accepted, rejected, stages };
}

function validateProposals(raw, profile, opportunities, options) {
  return evaluateOpportunityPipeline(raw, profile, opportunities, options);
}

module.exports = {
  validateProposals,
  evaluateOpportunityPipeline,
  fieldIndex,
  CATEGORIES,
};
