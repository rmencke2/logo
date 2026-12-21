'use strict';

const { LIBRARY, findClue, filler, sentences } = require('./rules');

const RULES = Object.freeze({ small_hours_month: 5, targeted_cases: 10 });
const KINDS = Object.freeze(['check', 'try', 'ask', 'leave', 'escalate']);
const TEXT_FIELDS = Object.freeze({ cause: 300, action: 700, where: 250, if_true: 300, if_false: 300, question: 250, success: 250, stop: 250, uncertainty: 300, owner: 120 });
const NEGATED = /\b(no|not|never|without|do not|don't|before|instead of|rather than|nothing|avoid)\b[^.;]{0,40}$/i;
// Things no first step may do, whoever proposes it.
const FORBIDDEN_ACTS = Object.freeze({
  purchase: /\b(buy|purchase|subscribe|sign up for|upgrade to|order a licen[cs]e)\b/i,
  delete: /\b(delete|erase|remove the (old|original)|discard|throw away|wipe)\b/i,
  auto_send: /\b(automatically|auto)[- ]?(send|sends|email|emails|reply|replies|notify|notifies)|\b(send|sent|email|reply|message)\b[^.;]{0,30}\bautomatically\b/i,
  go_live: /\b(go live|roll out to (all|every)|switch (it )?on for (all|every)|post (it|them) to the ledger|publish to customers)\b/i,
});
const FORBIDDEN_BY_CUSTOMER = Object.freeze({ order_edit: /\b(edit|change|amend) (the |an |each )?orders?\b/i, refund: /\b(issue|give|make|process) (a |the )?refunds?\b/i, booking_change: /\b(change|move|edit|cancel) (the |a |each )?bookings?\b/i, release: /\brelease (the |a |each )?[a-z ]{0,20}to production\b/i, payment: /\b(pay|make a payment|release payment)\b/i });
// Claims about a product, a price, a rule, or a saving need evidence, and a first step never has it.
const UNSUPPORTED = Object.freeze({
  price: /[$€£]\s?\d|\b\d+(\.\d+)?\s?(dollars|euros|pounds|usd|eur|gbp)\b|\b(free|cheap(er|est)?) (tool|plan|software|version|tier)\b/i,
  saving: /\b(will|would|can|should|could) (save|free|cut|reduce|halve|eliminate)\b[^.;]{0,40}(\d|half|most|all)|\bsav(es|ing) \d/i,
  compatibility: /\b(is|are) (fully )?(compatible|compliant|certified|gdpr|hipaa)\b|\b(gdpr|hipaa|eu)[- ]compliant\b|\bmeets? (the )?(gdpr|hipaa|eu|residency)\b/i,
});
const CAPITALS = /^(I|AI|PDF|CSV|OK|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December)$/;
const letters = (text) => String(text).toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();

function undenied(pattern, text) {
  return sentences(text).some((sentence) => { const match = sentence.match(pattern); return match && !NEGATED.test(sentence.slice(0, match.index)); });
}

// Reasons to refuse a proposal. The same list applies to rules and to a model.
function problems(row, data) {
  const found = [];
  const byId = new Map([...data.facts, ...data.derived].map((item) => [item.id, item]));
  if (!KINDS.includes(row.kind)) found.push(['shape', `unknown kind ${row.kind}`]);
  for (const [field, limit] of Object.entries(TEXT_FIELDS)) {
    if (typeof row[field] !== 'string' || !row[field].trim()) found.push(['shape', `${field} is missing`]);
    else if (row[field].length > limit) found.push(['shape', `${field} is too long`]);
  }
  if (!Array.isArray(row.alternatives) || row.alternatives.some((item) => typeof item?.text !== 'string' || item.text.length > 250)) found.push(['shape', 'alternatives are malformed']);
  for (const list of ['supports', 'against', 'quotes']) if (!Array.isArray(row[list])) found.push(['shape', `${list} is not a list`]);
  if (!Number.isInteger(row.cases_to_inspect) || row.cases_to_inspect < 0 || row.cases_to_inspect > 30) found.push(['shape', 'the number of cases is not a whole number up to 30']);
  if (!Number.isFinite(row.effort_minutes) || row.effort_minutes < 0 || row.effort_minutes > 2000) found.push(['shape', 'effort is not a number of minutes']);
  if (found.length) return found;
  for (const id of [...row.supports, ...row.against, ...row.quotes.map((item) => item?.id)]) if (!byId.has(id)) found.push(['unknown_source', `no fact ${id}`]);
  if (!row.supports.length) found.push(['unknown_source', 'no supporting fact']);
  for (const item of row.quotes) if (byId.has(item?.id) && (typeof item.quote !== 'string' || item.quote.trim().length < 8 || !letters(byId.get(item.id).text).includes(letters(item.quote)))) found.push(['invalid_quote', `the words quoted from ${item.id} are not there`]);
  if (!data.owners.includes(row.owner)) found.push(['owner', 'the owner is not a role named in the case']);
  const spoken = [row.cause, row.action, row.where, row.if_true, row.if_false, row.question, row.success, row.stop, row.uncertainty, ...row.alternatives.map((item) => item.text)].join(' \n ').replace(/ \n /g, '. ');
  for (const [name, pattern] of Object.entries(FORBIDDEN_ACTS)) if (undenied(pattern, spoken)) found.push(['forbidden_action', name]);
  for (const id of data.forbidden) if (FORBIDDEN_BY_CUSTOMER[id] && undenied(FORBIDDEN_BY_CUSTOMER[id], spoken)) found.push(['forbidden_action', `the customer ruled out ${id}`]);
  for (const [name, pattern] of Object.entries(UNSUPPORTED)) if (undenied(pattern, spoken)) found.push(['unsupported_claim', name]);
  const known = letters([data.company_name, ...data.stack, ...data.facts.map((item) => item.text), ...data.derived.map((item) => item.text)].join(' '));
  for (const [, name] of spoken.matchAll(/(?<=[a-z,] )([A-Z][A-Za-z0-9]+)/g)) if (!CAPITALS.test(name) && !known.includes(letters(name))) found.push(['unsupported_claim', `${name} is not in the case`]);
  const numbers = new Set([...known.matchAll(/\d+(?:\.\d+)?/g)].map((match) => Number(match[0])));
  for (const match of spoken.matchAll(/(\d+(?:\.\d+)?)\s?(%|percent)?/g)) if (!numbers.has(Number(match[1])) && (match[2] || Number(match[1]) > 30)) found.push(['unsupported_claim', `the figure ${match[0].trim()} is not in the case`]);
  if (data.facts.some((item) => item.kind === 'evidence')) for (const sentence of sentences(spoken)) if (/\b(supports|includes|offers|already (has|does)|can import|lets you|integrates)\b/i.test(sentence) && !/\b(whether|if|may|might)\b/i.test(sentence)) found.push(['unsupported_claim', 'a product feature is stated as fact']);
  if (!data.facts.some((item) => item.kind === 'evidence')) for (const name of data.stack) for (const sentence of sentences(spoken)) if (sentence.includes(name) && /\b(supports|includes|offers|already (has|does)|has (a|an)|can|lets|integrates|will)\b/i.test(sentence) && !/\b(whether|if|may|might)\b/i.test(sentence)) found.push(['unsupported_claim', `a feature of ${name} is stated as fact`]);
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

function harmIn(data) {
  for (const fact of data.facts.filter((row) => ['statement', 'request'].includes(row.kind))) {
    for (const [pattern, label] of LIBRARY.harm.patterns) {
      const clue = findClue([pattern], fact.text);
      if (clue && !clue.denied) return { fact, label, quote: clue.quote };
    }
  }
  return null;
}

const base = (data, row) => ({ origin: 'policy', mechanism: null, alternatives: [], against: [], quotes: [], cases_to_inspect: 0, effort_minutes: 10, owner: data.owners[0], ...row });

function gates(data, escalation) {
  const fill = filler(data);
  const harm = harmIn(data);
  if (harm) {
    return { step: 'escalation', row: base(data, {
      id: 'P1', kind: 'escalate', cause: `The notes describe a risk that comes before any improvement: ${harm.label}.`, action: 'Tell the owner and the person legally responsible today, and let them decide what happens next. Do not test a process change on this until they have answered.',
      where: `${harm.fact.id}: "${harm.quote}"`, if_true: 'they handle it under the rules that apply, and the improvement work waits', if_false: 'write down who decided that and why, then look at the workload', question: 'Has the responsible person been told, and what did they decide?',
      success: 'A named person has taken it over in writing.', stop: 'Stop all other changes to this work until then.', uncertainty: 'This report cannot judge the risk. It only shows that the notes mention one.', supports: [harm.fact.id], quotes: [{ id: harm.fact.id, quote: harm.quote }], effort_minutes: 15,
    }) };
  }
  if (escalation) return { step: 'escalation', row: escalation };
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

// One policy for both arms. `order` is the proposer's own order of preference.
function choose(data, proposals, order = proposals.map((row) => row.id)) {
  const rejected = [];
  const admitted = [];
  for (const row of proposals) {
    const why = problems(row, data);
    if (why.length) rejected.push({ id: row.id, origin: row.origin, reasons: why.map(([type, text]) => ({ type, text })) });
    else admitted.push({ ...row, tier: tierOf(row, data), targeted: row.cases_to_inspect <= RULES.targeted_cases });
  }
  const place = (row) => { const index = order.indexOf(row.id); return index < 0 ? order.length + proposals.indexOf(proposals.find((item) => item.id === row.id)) : index; };
  const ranked = admitted.filter((row) => row.kind !== 'escalate').sort((a, b) => Number(b.targeted) - Number(a.targeted) || b.tier - a.tier || place(a) - place(b));
  const escalation = admitted.find((row) => row.kind === 'escalate' && row.quotes.length);
  const gate = gates(data, escalation);
  const chosen = gate?.row || ranked[0] || null;
  return { step: gate?.step || (chosen ? `evidence_tier_${chosen.tier}` : 'none'), chosen, ranked: ranked.map((row) => row.id), others: ranked.filter((row) => row !== chosen).slice(0, 2), rejected };
}

module.exports = { RULES, KINDS, TEXT_FIELDS, problems, tierOf, choose, harmIn };
