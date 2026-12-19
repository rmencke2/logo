'use strict';

const TECHNICAL = new Set(['none', 'ops', 'engineering']);

function cleanText(value, max) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function analyzeProfile(input) {
  const workflows = (Array.isArray(input.workflows) ? input.workflows : []).map((item) => ({
    id: cleanText(item.id, 80),
    function: cleanText(item.function, 40),
    statement: cleanText(item.statement, 400),
    people: numberOrNull(item.people),
    hours_per_week: numberOrNull(item.hours_per_week),
    hours_are_total: Boolean(item.hours_are_total),
    hourly_rate_usd: numberOrNull(item.hourly_rate_usd),
    volume: cleanText(item.volume, 120),
    human_gate: cleanText(item.human_gate, 80),
    overlap_group: cleanText(item.overlap_group, 80) || null,
  })).filter((item) => item.id);

  const stack = (Array.isArray(input.stack) ? input.stack : []).map((item) => ({
    name: cleanText(item.name, 80),
    slug: cleanText(item.slug, 80).toLowerCase() || null,
  })).filter((item) => item.name);

  const gaps = [];
  if (input.budget_monthly_usd == null) gaps.push('Monthly software budget was not stated.');
  if (input.software_spend_monthly_usd == null) gaps.push('Current software spend was not stated.');
  for (const workflow of workflows) {
    if (workflow.hours_per_week == null || workflow.hourly_rate_usd == null) {
      gaps.push(`Hours or rate are missing for ${workflow.id}.`);
    }
  }
  if (!stack.length) gaps.push('No existing software was named.');
  if (input.residency_required && !input.region) gaps.push('A residency rule was set without a region.');

  const facts = [];
  if (input.people != null) facts.push(`${input.people} people`);
  if (input.industry) facts.push(cleanText(input.industry, 80));
  if (input.region) facts.push(cleanText(input.region, 40));
  for (const workflow of workflows) {
    if (workflow.statement) facts.push(workflow.statement);
  }

  const questions = [];
  if (input.software_spend_monthly_usd == null) {
    questions.push('What do you pay per month for the software named here?');
  }
  for (const workflow of workflows) {
    if (workflow.hourly_rate_usd == null) questions.push(`What hourly rate should be used for ${workflow.id}?`);
  }
  if (input.residency_required) {
    questions.push('Which admin screen shows where this vendor stores the workspace? A customer answer does not verify the vendor.');
  }
  if (!workflows.some((item) => item.id === 'document-filing') && stack.some((item) => item.slug === 'google-drive')) {
    questions.push('How many hours a week go to finding source documents, and at what rate?');
  }
  if (input.technical === 'engineering' && input.engineering_rate_usd == null) {
    questions.push('What hourly rate and how many hours should be used for engineering setup? Both are required before a setup cost is calculated.');
  }

  return {
    schema_version: 1,
    id: cleanText(input.id, 80) || 'profile',
    synthetic: input.synthetic !== false,
    held_out: Boolean(input.held_out),
    company_name: cleanText(input.company_name, 120) || 'This company',
    industry: cleanText(input.industry, 80).toLowerCase(),
    business_model: cleanText(input.business_model, 240),
    people: numberOrNull(input.people),
    region: cleanText(input.region, 40).toUpperCase() || null,
    residency_required: cleanText(input.residency_required, 40).toUpperCase() || null,
    technical: TECHNICAL.has(input.technical) ? input.technical : null,
    budget_monthly_usd: numberOrNull(input.budget_monthly_usd),
    software_spend_monthly_usd: numberOrNull(input.software_spend_monthly_usd),
    horizon_days: numberOrNull(input.horizon_days),
    engineering_rate_usd: numberOrNull(input.engineering_rate_usd),
    engineering_setup_hours: numberOrNull(input.engineering_setup_hours),
    stack,
    workflows,
    forbidden: (Array.isArray(input.forbidden) ? input.forbidden : []).map((item) => cleanText(item, 40)).filter(Boolean),
    goals: (Array.isArray(input.goals) ? input.goals : []).map((item) => cleanText(item, 240)).filter(Boolean),
    customer_claims: input.customer_region_note
      ? [{ field: 'processing_region', value: cleanText(input.customer_region_note, 40), verifies_vendor: false }]
      : [],
    facts,
    assumptions: [
      'Savings shares of 25, 40, and 55 percent are planning assumptions, not measurements.',
    ],
    gaps,
    questions: questions.slice(0, 6),
  };
}

function applyAnswers(profile, answers = {}) {
  const next = {
    ...profile,
    workflows: profile.workflows.map((item) => ({ ...item })),
    stack: profile.stack.map((item) => ({ ...item })),
    forbidden: [...profile.forbidden],
    goals: [...profile.goals],
  };
  if (Array.isArray(answers.workflows)) {
    for (const patch of answers.workflows) {
      const existing = next.workflows.find((item) => item.id === patch.id);
      if (existing) Object.assign(existing, patch);
      else next.workflows.push(patch);
    }
  }
  for (const key of ['budget_monthly_usd', 'software_spend_monthly_usd', 'engineering_rate_usd', 'engineering_setup_hours', 'region']) {
    if (answers[key] != null) next[key] = answers[key];
  }
  if (answers.shopify_processing_region) next.customer_region_note = String(answers.shopify_processing_region);
  if (Array.isArray(profile.customer_claims) && profile.customer_claims.length && !next.customer_region_note) {
    next.customer_region_note = profile.customer_claims[0].value;
  }
  return analyzeProfile(next);
}

function numberOrNull(value) {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

module.exports = { analyzeProfile, applyAnswers };
