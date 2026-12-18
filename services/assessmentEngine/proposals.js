'use strict';

const { TAXONOMY } = require('./catalog');

function normalize(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function profileBlob(profile) {
  const workflows = profile?.workflows || [];
  const stack = profile?.stack || [];
  return [
    profile?.company_name,
    profile?.industry,
    profile?.business_model,
    profile?.region,
    profile?.technical,
    profile?.people,
    profile?.budget_monthly_usd,
    profile?.horizon_days,
    ...(profile?.goals || []),
    ...(profile?.forbidden || []),
    ...stack.flatMap((item) => [item.name, item.slug]),
    ...workflows.flatMap((item) => [
      item.id, item.statement, item.volume, item.human_gate, item.people,
      item.hours_per_week, item.hourly_rate_usd,
    ]),
  ].filter((item) => item != null && item !== '').join('\n').toLowerCase();
}

function slugify(value) {
  const slug = normalize(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
  return slug || 'opportunity';
}

function numberIsKnown(token, blob) {
  const digits = token.replace(/[$,]/g, '');
  return blob.includes(token.toLowerCase()) || blob.includes(digits);
}

function factIsGrounded(fact, profile, blob) {
  const text = normalize(fact).toLowerCase();
  if (text.length >= 12 && blob.includes(text)) return true;
  const sources = [
    profile?.business_model,
    ...(profile?.goals || []),
    ...(profile?.workflows || []).map((item) => item.statement),
    ...(profile?.stack || []).map((item) => item.name),
  ].map((item) => normalize(item).toLowerCase()).filter((item) => item.length >= 12);
  return sources.some((source) => {
    if (text.includes(source)) return true;
    const words = source.split(' ').filter(Boolean);
    for (let index = 0; index <= words.length - 4; index += 1) {
      if (text.includes(words.slice(index, index + 4).join(' '))) return true;
    }
    return false;
  });
}

function violatesConstraint(text, profile) {
  const forbidden = profile?.forbidden || [];
  const body = normalize(text).toLowerCase();
  if (forbidden.includes('auto_post_ledger') && /auto(?:matically)? post|posts? (?:the )?ledger|no human/.test(body) && !/person|bookkeeper|approv/.test(body)) {
    return 'The proposal removes the required human ledger approval.';
  }
  if (forbidden.includes('auto_send') && /auto(?:matically)? send/.test(body) && !/person|approv/.test(body)) {
    return 'The proposal sends customer messages without the required approval.';
  }
  if (forbidden.includes('auto_refund') && /auto(?:matically)? refund/.test(body)) {
    return 'The proposal issues refunds automatically.';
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

function validateProposals(raw, profile, opportunities) {
  const blob = profileBlob(profile);
  const taxonomy = TAXONOMY.opportunities || [];
  const existing = [...(opportunities || []), ...taxonomy.map((item) => ({ id: item.id, title: item.title }))];
  const accepted = [];
  const rejected = [];
  const seen = new Set(existing.map((item) => item.id));

  for (const item of Array.isArray(raw) ? raw : []) {
    const title = normalize(item?.title || item?.proposal).slice(0, 140);
    const facts = (Array.isArray(item?.profile_facts) ? item.profile_facts : [])
      .map((fact) => normalize(fact))
      .filter(Boolean)
      .slice(0, 6);
    const problem = normalize(item?.problem || item?.hypothesis).slice(0, 500);
    const reasons = [];
    if (!title) reasons.push('A title is required.');
    if (!facts.length) reasons.push('At least one copied customer fact is required.');
    const missingFacts = facts.filter((fact) => !factIsGrounded(fact, profile, blob));
    if (missingFacts.length) reasons.push('A supporting fact is not present in the customer profile.');
    const quantified = `${problem} ${item?.benefit || ''}`;
    for (const token of quantified.match(/\$\d[\d,]*(?:\.\d+)?|\d+(?:\.\d+)?\s+hours?/gi) || []) {
      if (!numberIsKnown(token, blob)) {
        reasons.push(`A number in the proposal is not in the customer profile (${token}).`);
        break;
      }
    }
    const constraint = violatesConstraint(`${problem} ${item?.workflow || ''}`, profile);
    if (constraint) reasons.push(constraint);
    const duplicate = title ? duplicateOf({ title }, existing) : null;
    if (reasons.length) {
      rejected.push({
        title: title || null,
        reasons: [...new Set(reasons)],
        problem: problem || null,
      });
      continue;
    }
    if (duplicate) {
      accepted.push({
        id: duplicate.id,
        title: duplicate.title || title,
        classification: 'confirmed',
        duplicate_of: duplicate.id,
        profile_facts: facts,
        problem,
        proposal: normalize(item?.workflow || item?.proposal).slice(0, 400),
        benefit: normalize(item?.benefit).slice(0, 240) || null,
        capabilities: Array.isArray(item?.capabilities) ? item.capabilities.map((value) => normalize(value)).filter(Boolean).slice(0, 6) : [],
        constraints: Array.isArray(item?.constraints) ? item.constraints.map((value) => normalize(value)).filter(Boolean).slice(0, 6) : [],
        confidence: normalize(item?.confidence).slice(0, 40) || 'stated',
        validation_questions: Array.isArray(item?.validation_questions) ? item.validation_questions.map((value) => normalize(value)).slice(0, 4) : [],
        status: 'merged',
        quantified: false,
      });
      continue;
    }
    let id = `proposed-${slugify(title)}`;
    while (seen.has(id)) id = `${id}-2`;
    seen.add(id);
    const classification = item?.classification === 'strategic' ? 'strategic' : 'discovered';
    accepted.push({
      id,
      title,
      classification,
      duplicate_of: null,
      profile_facts: facts,
      problem,
      proposal: normalize(item?.workflow || item?.proposal).slice(0, 400),
      benefit: normalize(item?.benefit).slice(0, 240) || null,
      capabilities: Array.isArray(item?.capabilities) ? item.capabilities.map((value) => normalize(value)).filter(Boolean).slice(0, 6) : [],
      constraints: Array.isArray(item?.constraints) ? item.constraints.map((value) => normalize(value)).filter(Boolean).slice(0, 6) : [],
      confidence: normalize(item?.confidence).slice(0, 40) || 'hypothesis',
      validation_questions: Array.isArray(item?.validation_questions) ? item.validation_questions.map((value) => normalize(value)).slice(0, 4) : [],
      status: 'accepted',
      quantified: false,
    });
  }

  return { accepted, rejected };
}

module.exports = { validateProposals, profileBlob };
