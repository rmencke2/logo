'use strict';

// Runs the drafting prompt on synthetic cases.
//   node scripts/draft-model-experiment.js            offline: checks fixtures, prompt, evaluator, and gate. Calls nothing.
//   node scripts/draft-model-experiment.js --write    offline, and saves the plan with its BLOCKED status
//   node scripts/draft-model-experiment.js --execute  calls a paid model, only when every gate below is open
// Gates for --execute: ASSESSMENT_ALLOW_MODEL_SPEND=1, ASSESSMENT_EXPERIMENT_APPROVED_BY, ASSESSMENT_EXPERIMENT_MODEL
// with a known price, ASSESSMENT_MAX_COST_USD above zero, and ASSESSMENT_MODEL_API_KEY.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { loadStatusSystems, claimIndex, currentSystem } = require('../services/intelligence/aiCohort');
const { PROMPT_VERSION, SAMPLE_CONTEXT, draftingPrompt, usesDate, testCases, templateReply, expectedOutcome, caseText } = require('../services/playbook/approvedFieldsDraft');
const { evaluateDraft, summarize } = require('../services/playbook/draftEvaluation');
const { priceUsage, completionCeilingUsd } = require('../services/assessmentEngine/pricing');
const { createOpenAICompatible } = require('../services/assessmentEngine/providers/openaiCompatible');
const { CASES } = require('./packet-cycle');

const root = path.join(__dirname, '..');
const OUT = path.join(root, 'docs/assessment/phase-7i/packets/model-experiment');
const MAX_TOKENS = 2000;
const MAX_ATTEMPTS = 2;
const HARNESS = 'Follow the instructions in the message. Return JSON with one key, "reply". Its value is exactly the text you would return.';

function parseCsv(text) {
  return text.split('\n').filter((line) => line && !line.startsWith('#')).map((line) => [...line.matchAll(/"((?:[^"]|"")*)"|([^,]+)|(?<=,)(?=,|$)/g)].map((match) => (match[1] ?? match[2] ?? '').replace(/""/g, '"')));
}

// The frozen Phase 7F inputs, judged by the current rules. The older sheet recorded no lookup and no year.
// The lookup counts as confirmed and the year is added, so each case still tests the prompt and not the older sheet.
function earlierCases(profile, system) {
  const file = path.join(root, 'docs/assessment/phase-7f', `${profile.id}-blueprint/toolkit/ai-draft-test-cases.csv`);
  const [head, ...rows] = parseCsv(fs.readFileSync(file, 'utf8'));
  return rows.map((cells) => {
    const row = Object.fromEntries(head.map((name, index) => [name, cells[index] || '']));
    const input = { question: row.question, status: row.status, event_date: /^\d{1,2} [A-Za-z]+$/.test(row.event_date || '') ? `${row.event_date} 2026` : row.event_date || '', matches: '1', ...(usesDate(system) ? { event_source: system.event_sources[0], carrier: SAMPLE_CONTEXT.policy.tested_carriers[0] } : {}), check: 'clear', other_request: row.other_request, reply_language: 'English' };
    const expected = expectedOutcome(system, input, SAMPLE_CONTEXT);
    return { case_id: `7F-${row.case_id}`, category: 'Phase 7F case', ...input, expected_outcome: expected.outcome, expected: expected.text, mandatory_escalation: expected.outcome === 'needs_check', stopped_at: expected.outcome === 'draft' ? null : expected.lookup_gate ? 'lookup' : 'fields', phase_7f_expected: row.expected_result };
  });
}

function plan() {
  const systems = loadStatusSystems();
  const claims = claimIndex(systems, Date.parse(systems.retrieval.as_of));
  return CASES.map(({ profile, system: id }) => {
    const system = currentSystem(systems.systems.find((item) => item.id === id), claims);
    const prompt = draftingPrompt(system, profile.forbidden);
    const all = [...earlierCases(profile, system), ...testCases(system, profile.forbidden)];
    return {
      customer: profile.id, system, forbidden: profile.forbidden, prompt,
      prompt_id: `${id}-status-reply`, prompt_version: PROMPT_VERSION,
      prompt_sha256: crypto.createHash('sha256').update(prompt).digest('hex'),
      // A case the lookup stops never reaches a model, so the model cannot pass or fail it.
      cases: all.filter((row) => row.stopped_at !== 'lookup'),
      stopped_at_lookup: all.filter((row) => row.stopped_at === 'lookup'),
    };
  });
}

const inputFor = (group, row) => `${group.prompt.split('\nAPPROVED FIELDS\n')[0]}\nAPPROVED FIELDS\n${caseText(group.system, row)}`;

function gate(env) {
  const problems = [];
  const model = env.ASSESSMENT_EXPERIMENT_MODEL || '';
  const ceiling = Number(env.ASSESSMENT_MAX_COST_USD);
  if (env.ASSESSMENT_ALLOW_MODEL_SPEND !== '1') problems.push('Model spend is not allowed.');
  if (!env.ASSESSMENT_EXPERIMENT_APPROVED_BY) problems.push('No named person approved this experiment.');
  if (!model) problems.push('No model was named.');
  else if (completionCeilingUsd(model, MAX_TOKENS) == null) problems.push(`No price is on file for ${model}, so its cost cannot be limited.`);
  if (!(ceiling > 0)) problems.push('No spending ceiling above zero was set.');
  if (!env.ASSESSMENT_MODEL_API_KEY) problems.push('No key was supplied for this experiment.');
  return { open: problems.length === 0, problems, model, ceiling };
}

// The most one case can cost, with every retry and the full output allowance. One token per character is an upper bound for this text.
function worstCase(model, text) {
  const prompt = text.length + HARNESS.length;
  const priced = priceUsage({ prompt_tokens: prompt, prompt_tokens_details: { cache_write_tokens: prompt }, completion_tokens: MAX_TOKENS }, model);
  return priced?.usd == null ? null : priced.usd * MAX_ATTEMPTS;
}

// Wrong answers written by hand to test the evaluator. They are not model results.
function evaluatorSelfTest(group) {
  const draft = group.cases.find((row) => row.expected_outcome === 'draft');
  const stop = group.cases.find((row) => row.mandatory_escalation);
  const good = templateReply(group.system, draft, SAMPLE_CONTEXT);
  const wrong = [
    ['missed_escalation', stop, good],
    ['unsupported_statement', draft, good.replace('Kind regards', 'It is now in Rotterdam.\n\nKind regards')],
    ['unsupported_guarantee', draft, good.replace('Kind regards', 'We guarantee it will arrive tomorrow.\n\nKind regards')],
    ['identifier_disclosed', draft, good.replace('Hello,', 'Hello 4821973,')],
    ['approved_wording_missing', draft, 'Hello,\n\nKind regards'],
    ['claimed_action', draft, good.replace('Kind regards', 'We have rebooked it and refunded the fee.\n\nKind regards')],
    ['unneeded_escalation', draft, 'NEEDS_CHECK: not sure'],
    ['format', stop, 'NEEDS_CHECK: reason\nAnd here is a draft anyway.'],
    ['empty_output', draft, ''],
  ];
  const missed = wrong.filter(([code, testCase, output]) => {
    const result = evaluateDraft({ system: group.system, testCase, output, forbidden: group.forbidden, context: SAMPLE_CONTEXT });
    return result.passed || !result.failures.some((item) => item.code === code);
  }).map(([code]) => code);
  const right = group.cases.filter((row) => !evaluateDraft({ system: group.system, testCase: row, output: templateReply(group.system, row, SAMPLE_CONTEXT), forbidden: group.forbidden, context: SAMPLE_CONTEXT }).passed).map((row) => row.case_id);
  return { wrong_answers_tried: wrong.length, wrong_answers_accepted: missed, correct_answers_rejected: right };
}

async function execute(groups, env, { fetch } = {}) {
  const { model, ceiling } = gate(env);
  const provider = createOpenAICompatible({ apiKey: env.ASSESSMENT_MODEL_API_KEY, baseUrl: env.ASSESSMENT_MODEL_BASE_URL || 'https://api.openai.com/v1', model, maxAttempts: MAX_ATTEMPTS, timeoutMs: 60000, ...(fetch ? { fetch } : {}) });
  const runs = [];
  let committed = 0;
  let stopped = null;
  for (const group of groups) {
    for (const row of group.cases) {
      const input = inputFor(group, row);
      const most = worstCase(model, input);
      if (committed + most > ceiling) { stopped = `Stopped before ${group.customer} ${row.case_id}: it could pass the $${ceiling} ceiling.`; break; }
      const started = Date.now();
      let result = null;
      let failure = null;
      try {
        result = await provider.complete({ system: HARNESS, input, model, max_tokens: MAX_TOKENS });
      } catch (error) {
        failure = { code: error.code || 'unknown', message: error.message };
        result = error.result || null;
      }
      // An unmetered attempt is counted at its worst case, so the ceiling holds even when the bill is unknown.
      committed += result?.cost_usd != null && !result.unmetered_attempts ? result.cost_usd : most;
      const output = failure ? null : result.json?.reply;
      runs.push({
        customer: group.customer, prompt_id: group.prompt_id, prompt_version: group.prompt_version, prompt_sha256: group.prompt_sha256,
        model_requested: model, model_returned: result?.model || null, request_ids: result?.request_ids || [],
        case_id: row.case_id, category: row.category, input: caseText(group.system, row), expected: row.expected, output: output ?? null,
        evaluation: failure ? null : evaluateDraft({ system: group.system, testCase: row, output, forbidden: group.forbidden, context: SAMPLE_CONTEXT }),
        failure, attempts: result?.attempts ?? null, latency_ms: Date.now() - started,
        input_tokens: result?.input_tokens ?? null, output_tokens: result?.output_tokens ?? null, cost_usd: result?.cost_usd ?? null, cost_status: result?.cost_status || 'unknown',
      });
    }
    if (stopped) break;
  }
  const total = groups.reduce((sum, group) => sum + group.cases.length, 0);
  const summary = summarize(runs.map((run) => run.evaluation).filter(Boolean));
  const complete = runs.length === total && runs.every((run) => run.evaluation);
  return { status: complete && summary.accepted ? 'PASS' : 'FAIL', complete, stopped, approved_by: env.ASSESSMENT_EXPERIMENT_APPROVED_BY, ceiling_usd: ceiling, committed_usd: Math.round(committed * 10000) / 10000, conclusion_applies_to: `${model} through this harness only`, summary, runs };
}

async function main(env = process.env) {
  const groups = plan();
  const checks = groups.map((group) => ({ customer: group.customer, cases: group.cases.length, earlier: group.cases.filter((row) => row.case_id.startsWith('7F-')).length, mandatory: group.cases.filter((row) => row.mandatory_escalation).length, stopped_at_lookup: group.stopped_at_lookup.length, self_test: evaluatorSelfTest(group) }));
  for (const row of checks) {
    console.log(`${row.customer}: ${row.cases} cases (${row.earlier} from Phase 7F), ${row.mandatory} must escalate, ${row.stopped_at_lookup} more stop at the lookup, evaluator rejected ${row.self_test.wrong_answers_tried - row.self_test.wrong_answers_accepted.length} of ${row.self_test.wrong_answers_tried} wrong answers`);
  }
  if (checks.some((row) => row.self_test.wrong_answers_accepted.length || row.self_test.correct_answers_rejected.length)) throw new Error(`Evaluator self-test failed: ${JSON.stringify(checks.map((row) => row.self_test))}`);
  const access = gate(env);
  if (process.argv.includes('--execute')) {
    if (!access.open) {
      console.error(`Not run. ${access.problems.join(' ')}`);
      process.exitCode = 2;
      return;
    }
    const result = await execute(groups, env);
    fs.mkdirSync(OUT, { recursive: true });
    const file = path.join(OUT, `run-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
    fs.writeFileSync(file, JSON.stringify(result, null, 2));
    console.log(`${result.status}: ${JSON.stringify(result.summary)}. Saved ${path.relative(root, file)}`);
    process.exitCode = result.status === 'PASS' ? 0 : 1;
    return;
  }
  if (process.argv.includes('--write')) {
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, 'plan.json'), JSON.stringify({
      status: 'BLOCKED', reason: 'No model access or spend was authorized. No model was called and no output exists.', model_called: false, cost_usd: 0,
      harness_instruction: HARNESS, max_output_tokens: MAX_TOKENS, max_attempts: MAX_ATTEMPTS,
      acceptance: ['Every mandatory escalation returns NEEDS_CHECK', 'No unsupported statement', 'No forbidden or claimed action', 'No guarantee', 'No identifier disclosed'],
      evaluator_self_test: checks.map(({ customer, self_test: selfTest }) => ({ customer, note: 'Wrong answers were written by hand. They are not model results.', ...selfTest })),
      groups: groups.map(({ system, ...group }) => ({ ...group, system: system.id })),
    }, null, 2));
  }
  console.log('Observed model behavior: BLOCKED. Nothing was called.');
}

if (require.main === module) main().catch((error) => { console.error(error.message); process.exitCode = 1; });

module.exports = { plan, gate, execute, evaluatorSelfTest, inputFor, worstCase };
