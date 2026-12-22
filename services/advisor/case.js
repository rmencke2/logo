'use strict';

const crypto = require('crypto');
const { readObservations, STAGES } = require('../discovery/observations');
const { subjectOf, bindingOf, ownerProblem } = require('../discovery/subject');
const { caseEconomics } = require('../playbook/approvedFieldsDraft');

const ANSWER_FIELD = /^(expected|acceptable|disqualif|answer|key$|label$|gold|solution|rubric|reversal_evidence|known_unknowns|sampling_justified|judg)/i;
const WORDS = Object.freeze({ a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, half: 0.5 });
const NUMBER = '(\\d+(?:[.,]\\d+)?|half an|a quarter of an|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|fifty|sixty)';
const PARTIAL = /\b(some|few|sometimes|occasionally|when|if|unless|exception|unusual|odd|difficult|up to|as long as|worst|part|once|first step|just to)\b/i;
const singular = (noun) => noun.replace(/ies$/, 'y').replace(/(ch|sh|x|ss)es$/, '$1').replace(/([^s])s$/, '$1');
const plural = (noun) => (/[^aeiou]y$/.test(noun) ? noun.replace(/y$/, 'ies') : /(ch|sh|x|ss)$/.test(noun) ? `${noun}es` : `${noun}s`);
const amount = (raw) => { const word = raw.toLowerCase(); return word === 'half an' ? 0.5 : word === 'a quarter of an' ? 0.25 : WORDS[word] ?? Number(word.replace(',', '.')); };
const tenth = (value) => Math.round(value * 10) / 10;

// The runner gives a method facts only. A file that carries any answer is refused, not cleaned.
function assertNoAnswers(value, where = 'case') {
  if (Array.isArray(value)) value.forEach((item, index) => assertNoAnswers(item, `${where}[${index}]`));
  else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (ANSWER_FIELD.test(key)) throw new Error(`Case refused: ${where}.${key} looks like an answer`);
      assertNoAnswers(item, `${where}.${key}`);
    }
  }
}

// "takes two minutes" as minutes for one item. Statements about some or unusual items do not describe a normal one.
function statedMinutes(text) {
  if (PARTIAL.test(text)) return null;
  const match = text.match(new RegExp(`\\b(?:takes?|need|needs|in|only|about|spend|spends|is|are)\\b[^.\\d]{0,25}?\\b${NUMBER}[ -](minutes?|mins?|hours?)\\b(?! (?:a|per|each|every) (?:day|week|month))`, 'i'));
  return match ? amount(match[1]) * (/^h/i.test(match[2]) ? 60 : 1) : null;
}

function statedVolume(text, item) {
  const nouns = [item, plural(item)].map((word) => word.split(' ').pop()).join('|');
  const match = text.match(new RegExp(`\\b(\\d[\\d,]*)\\s+(?:\\w+ ){0,2}?(?:${nouns})\\s+(?:a|per|each|every)\\s+(day|week|month)`, 'i'));
  return match ? Number(match[1].replace(/,/g, '')) * { day: 21.7, week: 52 / 12, month: 1 }[match[2].toLowerCase()] : null;
}

function statedHours(text) {
  const match = text.match(new RegExp(`\\b${NUMBER} hours? (?:a|per|each|every) (day|week|month)`, 'i'));
  return match ? amount(match[1]) * { day: 21.7, week: 52 / 12, month: 1 }[match[2].toLowerCase()] : null;
}

// Turns one case file into numbered facts. Every arm reads the same facts.
function readCase(raw, { evidence = [] } = {}) {
  assertNoAnswers(raw);
  const { profile } = raw;
  const workflow = (profile.workflows || [])[0];
  if (!workflow || profile.workflows.length !== 1) throw new Error('Case refused: it needs exactly one workflow');
  const binding = bindingOf(profile);
  for (const [index, row] of (raw.statements || []).entries()) {
    const problem = ownerProblem(row, binding);
    if (problem) throw new Error(`Case refused: statement ${index + 1}: ${problem}`);
  }
  const observed = readObservations(raw.observations || [], workflow.id, binding);
  const economics = workflow.hours_per_week > 0 ? caseEconomics(workflow) : { monthly_hours: null, cases_per_month: null, minutes_per_case: null };
  const named = String(workflow.volume || '').match(/\d[\d,]*\s+([a-z][a-z -]*?)\s+(?:a|per|each|every)\s+(?:month|week|day)/i);
  const item = named ? singular(named[1].toLowerCase()) : 'case';
  const facts = [
    { id: 'F1', kind: 'request', text: workflow.statement, source: 'the request' },
    ...(workflow.volume ? [{ id: 'F2', kind: 'volume', text: `Volume: ${workflow.volume}.`, source: 'the request' }] : []),
    ...(profile.goals?.length ? [{ id: 'F3', kind: 'goal', text: `Goal: ${profile.goals[0]}.`, source: 'the request' }] : []),
    ...(raw.statements || []).map((row, index) => ({ id: `S${index + 1}`, kind: 'statement', text: row.text, source: row.source || 'the customer' })),
    ...[...observed.values()].map((row, index) => ({ id: `M${index + 1}`, kind: 'measure', metric: row.metric, value: row.value, basis: row.basis, text: `${row.basis === 'measured' ? 'Measured' : 'Estimated by the customer'}: ${row.metric.replace('time_share.', 'share of time on ').replace(/_/g, ' ')} ${Math.round(row.value * 100)}%${row.sample ? `, ${row.complete} of ${row.sample} rows complete` : ''}.`, source: row.source })),
    ...evidence.map((row, index) => ({ id: `E${index + 1}`, kind: 'evidence', text: row.text, check: row.check, quick_check: row.quick_check || null, intervention: row.intervention, source: 'an official page, not checked on this account', claims: row.claims })),
  ];

  // Figures that follow from the customer's own numbers.
  const derived = [];
  const add = (kind, text, extra = {}) => derived.push({ id: `D${derived.length + 1}`, kind, text, source: 'calculated from the request', ...extra });
  const { monthly_hours: hours, minutes_per_case: perItem } = economics;
  if (hours != null) add('hours', `The work takes about ${tenth(hours)} hours a month in total.`);
  if (perItem != null) add('minutes', `That is about ${tenth(perItem)} minutes per ${item}.`);
  const notes = facts.filter((row) => row.kind === 'statement');
  for (const note of notes) {
    const minutes = statedMinutes(note.text);
    if (minutes != null && perItem) {
      if (minutes < perItem / 2) add('gap', `The ${note.source.replace(/^the /i, '')} mentions ${tenth(minutes)} minutes. The totals imply ${tenth(perItem)} minutes per ${item}, so about ${tenth(perItem - minutes)} minutes are not explained. Nobody has said what they are.`, { from: note.id, unexplained: perItem - minutes });
      else if (minutes > perItem * 2) add('conflict', `The ${note.source.replace(/^the /i, '')} mentions ${tenth(minutes)} minutes, but the totals allow only about ${tenth(perItem)} minutes per ${item}.`, { from: note.id, ask: `Is it ${tenth(minutes)} minutes for every ${item}, or only for some, and are the weekly hours and the monthly count right?` });
    }
    const volume = statedVolume(note.text, item);
    if (volume && economics.cases_per_month && (volume > economics.cases_per_month * 2 || volume < economics.cases_per_month / 2)) add('conflict', `The ${note.source.replace(/^the /i, '')} implies about ${Math.round(volume)} ${plural(item)} a month, but the request says ${Math.round(economics.cases_per_month)}.`, { from: note.id, ask: `How many ${plural(item)} are there in a normal month?` });
    const stated = statedHours(note.text);
    if (stated && hours && (stated > hours * 2 || stated < hours / 2) && /\b(all|total|whole|altogether|really|actually|only|just|we|team|this)\b/i.test(note.text)) add('conflict', `The ${note.source.replace(/^the /i, '')} implies about ${tenth(stated)} hours a month, but the request implies ${tenth(hours)}.`, { from: note.id, ask: 'How many hours a week does this work really take, for everyone together?' });
  }
  // Everything about the business that can change a decision. The reviewer sees the same list.
  const context = {
    industry: profile.industry || null, business_model: profile.business_model || null, people: profile.people ?? null, region: profile.region || null, data_must_stay_in: profile.residency_required || null, budget_monthly_usd: profile.budget_monthly_usd ?? null,
    technical_help: profile.technical || null, deadline_days: profile.horizon_days ?? null, software: (profile.stack || []).map((row) => row.name).filter(Boolean), ruled_out: profile.forbidden || [], a_person_must: workflow.human_gate || null, hourly_rate_usd: workflow.hourly_rate_usd ?? null,
  };
  const subject = subjectOf(profile, workflow.id);
  // Changes when any fact, figure, or constraint changes. A proposal or a reply for one fingerprint is refused for another.
  const fingerprint = crypto.createHash('sha256').update(JSON.stringify([subject, raw.case_id || profile.id, facts, derived, context])).digest('hex');
  const owner = `the person responsible for ${workflow.function || 'this work'}`;
  return {
    case_id: raw.case_id || profile.id, subject, binding, fingerprint, synthetic: profile.synthetic === true, context, company_name: profile.company_name, forbidden: profile.forbidden || [], stack: context.software,
    workflow_id: workflow.id, function: workflow.function || 'this work', facts, derived, observed, economics,
    words: { item, items: plural(item), an_item: `${/^[aeiou]/.test(item) ? 'an' : 'a'} ${item}` },
    owners: [...new Set([owner, ...notes.map((row) => `the ${row.source.replace(/^the /i, '')}`)])],
    stages: STAGES,
  };
}

module.exports = { readCase, assertNoAnswers, statedMinutes, statedVolume, statedHours, plural };
