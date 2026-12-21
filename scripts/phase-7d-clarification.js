'use strict';

const fs = require('fs');
const path = require('path');
const { harbor } = require('../services/assessmentEngine/fixtures');
const { clarificationForBlueprint, applyClarificationAnswers } = require('../services/blueprint/clarify');
const { composeBlueprint } = require('../services/blueprint/compose');

const root = path.join(__dirname, '..');
const outDir = path.join(root, 'docs/assessment/phase-7d/clarification');
fs.mkdirSync(outDir, { recursive: true });

const armAStarted = Date.now();
const stage = clarificationForBlueprint(harbor);
const armA = composeBlueprint({ profile: harbor });
const armALatency = Date.now() - armAStarted;

const frozenAnswers = [
  {
    id: 'product-eligibility',
    synthetic: true,
    answer: 'Synthetic test answer, not a verified account fact: the bookkeeper can open Bills and upload a file on the stated QuickBooks account.',
  },
  {
    id: 'account-plans',
    synthetic: true,
    answer: 'Synthetic test answer, not a verified account fact: QuickBooks Online Plus and Google Workspace Business Starter.',
  },
  {
    id: 'required-permissions',
    synthetic: true,
    answer: 'Synthetic test answer, not a verified account fact: the bookkeeper can create a bill and only the owner can post it.',
  },
  {
    id: 'security-restrictions',
    synthetic: true,
    answer: 'Synthetic test answer, not a verified account fact: automatic posting stays off for the first pilot.',
  },
  {
    id: 'current-spend',
    synthetic: true,
    answer: 'Synthetic test answer, not a verified account fact: current software spend is 90 USD per month.',
  },
];
fs.writeFileSync(path.join(outDir, 'ARM_B_FROZEN_ANSWERS.json'), JSON.stringify({
  benchmark: 'harbor-ledger',
  frozen_before_generation: true,
  synthetic: true,
  not_verified_customer_facts: true,
  answers: frozenAnswers,
}, null, 2));

const armBStarted = Date.now();
const answered = applyClarificationAnswers(stage, frozenAnswers);
const armBProfile = {
  ...harbor,
  software_spend_monthly_usd: 90,
  synthetic_clarification: true,
};
const armB = composeBlueprint({ profile: armBProfile });
armB.clarification = answered;
armB.business_assessment_and_readiness.unknowns = [
  'Synthetic clarification answers are test data, not verified customer facts.',
  'Recorded plans and permissions still require the dry run before any posting.',
];
const armBLatency = Date.now() - armBStarted;

function measure(label, record, clarification, latency) {
  const architecture = record.solution_architectures?.['supplier-bills'] || record.playbooks?.supplier_bills?.solution_architecture || {};
  const unanswered = (clarification.questions || []).filter((item) => item.status !== 'answered').length;
  return {
    arm: label,
    recommendation_specificity: architecture.preferred_target_technology ? 'preferred QuickBooks path retained' : 'no preferred target',
    product_eligibility: clarification.recommendation_mode || 'conditional',
    implementation_actionability: (architecture.immediate_pilot_actions || []).length,
    financial_completeness: record.customer_facts?.software_spend_monthly_usd == null
      ? 'current spend unknown'
      : `synthetic spend of ${record.customer_facts.software_spend_monthly_usd} USD/month recorded; capacity tables were not recalculated and are not cash`,
    remaining_unknowns: unanswered || (clarification.unresolved_ids || []).length,
    research_calls: 0,
    model_cost_usd: 0,
    latency_ms: latency,
    purchase_authorized: false,
    production_authorized: false,
  };
}

const comparison = {
  benchmark: 'Harbor Ledger',
  frozen_packet_unchanged: 'docs/assessment/phase-7c/harbor-ledger-blueprint',
  arm_a: measure('A', armA, stage, armALatency),
  arm_b: measure('B', armB, answered, armBLatency),
  customer_effort: {
    questions_asked: stage.questions.length,
    questions_answered_in_arm_b: frozenAnswers.length,
    effort: 'Five short account questions. Skip remains allowed.',
  },
  conclusion: 'Arm B records who can post, which plans are claimed, and a synthetic current spend. It removes those items from the unanswered list and keeps production and purchase unauthorized. It does not add a new researched capability, so the questions are worth asking before a pilot and are not a substitute for the missing vendor evidence on other benchmarks. The answers are synthetic test data.',
};

fs.writeFileSync(path.join(outDir, 'COMPARISON.json'), JSON.stringify(comparison, null, 2));
fs.writeFileSync(path.join(outDir, 'COMPARISON.md'), `# Adaptive clarification experiment

Benchmark: Harbor Ledger. The accepted Phase 7C packet was not overwritten.

Arm A uses the frozen profile. Arm B uses the same profile plus the answers in \`ARM_B_FROZEN_ANSWERS.json\`. Those answers were frozen before Arm B composition. They are synthetic test data, not verified customer facts.

| Measure | Arm A | Arm B |
| --- | --- | --- |
| Recommendation | ${comparison.arm_a.recommendation_specificity} | ${comparison.arm_b.recommendation_specificity} |
| Eligibility mode | ${comparison.arm_a.product_eligibility} | ${comparison.arm_b.product_eligibility} |
| Pilot actions | ${comparison.arm_a.implementation_actionability} | ${comparison.arm_b.implementation_actionability} |
| Finance | ${comparison.arm_a.financial_completeness} | ${comparison.arm_b.financial_completeness} |
| Remaining unanswered questions | ${comparison.arm_a.remaining_unknowns} | ${comparison.arm_b.remaining_unknowns} |
| Research calls | 0 | 0 |
| Model cost | $0 | $0 |
| Compose latency | ${comparison.arm_a.latency_ms} ms | ${comparison.arm_b.latency_ms} ms |

${comparison.conclusion}

Production authorized: no. Purchase authorized: no.
`);
console.log(JSON.stringify(comparison, null, 2));
