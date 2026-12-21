'use strict';

// The cost table for a live run. It calls nothing. The rates are the list prices saved in this repository. Nobody has verified them.
const fs = require('fs');
const path = require('path');
const { CARDS } = require('../services/assessmentEngine/pricing');
const { proposeByRule } = require('../services/advisor/rules');
const { policyStop } = require('../services/advisor/policy');
const { buildRequest, requestBody } = require('../services/advisor/hybrid');
const { describeSet, loadSet } = require('../services/advisor/inputs');
const { createBound, planFits } = require('../services/advisor/authorization');

const root = path.join(__dirname, '..');
const EXPOSED = ['docs/assessment/phase-7i/development/cases.json', 'docs/assessment/phase-7i/author-probe/cases.json'];
const EXPECTED_OUTPUT_TOKENS = 2500;
const EXPECTED_BYTES_PER_TOKEN = 4;
const usd = (micros) => Math.round(micros / 1e4) / 100;

function requestSizes(settings) {
  return EXPOSED.flatMap((file) => loadSet(path.join(root, file), { list: { entries: [describeSet(path.join(root, file), { purposes: ['trial'], version: 1 })] }, purpose: 'trial' }).cases)
    .filter((item) => !policyStop(item.data)).map((item) => requestBody(buildRequest(item.data, proposeByRule(item.data)), settings).length).sort((a, b) => a - b);
}

function table({ settings = JSON.parse(fs.readFileSync(path.join(root, 'docs/assessment/phase-7i-r2/run-settings.json'), 'utf8')) } = {}) {
  const sizes = requestSizes(settings);
  const largest = sizes.at(-1);
  const typical = Math.round(sizes.reduce((sum, value) => sum + value, 0) / sizes.length);
  // Nine cases a pass. The newsletter case is settled by policy, so at most eight of them can call.
  const rows = { trial_one_pass: 9, primary: 60, more_runs_of_ten_cases: 20, paraphrases: 20, changed_facts: 20 };
  const holdout = 120;
  const plans = { 'holdout only': holdout, 'holdout and one trial pass': holdout + 9, 'holdout and two trial passes': holdout + 18 };
  const huge = { hard_total_usd: 1e6, hard_per_decision_usd: 1e6, hard_total_attempts: 1e6, max_total_retries: 1e6 };
  const models = Object.fromEntries(['gpt-6.2-sol', 'gpt-6.3-astra'].map((model) => {
    const card = CARDS[model];
    const rates = { input_usd_per_million_tokens: card.inputPerMillion, cache_write_usd_per_million_tokens: card.cacheWritePerMillion, output_usd_per_million_tokens: card.outputPerMillion };
    const bound = createBound(rates);
    const expected = typical / EXPECTED_BYTES_PER_TOKEN * card.inputPerMillion + EXPECTED_OUTPUT_TOKENS * card.outputPerMillion;
    const one = bound.reserve(largest, settings.max_tokens);
    return [model, {
      worst_per_attempt_usd: one / 1e6, worst_input_part_usd: bound.reserve(largest, 1) / 1e6, expected_per_attempt_usd: Math.round(expected) / 1e6,
      plans: Object.fromEntries(Object.entries(plans).map(([name, calls]) => {
        const fit = planFits({ decisions: Array(calls).fill({ bytes: largest }) }, huge, bound, settings);
        return [name, { initial_calls: calls, attempts_if_all_are_retried: fit.attempts, expected_usd: usd(calls * expected), worst_no_retries_usd: usd(calls * one), worst_all_retried_usd: usd(fit.micros) }];
      })),
      proposed_15_usd_and_216_attempts: planFits({ decisions: Array(holdout).fill({ bytes: largest }) }, { hard_total_usd: 15, hard_per_decision_usd: 0.1, hard_total_attempts: 216, max_total_retries: 1e6 }, bound, settings).problems,
      retries_that_fit_15_usd_after_120_calls: Math.max(0, Math.floor((15e6 - holdout * one) / one)),
      saved_if_policy_settles: Object.fromEntries([3, 6, 12].map((count) => [`${count} decisions`, usd(count * (1 + settings.max_retries) * one)])),
    }];
  }));
  return { label: 'PLANNING ONLY. Unverified saved list prices, request sizes of the exposed cases, and a guessed output length. Not an approval and not a quote.', initial_calls: rows, assumptions: { rates: 'services/assessmentEngine/pricing.js, not verified', largest_request_bytes: largest, typical_request_bytes: typical, reserved_output_tokens: settings.max_tokens, expected_output_tokens: EXPECTED_OUTPUT_TOKENS, expected_bytes_per_token: EXPECTED_BYTES_PER_TOKEN, retries_per_call: settings.max_retries }, models };
}

module.exports = { table };
