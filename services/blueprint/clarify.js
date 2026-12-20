'use strict';

const IMPACTS = Object.freeze([
  'product_eligibility',
  'existing_subscription_entitlements',
  'workflow_volumes',
  'financial_assumptions',
  'implementation_complexity',
  'required_permissions',
  'security_restrictions',
]);

const IMPACT_RANK = Object.freeze({
  product_eligibility: 70,
  existing_subscription_entitlements: 65,
  required_permissions: 60,
  security_restrictions: 55,
  workflow_volumes: 50,
  financial_assumptions: 45,
  implementation_complexity: 40,
});

function add(questions, item) {
  if (questions.some((existing) => existing.id === item.id)) return;
  if (!IMPACTS.includes(item.impact)) return;
  questions.push({
    ...item,
    answer: null,
    skipped: false,
    status: 'unanswered',
  });
}

function stackNames(profile) {
  return (profile.stack || []).map((item) => item.name).filter(Boolean);
}

function clarificationForBlueprint(profile, options = {}) {
  const questions = [];
  const names = stackNames(profile);
  const workflows = profile.workflows || [];

  if (names.length && profile.software_spend_monthly_usd == null) {
    add(questions, {
      id: 'current-spend',
      question: `What is current monthly software spend for ${names.join(', ')}?`,
      impact: 'financial_assumptions',
      why: 'The stated budget is a ceiling for new software. Remaining budget stays unknown without current spend.',
      owner: 'owner_authorization',
    });
  }

  if (names.length) {
    add(questions, {
      id: 'account-plans',
      question: `Which plan or edition is on each of these accounts: ${names.join(', ')}?`,
      impact: 'existing_subscription_entitlements',
      why: 'Official pages can restrict a capability by plan. The profile does not state the current plans.',
      owner: 'customer_account',
    });
  }

  for (const workflow of workflows) {
    if (!workflow.volume) {
      add(questions, {
        id: `volume-${workflow.id}`,
        question: `What is the current volume for this work: ${workflow.statement || workflow.id}?`,
        impact: 'workflow_volumes',
        why: 'Hours and rate are stated. Volume changes pilot sizing and commercial applicability.',
        owner: 'customer_measurement',
      });
    }
    if (/\band\b/i.test(workflow.statement || '')) {
      add(questions, {
        id: `workload-split-${workflow.id}`,
        question: `Of the stated hours for this work, how much belongs to the confirmed opportunity versus the other named work: ${workflow.statement || workflow.id}?`,
        impact: 'financial_assumptions',
        why: 'The labor pool covers more than one kind of work. Eligible workload changes the financial estimate.',
        owner: 'customer_measurement',
      });
    }
  }

  add(questions, {
    id: 'required-permissions',
    question: 'Which people can perform the consequential action on the current accounts, and which permissions are missing?',
    impact: 'required_permissions',
    why: 'A documented path is not proof that this account can keep a human gate.',
    owner: 'customer_account',
  });

  if ((profile.forbidden || []).length || profile.residency_required) {
    add(questions, {
      id: 'security-restrictions',
      question: profile.residency_required
        ? `Can the candidate products keep data in ${profile.residency_required}, and can the forbidden actions stay off?`
        : 'Can the forbidden actions stay off on the accounts that would run the first pilot?',
      impact: 'security_restrictions',
      why: 'Documented restrictions and customer prohibitions can block an otherwise capable product.',
      owner: 'customer_account',
    });
  }

  if (profile.technical === 'none') {
    add(questions, {
      id: 'implementation-complexity',
      question: 'Who will run the first dry run if the team has no engineer?',
      impact: 'implementation_complexity',
      why: 'A developer install is not eligible when the profile has no engineer.',
      owner: 'owner_authorization',
    });
  }

  if (options.eligibilityUnknown !== false) {
    add(questions, {
      id: 'product-eligibility',
      question: 'Do the current accounts include the documented features required by the preferred conditional path?',
      impact: 'product_eligibility',
      why: 'A retrieved official page is not customer-account proof.',
      owner: 'customer_account',
    });
  }

  const ranked = questions
    .slice()
    .sort((a, b) => (IMPACT_RANK[b.impact] || 0) - (IMPACT_RANK[a.impact] || 0) || a.id.localeCompare(b.id))
    .slice(0, 5);

  return {
    schema_version: 'clarification-1',
    company_name: profile.company_name,
    max_questions: 5,
    min_questions: 3,
    skip_allowed: true,
    invent_answers: false,
    questions: ranked,
    note: 'Ask only unanswered questions with the greatest expected effect on recommendation quality. Users may skip. Skipped or unanswered facts stay unknown. Conditional pathways remain available.',
  };
}

function applyClarificationAnswers(stage, responses = []) {
  const byId = new Map((responses || []).map((item) => [item.id, item]));
  const questions = (stage.questions || []).map((question) => {
    const response = byId.get(question.id);
    if (!response) {
      return { ...question, answer: null, skipped: false, status: 'unanswered' };
    }
    if (response.skipped === true) {
      return { ...question, answer: null, skipped: true, status: 'skipped' };
    }
    if (response.answer == null || String(response.answer).trim() === '') {
      return { ...question, answer: null, skipped: false, status: 'unanswered' };
    }
    return {
      ...question,
      answer: String(response.answer).trim(),
      skipped: false,
      status: 'answered',
    };
  });
  const unresolved = questions.filter((item) => item.status !== 'answered');
  return {
    ...stage,
    questions,
    unresolved_ids: unresolved.map((item) => item.id),
    recommendation_mode: unresolved.length ? 'conditional' : 'account_facts_recorded',
    production_authorized: false,
    purchase_authorized: false,
    note: unresolved.length
      ? 'One or more clarification questions remain unanswered or skipped. Keep the recommendation conditional. Do not invent the missing answers.'
      : 'Customer answers were recorded. Documentation is still not account proof until the stated checks are run. Production and purchase stay unauthorized.',
  };
}

module.exports = {
  IMPACTS,
  clarificationForBlueprint,
  applyClarificationAnswers,
};
