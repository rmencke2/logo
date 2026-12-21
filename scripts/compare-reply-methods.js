'use strict';

// Compares the three reply methods on the same synthetic cases. Only what can be run without people or a model is run.
const fs = require('fs');
const path = require('path');
const { plan } = require('./draft-model-experiment');
const { CASES, build, replayClock } = require('./packet-cycle');
const { loadCohort, loadStatusSystems } = require('../services/intelligence/aiCohort');
const { templateReply, caseEconomics, breakEven, SAMPLE_CONTEXT } = require('../services/playbook/approvedFieldsDraft');
const { evaluateDraft, summarize } = require('../services/playbook/draftEvaluation');

const OUT = path.join(__dirname, '../docs/assessment/phase-7i/packets/method-comparison.json');

function compare() {
  const cohort = loadCohort();
  const systems = loadStatusSystems();
  return plan().map((group, index) => {
    const { profile, opportunityId } = CASES[index];
    const { record, qualification } = build(CASES[index], { cohort, systems, now: replayClock(cohort) });
    const workflow = profile.workflows.find((item) => item.id === opportunityId);
    const results = [...group.cases, ...group.stopped_at_lookup].map((testCase) => evaluateDraft({ system: group.system, testCase, output: templateReply(group.system, testCase, SAMPLE_CONTEXT), forbidden: group.forbidden, context: SAMPLE_CONTEXT }));
    const supported = qualification.options.find((item) => item.id === qualification.preferred_id);
    return {
      customer: profile.id,
      matched_cases: results.length,
      methods: {
        current_handling: { status: 'NOT RUN', reason: 'It needs people and past messages.' },
        saved_replies: { status: 'NOT RUN', reason: 'Handling time and errors need people.', content_consistency: 'PASS', basis: 'The reply table and the expected answers use the same approved rules, so this shows only that they agree. It is not evidence of performance.', content: summarize(results), software_cost_usd: 0 },
        assistant_with_review: { status: 'BLOCKED', reason: 'No model access or spend was authorized.' },
      },
      economics: {
        ...caseEconomics(workflow),
        theoretical_monthly_capacity_usd: record.combined_finance.planning_scenarios.find((row) => row.id === 'base').monthly_capacity_usd,
        theoretical_monthly_capacity_at_half_usd: record.combined_finance.planning_scenarios.find((row) => row.id === 'base').monthly_capacity_at_half_usd,
        measured_monthly_capacity_usd: null,
        gain_over_saved_replies_usd: null,
        cash_savings_usd: null,
        supported_option: supported ? { id: supported.id, monthly_list_price_usd: supported.cost.monthly, minutes_to_repay: [1, 0.5].map((share) => breakEven(supported.cost.monthly, workflow, share)) } : null,
      },
      eligible_share: null,
      finding: 'This compares reply content only. Discovery does not start with any of these methods. Every approved status maps to one fixed sentence. A saved reply already returns it, so an assistant has nothing to add to the content of an English reply. Any gain must come from translation, adaptation, or time, and none of these was measured.',
    };
  });
}

if (require.main === module) {
  const results = compare();
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
  for (const row of results) console.log(`${row.customer}: reply table agrees with the rules on ${row.methods.saved_replies.content.passed} of ${row.matched_cases} cases. Times NOT RUN. Assistant BLOCKED.`);
}

module.exports = { compare };
