'use strict';

const IMPACTS = Object.freeze([
  'product_eligibility',
  'pricing_applicability',
  'implementation_feasibility',
  'financial_estimates',
  'security_or_approval',
  'existing_subscription_entitlements',
  'workflow_volumes',
  'financial_assumptions',
  'implementation_complexity',
  'required_permissions',
  'security_restrictions',
]);

function textBlob(profile, opportunity, evidence) {
  return [
    profile.company_name,
    profile.industry,
    ...(profile.stack || []).map((item) => item.name),
    ...(profile.workflows || []).map((item) => item.statement),
    opportunity?.title,
    opportunity?.hypothesis,
    ...(evidence?.pages || []).map((page) => `${page.name || ''} ${page.excerpt || ''} ${page.question || ''}`),
    ...(evidence?.unresolved || []).map((item) => `${item.question || ''} ${item.reason || ''}`),
  ].join(' ').toLowerCase();
}

function add(questions, item) {
  if (questions.length >= 5) return;
  if (questions.some((existing) => existing.id === item.id)) return;
  if (!IMPACTS.includes(item.impact)) return;
  questions.push(item);
}

function clarificationFor(profile, opportunity, evidence = {}) {
  const blob = textBlob(profile, opportunity, evidence);
  const questions = [];
  const workflow = (profile.workflows || []).find((item) => item.id === opportunity?.id) || profile.workflows?.[0];

  if (/simple start|plan|subscription|edition|essentials|plus|advanced/.test(blob) && /quickbooks|xero|shopify|hubspot|intercom/.test(blob)) {
    add(questions, {
      id: 'account-plan',
      question: 'Which plan or edition is on the account that would run this pilot?',
      answer: null,
      impact: 'product_eligibility',
      why: 'Official pages can restrict a capability by plan. The profile does not state the plan.',
      owner: 'customer_account',
    });
  }

  if (/per client|client compan|multi-client|10 clients|unlimited clients|per seat|users/.test(blob) && profile.industry === 'accounting') {
    add(questions, {
      id: 'scope-count',
      question: 'How many client companies or seats would use this workflow in the pilot?',
      answer: null,
      impact: 'pricing_applicability',
      why: 'Published pricing can depend on client count, seats, or a minimum. The profile does not state that count.',
      owner: 'customer_account',
    });
  }

  if (workflow && /\band\b/.test(String(workflow.statement || '').toLowerCase())) {
    add(questions, {
      id: 'workload-split',
      question: `Of the stated hours for ${workflow.id}, how much belongs to this opportunity versus the other named work?`,
      answer: null,
      impact: 'financial_estimates',
      why: 'The labor pool covers more than one kind of work. Eligible workload changes the financial estimate.',
      owner: 'customer_measurement',
    });
  }

  if (opportunity?.id === 'supplier-bills' && /line item|line-item|credit/.test(blob)) {
    add(questions, {
      id: 'usage-detail',
      question: 'Does the pilot need line-item extraction or another usage detail that changes credits or document counts?',
      answer: null,
      impact: 'pricing_applicability',
      why: 'Some published credit models change when extra fields are extracted.',
      owner: 'customer_account',
    });
  }

  if (profile.budget_monthly_usd != null && profile.software_spend_monthly_usd == null) {
    add(questions, {
      id: 'current-spend',
      question: 'What is current monthly software spend?',
      answer: null,
      impact: 'financial_estimates',
      why: 'The stated budget is a ceiling for new software. Remaining budget is unknown without current spend.',
      owner: 'owner_authorization',
    });
  }

  if (profile.residency_required) {
    add(questions, {
      id: 'residency',
      question: `Can the candidate products keep data in ${profile.residency_required}?`,
      answer: null,
      impact: 'security_or_approval',
      why: 'The profile requires a residency rule. Account region and vendor hosting still need confirmation.',
      owner: 'customer_account',
    });
  }

  if (/auto-publish|automatic publish|auto publish/.test(blob)) {
    add(questions, {
      id: 'auto-publish-control',
      question: 'Can automatic publish or send stay off on the pilot account?',
      answer: null,
      impact: 'security_or_approval',
      why: 'Some products document an automatic publish or send setting. The customer account setting is unknown.',
      owner: 'customer_account',
    });
  }

  const branches = questions.map((item) => ({
    question_id: item.id,
    status: 'answer_unavailable',
    branch: `If ${item.question.replace(/\?$/, '')} is still unknown, keep the recommendation conditional and use the validation procedure in outstanding decisions.`,
  }));

  return {
    questions: questions.slice(0, 5),
    conditional_branches: branches,
    note: 'Questions are asked only when the answer could change eligibility, pricing, feasibility, finance, or approval. Synthetic profiles keep answers null.',
  };
}

module.exports = { clarificationFor, IMPACTS };
