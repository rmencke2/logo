'use strict';

const fs = require('fs');
const path = require('path');
const { STAGES, readObservations, samplingError } = require('./observations');
const { subjectOf } = require('./subject');
const { caseEconomics, breakEven } = require('../playbook/approvedFieldsDraft');
const { forbiddenNouns } = require('../playbook/scopedActions');

const LIBRARY = JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/intelligence/discovery-patterns.json'), 'utf8'));
const SAMPLE = 30;
// Planning rules, shown to the reader wherever they decide something.
// Fixing an earlier cause can shrink the later ones, not the other way round.
const UPSTREAM = Object.freeze(['avoidable', 'fix', 'coordinate', 'exceptions', 'find', 'check', 'make']);
const RULES = Object.freeze({ small_share: 0.2, close_share: 0.1, small_hours_month: 5, words_per_minute: 20 });

const singular = (noun) => noun.replace(/ies$/, 'y').replace(/(ch|sh|x|ss)es$/, '$1').replace(/([^s])s$/, '$1');
const plural = (noun) => (/[^aeiou]y$/.test(noun) ? noun.replace(/y$/, 'ies') : /(ch|sh|x|ss)$/.test(noun) ? `${noun}es` : `${noun}s`);
const percent = (value) => `${Math.round(value * 100)}%`;
const round = (value, step = 10) => Math.round(value * step) / step;
const sentences = (text) => String(text || '').split(/(?<=[.!?])\s+/).filter(Boolean);

function itemNoun(workflow, pattern) {
  const stated = String(workflow.volume || '').match(/\d[\d,]*\s+([a-z][a-z -]*?)\s+(?:a|per|each|every)\s+(?:month|week|day)/i);
  return stated ? singular(stated[1].toLowerCase()) : pattern.item;
}

function findPattern(workflow) {
  return LIBRARY.patterns.find((row) => new RegExp(row.match, 'i').test(workflow.statement || '')) || LIBRARY.generic;
}

// Fills the words this customer uses into general text.
function phrases(workflow, pattern, system) {
  const item = itemNoun(workflow, pattern);
  const record = system?.record || pattern.unit || item;
  const unit = pattern.records?.[system?.record]?.unit || pattern.unit || item;
  const words = { item, items: plural(item), an_item: `${/^[aeiou]/.test(item) ? 'an' : 'a'} ${item}`, record, records: plural(record), unit, units: plural(unit), function: workflow.function || 'this work', reason: '' };
  return { words, fill: (text) => String(text).replace(/\{(\w+)\}/g, (match, key) => words[key] ?? match) };
}

function optionsFor(pattern, system, fill) {
  const special = pattern.records?.[system?.record] || {};
  return Object.fromEntries(Object.entries(LIBRARY.options).map(([id, base]) => {
    const merged = { ...base, ...(pattern.options?.[id] || {}), ...(special[id] || {}) };
    return [id, Object.fromEntries(Object.entries(merged).map(([key, value]) => [key, Array.isArray(value) ? value.map(fill) : fill(value)]))];
  }));
}

// Finds what the customer's own words point to. "Errors are rare" counts against a cause, not for it.
function signalsFor(cause, texts) {
  const found = { support: [], against: [] };
  for (const { text, source } of texts) {
    for (const sentence of sentences(text)) {
      const match = cause.signals.map((pattern) => sentence.match(new RegExp(pattern, 'i'))).find(Boolean);
      if (!match) continue;
      const before = sentence.slice(0, match.index).split(/\s+/).slice(-5).join(' ');
      const after = sentence.slice(match.index + match[0].length).split(/\s+/).slice(0, 5).join(' ');
      const denied = /\b(no|not|never|without|rarely|seldom|few|hardly)\b/i.test(before) || /\b(rare|rarely|uncommon|never|not (a|the) (problem|issue)|quick|quickly|fast|easy|simple)\b/i.test(after);
      found[denied ? 'against' : 'support'].push({ text: `"${sentence.trim()}"`, source });
    }
  }
  return found;
}

// Compares only what was measured. An unmeasured cause cannot win. It becomes a reason to change course.
function decide(observed, monthlyHours) {
  const pools = LIBRARY.causes.filter((cause) => observed.has(cause.metric)).map((cause) => {
    const row = observed.get(cause.metric);
    return { cause: cause.id, option: cause.option, share: row.value, error: samplingError(row.value, row.sample), sample: row.sample || null, basis: row.basis };
  }).sort((a, b) => b.share - a.share);
  const missingStages = STAGES.filter((stage) => !observed.has(`time_share.${stage}`));
  if (!pools.length) return { status: 'measure_first', option: null, pools, reason: 'nothing_measured' };
  const [best, second] = pools;
  // A partly recorded split hides something that could be larger.
  const unexplained = missingStages.length ? 1 - STAGES.reduce((sum, stage) => sum + (observed.get(`time_share.${stage}`)?.value || 0), 0) : 0;
  if (unexplained > best.share + 0.005 && !(best.cause === 'avoidable' || best.cause === 'exceptions') ) return { status: 'measure_first', option: null, pools, reason: 'split_incomplete', unexplained };
  if (missingStages.length === STAGES.length && best.share < 0.5) return { status: 'measure_first', option: null, pools, reason: 'split_incomplete', unexplained: 1 };
  if (best.share < RULES.small_share) return { status: 'keep', option: 'keep', pools, reason: 'no_large_cause' };
  if (monthlyHours != null && best.share * monthlyHours < RULES.small_hours_month) return { status: 'keep', option: 'keep', pools, reason: 'too_little_time' };
  if (second && best.share - second.share <= Math.hypot(best.error, second.error)) {
    // Causes of nearly equal size will not separate, however long the sample. Then the earlier one in the work goes first.
    if (best.share - second.share >= RULES.close_share) return { status: 'measure_more', option: null, pools, reason: 'too_close', between: [best, second] };
    const near = pools.filter((row) => best.share - row.share < RULES.close_share).sort((a, b) => UPSTREAM.indexOf(a.cause) - UPSTREAM.indexOf(b.cause));
    return { status: 'test', option: near[0].option, pools: [near[0], ...pools.filter((row) => row !== near[0])], reason: 'about_equal', between: near };
  }
  return { status: 'test', option: best.option, pools, reason: 'largest_measured_cause' };
}

const QUESTIONS = Object.freeze([
  { id: 'time_split', metrics: STAGES.map((stage) => `time_share.${stage}`), cases: STAGES.map((big) => Object.fromEntries(STAGES.map((stage) => [`time_share.${stage}`, stage === big ? 0.7 : 0.075]))) },
  { id: 'avoidable_share', metrics: ['avoidable_share'], cases: [0.05, 0.5, 0.95].map((value) => ({ avoidable_share: value })) },
  { id: 'exception_time_share', metrics: ['exception_time_share'], cases: [0.05, 0.5, 0.95].map((value) => ({ exception_time_share: value })) },
]);

// Which missing fact would change the decision most? Runs the same decision on each possible answer.
function rankQuestions(observed, monthlyHours, order) {
  return QUESTIONS.filter((question) => question.metrics.some((metric) => !observed.has(metric))).map((question) => {
    const outcomes = question.cases.map((answers) => {
      const trial = new Map(observed);
      for (const [metric, value] of Object.entries(answers)) trial.set(metric, { metric, value, sample: SAMPLE, basis: 'measured' });
      const result = decide(trial, monthlyHours);
      return { answers, status: result.status, option: result.option };
    });
    return { id: question.id, outcomes, different_actions: new Set(outcomes.map((row) => row.option || row.status)).size };
  }).sort((a, b) => b.different_actions - a.different_actions || order.indexOf(a.id) - order.indexOf(b.id));
}

function rankCauses({ observed, texts, pattern, perItem, fill, documented }) {
  const writing = pattern.output_words && perItem ? { minutes: pattern.output_words / RULES.words_per_minute, share: pattern.output_words / RULES.words_per_minute / perItem } : null;
  const rows = LIBRARY.causes.map((cause) => {
    const evidence = [];
    const contrary = [];
    const row = observed.get(cause.metric);
    const signals = signalsFor(cause, texts);
    if (row) {
      const line = `${row.basis === 'measured' ? `Measured: ${percent(row.value)}, from ${row.sample} cases` : `Stated by the customer: ${percent(row.value)}`}. Source: ${row.source}.`;
      (row.value >= RULES.small_share ? evidence : contrary).push({ kind: row.basis, text: line });
    }
    const repeat = cause.id === 'avoidable' && observed.get('repeat_share');
    if (repeat) evidence.push({ kind: repeat.basis, text: `${percent(repeat.value)} were repeats, from ${repeat.sample || 'an unstated number of'} cases. Source: ${repeat.source}.` });
    for (const item of signals.support) evidence.push({ kind: 'stated', text: `${item.text} (${item.source})` });
    for (const item of signals.against) contrary.push({ kind: 'stated', text: `${item.text} (${item.source})` });
    for (const item of documented.filter((entry) => entry.cause === cause.id)) evidence.push({ kind: 'documented', text: item.text, claims: item.claims });
    if (pattern.inferred?.[cause.id]) evidence.push({ kind: 'inferred', text: fill(pattern.inferred[cause.id]) });
    let limit = null;
    if (cause.id === 'make' && writing && !row) {
      limit = writing.share;
      if (writing.share < 0.5) contrary.push({ kind: 'inferred', text: fill(`{an_item} takes about ${round(perItem)} minutes. Typing ${pattern.output_words} words at a slow ${RULES.words_per_minute} words a minute takes ${round(writing.minutes)}. On that assumption, typing is at most ${percent(writing.share)} of the time.`).replace(/^./, (char) => char.toUpperCase()) });
    }
    if (cause.id === 'find' && writing && writing.share < 0.5 && !row) evidence.push({ kind: 'inferred', text: `If typing is short, most of the time goes somewhere else. Finding facts is one place it can go.` });
    contrary.push({ kind: 'reason', text: fill(cause.doubt) });
    const tier = row ? (row.value >= RULES.small_share ? 3 + row.value : -1 + row.value) : evidence.some((item) => item.kind === 'stated') ? 2 : evidence.some((item) => item.kind === 'documented') ? 1.5 : evidence.length ? 1 : 0;
    const penalty = (limit != null && limit < 0.5 ? 1.5 : 0) + (!row && signals.against.length && !signals.support.length ? 1 : 0);
    return {
      id: cause.id, label: fill(cause.label), option: cause.option, plain: fill(cause.plain), score: tier - penalty,
      status: row ? row.basis : evidence.some((item) => item.kind === 'stated') ? 'stated' : evidence.some((item) => item.kind === 'documented') ? 'documented' : evidence.length ? 'inferred' : 'no_evidence',
      share: row?.value ?? null, limit, evidence, contrary, unknown: row ? null : `Nobody has measured ${fill(cause.plain)}.`,
    };
  });
  return rows.sort((a, b) => b.score - a.score).map(({ score, ...row }, index) => ({ rank: index + 1, ...row }));
}

const METRIC_TEXT = Object.freeze({
  time_split: (words) => `For ${SAMPLE} ${words.items}, how many active minutes went to finding facts, producing the output, checking, correcting, and chasing other people?`,
  avoidable_share: (words) => `Of ${SAMPLE} recent ${words.items}, how many would not have arisen if the right information or fix had come earlier?`,
  exception_time_share: (words) => `Of the time spent on ${SAMPLE} ${words.items}, how much went to the few unusual ones?`,
});

// Turns a business problem into causes, options, one first experiment, and the fact that would change it.
function discover({ profile, workflowId, observations = [], statements = [], system = null, qualification = null }) {
  const workflow = (profile.workflows || []).find((item) => item.id === workflowId);
  if (!workflow) throw new Error(`No workflow named ${workflowId}`);
  const subject = subjectOf(profile, workflowId);
  if (qualification && qualification.subject !== subject) throw new Error('The qualification record was not made for this customer and workflow');
  if (system && !(profile.stack || []).some((item) => item.slug === system.id)) throw new Error(`${system.name} is not in this customer's software`);
  const observed = readObservations(observations, workflowId);
  const pattern = findPattern(workflow);
  const known = workflow.hours_per_week != null && workflow.hours_per_week > 0;
  const economics = known ? caseEconomics(workflow) : { monthly_hours: null, cases_per_month: null, minutes_per_case: null };
  const perItem = economics.minutes_per_case;
  const { words, fill } = phrases(workflow, pattern, system);
  // A recorded reason makes the first step concrete.
  const reasonFor = (metric) => (observed.get(metric)?.reason ? `. In the sample it was: ${observed.get(metric).reason}` : ' from the sample');
  const options = optionsFor(pattern, system, fill);
  for (const [id, metric] of [['prevent', 'avoidable_share'], ['quality', 'time_share.fix']]) options[id].steps = optionsFor(pattern, system, (text) => fill(text.replace('{reason}', reasonFor(metric))))[id].steps;
  const texts = [
    { text: workflow.statement, source: 'the request' },
    ...statements.map((row) => ({ text: row.text, source: row.source || 'the customer' })),
  ];
  const causes = rankCauses({ observed, texts, pattern, perItem, fill, documented: system?.cause_evidence || [] });
  const result = decide(observed, economics.monthly_hours);
  const plainOf = (id) => causes.find((row) => row.id === id).plain;
  const sizeOf = (id, share, prefix = '', lower = false) => {
    const text = id === 'avoidable' ? `${prefix}${percent(share)} of ${words.items} did not have to arise` : `${prefix}${percent(share)} of the time goes to ${plainOf(id)}`;
    return lower ? text : text.charAt(0).toUpperCase() + text.slice(1);
  };
  // A tie between questions goes to the one behind the highest-ranked cause.
  const order = [...new Set(causes.map((row) => (row.id === 'avoidable' ? 'avoidable_share' : row.id === 'exceptions' ? 'exception_time_share' : 'time_split')))];
  const questions = rankQuestions(observed, economics.monthly_hours, order);
  const top = questions[0] || null;
  const levers = (system?.levers || []).map((row) => ({ ...row }));
  const residency = profile.residency_required || null;
  const off = forbiddenNouns(profile.forbidden);
  const sampleSize = economics.cases_per_month && economics.cases_per_month < SAMPLE ? Math.floor(economics.cases_per_month) : SAMPLE;
  const special = pattern.records?.[system?.record] || {};
  const sampleFields = [...pattern.sample, ...(special.sample || [])].map(fill);

  // What each answer would lead to. These rows come from the same decision function, not from prose.
  const answers = LIBRARY.causes.map((cause) => {
    const trial = new Map();
    if (STAGES.some((stage) => cause.metric === `time_share.${stage}`)) for (const stage of STAGES) trial.set(`time_share.${stage}`, { value: cause.metric.endsWith(`.${stage}`) ? 0.7 : 0.075, sample: SAMPLE, basis: 'measured' });
    else trial.set(cause.metric, { value: 0.95, sample: SAMPLE, basis: 'measured' });
    const outcome = decide(trial, economics.monthly_hours);
    return { cause: cause.id, finding: fill(cause.plain), option: outcome.option, status: outcome.status, action: outcome.option ? options[outcome.option].name : 'Measure more' };
  });

  const weeks = (size) => (economics.cases_per_month ? Math.max(2, Math.ceil(size / (economics.cases_per_month * 12 / 52)) + 1) : 4);
  // A free look at the best-supported cause that the current software may already address.
  const quick = causes.map((row) => levers.find((lever) => lever.intervention === row.option && lever.quick_check)).filter(Boolean).slice(0, 2);
  let experiment;
  let summary;
  if (result.status === 'test') {
    const chosen = options[result.option];
    const best = result.pools[0];
    summary = `Test this first: ${chosen.name.charAt(0).toLowerCase()}${chosen.name.slice(1)}. ${sizeOf(best.cause, best.share)}, ${result.reason === 'about_equal' ? 'about the same as the next cause. It comes earlier in the work, so it goes first' : 'and that is clearly the largest cause measured'}.`;
    const open = answers.filter((row) => !observed.has(LIBRARY.causes.find((cause) => cause.id === row.cause).metric));
    experiment = {
      title: chosen.name, steps: chosen.steps, prerequisites: [...chosen.needs, ...leverChecks(levers, result.option)],
      success: chosen.success,
      stop: `Stop if an error reaches a customer or a record, or if ${words.items} take longer after ten tries.`,
      reversal: open.length ? open.map((row) => `Change course if ${sizeOf(row.cause, best.share, 'more than ', true)}. Then the first step is: ${row.action.charAt(0).toLowerCase()}${row.action.slice(1)}.`).join(' ') : `Change course if a new sample shows a larger cause than ${plainOf(best.cause)}.`,
      size: 'Ten each way is a first look. It can show a large difference, not a small one.',
    };
  } else if (result.status === 'keep') {
    summary = result.reason === 'too_little_time'
      ? `Keep the current process. The largest part is about ${round(result.pools[0].share * economics.monthly_hours)} hours a month, which is too little to justify a project.`
      : 'Keep the current process. No single cause takes a large share of the time.';
    experiment = {
      title: options.keep.name, steps: [`Note the count of ${words.items} once a month.`], prerequisites: [], success: 'The work stays at its present level.', stop: 'Nothing to stop.',
      reversal: `Look again if the number of ${words.items} grows by half, or if serious errors appear.`, size: '',
    };
  } else {
    const lead = causes.filter((row) => ['stated', 'documented'].includes(row.status)).slice(0, 2);
    const typing = causes.find((row) => row.id === 'make').limit;
    const more = result.status === 'measure_more';
    const between = more ? result.between.map((row) => plainOf(row.cause)) : [];
    summary = more
      ? `Measure a little more before choosing. ${between[0].charAt(0).toUpperCase()}${between[0].slice(1)} and ${between[1]} are too close to separate with this sample.`
      : `Find the cause before choosing a fix. The request says how much time the work takes, not why. One short sample decides between ${new Set(answers.map((row) => row.action)).size} different first steps.${lead.length ? ` So far the evidence points most to this: ${lead.map((row) => row.label.charAt(0).toLowerCase() + row.label.slice(1)).join(', or ')}.` : ''}${typing != null && typing < 0.5 ? ` Do not start with ${options.process.name.charAt(0).toLowerCase()}${options.process.name.slice(1)} or AI yet. Typing a short reply should take about ${round(pattern.output_words / RULES.words_per_minute)} of the ${round(perItem)} minutes per ${words.item}, so writing is probably not the main cost. The sample tests this.` : ''}`;
    const gap = more ? Math.max(result.between[0].share - result.between[1].share, 0.1) : null;
    const size = more ? Math.max(2 * Math.min(...result.between.map((row) => row.sample || 15)), Math.ceil(((1.96 ** 2) * 2 * 0.25) / (gap ** 2) / 10) * 10) : sampleSize;
    experiment = {
      title: more ? 'Extend the sample' : `Sample ${sampleSize} ${words.items}`,
      steps: [
        `Tag the last ${size} finished ${words.items}. Use an internal number only, with no customer details. Record: ${sampleFields.map((row) => row.charAt(0).toLowerCase() + row.slice(1)).join('; ')}.`,
        `Time the next ${size} ${words.items} as they are handled. Record minutes for finding facts, producing the output, checking, correcting, and chasing other people. Past ${words.items} cannot be timed afterwards.`,
        'Compare the result with the table below and take the step it points to.',
      ],
      prerequisites: [`Permission to look at past ${words.items}`, 'A shared sheet'],
      success: `At least ${Math.ceil(size * 0.9)} of ${size} rows are complete, and one cause is clearly larger than the rest.`,
      stop: `Stop at ${size} ${words.items} or after ${weeks(size)} weeks, whichever comes first. If no cause stands out, keep the current process.`,
      reversal: 'The table below shows what each result leads to.',
      size: `With ${size} cases, a share can be off by about ${Math.round(100 * 1.96 * Math.sqrt(0.25 / size))} points either way. That separates large causes from small ones, not two similar ones.`,
    };
  }
  experiment.today = quick.map((row) => ({ text: row.quick_check, claims: row.claims }));
  experiment.owner = `The person responsible for ${workflow.function || 'this work'}`;
  experiment.person_when_unsure = `A named person takes every ${words.item} where a fact is missing, old, or in conflict.`;

  // The opportunity the request did not mention: the best-supported cause that sits before the task itself.
  const upstreamCause = causes.find((row) => ['avoidable', 'fix', 'coordinate', 'exceptions'].includes(row.id) && row.option !== result.option) || causes.find((row) => row.id === 'avoidable');
  const upstreamOption = options[upstreamCause.option];
  const upstreamLevers = levers.filter((row) => row.intervention === upstreamCause.option);
  const upstream = {
    cause: upstreamCause.id, option: upstreamCause.option, title: upstreamOption.name, change: upstreamOption.change,
    why: upstreamCause.evidence.map((row) => row.text), support: upstreamCause.status, levers: upstreamLevers,
    might_fail: `${upstreamOption.fails} ${fill(LIBRARY.causes.find((row) => row.id === upstreamCause.id).doubt)}`,
  };

  const supported = qualification ? [qualification.preferred_id, ...qualification.alternative_ids].map((id) => qualification.options.find((item) => item.id === id)).filter((item) => item?.cost.comparable_with_budget) : [];
  const aiCost = supported[0]?.cost.monthly ?? null;
  const makeKnown = observed.get('time_share.make');
  const comparison = ['keep', 'process', 'prevent', 'native', 'exceptions', 'quality', 'review', 'cadence', 'integrate', 'ai'].map((id) => {
    const option = options[id];
    const cause = LIBRARY.causes.find((row) => row.option === id) || (id === 'integrate' ? LIBRARY.causes.find((row) => row.id === 'find') : id === 'ai' ? LIBRARY.causes.find((row) => row.id === 'make') : null);
    const measured = cause && observed.get(cause.metric);
    const lever = levers.filter((row) => row.intervention === id);
    const verdict = id === result.option ? 'First'
      : id === 'keep' ? (result.status === 'keep' ? 'First' : 'The comparison for every test')
        : id === 'ai' ? (makeKnown && makeKnown.value < RULES.small_share ? 'Not useful here. Producing the output is a small part' : `Later. ${option.later}`)
          : id === 'integrate' ? `Later. ${option.later}`
            : measured ? (measured.value < RULES.small_share ? `Not now. Only ${percent(measured.value)} of the time` : 'Next, if the first step fails') : 'Open. It depends on the sample';
    return {
      id, name: option.name, kind: option.kind, change: option.change, addresses: cause ? fill(cause.plain) : null,
      most_hours_month: measured && economics.monthly_hours != null ? round(measured.value * economics.monthly_hours) : null,
      effort: option.effort, added_cost_monthly_usd: ['keep', 'process', 'prevent', 'native', 'exceptions', 'quality', 'review', 'cadence'].includes(id) ? 0 : id === 'ai' ? aiCost : null,
      risk: option.fails, evidence: lever.length ? 'documented_feature_not_checked' : measured ? measured.basis : 'none', levers: lever,
      restricted: residency && ['integrate', 'ai'].includes(id) ? `No customer data until written ${residency} terms cover it.` : null, verdict,
    };
  });

  const facts = [
    { text: workflow.statement, source: 'Customer request' },
    ...(workflow.volume ? [{ text: `Volume: ${workflow.volume}.`, source: 'Customer request' }] : []),
    ...(perItem ? [{ text: `That is about ${round(perItem)} minutes per ${words.item}.`, source: 'Calculated from the request' }] : []),
    ...statements.map((row) => ({ text: row.text, source: row.source || 'The customer' })),
    ...[...observed.values()].map((row) => ({ text: `${row.metric.replace('time_share.', 'Share of active time, ').replace(/_/g, ' ')}: ${percent(row.value)}${row.sample ? `, from ${row.sample} cases` : ''}.`, source: `${row.basis === 'measured' ? 'Measured' : 'Stated'}: ${row.source}` })),
    ...levers.map((row) => ({ text: row.text, source: 'Official page', claims: row.claims })),
  ];
  const unknowns = [
    ...(causes.some((row) => row.unknown) ? [`How much of the work is ${causes.filter((row) => row.unknown).map((row) => row.plain).join(', ')}. Nobody has measured it.`] : []),
    ...(perItem ? [] : [`The number of ${words.items} a month${known ? '' : ' and the hours they take'}.`]),
    ...levers.map((row) => row.check),
    ...(pattern.stack_check && profile.stack?.length ? [fill(pattern.stack_check).replace('{stack}', profile.stack.map((item) => item.name || item).join(', '))] : []),
  ];
  return {
    schema_version: 1, subject, workflow_id: workflowId, status: result.status, reason: result.reason, option: result.option,
    summary, outcome: fill(pattern.outcome), goal: (profile.goals || [])[0] || null, framing: fill(pattern.framing), pattern: pattern.id, words,
    facts, causes, pools: result.pools, question: top ? { id: top.id, text: METRIC_TEXT[top.id](words), different_actions: top.different_actions, outcomes: top.outcomes } : null, questions,
    answers, next_steps: Object.fromEntries(LIBRARY.causes.map((cause) => { const row = options[cause.option]; return [cause.id, { option: cause.option, name: row.name, change: row.change, steps: row.steps, needs: row.needs, success: row.success, fails: row.fails }]; })), experiment, sample_fields: sampleFields, reasons: (special.reasons || []).map(fill), upstream, comparison, unknowns,
    economics: {
      ...economics, hourly_rate_usd: workflow.hourly_rate_usd ?? null,
      monthly_labor_usd: known && workflow.hourly_rate_usd ? round((workflow.hours_per_week * (workflow.hours_are_total ? 1 : workflow.people) * 52 / 12) * workflow.hourly_rate_usd, 100) : null,
      ai_monthly_usd: aiCost, ai_break_even: aiCost == null ? null : [1, 0.5].map((share) => breakEven(aiCost, workflow, share)),
      measured_savings: null, cash_savings: null, setup_cost: null,
    },
    limits: [
      ...(off ? [`These stay off: ${off}.`] : []),
      ...(residency ? [`No customer data goes into a new tool until written ${residency} terms cover it.`] : []),
      ...((profile.forbidden || []).includes('auto_send') ? ['You ruled out automatic sending, so nothing here switches on an automatic message. A test uses messages a person sends, or pages people can already see.'] : []),
      'Nothing here is a decision to buy software or to go live.',
    ],
    synthetic_observations: observations.some((row) => row.synthetic === true),
    rules: RULES,
  };
}

function leverChecks(levers, option) {
  return levers.filter((row) => !option || row.intervention === option).map((row) => `Look up: ${row.check.charAt(0).toLowerCase()}${row.check.slice(1)}`);
}

module.exports = { discover, decide, rankQuestions, LIBRARY };
