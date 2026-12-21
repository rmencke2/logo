'use strict';

const fs = require('fs');
const path = require('path');
const { decide } = require('../discovery/discover');
const { issue } = require('./actions');

const LIBRARY = JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/intelligence/advisor-library.json'), 'utf8'));
const EFFORT = Object.freeze({ none: 0, low: 1, medium: 2, high: 3 });
const DENIED_BEFORE = /\b(no|not|never|without|rarely|seldom|hardly|isn't|aren't|don't|doesn't)\b[^.,;]{0,25}$/i;
const DENIED_AFTER = /^[^.,;]{0,30}\b((is|are|was|were) (rare|rarely|uncommon|quick|fast|easy|simple|fine|no trouble|not (a|the) (problem|issue)))\b/i;

function sentences(text) {
  return String(text).split(/(?<=[.!?])\s+/).filter(Boolean);
}

// Looks for a described mechanism. The exact words come back, so a reader can check the match.
// `own` patterns contain their own negative ("nobody", "never"), so only words outside the match can deny them.
function findClue(patterns, text) {
  for (const sentence of sentences(text)) {
    for (const pattern of patterns) {
      const match = sentence.match(new RegExp(pattern, 'i'));
      if (!match) continue;
      const denied = DENIED_BEFORE.test(sentence.slice(0, match.index)) || DENIED_AFTER.test(sentence.slice(match.index + match[0].length));
      return { quote: sentence.trim(), denied };
    }
  }
  return null;
}

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
function filler(data) {
  const stack = data.stack.length ? data.stack.join(' or ') : 'the current software';
  const words = { ...data.words, Items: capital(data.words.items), stack, function: data.function };
  return (text) => String(text).replace(/\{(\w+)\}/g, (match, key) => words[key] ?? match);
}

function proposal(data, source, extra) {
  const fill = filler(data);
  return {
    origin: 'rule', kind: 'check', mechanism: source.id || 'walk_through', cause: fill(source.cause), action: fill(source.action), where: fill(source.where),
    cases_to_inspect: source.cases, effort_minutes: source.minutes, owner: data.owners[0],
    if_true: fill(source.if_true), if_false: fill(source.if_false), question: fill(source.question), success: fill(source.success),
    stop: fill(`Stop after ${source.cases} {items} or two hours, whichever comes first.`),
    alternatives: [...source.remedies].sort((a, b) => EFFORT[a[2]] - EFFORT[b[2]]).map(([kind, text, effort]) => ({ kind, text: fill(text), effort })),
    uncertainty: 'This is a likely cause from the notes, not a finding.', supports: [], against: [], quotes: [], ...extra,
  };
}

// The strong rule-based proposals. Each has evidence ids, exact quotes, and the cheapest check that could prove it wrong.
function proposeByRule(data) {
  const notes = data.facts.filter((row) => row.kind === 'statement');
  const request = data.facts.find((row) => row.kind === 'request');
  const gap = data.derived.find((row) => row.kind === 'gap');
  const measured = decide(data.observed, data.economics.monthly_hours, Math.max(1, Math.min(30, Math.floor(data.economics.cases_per_month || 30))));
  const largest = measured.status === 'test' ? measured.pools[0].cause : null;
  const measures = (cause) => data.facts.filter((row) => row.kind === 'measure' && (row.metric === `time_share.${cause}` || (cause === 'avoidable' && row.metric === 'avoidable_share') || (cause === 'exceptions' && row.metric === 'exception_time_share')));
  const small = (cause) => measures(cause).some((row) => row.basis === 'measured' && row.metric !== 'avoidable_share' && row.value < 0.2);
  const rows = [];
  LIBRARY.mechanisms.forEach((mechanism, order) => {
    const hits = notes.map((note) => ({ note, clue: findClue(mechanism.notes, note.text) })).filter((row) => row.clue);
    const support = hits.filter((row) => !row.clue.denied);
    const against = hits.filter((row) => row.clue.denied);
    const asked = findClue([...mechanism.request, ...mechanism.notes], request.text);
    const top = largest === mechanism.stage;
    if (!support.length && !(asked && !asked.denied) && !top) return;
    const cited = [...support.map((row) => row.note.id), ...(asked && !asked.denied ? ['F1'] : []), ...(top ? measures(mechanism.stage).map((row) => row.id) : []), ...(gap && support.length && mechanism.stage !== 'make' ? [gap.id] : [])];
    const lever = data.facts.find((row) => row.kind === 'evidence' && row.quick_check && { prevent: 'avoidable', native: 'find', exceptions: 'exceptions' }[row.intervention] === mechanism.stage);
    rows.push(proposal(data, mechanism, {
      supports: [...cited, ...(lever ? [lever.id] : [])], against: [...against.map((row) => row.note.id), ...(small(mechanism.stage) ? measures(mechanism.stage).map((row) => row.id) : [])],
      quotes: [...support.map((row) => ({ id: row.note.id, quote: row.clue.quote })), ...(asked && !asked.denied ? [{ id: 'F1', quote: asked.quote }] : [])],
      ...(lever && !support.length ? { action: lever.quick_check, where: 'The screen named in the step', cases_to_inspect: 3, stop: 'Stop when this one check is done.' } : {}),
      stage: mechanism.stage, clued: Boolean(support.length || (asked && !asked.denied)),
      weight: (top ? 4 : 0) + 2 * support.length + (asked && !asked.denied ? 0.5 : 0) + (gap && support.length && mechanism.stage !== 'make' ? 1 : 0) - against.length - (small(mechanism.stage) ? 3 : 0), order,
    }));
  });
  // A measured stage with no described mechanism is a last resort for that stage.
  const described = rows.some((row) => row.clued && row.stage === largest);
  if (described) rows.splice(0, rows.length, ...rows.filter((row) => row.clued));
  rows.sort((a, b) => b.weight - a.weight || a.effort_minutes - b.effort_minutes || a.order - b.order);
  rows.push(proposal(data, LIBRARY.fallback, { supports: ['F1', ...(gap ? [gap.id] : [])], quotes: [], weight: 0, order: 99 }));
  return rows.map(({ weight, order, stage, clued, ...row }, index) => issue({ id: `R${index + 1}`, ...row }, data));
}

module.exports = { LIBRARY, proposeByRule, findClue, filler, sentences };
