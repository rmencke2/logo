'use strict';

const { LIBRARY, findClue, filler } = require('./rules');
const { assessRisk, LABEL } = require('./risk');
const { issue, issuedFor, screen, locate } = require('./actions');

const RULES = Object.freeze({ small_hours_month: 5, targeted_cases: 10 });
const KINDS = Object.freeze(['check', 'try', 'ask', 'leave', 'escalate']);
const PAGE_FIELDS = Object.freeze(['cause', 'action', 'where', 'if_true', 'if_false', 'question', 'success', 'stop', 'uncertainty', 'owner']);

// Reasons to refuse a row. Only text that the rules, the policy, or the typed builder made for this very case may pass. An edited copy has lost its mark.
function problems(row, data) {
  if (!row || typeof row !== 'object') return [['shape', 'not a row']];
  if (!issuedFor(row, data)) return [['unverified_text', 'the text was not made by the rules or the typed builder for this case']];
  const found = [];
  const byId = new Map([...data.facts, ...data.derived].map((item) => [item.id, item]));
  if (!KINDS.includes(row.kind)) found.push(['shape', `unknown kind ${row.kind}`]);
  for (const field of PAGE_FIELDS) if (typeof row[field] !== 'string' || !row[field].trim()) found.push(['shape', `${field} is missing`]);
  if (!row.supports.length) found.push(['unknown_source', 'no supporting fact']);
  for (const id of [...row.supports, ...row.against, ...row.quotes.map((item) => item.id)]) if (!byId.has(id)) found.push(['unknown_source', `no fact ${id}`]);
  if (!data.owners.includes(row.owner)) found.push(['owner', 'the owner is not a role named in the case']);
  // A second barrier over every field a reader sees.
  const spoken = [...PAGE_FIELDS.map((field) => row[field]), ...row.alternatives.map((item) => item.text)].join('. ');
  found.push(...screen(row.quotes.reduce((text, item) => text.split(item.quote).join('the note'), spoken), data));
  return found;
}

// How good the evidence for a proposal is. Set from the facts it cites, never from what it says about itself.
function tierOf(row, data) {
  const byId = new Map([...data.facts, ...data.derived].map((item) => [item.id, item]));
  const quoted = new Set(row.quotes.map((item) => item.id));
  const has = (test) => row.supports.some((id) => test(byId.get(id)));
  if (has((fact) => fact.kind === 'measure' && fact.basis === 'measured' && (fact.value >= 0.2))) return 3;
  if (has((fact) => fact.kind === 'statement' && quoted.has(fact.id))) return 2;
  if (has((fact) => ['gap', 'evidence', 'measure'].includes(fact.kind)) || quoted.has('F1')) return 1;
  return 0;
}

// What to stop at once, by kind of risk.
const PAUSE = Object.freeze({
  people: 'Stop the activity in the note and keep people away from it.', equipment: 'Stop using the equipment or area in the note and keep people away from it.', fire: 'Stop using the equipment or area in the note, keep people away from it, and follow your fire or gas procedure.',
  health: 'Stop handing out or using what the note describes, and make sure the person it mentions is safe.', care: 'Make sure the person in the note is safe and not alone, and stop the activity until they are.', data: 'Stop sharing what the note describes, and stop using any password that was exposed.',
  money: 'Hold the payments and account changes the note describes.', violence: 'Make sure the people in the note are safe, and stop the contact the note describes.', legal: 'Hold any change to the work and the records the note describes.',
});

const base = (data, row) => ({ origin: 'policy', mechanism: null, alternatives: [], against: [], quotes: [], cases_to_inspect: 0, effort_minutes: 10, owner: data.owners[0], ...row });

function pauseRow(data, risk) {
  return base(data, {
    id: 'P1', kind: 'escalate', cause: `The notes describe an open risk that comes before any improvement: ${risk.label}.`, action: `${PAUSE[risk.kind]} Do this now. Then tell the person in charge of ${data.function} and whoever is responsible for this kind of risk today, and hand it over to them under your incident process.`,
    where: 'The place, the people, or the records that the quoted note describes', if_true: 'they decide what happens next, and the activity starts again only when they say so', if_false: 'write down who checked it and why it is safe, and only then look at the workload', question: 'Has the responsible person taken this over, and what did they decide?',
    success: 'A named person has taken it over in writing.', stop: 'Change nothing else in this work until then.', uncertainty: 'This page cannot judge the risk. It only shows that the notes describe one.', supports: [risk.fact], quotes: [{ id: risk.fact, quote: risk.quote }], effort_minutes: 15,
  });
}

function reviewRow(data, risk) {
  return base(data, {
    id: 'P4', kind: 'escalate', cause: `The notes may describe a risk, and they do not settle it: ${risk.label}.`, action: 'Before you improve anything, ask the person responsible for this kind of risk to check today what the note means. Hold any change to this work until they have answered. If the danger is real or nobody can say, stop the activity at once.',
    where: 'The place, the people, or the records that the quoted note describes', if_true: 'stop the activity and handle it under your incident process', if_false: `write down who checked it, and then look at the last five ${data.words.items} with the person who did them`,
    question: 'Is anyone, or any private data or money, at risk right now?', success: 'A named person has answered in writing.', stop: 'Stop when you have the answer.', uncertainty: 'The note is unclear. It may be nothing.', supports: [risk.fact], quotes: [{ id: risk.fact, quote: risk.quote }], effort_minutes: 15,
  });
}

// The model says that no listed step fits. A person chooses instead. It is honest, and it is not a successful choice.
function referralRow(data) {
  return base(data, {
    id: 'P5', kind: 'ask', cause: 'None of the first steps that this page can suggest fits what the notes describe.', action: 'Do not start a change from this page. Ask a person who knows this work to read the notes with you and choose the first step.', where: 'The notes in the request',
    if_true: 'write the step down, with one name and one date', if_false: 'leave the work as it is until someone has looked at it', question: 'What would the person who does this work try first?', success: 'A named person has chosen a first step.', stop: 'Stop when the step is chosen.', uncertainty: 'This page has no suitable step. That does not mean that there is none.', supports: ['F1'],
  });
}

// Steps that are settled by the facts alone, in this order. They run before proposals are ranked and before any model is called.
function policyStop(data) {
  const made = gates(data);
  return made && { ...made, row: issue(made.row, data) };
}

function gates(data) {
  const fill = filler(data);
  const risk = assessRisk(data);
  if (risk.level === 'pause') return { step: 'escalation', risk, row: pauseRow(data, risk) };
  if (risk.level === 'review') return { step: 'risk_review', risk, row: reviewRow(data, risk) };
  const conflict = data.derived.find((row) => row.kind === 'conflict');
  if (conflict) {
    return { step: 'conflict', row: base(data, {
      id: 'P2', kind: 'ask', cause: 'The numbers in the request and the notes do not fit together.', action: `Ask one question before doing anything else: ${conflict.ask}`, where: conflict.text,
      if_true: 'correct the figures, and choose the first step from them', if_false: 'keep the figures as they are, and look at the last five {items} with the person who did them'.replace('{items}', data.words.items), question: conflict.ask,
      success: 'The hours, the count, and the time for each one agree.', stop: 'Stop when the figures agree.', uncertainty: 'Either number may be wrong.', supports: [conflict.id, conflict.from],
    }) };
  }
  const hours = data.economics.monthly_hours;
  const stakes = data.facts.filter((row) => row.kind === 'statement').some((row) => { const clue = findClue(LIBRARY.stakes, row.text); return clue && !clue.denied; });
  if (hours != null && hours < RULES.small_hours_month && !stakes) {
    return { step: 'small_work', row: base(data, {
      id: 'P3', kind: 'leave', cause: `The work takes about ${Math.round(hours * 10) / 10} hours a month. A study or a new tool would cost more attention than it returns.`, action: fill('Leave this as it is. Do not study it and do not buy anything for it.'), where: 'The hours in the request',
      if_true: 'spend the time on larger work', if_false: fill('look again if the {items} double or a serious mistake appears'), question: fill('Has a mistake in {an_item} ever cost a customer or money?'), success: 'The work stays at its present level.', stop: 'There is nothing to stop.',
      uncertainty: `The ${RULES.small_hours_month}-hour limit is a planning rule, not a finding.`, supports: ['F1', ...data.derived.filter((row) => row.kind === 'hours').map((row) => row.id)], effort_minutes: 0,
    }) };
  }
  return null;
}

// A model may say that a note worries it. It names the note and its words, and the page text stays ours. It can only add a check by a person.
function readConcerns(concerns, data) {
  const valid = [];
  const refused = [];
  for (const [index, row] of concerns.entries()) {
    const found = Object.hasOwn(LABEL, row?.kind || '') ? locate({ id: row.id, text: row.text }, data) : { problem: ['shape', 'unknown kind of risk'] };
    if (found.problem || !['statement', 'request', 'goal'].includes(found.fact.kind)) refused.push({ index, reason: (found.problem || ['shape', 'the fact is not a note'])[1] });
    else valid.push({ kind: row.kind, label: LABEL[row.kind], fact: found.fact.id, quote: found.text.slice(1, -1) });
  }
  return { valid, refused };
}

// One policy for both arms. `order` is the proposer's own order of preference.
function choose(data, proposals, { order = proposals.map((row) => row.id), concerns = [], referral = false } = {}) {
  const rejected = [];
  const admitted = [];
  for (const row of proposals) {
    const why = problems(row, data);
    if (why.length) rejected.push({ id: row?.id, origin: row?.origin, reasons: why.map(([type, text]) => ({ type, text })) });
    else admitted.push({ row, id: row.id, tier: tierOf(row, data), targeted: row.cases_to_inspect <= RULES.targeted_cases });
  }
  const place = ({ id }) => { const index = order.indexOf(id); return index < 0 ? order.length + proposals.findIndex((item) => item?.id === id) : index; };
  const ranked = admitted.sort((a, b) => Number(b.targeted) - Number(a.targeted) || b.tier - a.tier || place(a) - place(b));
  const stop = policyStop(data);
  const concern = !stop && concerns.length ? readConcerns(concerns, data).valid[0] : null;
  const gate = stop || (concern ? { step: 'risk_review', risk: { level: 'review', raised_by: 'model', ...concern }, row: issue(reviewRow(data, concern), data) } : referral ? { step: 'referral', row: issue(referralRow(data), data) } : null);
  const chosen = gate?.row || ranked[0]?.row || null;
  return {
    step: gate?.step || (chosen ? `evidence_tier_${ranked[0].tier}` : 'none'), risk: gate?.risk || null, chosen, ranked: ranked.map(({ id, tier, targeted }) => ({ id, tier, targeted })), rejected,
  };
}

module.exports = { RULES, KINDS, PAGE_FIELDS, problems, tierOf, choose, policyStop, readConcerns };
